import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { SwarmService } from './swarm.service';

/**
 * Smoke test untuk App. SwarmService diganti stub supaya TestBed tidak
 * menjalankan engine swarm sungguhan (canvas, gerbang, timer, rAF)
 * di dalam test runner.
 */
describe('App', () => {
  const swarmStub = { init: () => {}, destroy: () => {} };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: SwarmService, useValue: swarmStub }],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the hero title', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.hero-title')?.textContent).toContain(
      'IT Inventory Staff building web systems for a garment factory.'
    );
  });

  it('should render the nav', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const links = Array.from(compiled.querySelectorAll('.nav nav a')).map((a) =>
      a.textContent?.trim()
    );
    expect(links).toEqual(['Now', 'Work', 'Services', 'Experience', 'Notes', 'Contact']);
  });
});