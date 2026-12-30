import { ChangeDetectionStrategy, Component, OnInit } from '@angular/core';

@Component({
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'taskbird-filtering-controls',
  templateUrl: './filtering-controls.component.html',
  styleUrls: ['./filtering-controls.component.scss']
})
export class FilteringControlsComponent implements OnInit {

  constructor() { }

  ngOnInit() {
  }

}
