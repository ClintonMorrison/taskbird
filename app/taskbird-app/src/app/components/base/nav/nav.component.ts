import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';
import { MenuItem } from '../../../models/menu-item';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'app-nav',
  templateUrl: './nav.component.html',
  styleUrls: ['./nav.component.scss']
})
export class NavComponent implements OnInit {

  items = [
    { title: 'Tasks', route: '/tasks', icon: 'check square' },
    { title: 'Calendar', route: '/calendar', icon: 'calendar alternate' },
    { title: 'Projects', route: '/projects', icon: 'folder' },
    { title: 'Analytics', route: '/analytics', icon: 'pie chart' },
  ];

  constructor() { }

  ngOnInit() {
  }

}
