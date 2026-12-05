import { Component, AfterViewInit, OnDestroy, inject, signal } from '@angular/core';
import { SwarmService } from './swarm.service';

@Component({
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App implements AfterViewInit, OnDestroy {
  private swarm = inject(SwarmService);

  protected readonly title = signal('porto-rezi');
  protected readonly year = new Date().getFullYear();

  ngAfterViewInit(): void {
    this.swarm.init();
  }

  ngOnDestroy(): void {
    this.swarm.destroy();
  }
}
