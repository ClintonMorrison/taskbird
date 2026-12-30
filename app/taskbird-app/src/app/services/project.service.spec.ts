import { Subject, of } from 'rxjs';
import { ApiService } from '../api.service';
import { Project } from '../models/project';
import { ProjectService } from './project.service';

describe('ProjectService', () => {
  let api: any;
  let service: ProjectService;
  let projects: Project[];

  beforeEach(() => {
    api = {
      get: vi.fn(() => of({ objects: [{ id: 1, title: 'Work' }, { id: 2, title: 'Home' }] })),
      put: vi.fn(),
      delete: vi.fn(() => of(null))
    };
    service = new ProjectService(api as ApiService);
    service.getProjects().subscribe(p => projects = p);
  });

  it('sorts projects by title', () => {
    expect(projects.map(p => p.title)).toEqual(['Home', 'Work']);
  });

  it.each([
    ['saved', (response: Subject<any>) => response.next({})],
    ['error', (response: Subject<any>) => response.error(new Error('500'))]
  ])('marks a project as saving, then %s', (status, respond) => {
    const response = new Subject();
    api.put.mockReturnValue(response);

    service.updateProject({ id: 1, title: 'Work 2' } as Project);
    expect(projects[1]).toMatchObject({ title: 'Work 2', status: 'saving' });

    respond(response);
    expect(projects[1]).toMatchObject({ title: 'Work 2', status });
  });

  describe('with several quick changes', () => {
    const savedTitles = () => api.put.mock.calls.map(([, id, data]) => [id, data.title]);

    beforeEach(() => {
      vi.useFakeTimers();
      api.put.mockImplementation(() => of({}));
    });

    afterEach(() => vi.useRealTimers());

    it('saves every project that changed, grouping changes to the same one', () => {
      ['a', 'ab', 'abc'].forEach(title => service.updateProject({ id: 1, title } as Project));
      service.updateProject({ id: 2, title: 'b' } as Project);
      vi.advanceTimersByTime(5000);
      expect(savedTitles()).toEqual([[1, 'a'], [2, 'b'], [1, 'abc']]);
    });

    it('does not save or bring back a project after it is deleted', () => {
      const response = new Subject();
      api.put.mockReturnValue(response);
      service.updateProject({ id: 1, title: 'a' } as Project);
      service.updateProject({ id: 1, title: 'ab' } as Project);
      service.deleteProject(1);
      response.next({});
      vi.advanceTimersByTime(5000);
      expect(savedTitles()).toEqual([[1, 'a']]);
      expect(projects.map(p => p.id)).toEqual([2]);
    });
  });
});
