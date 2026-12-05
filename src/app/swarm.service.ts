import { Injectable, inject } from '@angular/core';
import gsap from 'gsap';
import { ThemeService } from './theme.service';

/**
 * Mesin Swarm v3:
 * - Gerbang masuk (entry gate): pengunjung memilih masuk dengan suara atau senyap,
 *   seperti sharjeelafzaal.com. Klik pada gerbang sekaligus membuka kunci audio browser.
 * - Semua animasi TEKS adalah animasi mengetik (per karakter, markup dipertahankan),
 *   bukan geser/fade dari bawah/atas. Gambar tetap disapu, vektor tetap digambar,
 *   angka tetap menghitung naik.
 * - Kotak seleksi putus-putus + badge ukuran, caret ketik, riak klik,
 *   flocking saat idle, suara sintetis Web Audio.
 * Elemen ditandai data-build: type | box | card | image | vector | count.
 */

type BuildType = 'type' | 'box' | 'card' | 'image' | 'vector' | 'count';

interface Cursor {
  x: number;
  y: number;
  tx: number;
  ty: number;
  name: string;
  color: string;
  busy: boolean;
  wobble: number;
  idleAt: number;
  caret: boolean;
}

interface BuildJob {
  el: HTMLElement;
  type: BuildType;
}

interface ActiveBuild {
  el: HTMLElement;
  cursor: Cursor;
  progress: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

const CURSOR_DEFS = [
  { name: 'Rezi', color: '#111111' },
  { name: 'Redo', color: '#3a3a3a' },
  { name: 'Dev', color: '#5c5c5c' },
  { name: 'AI', color: '#7a7a7a' },
  { name: 'Design', color: '#222222' },
  { name: 'Build', color: '#4d4d4d' },
  { name: 'QA', color: '#666666' },
  { name: 'Ship', color: '#2e2e2e' },
  { name: 'UX', color: '#8a8a8a' },
  { name: 'Ops', color: '#454545' },
];

/** Suara sintetis kecil-kecilan, tanpa file audio. */
class SoundEngine {
  enabled = true;
  private ctx: AudioContext | null = null;
  private lastTick = 0;

  toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) this.ensure();
    return this.enabled;
  }

  /** Dipanggil dari klik gerbang masuk agar suara boleh mulai. */
  unlock(): void {
    if (this.enabled) this.ensure();
  }

  private ensure(): void {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
  }

  private blip(freq: number, dur: number, type: OscillatorType, gainVal: number): void {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  private noise(dur: number, filterType: BiquadFilterType, f0: number, f1: number, gainVal: number): void {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(f0, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start(t);
  }

  tick(): void {
    const now = performance.now();
    if (now - this.lastTick < 45) return;
    this.lastTick = now;
    this.blip(1200 + Math.random() * 600, 0.03, 'square', 0.018);
  }

  click(): void {
    this.blip(620, 0.05, 'triangle', 0.045);
    this.noise(0.04, 'highpass', 2000, 3000, 0.02);
  }

  scratch(dur = 0.7): void {
    this.noise(dur, 'bandpass', 2400, 1600, 0.03);
  }

  sweep(): void {
    this.noise(0.6, 'lowpass', 400, 2600, 0.035);
  }

  chime(): void {
    this.blip(880, 0.18, 'sine', 0.04);
    setTimeout(() => this.blip(1318, 0.24, 'sine', 0.035), 90);
  }
}

@Injectable({ providedIn: 'root' })
export class SwarmService {
  private themeService = inject(ThemeService);
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private cursors: Cursor[] = [];
  private queue: BuildJob[] = [];
  private active: ActiveBuild[] = [];
  private ripples: Ripple[] = [];
  private observer: IntersectionObserver | null = null;
  private raf = 0;
  private running = false;
  private finished = false;
  private allBuilt = false;
  private lastInspect = 0;
  private gate: HTMLDivElement | null = null;
  private bar: HTMLDivElement | null = null;
  private menuEl: HTMLDivElement | null = null;
  private progressEl: HTMLElement | null = null;
  private totalTargets = 0;
  private swarmOn = true;
  private sound = new SoundEngine();
  private speedScale = 1;
  private mouse = { x: -9999, y: -9999 };

  init(): void {
    if (typeof window === 'undefined') return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return; // konten tampil normal: tanpa gerbang, tanpa swarm

    this.canvas = document.getElementById('swarm-canvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;

    this.resize();
    window.addEventListener('resize', this.resize);
    window.addEventListener('mousemove', this.onMouse, { passive: true });

    const isMobile = window.innerWidth < 640;
    this.speedScale = isMobile ? 0.7 : 1;
    const count = isMobile ? 4 : CURSOR_DEFS.length;
    this.cursors = CURSOR_DEFS.slice(0, count).map((d, i) => ({
      x: window.innerWidth / 2 + (i - count / 2) * 34,
      y: window.innerHeight / 2 + (i % 3) * 18,
      tx: window.innerWidth / 2,
      ty: window.innerHeight / 2,
      name: d.name,
      color: d.color,
      busy: false,
      wobble: Math.random() * Math.PI * 2,
      idleAt: performance.now() + 800 + i * 350,
      caret: false,
    }));

    // Halaman disembunyikan di balik gerbang sampai pengunjung memilih.
    document.body.classList.add('swarm-armed', 'swarm-gated');
    this.createGate();
  }

  destroy(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.gateRaf);
    this.observer?.disconnect();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('mousemove', this.onMouse);
    window.removeEventListener('keydown', this.onKey);
    this.gate?.remove();
    this.bar?.remove();
    this.menuEl?.remove();
  }

  skip(): void {
    this.revealAll();
    document.body.classList.remove('swarm-armed', 'swarm-gated');
    this.gate?.remove();
    this.bar?.remove();
    this.menuEl?.remove();
    this.ctx?.clearRect(0, 0, this.canvas?.width ?? 0, this.canvas?.height ?? 0);
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Tampilkan semua elemen seketika (dipakai Skip dan Swarm off). */
  private revealAll(): void {
    this.finished = true;
    this.allBuilt = true;
    this.queue = [];
    this.active = [];
    document.querySelectorAll<HTMLElement>('[data-build]').forEach((el) => {
      gsap.killTweensOf(el);
      el.classList.add('built');
      el.style.opacity = '1';
      el.style.clipPath = '';
      el.querySelectorAll<SVGGeometryElement>('path, rect, circle, line, polyline').forEach((s) => {
        s.style.strokeDasharray = '';
        s.style.strokeDashoffset = '';
      });
      const counter = el.querySelector<HTMLElement>('[data-count]');
      if (counter) counter.textContent = counter.dataset['count'] ?? counter.textContent;
    });
    this.updateProgress();
    this.hideProgress();
  }

  private updateProgress(): void {
    if (!this.progressEl || !this.totalTargets) return;
    const built = document.querySelectorAll('[data-build].built').length;
    const pct = Math.round((built / this.totalTargets) * 100);
    this.progressEl.textContent = `Building ${pct}%`;
  }

  /** Di 100% hanya label Building yang hilang; tombol lain tetap ada. */
  private hideProgress(): void {
    if (this.progressEl) this.progressEl.style.display = 'none';
    const sep = this.bar?.querySelector<HTMLElement>('.bar-sep');
    if (sep) sep.style.display = 'none';
  }

  // ---------- gerbang masuk (ala sharjeelafzaal.com) ----------

  private gateRaf = 0;
  private gateStart = 0;

  private createGate(): void {
    this.gate = document.createElement('div');
    this.gate.id = 'swarm-gate';
    this.gate.innerHTML = `
      <div class="gate-top">
        <span>Rezi Palifta Nadaredo</span>
        <span>IT Inventory Staff</span>
      </div>
      <div class="gate-main">
        <div class="gate-count" aria-hidden="true">0</div>
        <h1 class="gate-heading"></h1>
        <div class="gate-actions">
          <button type="button" class="gate-btn gate-btn-primary" data-gate="sound" disabled>Enter with sound ↗</button>
          <button type="button" class="gate-btn gate-btn-link" data-gate="silent" disabled>Enter without sound</button>
        </div>
      </div>
      <p class="gate-note">The sound is made in your browser and can be switched off from the corner at any time.</p>`;
    this.gate.querySelector('[data-gate="sound"]')?.addEventListener('click', () => this.enter(true));
    this.gate.querySelector('[data-gate="silent"]')?.addEventListener('click', () => this.enter(false));
    document.body.appendChild(this.gate);

    // Kanvas diangkat ke atas gerbang untuk menggambar ring kursor yang mengorbit.
    if (this.canvas) this.canvas.style.zIndex = '110';
    this.gateStart = performance.now();
    this.gateLoop();
    this.runGateCounter();
  }

  /** Ring kursor putih mengorbit pelan di kiri atas, seperti layar awal Sharjeel. */
  private gateLoop = (): void => {
    if (!this.gate || !this.ctx) return;
    const ctx = this.ctx;
    const t = (performance.now() - this.gateStart) / 1000;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const small = window.innerWidth < 640;
    const cx = small ? 92 : 150;
    const cy = small ? 168 : 205;
    const radius = (small ? 58 : 78) + Math.sin(t * 0.8) * 4;
    const n = 12;
    const tags: Record<number, string> = { 0: 'Rezi', 4: 'Redo', 8: 'Build' };

    for (let i = 0; i < n; i++) {
      const angle = t * 0.45 + (i * Math.PI * 2) / n;
      const x = cx + Math.cos(angle) * radius;
      const y = cy + Math.sin(angle) * radius;
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 16);
      ctx.lineTo(4.5, 12.5);
      ctx.lineTo(7, 18);
      ctx.lineTo(9.5, 17);
      ctx.lineTo(7, 11.5);
      ctx.lineTo(12, 11.5);
      ctx.closePath();
      ctx.fillStyle = '#f5f5f2';
      ctx.fill();
      ctx.strokeStyle = '#0a0a0a';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      const tag = tags[i];
      if (tag) {
        ctx.font = '10px "Geist Mono", monospace';
        const w = ctx.measureText(tag).width + 12;
        ctx.beginPath();
        ctx.roundRect(10, 14, w, 16, 8);
        ctx.fillStyle = '#f5f5f2';
        ctx.fill();
        ctx.fillStyle = '#0a0a0a';
        ctx.fillText(tag, 16, 25.5);
      }
      ctx.restore();
    }

    this.gateRaf = requestAnimationFrame(this.gateLoop);
  };

  /** Angka raksasa menghitung 0 → 100, lalu judul diketik dan tombol aktif. */
  private runGateCounter(): void {
    const countEl = this.gate?.querySelector<HTMLElement>('.gate-count');
    const headingEl = this.gate?.querySelector<HTMLElement>('.gate-heading');
    const actionsEl = this.gate?.querySelector<HTMLElement>('.gate-actions');
    if (!countEl || !headingEl || !actionsEl) return;

    const dur = 1700;
    const start = performance.now();
    const step = (): void => {
      if (!this.gate) return;
      const p = Math.min((performance.now() - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      countEl.textContent = `${Math.round(eased * 100)}`;
      if (p < 1) {
        requestAnimationFrame(step);
        return;
      }
      // 100 tercapai: ketik judul, lalu tampilkan tombol
      const full = 'The swarm is ready to build this page';
      let i = 0;
      const typer = setInterval(() => {
        i++;
        headingEl.textContent = full.slice(0, i);
        if (i >= full.length) {
          clearInterval(typer);
          actionsEl.classList.add('ready');
          actionsEl.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = false));
        }
      }, 16);
    };
    requestAnimationFrame(step);
  }

  private enter(withSound: boolean): void {
    this.sound.enabled = withSound;
    if (withSound) {
      this.sound.unlock(); // klik gerbang = izin audio dari browser
      this.sound.chime();
    }
    cancelAnimationFrame(this.gateRaf);
    if (this.canvas) this.canvas.style.zIndex = '';
    this.ctx?.clearRect(0, 0, window.innerWidth, window.innerHeight);
    this.gate?.remove();
    this.gate = null;
    document.body.classList.remove('swarm-gated');
    this.createControlBar();
    this.startBuild();
  }

  private startBuild(): void {
    const targets = Array.from(document.querySelectorAll<HTMLElement>('[data-build]'));
    this.totalTargets = targets.length;
    this.updateProgress();
    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const el = entry.target as HTMLElement;
            this.observer?.unobserve(el);
            this.queue.push({ el, type: (el.dataset['build'] as BuildType) || 'box' });
            this.pump();
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -4% 0px' }
    );
    targets.forEach((el) => this.observer?.observe(el));

    this.running = true;
    this.loop();
  }

  // ---------- internal ----------

  private onMouse = (e: MouseEvent): void => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
  };

  private get dark(): boolean {
    return this.themeService.theme() === 'dark';
  }

  /** Warna kursor menyesuaikan tema: abu gelap di mode terang, abu terang di mode gelap. */
  private cursorColor(c: Cursor): string {
    if (!this.dark) return c.color;
    const darkMap: Record<string, string> = {
      '#111111': '#f5f5f2', '#3a3a3a': '#dcdcd6', '#5c5c5c': '#c2c2bb',
      '#7a7a7a': '#a8a8a1', '#222222': '#ecece7', '#4d4d4d': '#cfcfc9',
      '#666666': '#b5b5ae', '#2e2e2e': '#e2e2dc', '#8a8a8a': '#9c9c95', '#454545': '#d4d4ce',
    };
    return darkMap[c.color] ?? c.color;
  }

  /** Warna kontras untuk garis tepi/teks di atas warna kursor. */
  private get contrast(): string {
    return this.dark ? '#0a0a0a' : '#ffffff';
  }

  private resize = (): void => {
    if (!this.canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  private createControlBar(): void {
    this.bar = document.createElement('div');
    this.bar.id = 'swarm-bar';
    this.bar.innerHTML = `
      <span class="bar-progress">Building 0%</span>
      <span class="bar-sep" aria-hidden="true"></span>
      <button type="button" data-bar="menu">Menu <kbd>Ctrl K</kbd></button>
      <button type="button" data-bar="skip">Skip</button>
      <button type="button" data-bar="sound">${this.sound.enabled ? 'Sound on' : 'Sound off'}</button>
      <button type="button" data-bar="swarm">Swarm on</button>
      <button type="button" data-bar="theme">Theme</button>`;
    document.body.appendChild(this.bar);
    this.progressEl = this.bar.querySelector<HTMLElement>('.bar-progress');

    this.bar.querySelector('[data-bar="menu"]')?.addEventListener('click', () => this.toggleMenu());
    this.bar.querySelector('[data-bar="skip"]')?.addEventListener('click', () => this.skip());
    this.bar.querySelector('[data-bar="sound"]')?.addEventListener('click', (e) => {
      const on = this.sound.toggle();
      (e.currentTarget as HTMLButtonElement).textContent = on ? 'Sound on' : 'Sound off';
      if (on) this.sound.chime();
    });
    this.bar.querySelector('[data-bar="swarm"]')?.addEventListener('click', (e) => {
      this.toggleSwarm();
      (e.currentTarget as HTMLButtonElement).textContent = this.swarmOn ? 'Swarm on' : 'Swarm off';
    });
    this.bar.querySelector('[data-bar="theme"]')?.addEventListener('click', () => this.themeService.toggle());

    this.createMenu();
    window.addEventListener('keydown', this.onKey);
  }

  private toggleSwarm(): void {
    this.swarmOn = !this.swarmOn;
    if (!this.swarmOn) {
      this.revealAll();
      this.running = false;
      cancelAnimationFrame(this.raf);
      if (this.canvas) this.canvas.style.display = 'none';
    } else {
      if (this.canvas) this.canvas.style.display = '';
      this.running = true;
      this.loop();
    }
  }

  // ---------- menu Ctrl+K ----------

  private onKey = (e: KeyboardEvent): void => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      this.toggleMenu();
    } else if (e.key === 'Escape') {
      this.closeMenu();
    }
  };

  private createMenu(): void {
    const sections: Array<[string, string]> = [
      ['Now', '#sekarang'],
      ['System map', '#peta'],
      ['What I do', '#layanan'],
      ['Selected work', '#kerja'],
      ['By the numbers', '#angka'],
      ['GaraZee', '#garazee'],
      ['Experience', '#pengalaman'],
      ['How I work', '#cara-kerja'],
      ['About', '#tentang'],
      ['Notes & recommendations', '#catatan'],
      ['Contact', '#kontak'],
    ];
    this.menuEl = document.createElement('div');
    this.menuEl.id = 'swarm-menu';
    this.menuEl.hidden = true;
    this.menuEl.innerHTML = `
      <div class="menu-box" role="dialog" aria-label="Jump to section">
        <input type="text" class="menu-input" placeholder="Jump to section…" autocomplete="off" />
        <ul class="menu-list">
          ${sections.map(([label, href]) => `<li data-href="${href}">${label}</li>`).join('')}
        </ul>
      </div>`;
    document.body.appendChild(this.menuEl);

    const input = this.menuEl.querySelector<HTMLInputElement>('.menu-input');
    const items = Array.from(this.menuEl.querySelectorAll<HTMLElement>('.menu-list li'));
    let activeIdx = 0;

    const visibleItems = (): HTMLElement[] => items.filter((li) => li.style.display !== 'none');
    const setActive = (idx: number): void => {
      const vis = visibleItems();
      activeIdx = Math.max(0, Math.min(idx, vis.length - 1));
      items.forEach((li) => li.classList.remove('active'));
      vis[activeIdx]?.classList.add('active');
    };
    const go = (li: HTMLElement | undefined): void => {
      if (!li) return;
      const href = li.dataset['href'];
      this.closeMenu();
      if (href) {
        document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
        history.replaceState(null, '', href);
      }
    };

    input?.addEventListener('input', () => {
      const q = input.value.toLowerCase();
      items.forEach((li) => {
        li.style.display = li.textContent?.toLowerCase().includes(q) ? '' : 'none';
      });
      setActive(0);
    });
    input?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(activeIdx + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(activeIdx - 1); }
      else if (e.key === 'Enter') { go(visibleItems()[activeIdx]); }
    });
    items.forEach((li) => li.addEventListener('click', () => go(li)));
    this.menuEl.addEventListener('click', (e) => {
      if (e.target === this.menuEl) this.closeMenu();
    });
    setActive(0);
  }

  private toggleMenu(): void {
    if (!this.menuEl) return;
    if (this.menuEl.hidden) {
      this.menuEl.hidden = false;
      const input = this.menuEl.querySelector<HTMLInputElement>('.menu-input');
      if (input) { input.value = ''; input.dispatchEvent(new Event('input')); input.focus(); }
    } else {
      this.closeMenu();
    }
  }

  private closeMenu(): void {
    if (this.menuEl) this.menuEl.hidden = true;
  }

  private pump(): void {
    if (this.finished) return;
    for (const cursor of this.cursors) {
      if (cursor.busy) continue;
      const job = this.queue.shift();
      if (!job) return;
      cursor.busy = true;
      cursor.caret = false;
      const activeBuild: ActiveBuild = { el: job.el, cursor, progress: 0 };
      this.active.push(activeBuild);
      void this.build(job, cursor, activeBuild).then(() => {
        cursor.busy = false;
        cursor.caret = false;
        cursor.idleAt = performance.now() + 600 + Math.random() * 1400;
        this.active = this.active.filter((a) => a !== activeBuild);
        this.ripples.push({ x: cursor.x, y: cursor.y, r: 2, alpha: 0.5 });
        this.sound.click();
        this.updateProgress();
        this.pump();
        this.checkDone();
      });
    }
  }

  private checkDone(): void {
    if (this.allBuilt || this.finished) return;
    const remaining = document.querySelectorAll('[data-build]:not(.built)').length;
    if (remaining === 0) {
      this.allBuilt = true;
      this.sound.chime();
      this.hideProgress(); // hanya label Building yang hilang; tombol lain tetap
      // Kursor TIDAK dimatikan: mereka tetap hidup — flocking mengelilingi
      // halaman dan sesekali "memeriksa" elemen (lihat inspectRandom di loop).
    }
  }

  /** Kursor idle sesekali terbang ke elemen acak dan menampilkannya seolah diperiksa. */
  private inspectRandom(): void {
    const cursor = this.cursors.find((c) => !c.busy);
    if (!cursor) return;
    const built = Array.from(document.querySelectorAll<HTMLElement>('[data-build].built')).filter((el) => {
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight && r.width > 40;
    });
    if (!built.length) return;
    const el = built[Math.floor(Math.random() * built.length)];
    const rect = el.getBoundingClientRect();
    cursor.busy = true;
    cursor.tx = rect.left + 6;
    cursor.ty = rect.top + 6;
    const insp: ActiveBuild = { el, cursor, progress: 1 };
    this.active.push(insp);
    setTimeout(() => {
      this.active = this.active.filter((a) => a !== insp);
      cursor.busy = false;
      cursor.idleAt = performance.now() + 800 + Math.random() * 1500;
    }, 1600);
  }

  private async build(job: BuildJob, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const { el, type } = job;
    const rect = el.getBoundingClientRect();
    cursor.tx = rect.left + 6;
    cursor.ty = rect.top + 6;
    await this.waitCursor(cursor);
    this.sound.click();

    switch (type) {
      case 'type':
        await this.typeText(el, cursor, activeBuild);
        break;
      case 'card':
        await this.buildCard(el, cursor, activeBuild);
        break;
      case 'image':
        await this.buildImage(el, cursor, activeBuild);
        break;
      case 'vector':
        await this.buildVector(el, cursor, activeBuild);
        break;
      case 'count':
        await this.buildCount(el, cursor, activeBuild);
        break;
      default:
        await this.buildBox(el, cursor, activeBuild);
    }
    activeBuild.progress = 1;
    el.classList.add('built');
  }

  private waitCursor(cursor: Cursor): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        const dx = cursor.tx - cursor.x;
        const dy = cursor.ty - cursor.y;
        if (Math.hypot(dx, dy) < 10 || this.finished) resolve();
        else requestAnimationFrame(check);
      };
      check();
    });
  }

  /** Fade murni tanpa gerakan vertikal — hanya untuk konten non-teks. */
  private fadeIn(el: HTMLElement, dur = 0.4): Promise<void> {
    return new Promise((resolve) => {
      gsap.fromTo(
        el,
        { opacity: 0 },
        { opacity: 1, duration: dur * this.speedScale, ease: 'power2.out', onComplete: () => resolve() }
      );
    });
  }

  // ---------- mengetik (semua teks) ----------

  private collectTextNodes(root: Node): Text[] {
    const out: Text[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) =>
        n.textContent && n.textContent.trim().length
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT,
    });
    let n: Node | null;
    while ((n = walker.nextNode())) out.push(n as Text);
    return out;
  }

  /** Ketik seluruh teks di dalam elemen per karakter, markup dipertahankan. */
  private async typeText(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const nodes = this.collectTextNodes(el);
    const originals = nodes.map((n) => n.textContent ?? '');
    const total = originals.reduce((a, s) => a + s.length, 0);
    el.style.opacity = '1';
    if (!total) return;

    nodes.forEach((n) => (n.textContent = ''));
    cursor.caret = true;
    const perChar = Math.max(3, Math.min(24, 1800 / total)) * this.speedScale;
    let done = 0;

    for (let i = 0; i < nodes.length; i++) {
      const full = originals[i];
      for (let j = 1; j <= full.length; j++) {
        if (this.finished) break;
        nodes[i].textContent = full.slice(0, j);
        done++;
        activeBuild.progress = done / total;
        const rect = el.getBoundingClientRect();
        cursor.tx = rect.left + (rect.width * done) / total;
        cursor.ty = rect.top + rect.height / 2;
        if (done % 2 === 0) this.sound.tick();
        await new Promise((r) => setTimeout(r, perChar));
      }
      nodes[i].textContent = full;
      if (this.finished) {
        // pulihkan sisa node yang belum terketik
        for (let k = i + 1; k < nodes.length; k++) nodes[k].textContent = originals[k];
        break;
      }
    }
    cursor.caret = false;
  }

  /** Ketik label teks SVG per karakter. */
  private async typeSvgLabels(root: HTMLElement, cursor: Cursor): Promise<void> {
    const labels = Array.from(root.querySelectorAll<SVGTextElement>('text'));
    for (const label of labels) {
      const full = label.textContent ?? '';
      if (!full) continue;
      label.textContent = '';
      const rect = label.getBoundingClientRect();
      cursor.tx = rect.left + rect.width / 2;
      cursor.ty = rect.top + rect.height / 2;
      for (let j = 1; j <= full.length; j++) {
        if (this.finished) break;
        label.textContent = full.slice(0, j);
        if (j % 2 === 0) this.sound.tick();
        await new Promise((r) => setTimeout(r, 14 * this.speedScale));
      }
      label.textContent = full;
    }
  }

  // ---------- jenis build ----------

  /** Kursor mengelilingi kotak elemen sambil progress seleksi naik. */
  private async traceBox(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const rect = el.getBoundingClientRect();
    const corners: Array<[number, number]> = [
      [rect.right - 6, rect.top + 6],
      [rect.right - 6, rect.bottom - 6],
      [rect.left + 6, rect.bottom - 6],
    ];
    for (let i = 0; i < corners.length; i++) {
      cursor.tx = corners[i][0];
      cursor.ty = corners[i][1];
      await this.waitCursor(cursor);
      activeBuild.progress = (i + 1) / (corners.length + 1);
    }
  }

  private async buildBox(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    await this.traceBox(el, cursor, activeBuild);
    await this.typeText(el, cursor, activeBuild);
  }

  private async buildCard(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    this.sound.scratch(0.9);
    await this.drawSvg(el, cursor, activeBuild);
    await this.traceBox(el, cursor, activeBuild);
    await this.typeText(el, cursor, activeBuild);
  }

  private async buildVector(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    el.style.opacity = '1';
    this.sound.scratch(1.1);
    await this.drawSvg(el, cursor, activeBuild);
    await this.typeSvgLabels(el, cursor);
  }

  private drawSvg(root: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const shapes = Array.from(
      root.querySelectorAll<SVGGeometryElement>('path, rect, circle, line, polyline')
    );
    if (!shapes.length) return Promise.resolve();
    root.style.opacity = '1';
    shapes.forEach((s) => {
      try {
        const len = s.getTotalLength();
        s.style.strokeDasharray = `${len}`;
        s.style.strokeDashoffset = `${len}`;
      } catch {
        /* abaikan */
      }
    });
    const state = { p: 0 };
    return new Promise((resolve) => {
      gsap.to(shapes, {
        strokeDashoffset: 0,
        duration: 1.0 * this.speedScale,
        ease: 'power2.inOut',
        stagger: 0.07,
        onUpdate: () => {
          state.p += 0.02;
          activeBuild.progress = Math.min(state.p, 1);
          const rect = root.getBoundingClientRect();
          cursor.tx = rect.left + rect.width * (0.25 + 0.5 * activeBuild.progress);
          cursor.ty = rect.top + rect.height * (0.3 + 0.4 * Math.sin(activeBuild.progress * Math.PI));
        },
        onComplete: () => resolve(),
      });
    });
  }

  private async buildImage(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    el.style.opacity = '1';
    this.sound.sweep();
    const rect = el.getBoundingClientRect();
    const state = { p: 0 };
    cursor.ty = rect.top + rect.height / 2;
    await new Promise<void>((resolve) => {
      gsap.to(state, {
        p: 100,
        duration: 1.0 * this.speedScale,
        ease: 'power2.inOut',
        onUpdate: () => {
          el.style.clipPath = `inset(0 ${100 - state.p}% 0 0)`;
          cursor.tx = rect.left + (rect.width * state.p) / 100;
          activeBuild.progress = state.p / 100;
        },
        onComplete: () => resolve(),
      });
    });
    el.style.clipPath = '';
  }

  private async buildCount(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const counter = el.querySelector<HTMLElement>('[data-count]');
    const label = el.querySelector<HTMLElement>('.number-label');
    el.style.opacity = '1';
    if (counter) {
      const target = Number(counter.dataset['count'] ?? '0');
      const state = { v: 0 };
      counter.textContent = '0';
      await new Promise<void>((resolve) => {
        gsap.to(state, {
          v: target,
          duration: 1.2 * this.speedScale,
          ease: 'power3.out',
          onUpdate: () => {
            counter.textContent = `${Math.round(state.v)}`;
            activeBuild.progress = target ? state.v / target : 1;
            this.sound.tick();
          },
          onComplete: () => resolve(),
        });
      });
      counter.textContent = `${target}`;
    }
    if (label) await this.typeText(label, cursor, activeBuild);
  }

  // ---------- render ----------

  private loop = (): void => {
    if (!this.running || !this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const now = performance.now();
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // setelah semua terbangun: jadwalkan pemeriksaan elemen acak oleh kursor idle
    if (this.allBuilt && now - this.lastInspect > 4000 + Math.random() * 3000) {
      this.lastInspect = now;
      this.inspectRandom();
    }

    for (const a of this.active) this.drawSelection(ctx, a);

    this.ripples = this.ripples.filter((r) => r.alpha > 0.02);
    for (const r of this.ripples) {
      r.r += 1.6;
      r.alpha *= 0.92;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.strokeStyle = this.dark ? `rgba(245,245,242,${r.alpha})` : `rgba(17,17,17,${r.alpha})`;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    for (const c of this.cursors) {
      c.wobble += 0.05;

      if (!c.busy && now > c.idleAt) {
        c.tx = window.innerWidth * (0.2 + Math.random() * 0.6);
        c.ty = window.innerHeight * (0.2 + Math.random() * 0.55);
        c.idleAt = now + 1600 + Math.random() * 2200;
      }

      const mdx = c.x - this.mouse.x;
      const mdy = c.y - this.mouse.y;
      const md = Math.hypot(mdx, mdy);
      if (md < 90 && md > 0.01) {
        c.x += (mdx / md) * 2.2;
        c.y += (mdy / md) * 2.2;
      }

      const ease = c.busy ? 0.14 : 0.045;
      c.x += (c.tx - c.x) * ease;
      c.y += (c.ty - c.y) * ease;
      const wx = c.busy ? 0 : Math.sin(c.wobble) * 2.5;
      const wy = c.busy ? 0 : Math.cos(c.wobble * 1.3) * 2.5;
      this.drawCursor(ctx, c.x + wx, c.y + wy, c, now);
    }

    this.raf = requestAnimationFrame(this.loop);
  };

  private drawSelection(ctx: CanvasRenderingContext2D, a: ActiveBuild): void {
    const rect = a.el.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const color = this.cursorColor(a.cursor);
    const p = Math.max(a.progress, 0.02);
    const per = 2 * (rect.width + rect.height);
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.lineDashOffset = -per * (1 - p);
    ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
    ctx.setLineDash([]);

    const hs = 5;
    const corners: Array<[number, number]> = [
      [rect.left, rect.top],
      [rect.right, rect.top],
      [rect.right, rect.bottom],
      [rect.left, rect.bottom],
    ];
    ctx.fillStyle = this.contrast;
    for (const [hx, hy] of corners) {
      ctx.fillRect(hx - hs / 2, hy - hs / 2, hs, hs);
      ctx.strokeStyle = color;
      ctx.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
    }

    const label = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
    ctx.font = '10px "Geist Mono", monospace';
    const w = ctx.measureText(label).width + 12;
    const bx = rect.left + rect.width / 2 - w / 2;
    const by = rect.bottom + 8;
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 16, 4);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = this.contrast;
    ctx.fillText(label, bx + 6, by + 11.5);
    ctx.restore();
  }

  private drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number, c: Cursor, now: number): void {
    const color = this.cursorColor(c);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 16);
    ctx.lineTo(4.5, 12.5);
    ctx.lineTo(7, 18);
    ctx.lineTo(9.5, 17);
    ctx.lineTo(7, 11.5);
    ctx.lineTo(12, 11.5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = this.contrast;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.font = '10px "Geist Mono", monospace';
    const w = ctx.measureText(c.name).width + 12;
    ctx.beginPath();
    ctx.roundRect(10, 14, w, 16, 8);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = this.contrast;
    ctx.fillText(c.name, 16, 25.5);

    if (c.caret && Math.floor(now / 400) % 2 === 0) {
      ctx.fillStyle = color;
      ctx.fillRect(-2, -2, 2, 20);
    }
    ctx.restore();
  }
}
