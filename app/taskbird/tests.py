import json

from django.contrib.auth.models import User
from django.test import TestCase, override_settings

from taskbird.models import Project, Task, UserSettings

DATE = '2026-01-01T00:00:00'


@override_settings(ALLOWED_HOSTS=['testserver'])
class ApiOwnershipTest(TestCase):
    """One user must never be able to read or change another user's data."""

    def setUp(self):
        self.user = User.objects.create_user('user')
        self.victim = User.objects.create_user('victim')
        self.client.force_login(self.user, backend='django.contrib.auth.backends.ModelBackend')
        self.client.raise_request_exception = False

        self.project = Project.objects.create(user=self.user, title='Mine')
        self.task = Task.objects.create(user=self.user, title='Mine', project=self.project)

        self.victim_project = Project.objects.create(user=self.victim, title='Private')
        self.victim_task = Task.objects.create(user=self.victim, title='Private', project=self.victim_project)
        self.victim_settings = UserSettings.objects.create(user=self.victim, notes='Private')

    def send(self, method, path, data=None):
        return self.client.generic(
            method, '/api/v1/' + path, json.dumps(data) if data is not None else '', content_type='application/json')

    def assert_victim_unchanged(self):
        for obj, field in ((self.victim_project, 'title'), (self.victim_task, 'title'), (self.victim_settings, 'notes')):
            current = type(obj).objects.get(pk=obj.pk)
            self.assertEqual((current.user, getattr(current, field)), (self.victim, 'Private'))

    def test_cannot_access_by_url(self):
        for path in ('task/%d/' % self.victim_task.pk, 'project/%d/' % self.victim_project.pk):
            for method in ('GET', 'PUT', 'PATCH', 'DELETE'):
                with self.subTest(method=method, path=path):
                    self.assertEqual(self.send(method, path, {'title': 'Stolen'}).status_code, 401)
        self.assert_victim_unchanged()

    def test_lists_only_own_objects(self):
        titles = [t['title'] for t in self.send('GET', 'task/').json()['objects']]
        self.assertIn('Mine', titles)
        self.assertNotIn('Private', titles)

    def test_cannot_take_over_by_id_when_updating(self):
        self.send('PUT', 'task/%d/' % self.task.pk,
                  {'id': self.victim_task.pk, 'title': 'Stolen', 'date_created': DATE})
        self.send('PATCH', 'task/%d/' % self.task.pk, {'id': self.victim_task.pk, 'title': 'Stolen'})
        self.send('PUT', 'project/%d/' % self.project.pk,
                  {'id': self.victim_project.pk, 'title': 'Stolen', 'date_created': DATE})
        self.assert_victim_unchanged()

    def test_cannot_take_over_by_id_when_creating(self):
        self.send('POST', 'task/', {'id': self.victim_task.pk, 'title': 'Stolen', 'date_created': DATE})
        self.send('POST', 'project/', {'id': self.victim_project.pk, 'title': 'Stolen', 'date_created': DATE})
        self.send('POST', 'userSettings/', {'id': self.victim_settings.pk, 'notes': 'Stolen'})
        self.assert_victim_unchanged()

    def test_cannot_take_over_nested_project(self):
        own_uri = '/api/v1/project/%d/' % self.project.pk
        victim_uri = '/api/v1/project/%d/' % self.victim_project.pk
        for project in (
            victim_uri,
            {'id': self.victim_project.pk, 'title': 'Stolen', 'date_created': DATE},
            {'id': self.victim_project.pk, 'title': 'Stolen', 'date_created': DATE, 'resource_uri': own_uri},
            {'id': self.victim_project.pk, 'title': 'Stolen', 'date_created': DATE, 'resource_uri': victim_uri},
        ):
            with self.subTest(project=project):
                self.send('POST', 'task/', {'title': 'New', 'project': project})
                self.send('PUT', 'task/%d/' % self.task.pk, {'title': 'Mine', 'date_created': DATE, 'project': project})
                self.assert_victim_unchanged()
                self.assertFalse(Task.objects.filter(user=self.user, project=self.victim_project).exists())

    def test_saving_task_does_not_change_its_project(self):
        # Clients send back the copy of the project that they loaded with the task
        task = self.send('GET', 'task/%d/' % self.task.pk).json()
        Project.objects.filter(pk=self.project.pk).update(title='Renamed', color='red')

        for method, path, status in (('PUT', 'task/%d/' % self.task.pk, 200),
                                     ('PATCH', 'task/%d/' % self.task.pk, 202),
                                     ('POST', 'task/', 201)):
            with self.subTest(method=method):
                data = {'title': 'New', 'project': task['project']} if method == 'POST' else task
                response = self.send(method, path, data)
                self.assertEqual((response.status_code, response.json()['project']['title']), (status, 'Renamed'))
                self.assertEqual(Task.objects.get(pk=response.json()['id']).project, self.project)
                self.project.refresh_from_db()
                self.assertEqual((self.project.title, self.project.color), ('Renamed', 'red'))

    def test_can_change_and_clear_task_project(self):
        other = Project.objects.create(user=self.user, title='Other')
        task = self.send('GET', 'task/%d/' % self.task.pk).json()
        for project, expected in ((self.send('GET', 'project/%d/' % other.pk).json(), other), (None, None)):
            with self.subTest(expected=expected):
                self.assertEqual(self.send('PUT', 'task/%d/' % self.task.pk, {**task, 'project': project}).status_code, 200)
                self.task.refresh_from_db()
                self.assertEqual(self.task.project, expected)

    def test_can_edit_own_task_and_project(self):
        task = self.send('GET', 'task/%d/' % self.task.pk).json()
        task['title'] = 'Edited'
        response = self.send('PUT', 'task/%d/' % self.task.pk, task)
        self.assertEqual((response.status_code, response.json()['id']), (200, self.task.pk))

        response = self.send('POST', 'task/', {'title': 'New', 'project': task['project']})
        self.assertEqual(response.status_code, 201)
        created = Task.objects.get(pk=response.json()['id'])
        self.assertEqual((created.user, created.project), (self.user, self.project))

        self.task.refresh_from_db()
        self.assertEqual((self.task.title, self.task.project), ('Edited', self.project))
