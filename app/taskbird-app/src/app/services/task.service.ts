import { Injectable } from '@angular/core';
import { Task, TaskMap, StringTaskMap } from '../models/item';
import { BehaviorSubject, first, map, Observable } from 'rxjs';
import _ from 'lodash';
import { utc } from 'moment';

import { ApiService } from '../api.service';
import { ApiResponse } from '../models/api-response';

interface TaskSubjectMap {
  [key: number]: BehaviorSubject<Task>;
}

@Injectable()
export class TaskService {
  private tasksByIdSubject: BehaviorSubject<TaskMap>;
  private taskSubjectById: TaskSubjectMap;

  private tasksById: TaskMap = null;

  private fetched: boolean;
  private loadingSubject: BehaviorSubject<boolean>;

  // One throttle per task, so quick changes to different tasks are all saved
  private throttledSave = _.memoize((id: number) =>
    _.throttle((task: Task) => this.saveTask(task), 2000)
  );

  constructor(
    private apiService: ApiService 
  ) {
    this.tasksByIdSubject = new BehaviorSubject({});
    this.taskSubjectById = {};
    this.loadingSubject = new BehaviorSubject(true);
  }

  loadTasks(): void {
    if (this.fetched) {
      return;
    }

    this.fetched = true;

    this.apiService.get('task').pipe(first()).subscribe((response: ApiResponse) => {
      this.tasksById = TaskService.mapResponse(response);
      this.tasksByIdSubject.next(this.tasksById);
      this.loadingSubject.next(false);
    });
  }

  getTasksById(): Observable<TaskMap> {
    if (!this.tasksById) {
      this.loadTasks();
    }

    return this.tasksByIdSubject.asObservable();
  }

  getTaskById(id: string): Observable<Task> {
    if (!this.taskSubjectById[id]) {
      this.taskSubjectById[id] = new BehaviorSubject(null);

      this.getTasksById().subscribe((tasksById: TaskMap) => {
        this.taskSubjectById[id].next(tasksById[id]);
      });
    }

    return this.taskSubjectById[id].asObservable();
  }

  getTaskIds(): Observable<string[]> {
    return this.getTasksById().pipe(map((tasksById) => {
      return _.keys(tasksById);
    }));
  }

  getTasks(): Observable<Task[]> {
    return this.getTasksById()
      .pipe(map(tasksById => _.values(tasksById)));
  }

  groupTasksByDayDue(): Observable<StringTaskMap> {
    return this.groupTasksByCallback(
      (task: Task) => (task.date_due ? this.formatDate(task.date_due) : null)
    );
  }

  groupTasksByDayCreated(): Observable<StringTaskMap> {
    return this.groupTasksByCallback(
      (task: Task) => (this.formatDate(task.date_created))
    );
  }

  groupTasksByDayCompleted(): Observable<StringTaskMap> {
    return this.groupTasksByCallback(
      (task: Task) => (task.done && this.formatDate(task.date_modified))
    );
  }

  groupTasksByProjectTitle(): Observable<StringTaskMap> {
    return this.groupTasksByCallback(
      (task: Task) => (task.project && task.project.title)
    );
  }

  groupTasksByProject(): Observable<StringTaskMap> {
    return this.groupTasksByCallback(
      (task: Task) => (task.project && task.project.id)
    );
  }

  groupTasksByCallback(callback: Function): Observable<StringTaskMap> {
    return this.getTasks().pipe(map((tasks: Task[]) => {
      return this.groupByCallback(tasks, callback);
    }));
  }

  getTaskCountsByProject(): Observable<any> {
    return this.groupTasksByProject().pipe(map((tasksByProject: any) => {
      const counts = {};

      for (const id in tasksByProject) {
        const tasks = tasksByProject[id];
        const totalTaskCount = tasks.length;
        const completedTaskCount = _.filter(tasks, (task: Task) => task.done).length;
        
        counts[id] = { totalTaskCount, completedTaskCount };
      }
      return counts;
    }));
  }

  updateTask(task: Task) {
    this.tasksById[task.id] = task;
    this.throttledSave(task.id)(task);
    this.tasksByIdSubject.next(this.tasksById);
  }

  createTask(taskFields: object): Observable<Task> {
    const task: any = {
      title: "",
      date_completed: null,
      date_created: null,
      date_due: null,
      date_modified: null,
      description: "",
      done: false,
      priority: "Normal",
      project: null,
      ...taskFields
    };

    return this.apiService.post('task', task).pipe(map((newTask: Task) => {
      this.tasksById[newTask.id] = newTask;
      this.tasksByIdSubject.next(this.tasksById);
      return newTask;
    }));

  }

  deleteTask(taskId: number) {
    // The API answers 401 to a save sent after the delete, which redirects to the login page
    this.throttledSave(taskId).cancel();
    this.throttledSave.cache.delete(taskId);

    this.apiService.delete('task', taskId).pipe(first()).subscribe((response) => {
      delete this.tasksById[taskId];
      this.tasksByIdSubject.next(this.tasksById);
    });
  }

  isLoading() {
    return this.loadingSubject.asObservable();
  }

  private saveTask(task: Task): void {
    this.setStatus(task.id, 'saving');
    this.apiService.put('task', task.id, task).pipe(first()).subscribe({
      next: () => this.setStatus(task.id, 'saved'),
      error: () => this.setStatus(task.id, 'error')
    });
  }

  private setStatus(id: number, status: string): void {
    if (!this.tasksById[id]) {
      return; // deleted while saving
    }

    this.tasksById[id] = { ...this.tasksById[id], status };
    this.tasksByIdSubject.next(this.tasksById);
  }

  private groupByCallback(tasks: Task[], callback: Function): StringTaskMap {
    const result = {};

    for (const task of tasks) {
      const key = callback(task);
      if (key) {
        if (!result[key]) {
          result[key] = [];
        }

        result[key].push(task);
      }
    }

    return result;
  }

  private formatDate(date: string): string {
    if (date) {
      return utc(date).format('YYYY-MM-DD');
    }

    return null;
  }

  static mapResponse(response: ApiResponse): TaskMap {
    const tasks = response.objects;
    return _.keyBy(tasks, 'id');
  }

}
