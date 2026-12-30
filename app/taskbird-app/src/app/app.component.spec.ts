import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ApiService } from './api.service';
import { AppComponent } from './app.component';
import { AppModule } from './app.module';

describe('AppComponent', () => {
  it('renders the navigation', async () => {
    await TestBed.configureTestingModule({
      imports: [AppModule],
      providers: [{ provide: ApiService, useValue: { get: () => of({ objects: [] }) } }]
    }).compileComponents();

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-nav').textContent).toContain('Calendar');
  });
});
