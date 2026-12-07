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
  /** Jam hidup di header: waktu Semarang (Asia/Jakarta), diperbarui tiap detik. */
  protected readonly clock = signal('');
  private clockTimer = 0;
  private readonly clockFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  ngAfterViewInit(): void {
    this.updateClock();
    this.clockTimer = window.setInterval(() => this.updateClock(), 1000);
    this.swarm.init();
  }

  ngOnDestroy(): void {
    window.clearInterval(this.clockTimer);
    this.swarm.destroy();
  }

  private updateClock(): void {
    this.clock.set(this.clockFmt.format(new Date()));
  }
}
