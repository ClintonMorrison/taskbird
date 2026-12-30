import { ChangeDetectionStrategy, Component } from '@angular/core';
import { first } from 'rxjs';
import { TaskService } from './services/task.service';
import { ProjectService } from './services/project.service';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss']
})
export class AppComponent {
  title = 'TaskBird';

  constructor(
    private taskService: TaskService,
    private projectService: ProjectService
  ) {
    taskService.getTasks().pipe(first()).subscribe();
    projectService.getProjects().pipe(first()).subscribe();
  }
}
