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
      put: vi.fn()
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
});
