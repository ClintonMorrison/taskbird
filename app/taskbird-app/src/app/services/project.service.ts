import { Injectable } from '@angular/core';
import { BehaviorSubject, first, map, Observable } from 'rxjs';
import { Project, ProjectMap } from '../models/project';
import _ from 'lodash';
import { utc } from 'moment';
import { ApiService } from '../api.service';
import { ApiResponse } from '../models/api-response';

@Injectable()
export class ProjectService {

  private projectsById: ProjectMap;
  private projects: Project[];
  private projectsSubject: BehaviorSubject<Project[]>;
  private projectsByIdSubject: BehaviorSubject<ProjectMap>;
  // One throttle per project, so quick changes to different projects are all saved
  private throttledSave = _.memoize((id: number) =>
    _.throttle((project: Project) => this.saveProject(project), 1000)
  );

  private fetched: boolean;
  private loadingSubject: BehaviorSubject<boolean>;

  constructor(
    private apiService: ApiService
  ) {
    this.projectsSubject = new BehaviorSubject([]);
    this.projectsByIdSubject = new BehaviorSubject({});

    this.loadingSubject = new BehaviorSubject(true);
  }

  updateProject(project: Project): void {
    this.projectsById[project.id] = project;
    this.throttledSave(project.id)(project);
    this.projectsByIdSubject.next(this.projectsById);
  }

  loadProjects(): void {
    if (this.fetched) {
      return;
    }

    this.fetched = true;
    this.loadingSubject.next(false);

    this.apiService.get('project').pipe(first()).subscribe((response: ApiResponse) => {
      this.projectsById = _.keyBy(response.objects, 'id');
      this.projectsByIdSubject.next(this.projectsById);
    });
  }

  getProjectsById(): Observable<ProjectMap> {
    if (!this.projectsById) {
      this.loadProjects();
    }

    return this.projectsByIdSubject.asObservable();
  }

  getProjects(): Observable<Project[]> {
    return this.getProjectsById().pipe(map(projectsById => {
      return _.chain(projectsById)
        .values()
        .sortBy(project => project.title)
        .value();
    }));
  }

  // TODO: maintain subject for every project
  getProjectById(id: number): Observable<Project> {
    return this.getProjectsById().pipe(map((projectsById) => {
      return projectsById[id];
    }));
  }

  createProject(): Observable<Project> {
    const project = {
      title: 'New Project',
      description: '',
      icon: 'circle',
      color: 'black',
      date_created: utc().format()
    };

    return this.apiService.post('project', project).pipe(map((newProject: Project) => {
      this.projectsById[newProject.id] = newProject;
      this.projectsByIdSubject.next(this.projectsById);
      return newProject;
    }));
  }

  deleteProject(projectId: number) {
    // The API answers 401 to a save sent after the delete, which redirects to the login page
    this.throttledSave(projectId).cancel();
    this.throttledSave.cache.delete(projectId);

    this.apiService.delete('project', projectId).pipe(first()).subscribe(() => {
      delete this.projectsById[projectId];
      this.projectsByIdSubject.next(this.projectsById);
    });
  }

  isLoading() {
    return this.loadingSubject.asObservable();
  }

  private saveProject(project: Project): void {
    this.setStatus(project.id, 'saving');
    this.apiService.put('project', project.id, project).pipe(first()).subscribe({
      next: () => this.setStatus(project.id, 'saved'),
      error: () => this.setStatus(project.id, 'error')
    });
  }

  private setStatus(id: number, status: string): void {
    if (!this.projectsById[id]) {
      return; // deleted while saving
    }

    this.projectsById[id] = { ...this.projectsById[id], status };
    this.projectsByIdSubject.next(this.projectsById);
  }

  private findById(projects, id) {
    return _(projects).chain().filter({ id }).first().value();
  }

}
