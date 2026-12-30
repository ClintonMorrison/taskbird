# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

TaskBird is a task management and calendar app: a Django 6.1 site and REST API (`app/taskbird`) plus an Angular 22 single-page app (`app/taskbird-app`), shipped as one Docker image.

## Commands

### Backend (run from `app/`)

Needs Python 3.12+ (the Docker image uses 3.14), MySQL 8.4+ or MariaDB 10.11+, the MySQL client headers, and `pkg-config`.

```sh
python3 -m venv venv && source venv/bin/activate
pip3 install -r requirements.txt
python manage.py migrate                # must run first on an empty database
python manage.py migrate --run-syncdb   # creates the taskbird tables, see below
TASKBIRD_DEBUG=1 python manage.py runserver   # HTTP on :8000, serves everything except /v2
sh start_wsgi.sh                        # uwsgi protocol on :8011, only usable behind nginx
```

All configuration comes from `TASKBIRD_*` environment variables; `run_container.sh` has the full list. Set `TASKBIRD_HOST=localhost` for local use, since it is the only entry in `ALLOWED_HOSTS`. Debug mode is off unless `TASKBIRD_DEBUG=1`; without it, `runserver` does not serve `/static`. Never set it in production.

Backend tests are in `taskbird/tests.py` and need a MySQL user that can create databases:

```sh
python manage.py test
python manage.py test taskbird.tests.ApiOwnershipTest.test_cannot_access_by_url   # single test
```

### Frontend (run from `app/taskbird-app/`)

Needs Node 22.22+, 24.15+ or 26+.

```sh
npm ci
npm start                                                        # http://localhost:4200/v2/
npm run build                                                    # output in dist/
npm test -- --watch=false                                        # Vitest
npm test -- --watch=false --include='**/task.service.spec.ts'    # one spec file
sh build_for_prod.sh                                             # builds and replaces app/v2
```

`npm start` has no API proxy configured, so `/api` calls do not reach Django. Pass one with `npm start -- --proxy-config <file>`, where the file contains `{"/api": {"target": "http://localhost:8000"}}`. Log in through Django first; the session cookie is shared across localhost ports.

There is no linter.

### Release

1. Run `build_for_prod.sh` and commit the result. **`app/v2/` is checked-in build output**, and the Dockerfile copies it without building the frontend, so frontend changes do not ship until it is rebuilt. Never edit it by hand.
2. Bump `version.sh`.
3. `bash build.sh` builds the image **and pushes it** to `$DOCKER_REGISTRY_PROJECTS/taskbird:$VERSION`. Note that `run_container.sh` runs a differently named image, `clintonmorrison/projects:taskbird-$VERSION`.

## Architecture

### Request routing

In the container, nginx (`nginx.conf`) serves `/v2` from `app/v2`, falling back to its `index.html` for client-side routes, and serves static files. Everything else goes to Django over uwsgi on :8011.

Django renders the marketing and login pages (`templates/site/`), handles Google OAuth through `social-auth-app-django` (login must be started with a POST form), and exposes the API at `/api/v1/`. `/login` and `/app` redirect authenticated users to `/v2/`. The SPA has no login of its own: it relies on the Django session cookie, and `ApiService` redirects to `/login/` on a 401.

### Backend

- The API is built with Tastypie `ModelResource`s in `api.py`. Data is scoped per user by `OwnerOnlyAuthorization`, and each resource's `hydrate` sets `obj.user` from the request. New user-owned resources need both, plus registration in `urls.py` and ownership tests. Authorization runs after the request body is applied to `bundle.obj`, so update checks must query the database instead of trusting `bundle.obj.user`.
- Tasks are returned with their full project nested, and the frontend sends that copy back when saving. `TaskResource.hydrate_project` reduces it to its `resource_uri`, because Tastypie would otherwise save the nested copy over the project.
- `TaskResource` disables pagination (`limit = 0`, `max_limit = 0`) because the frontend loads all tasks at once. `ProjectResource` does not, so it returns Tastypie's default of 20 projects per request.
- A `post_save` signal on `User` in `models.py` creates sample projects and tasks for every new user.
- **The `taskbird` app has no migrations in the repo** (they were deleted). `--run-syncdb` creates missing tables but never alters existing ones, and the container's `start.sh` runs plain `migrate`, so model changes do not reach an existing database on their own.

### Frontend state

Components do not call the API directly. State lives in singleton services built on RxJS `BehaviorSubject`s:

- `TaskService` and `ProjectService` fetch everything once, hold it as an id-keyed map, and re-emit the whole map on each change. Updates are optimistic: they change the map, then `PUT` the full object. The `status` field on an item (`saving`, `saved`, `error`) is client-side state that drives `SavingIndicatorComponent`.
- Saves are throttled per item (2s for tasks, 1s for projects) through `throttledSave(id)`. Deleting an item must cancel its pending save: the API answers 401 to a `PUT` for a deleted item, and `ApiService` then redirects to the login page.
- `FilterService` holds UI state shared between views: the active task and project, search, sort, the completed toggle, and the resulting filtered task list. For the project filter, `undefined` means all projects and `null` means uncategorized tasks.

List components generally pass ids down, and children subscribe to their own item with `getTaskById`. Subscriptions are stored and unsubscribed manually in `ngOnDestroy`.

### Frontend conventions

- Components are grouped by page under `src/app/components/` (`tasks-view`, `calendar-view`, `projects-view`, `analytics-view`), with shared ones in `base`. Selectors use the `taskbird-` prefix. Everything is declared in the single `AppModule`, not standalone.
- Every component needs `standalone: false` and `changeDetection: ChangeDetectionStrategy.Eager`. Angular 22 defaults to `OnPush`, which breaks this app because state is mutated in place and changed from jQuery callbacks. For the same reason `AppModule` keeps zone.js through `provideZoneChangeDetection()`.
- jQuery, Semantic UI and Plotly load from CDNs in `src/index.html` and are used as globals (`declare var $: any`). They are not npm dependencies, so `npm audit` does not cover them. Keep jQuery on 3.x: Semantic UI 2.5 uses functions that jQuery 4 removed, which breaks dropdowns, modals and sidebars. `app/templates/base.html` loads its own copies of jQuery and Semantic UI. Only the basic Plotly bundle is loaded (scatter, bar and pie charts).
- Dates are handled as UTC with moment's `utc()`; only "today" is computed in local time. `models/dates.ts` exports its own `Date` and `Month` classes, and importing `Date` shadows the built-in.
- The UI never sets `date_completed`. Analytics use `date_modified` on done tasks as the completion date.
