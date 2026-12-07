import { Injectable, signal } from '@angular/core';

/** Mode terang/gelap. Pilihan disimpan di localStorage per browser. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  readonly theme = signal<'light' | 'dark'>(this.initial());

  constructor() {
    this.apply();
  }

  toggle(): void {
    this.theme.set(this.theme() === 'dark' ? 'light' : 'dark');
    this.apply();
  }

  private initial(): 'light' | 'dark' {
    try {
      const saved = localStorage.getItem('porto-theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      /* abaikan */
    }
    return 'dark'; // kunjungan pertama: gelap (#0a0a0a)
  }

  private apply(): void {
    document.documentElement.dataset['theme'] = this.theme();
    try {
      localStorage.setItem('porto-theme', this.theme());
    } catch {
      /* abaikan */
    }
  }
}