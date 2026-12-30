import { Subject, of } from 'rxjs';
import { ApiService } from '../api.service';
import { Task } from '../models/item';
import { TaskService } from './task.service';

const task = (fields: Partial<Task>) => ({
  id: 1, title: 'Task', description: '', priority: 'Normal', done: false, date_completed: null,
  date_created: '2026-01-01T10:00:00', date_modified: '2026-01-02T10:00:00', date_due: null, project: null, ...fields
}) as Task;

describe('TaskService', () => {
  let api: any;
  let service: TaskService;
  let tasks: Task[];

  beforeEach(() => {
    api = {
      get: vi.fn(() => of({ objects: [task({ id: 1 }), task({ id: 2, done: true, project: { id: 7 } as any })] })),
      put: vi.fn(),
      post: vi.fn(),
      delete: vi.fn(() => of(null))
    };
    service = new TaskService(api as ApiService);
    service.getTasks().subscribe(t => tasks = t);
  });

  it('loads tasks once and shares them', () => {
    service.getTasks().subscribe();
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(tasks.map(t => t.id)).toEqual([1, 2]);
  });

  it('marks a task as saving, then saved', () => {
    const response = new Subject();
    api.put.mockReturnValue(response);

    service.updateTask(task({ id: 1, title: 'New' }));
    expect(api.put).toHaveBeenCalledWith('task', 1, expect.objectContaining({ title: 'New' }));
    expect(tasks[0]).toMatchObject({ title: 'New', status: 'saving' });

    response.next({});
    expect(tasks[0]).toMatchObject({ title: 'New', status: 'saved' });
  });

  it('marks a task as failed when saving fails', () => {
    const response = new Subject();
    api.put.mockReturnValue(response);

    service.updateTask(task({ id: 1, title: 'New' }));
    response.error(new Error('500'));
    expect(tasks[0]).toMatchObject({ title: 'New', status: 'error' });
  });

  it('adds created tasks and removes deleted ones', () => {
    api.post.mockReturnValue(of(task({ id: 3 })));
    service.createTask({}).subscribe();
    expect(tasks.map(t => t.id)).toEqual([1, 2, 3]);

    service.deleteTask(1);
    expect(tasks.map(t => t.id)).toEqual([2, 3]);
  });

  it('counts tasks by project', () => {
    let counts;
    service.getTaskCountsByProject().subscribe(c => counts = c);
    expect(counts).toEqual({ 7: { totalTaskCount: 1, completedTaskCount: 1 } });
  });
});
