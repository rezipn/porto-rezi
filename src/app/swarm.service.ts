import { Injectable, inject } from '@angular/core';
import gsap from 'gsap';
import { ThemeService } from './theme.service';
import { Rulers } from './swarm/rulers';

/**
 * Mesin Swarm v3:
 * - Gerbang masuk (entry gate): pengunjung memilih masuk dengan suara atau senyap,
 *   seperti sharjeelafzaal.com. Klik pada gerbang sekaligus membuka kunci audio browser.
 * - Semua animasi TEKS adalah animasi mengetik (clip-path membesar per karakter,
 *   isi teks tidak pernah diubah), bukan geser/fade dari bawah/atas. Gambar tetap
 *   disapu, vektor tetap digambar, angka tetap menghitung naik.
 * - Kotak diseret sudut ke sudut dengan crosshair + badge ukuran, garis panduan
 *   ditarik dari penggaris kiri, pembatas digambar dengan pena, penggaris ala
 *   Figma di tepi atas dan kiri, ring kursor mengelilingi pointer setelah build,
 *   suara sintetis Web Audio, tombol Replay build di bar kontrol.
 * - Gerak setelah build (Fase 5): paket berjalan di peta sistem (hover node
 *   mengirim satu paket), strip alur zeerp di P.01 (kartu ORD-001 melompat
 *   dari node ke node), strip tabungan Nestly di P.02 (bar terisi berulang).
 * Elemen ditandai data-build: type | box | card | image | vector | count | guide | line.
 */

type BuildType = 'type' | 'box' | 'card' | 'image' | 'vector' | 'count' | 'guide' | 'line';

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
  crosshair: boolean; // sedang menyeret kotak (Fase 3): gambar crosshair + badge ukuran
  dragW: number; // lebar seretan saat ini, px (untuk badge)
  dragH: number; // tinggi seretan saat ini, px (untuk badge)
  pen: boolean; // sedang menggambar garis pembatas (Fase 3): gambar nib pena
}

interface BuildJob {
  el: HTMLElement;
  type: BuildType;
  queuedAt: number;
}

/** Satu baris teks terukur (koordinat lokal elemen) untuk reveal clip-path. */
interface TypeLine {
  left: number;
  top: number;
  right: number;
  bottom: number;
  edges: number[]; // tepi kanan tiap karakter, sesuai urutan dokumen
}

interface ActiveBuild {
  el: HTMLElement;
  cursor: Cursor;
  progress: number;
  showBadge: boolean; // badge ukuran di drawSelection; dimatikan saat menyeret kotak
}

/** Garis panduan yang ditarik untuk satu section (dilacak agar ikut resize). */
interface Guide {
  host: HTMLElement;
  line: HTMLElement;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  alpha: number;
}

/** Satu kursor gerbang yang melayang longgar di separuh kanan layar. */
interface GateCursor {
  x: number;
  y: number;
  tx: number;
  ty: number;
  tag: string;
  seed: number;
}

/** 12 kursor desktop (5 di mobile): hanya tiga yang berlabel, di slot 0/4/8. */
const CURSOR_DEFS = [
  { name: 'implement', color: '#141414' },
  { name: '', color: '#141414' },
  { name: '', color: '#141414' },
  { name: '', color: '#141414' },
  { name: 'review', color: '#141414' },
  { name: '', color: '#141414' },
  { name: '', color: '#141414' },
  { name: '', color: '#141414' },
  { name: 'verify', color: '#141414' },
  { name: '', color: '#141414' },
  { name: '', color: '#141414' },
  { name: '', color: '#141414' },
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
  private gate: HTMLDivElement | null = null;
  private bar: HTMLDivElement | null = null;
  private menuEl: HTMLDivElement | null = null;
  private progressEl: HTMLElement | null = null;
  private totalTargets = 0;
  private swarmOn = true;
  private sound = new SoundEngine();
  private speedScale = 1;
  private boost = 1;
  private watchdog = 0;
  private watchdogStartedAt = 0;
  private watchdogLastProgress = 0;
  private mouse = { x: -9999, y: -9999 };
  private isTouch = false;
  private ringAngle = 0;
  private ringCenter = { x: -1, y: -1 };
  private hoverTarget: HTMLElement | null = null;
  private scatterUntil = 0;
  private lastFrameAt = 0;
  private rulers = new Rulers();
  private guides: Guide[] = [];
  /** Generasi build: naik tiap Replay/Skip agar job async lama berhenti bersih. */
  private buildGen = 0;

  // ---------- gerak setelah build (Fase 5) ----------
  /** Paket di peta sistem: satu titik mengelilingi rute secara berulang. */
  private mapEl: HTMLElement | null = null;
  private mapLoopTween: gsap.core.Tween | null = null;
  private mapLoopDelay: gsap.core.Tween | null = null;
  private mapHoverTween: gsap.core.Tween | null = null;
  private mapHoverActive = false;
  private mapHoverBound = new WeakSet<HTMLElement>();
  /** Strip alur zeerp (P.01): satu kartu melompat dari node ke node. */
  private flowStrip: HTMLElement | null = null;
  private flowTl: gsap.core.Timeline | null = null;
  private flowActive = false;
  /** Strip tabungan Nestly (P.02): bar progres yang terisi berulang. */
  private saveStrip: HTMLElement | null = null;
  private saveTl: gsap.core.Timeline | null = null;

  init(): void {
    if (typeof window === 'undefined') return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return; // konten tampil normal: tanpa gerbang, tanpa swarm

    this.canvas = document.getElementById('swarm-canvas') as HTMLCanvasElement | null;
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    if (!this.ctx) return;

    try {
      this.resize();
      this.startWatchdog();
    } catch {
      this.failSafe();
      return;
    }
    window.addEventListener('resize', this.resize);
    window.addEventListener('mousemove', this.onMouse, { passive: true });
    window.addEventListener('pointerdown', this.onPointerDown, { passive: true });
    window.addEventListener('scroll', this.onScroll, { passive: true });

    const isMobile = window.innerWidth < 640;
    this.isTouch =
      window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.speedScale = isMobile ? 0.7 : 1;
    // Desktop 12 kursor, mobile 5 — diambil menyebar agar ketiga nama
    // (implement/review/verify) tetap ada di keduanya.
    const defs = isMobile
      ? [0, 2, 4, 6, 8].map((i) => CURSOR_DEFS[i])
      : CURSOR_DEFS;
    const count = defs.length;
    this.ringCenter = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    this.cursors = defs.map((d, i) => ({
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
      crosshair: false,
      dragW: 0,
      dragH: 0,
      pen: false,
    }));

    // Halaman disembunyikan di balik gerbang sampai pengunjung memilih.
    // 'swarm-rulers' memberi ruang 22px untuk penggaris (nav menempel di bawahnya).
    try {
      document.body.classList.add('swarm-armed', 'swarm-gated', 'swarm-rulers');
      this.createGate();
    } catch {
      this.failSafe();
    }
  }

  destroy(): void {
    this.running = false;
    this.stopWatchdog();
    this.stopAfterBuildMotion();
    // Teardown komponen — satu-satunya tempat penggaris dihapus.
    // Build selesai / Skip / Replay / failSafe tidak pernah menghapusnya.
    this.rulers.destroy();
    document.body.classList.remove('swarm-rulers');
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.gateRaf);
    this.observer?.disconnect();
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('mousemove', this.onMouse);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('keydown', this.onKey);
    this.gate?.remove();
    this.bar?.remove();
    this.menuEl?.remove();
  }

  skip(): void {
    this.buildGen++;
    this.stopWatchdog();
    this.revealAll();
    document.body.classList.remove('swarm-armed', 'swarm-gated');
    this.gate?.remove();
    this.bar?.remove();
    this.menuEl?.remove();
    this.ctx?.clearRect(0, 0, this.canvas?.width ?? 0, this.canvas?.height ?? 0);
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /**
   * Ulangi build dari awal: semua elemen kembali ke keadaan awal (tersembunyi),
   * halaman kembali ke atas, lalu build berjalan lagi. Berfungsi setelah build
   * selesai maupun di tengah build. Job async lama berhenti lewat buildGen.
   */
  private replay(): void {
    this.stopAfterBuildMotion(); // matikan paket/strip lama sebelum reset
    this.buildGen++;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.stopWatchdog();
    this.observer?.disconnect();
    this.observer = null;
    this.finished = false;
    this.allBuilt = false;
    this.queue = [];
    this.active = [];
    this.ripples = [];
    this.scatterUntil = 0;
    this.totalTargets = 0;
    // Hapus garis panduan lama (dibuat ulang saat section dibangun lagi).
    document.querySelectorAll('.swarm-guide').forEach((g) => g.remove());
    this.guides = [];
    // Matikan tween GSAP yang masih berjalan (onInterrupt menyelesaikan janji
    // yang menunggunya; finally build yang lama dijaga oleh buildGen).
    document.querySelectorAll<HTMLElement>('[data-build]').forEach((el) => {
      gsap.killTweensOf(el);
      el.querySelectorAll<SVGGeometryElement>('path, rect, circle, line, polyline').forEach((s) => {
        gsap.killTweensOf(s);
        s.style.strokeDasharray = '';
        s.style.strokeDashoffset = '';
      });
      el.querySelectorAll('text').forEach((t) => {
        (t as SVGTextElement).style.clipPath = '';
      });
      const counter = el.querySelector<HTMLElement>('[data-count]');
      if (counter) counter.textContent = '0';
      el.classList.remove('built');
      el.style.opacity = '';
      el.style.clipPath = '';
    });
    document.body.classList.add('swarm-armed');
    if (this.progressEl) this.progressEl.style.display = '';
    const sep = this.bar?.querySelector<HTMLElement>('.bar-sep');
    if (sep) sep.style.display = '';
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    this.startWatchdog();
    this.startBuild();
  }

  /** Tampilkan semua elemen seketika (dipakai Skip dan Swarm off). */
  private revealAll(): void {
    this.stopAfterBuildMotion(); // paket/strip berhenti, strip kembali statis
    this.finished = true;
    this.allBuilt = true;
    this.queue = [];
    this.active = [];
    document.querySelectorAll<HTMLElement>('[data-build]').forEach((el) => this.finishElement(el));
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
  private gateFlock: GateCursor[] = [];

  private createGate(): void {
    this.gate = document.createElement('div');
    this.gate.id = 'swarm-gate';
    this.gate.innerHTML = `
      <div class="gate-top">
        <span>Rezi Palifta Nadaredo</span>
        <span>IT Inventory Staff</span>
      </div>
      <div class="gate-main">
        <div class="gate-count" aria-hidden="true">000</div>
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

    // Kanvas diangkat ke atas gerbang untuk menggambar kelompok kursor yang melayang.
    if (this.canvas) this.canvas.style.zIndex = '110';
    this.gateStart = performance.now();
    this.gateFlock = [];
    this.gateLoop();
    this.runGateCounter();
  }

  /** Wilayah kelompok gerbang: separuh kanan layar. Di HP dipersempit jadi strip
   *  atas (di bawah label sudut, di atas counter) agar tak menutupi tombol/judul. */
  private gateRegion(): { x0: number; x1: number; y0: number; y1: number } {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (w < 640) {
      return { x0: w * 0.5, x1: w - 16, y0: 60, y1: 150 };
    }
    return { x0: w * 0.55, x1: w - 40, y0: 110, y1: Math.max(h - 140, 190) };
  }

  /** Kelompok kursor putih yang melayang longgar di separuh kanan gerbang:
   *  tiap kursor merayap pelan menuju titik acak di wilayahnya, lalu memilih
   *  titik baru — organik, tanpa formasi kaku. Tiga di antaranya berlabel. */
  private gateLoop = (): void => {
    if (!this.gate || !this.ctx) return;
    const ctx = this.ctx;
    const t = (performance.now() - this.gateStart) / 1000;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const region = this.gateRegion();
    if (!this.gateFlock.length) {
      const small = window.innerWidth < 640;
      const n = small ? 6 : 10;
      const tags: Record<number, string> = small
        ? { 0: 'implement', 2: 'review', 4: 'verify' }
        : { 0: 'implement', 4: 'review', 8: 'verify' };
      for (let i = 0; i < n; i++) {
        const x = region.x0 + Math.random() * (region.x1 - region.x0);
        const y = region.y0 + Math.random() * (region.y1 - region.y0);
        this.gateFlock.push({ x, y, tx: x, ty: y, tag: tags[i] ?? '', seed: Math.random() * Math.PI * 2 });
      }
    }

    for (const c of this.gateFlock) {
      if (Math.hypot(c.tx - c.x, c.ty - c.y) < 24) {
        c.tx = region.x0 + Math.random() * (region.x1 - region.x0);
        c.ty = region.y0 + Math.random() * (region.y1 - region.y0);
      }
      c.x += (c.tx - c.x) * 0.02;
      c.y += (c.ty - c.y) * 0.02;
      // Jaga tetap di dalam wilayah bila viewport mengecil.
      c.x = Math.min(Math.max(c.x, region.x0), region.x1);
      c.y = Math.min(Math.max(c.y, region.y0), region.y1);
      const wx = Math.sin(t * 0.6 + c.seed) * 2;
      const wy = Math.cos(t * 0.5 + c.seed * 1.3) * 2;
      this.drawGateCursor(ctx, c.x + wx, c.y + wy, c.tag);
    }

    this.gateRaf = requestAnimationFrame(this.gateLoop);
  };

  /** Panah putih di atas gerbang hitam + label bila ada (implement/review/verify). */
  private drawGateCursor(ctx: CanvasRenderingContext2D, x: number, y: number, tag: string): void {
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

  /**
   * Angka raksasa 000 → 100, didorong kesiapan nyata: selesai hanya bila
   * document.fonts.ready terpenuhi DAN minimal ~2 detik sudah lewat sejak
   * gerbang muncul. Selagi menunggu, angka merayap asimtotik ke 94 — terus
   * bergerak, tak pernah mentok di 99. Fallback ~6 detik agar pengunjung tak
   * pernah terjebak. Mendarat tepat di 100, lalu judul diketik dan tombol aktif.
   */
  private runGateCounter(): void {
    const countEl = this.gate?.querySelector<HTMLElement>('.gate-count');
    const headingEl = this.gate?.querySelector<HTMLElement>('.gate-heading');
    const actionsEl = this.gate?.querySelector<HTMLElement>('.gate-actions');
    if (!countEl || !headingEl || !actionsEl) return;

    const MIN_MS = 2000;
    const FALLBACK_MS = 6000;
    const FINISH_MS = 500;
    const start = this.gateStart;
    let fontsDone = false;
    let finishStart = -1; // performance.now() saat ready efektif
    let finishFrom = 0;
    let lastTicked = -1;

    const markFontsDone = (): void => {
      fontsDone = true;
    };
    const fontsReady = (document as Document).fonts?.ready;
    if (fontsReady) {
      void fontsReady.then(markFontsDone).catch(markFontsDone);
    } else {
      fontsDone = true; // browser tanpa FontFaceSet: jangan menunggu
    }
    window.setTimeout(markFontsDone, FALLBACK_MS);

    const pad = (n: number): string =>
      String(Math.max(0, Math.min(100, Math.round(n)))).padStart(3, '0');
    // Nilai merayap saat menunggu (asimtotik ke 94, tak pernah mentok di 99).
    const creep = (elapsed: number): number => 94 * (1 - Math.exp(-elapsed / 900));

    const step = (): void => {
      if (!this.gate) return;
      const now = performance.now();
      const elapsed = now - start;
      const ready = fontsDone && elapsed >= MIN_MS;

      let value: number;
      if (!ready) {
        value = creep(elapsed);
      } else {
        if (finishStart < 0) {
          finishStart = now;
          finishFrom = creep(elapsed);
        }
        const p = Math.min((now - finishStart) / FINISH_MS, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        value = finishFrom + (100 - finishFrom) * eased;
        if (p >= 1) value = 100;
      }

      const shown = Math.round(value);
      countEl.textContent = pad(shown);
      const tens = Math.floor(shown / 10);
      if (tens !== lastTicked) {
        lastTicked = tens;
        this.sound.tick(); // diam sebelum audio dibuka (ctx masih null)
      }

      if (ready && value >= 100) {
        // 100 tercapai: ketik judul, lalu tampilkan tombol
        const full = 'Gathering the swarm…';
        let i = 0;
        const typer = setInterval(() => {
          if (!this.gate) {
            clearInterval(typer);
            return;
          }
          i++;
          headingEl.textContent = full.slice(0, i);
          if (i >= full.length) {
            clearInterval(typer);
            actionsEl.classList.add('ready');
            actionsEl.querySelectorAll('button').forEach((b) => ((b as HTMLButtonElement).disabled = false));
          }
        }, 16);
        return;
      }
      requestAnimationFrame(step);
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
    try {
      this.createControlBar();
      this.rulers.create(); // penggaris muncul setelah gerbang hilang
      this.startBuild();
    } catch {
      this.failSafe();
    }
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
            this.enqueueWithAncestors(el);
            this.pump();
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -4% 0px' }
    );
    // Elemen yang sudah terlewat saat halaman dimuat (mis. deep-link): tampilkan langsung.
    targets.forEach((el) => {
      if (el.getBoundingClientRect().bottom < 0) {
        this.revealInstant(el);
      } else {
        this.observer?.observe(el);
      }
    });
    this.updateProgress();
    this.checkDone();

    this.running = true;
    this.loop();
  }

  // ---------- internal ----------

  private onMouse = (e: MouseEvent): void => {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
  };

  /** Klik: kursor menyebar keluar dari titik klik, lalu kembali membentuk ring. */
  private onPointerDown = (e: PointerEvent): void => {
    if (this.isTouch || !this.running || this.finished) return;
    const now = performance.now();
    this.scatterUntil = now + 300;
    const dist = window.innerWidth < 640 ? 110 : 150;
    const n = this.cursors.length;
    this.cursors.forEach((c, i) => {
      let dx = c.x - e.clientX;
      let dy = c.y - e.clientY;
      const len = Math.hypot(dx, dy);
      if (len < 1) {
        // Kursor tepat di titik klik: sebar searah slot ring-nya.
        const a = this.ringAngle + (i * Math.PI * 2) / n;
        dx = Math.cos(a);
        dy = Math.sin(a);
      } else {
        dx /= len;
        dy /= len;
      }
      c.tx = e.clientX + dx * dist;
      c.ty = e.clientY + dy * dist;
    });
    this.ripples.push({ x: e.clientX, y: e.clientY, r: 2, alpha: 0.5 });
  };

  private onScroll = (): void => {
    if (this.finished || !this.running) return;
    this.sweepQueue();
    this.pump();
  };

  private get dark(): boolean {
    return this.themeService.theme() === 'dark';
  }

  /** Warna kursor mengikuti tema: putih pudar di mode gelap, nyaris hitam di mode terang. */
  private cursorColor(): string {
    return this.dark ? '#f2f2f0' : '#141414';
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
    // Garis panduan mengikuti lebar/posisi section yang berubah.
    for (const g of this.guides) {
      if (g.host.classList.contains('built')) this.layoutGuide(g.host, g.line);
    }
    // Strip alur zeerp: posisi node berubah saat wrap — ukur ulang, mulai ulang pass.
    if (this.flowActive && this.flowStrip) this.runFlowPass();
  };

  private createControlBar(): void {
    this.bar = document.createElement('div');
    this.bar.id = 'swarm-bar';
    this.bar.innerHTML = `
      <span class="bar-progress">Building 0%</span>
      <span class="bar-sep" aria-hidden="true"></span>
      <button type="button" data-bar="menu">Menu <kbd>Ctrl K</kbd></button>
      <button type="button" data-bar="skip">Skip</button>
      <button type="button" data-bar="replay">Replay build</button>
      <button type="button" data-bar="sound">${this.sound.enabled ? 'Sound on' : 'Sound off'}</button>
      <button type="button" data-bar="swarm">Swarm on</button>
      <button type="button" data-bar="theme">Theme</button>`;
    document.body.appendChild(this.bar);
    this.progressEl = this.bar.querySelector<HTMLElement>('.bar-progress');

    this.bar.querySelector('[data-bar="menu"]')?.addEventListener('click', () => this.toggleMenu());
    this.bar.querySelector('[data-bar="skip"]')?.addEventListener('click', () => this.skip());
    this.bar.querySelector('[data-bar="replay"]')?.addEventListener('click', () => this.replay());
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
    this.sweepQueue();
    this.updateBoost();
    for (const cursor of this.cursors) {
      if (cursor.busy) continue;
      const job = this.pickJob(cursor);
      if (!job) return;
      this.queue = this.queue.filter((j) => j !== job);
      cursor.busy = true;
      cursor.caret = false;
      const activeBuild: ActiveBuild = { el: job.el, cursor, progress: 0, showBadge: true };
      this.active.push(activeBuild);
      // .finally: kursor selalu dilepas, sukses maupun gagal.
      void this.build(job, cursor, activeBuild).finally(() => {
        cursor.busy = false;
        cursor.caret = false;
        cursor.idleAt = performance.now() + 600 + Math.random() * 1400;
        this.active = this.active.filter((a) => a !== activeBuild);
        this.ripples.push({ x: cursor.x, y: cursor.y, r: 2, alpha: 0.5 });
        this.sound.click();
        this.watchdogLastProgress = performance.now();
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
      // Penggaris sengaja TIDAK dihapus saat build selesai: mereka tetap
      // terlihat selama sesi. create() no-op bila sudah ada — penjamin
      // bila suatu jalur lain sempat menghapusnya.
      this.rulers.create();
      // Kursor TIDAK dimatikan: mereka tetap hidup membentuk satu ring
      // mengelilingi pointer (atau kotak elemen yang sedang di-hover).
    }
  }

  /** Selesaikan satu elemen seketika: terlihat penuh, tanpa animasi. */
  private finishElement(el: HTMLElement): void {
    gsap.killTweensOf(el);
    el.classList.add('built');
    el.style.opacity = '1';
    el.style.clipPath = '';
    el.querySelectorAll<SVGGeometryElement>('path, rect, circle, line, polyline').forEach((s) => {
      s.style.strokeDasharray = '';
      s.style.strokeDashoffset = '';
    });
    el.querySelectorAll('text').forEach((t) => {
      (t as SVGTextElement).style.clipPath = '';
    });
    const counter = el.querySelector<HTMLElement>('[data-count]');
    if (counter) counter.textContent = counter.dataset['count'] ?? counter.textContent;
    // Section panduan yang ditampilkan seketika tetap mendapat garisnya.
    if (el.dataset['build'] === 'guide') {
      this.layoutGuide(el, this.ensureGuide(el));
    }
    // Artikel proyek dengan strip animasi (P.01/P.02): strip ke keadaan statis.
    if (el.classList.contains('project')) this.settleProjectStrips(el);
  }

  /** Pulihkan halaman ke keadaan normal bila mesin gagal: tampilkan semua. */
  private failSafe(): void {
    this.stopWatchdog();
    this.running = false;
    cancelAnimationFrame(this.raf);
    cancelAnimationFrame(this.gateRaf);
    window.removeEventListener('scroll', this.onScroll);
    // Penggaris dipertahankan saat gagal: mereka chrome sesi, bukan bagian
    // mesin build. Menghapusnya membuat halaman tiba-tiba 100% tanpa penggaris.
    document.body.classList.remove('swarm-armed', 'swarm-gated');
    this.gate?.remove();
    this.gate = null;
    this.bar?.remove();
    this.menuEl?.remove();
    this.ctx?.clearRect(0, 0, this.canvas?.width ?? 0, this.canvas?.height ?? 0);
    this.revealAll();
    this.rulers.create(); // penjamin: penggaris tetap ada walau mesin gagal
  }

  // ---------- watchdog: bila mesin macet, tampilkan semua ----------
  private startWatchdog(): void {
    this.stopWatchdog();
    const now = performance.now();
    this.watchdogStartedAt = now;
    this.watchdogLastProgress = now;
    this.watchdog = window.setInterval(() => {
      if (this.finished || this.allBuilt || !this.running) return;
      const t = performance.now();
      const total = this.totalTargets || document.querySelectorAll('[data-build]').length;
      if (!total) return;
      const built = document.querySelectorAll('[data-build].built').length;
      if (built >= total) return;
      // 15 detik sejak mulai tapi belum ada satu pun yang selesai.
      if (built === 0 && t - this.watchdogStartedAt > 15000) { this.failSafe(); return; }
      // Bukan macet: tidak ada job aktif maupun antre — mesin hanya menunggu
      // user scroll ke elemen di bawah lipatan. Reset timer supaya watchdog
      // tidak salah tembak (dulu: failSafe menghapus penggaris, lalu halaman
      // tiba-tiba 100% tanpa penggaris).
      if (this.active.length === 0 && this.queue.length === 0) {
        this.watchdogLastProgress = t;
        return;
      }
      // Macet: ada job berjalan/antre tapi tak ada yang selesai selama ~8 detik.
      if (t - this.watchdogLastProgress > 8000) { this.failSafe(); return; }
    }, 1000);
  }

  private stopWatchdog(): void {
    if (this.watchdog) {
      clearInterval(this.watchdog);
      this.watchdog = 0;
    }
  }

  /** Percepat hingga 5x saat antrean menumpuk, agar pengunjung tak menunggu. */
  private updateBoost(): void {
    this.boost = Math.min(5, 1 + this.queue.length / 8);
  }

  /** Faktor durasi: <1 = lebih cepat (mobile), dibagi boost antrean. */
  private tScale(): number {
    return this.speedScale / this.boost;
  }

  /**
   * Sapu antrean: elemen yang sudah menunggu >4,5 detik atau sudah terlewat
   * scroll (seluruhnya di atas viewport) langsung tampil tanpa animasi.
   */
  private sweepQueue(): boolean {
    if (this.finished || !this.queue.length) return false;
    const now = performance.now();
    let revealed = false;
    this.queue = this.queue.filter((job) => {
      const stale = now - job.queuedAt > 4500;
      const scrolledPast = job.el.getBoundingClientRect().bottom < 0;
      if (stale || scrolledPast) {
        this.revealInstant(job.el);
        revealed = true;
        return false;
      }
      return true;
    });
    if (revealed) {
      this.updateProgress();
      this.checkDone();
    }
    return revealed;
  }

  /** Tampilkan seketika, beserta induk data-build yang belum selesai (jika ada). */
  private revealInstant(el: HTMLElement): void {
    const chain: HTMLElement[] = [];
    let p = el.parentElement?.closest('[data-build]') as HTMLElement | null;
    while (p) {
      if (!p.classList.contains('built')) chain.push(p);
      p = p.parentElement?.closest('[data-build]') as HTMLElement | null;
    }
    for (const anc of chain.reverse()) this.finishElement(anc);
    this.finishElement(el);
    this.watchdogLastProgress = performance.now();
  }

  /** Antrekan elemen beserta induk data-build-nya (induk dulu, anak belakangan). */
  private enqueueWithAncestors(el: HTMLElement): void {
    const chain: HTMLElement[] = [];
    let p: HTMLElement | null = el;
    while (p) {
      if (!p.classList.contains('built') && !this.queue.some((j) => j.el === p)) chain.unshift(p);
      p = p.parentElement?.closest('[data-build]') as HTMLElement | null;
    }
    for (const target of chain) {
      this.queue.push({
        el: target,
        type: (target.dataset['build'] as BuildType) || 'box',
        queuedAt: performance.now(),
      });
    }
  }

  /**
   * Pilih pekerjaan berikutnya untuk satu kursor: elemen TERDEKAT dari posisi
   * kursor yang sedang berada di viewport, yang induk data-build-nya sudah selesai.
   */
  private pickJob(cursor: Cursor): BuildJob | null {
    let best: BuildJob | null = null;
    let bestD = Infinity;
    for (const job of this.queue) {
      const parent = job.el.parentElement?.closest('[data-build]') as HTMLElement | null;
      if (parent && !parent.classList.contains('built')) continue;
      const r = job.el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = Math.hypot(cx - cursor.x, cy - cursor.y);
      if (d < bestD) {
        bestD = d;
        best = job;
      }
    }
    return best;
  }

  /** Elemen interaktif di bawah pointer — kursor berbaris mengelilingi kotaknya. */
  private updateHoverTarget(): void {
    if (this.mouse.x < 0 || this.mouse.y < 0) {
      this.hoverTarget = null;
      return;
    }
    const el = document.elementFromPoint(this.mouse.x, this.mouse.y) as HTMLElement | null;
    this.hoverTarget = el?.closest('a, button, [role="button"], [data-hover]') as HTMLElement | null;
  }

  /** Titik formasi untuk kursor ke-i: ring di sekitar pointer, atau keliling kotak hover. */
  private formationTarget(i: number): { x: number; y: number } {
    const n = this.cursors.length;
    if (this.hoverTarget) {
      const r = this.hoverTarget.getBoundingClientRect();
      const off = 14; // kursor duduk sedikit di luar kotak
      const w = r.width + off * 2;
      const h = r.height + off * 2;
      const per = 2 * (w + h);
      let s = (i / n) * per;
      const left = r.left - off;
      const top = r.top - off;
      if (s < w) return { x: left + s, y: top };
      s -= w;
      if (s < h) return { x: left + w, y: top + s };
      s -= h;
      if (s < w) return { x: left + w - s, y: top + h };
      s -= w;
      return { x: left, y: top + h - s };
    }
    const angle = this.ringAngle + (i * Math.PI * 2) / n;
    const radius = window.innerWidth < 640 ? 70 : 105;
    return {
      x: this.ringCenter.x + Math.cos(angle) * radius,
      y: this.ringCenter.y + Math.sin(angle) * radius,
    };
  }

  private async build(job: BuildJob, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const { el, type } = job;
    const gen = this.buildGen;
    try {
      const rect = el.getBoundingClientRect();
      cursor.tx = rect.left + 6;
      cursor.ty = rect.top + 6;
      await this.waitCursor(cursor, gen);
      if (gen !== this.buildGen) return; // Replay/Skip terjadi selagi menunggu
      this.sound.click();

      switch (type) {
        case 'type':
          await this.typeText(el, cursor, activeBuild);
          break;
        case 'guide':
          await this.buildGuide(el, cursor, activeBuild);
          break;
        case 'line':
          await this.buildLine(el, cursor, activeBuild);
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
    } finally {
      // Gagal di tengah jalan pun elemen harus selesai: jangan pernah menggantung.
      // Kecuali build sudah kedaluwarsa (Replay/Skip): biarkan build baru yang menandai.
      if (gen === this.buildGen) {
        activeBuild.progress = 1;
        el.classList.add('built');
        el.style.opacity = '1';
        el.style.clipPath = '';
      }
    }
  }

  private waitCursor(cursor: Cursor, gen = this.buildGen): Promise<void> {
    return new Promise((resolve) => {
      const check = () => {
        const dx = cursor.tx - cursor.x;
        const dy = cursor.ty - cursor.y;
        if (Math.hypot(dx, dy) < 10 || this.finished || gen !== this.buildGen) resolve();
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
        { opacity: 1, duration: dur * this.tScale(), ease: 'power2.out', onComplete: () => resolve() }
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

  /**
   * Ukur tiap baris teks dengan Range (koordinat lokal elemen).
   * Mengembalikan null bila pengukuran gagal — pemanggil menampilkan sekaligus.
   */
  private measureTypeLines(el: HTMLElement): TypeLine[] | null {
    const nodes = this.collectTextNodes(el);
    if (!nodes.length) return null;
    const elRect = el.getBoundingClientRect();
    if (elRect.width === 0 || elRect.height === 0) return null;
    const lines: TypeLine[] = [];
    const range = document.createRange();
    try {
      for (const node of nodes) {
        const text = node.textContent ?? '';
        for (let i = 0; i < text.length; i++) {
          range.setStart(node, i);
          range.setEnd(node, i + 1);
          const r = range.getBoundingClientRect();
          if (r.width === 0 && r.height === 0) continue; // spasi terlipat di ujung baris
          const left = r.left - elRect.left;
          const right = r.right - elRect.left;
          const top = r.top - elRect.top;
          const bottom = r.bottom - elRect.top;
          let line = lines.find((l) => Math.abs(l.top - top) <= 2);
          if (!line) {
            line = { left, top, right, bottom, edges: [] };
            lines.push(line);
          }
          line.left = Math.min(line.left, left);
          line.right = Math.max(line.right, right);
          line.top = Math.min(line.top, top);
          line.bottom = Math.max(line.bottom, bottom);
          line.edges.push(right);
        }
      }
    } catch {
      return null;
    }
    lines.sort((a, b) => a.top - b.top);
    const total = lines.reduce((a, l) => a + l.edges.length, 0);
    return total ? lines : null;
  }

  /** Strip reveal untuk langkah ke-(charIdx) pada baris ke-(lineIdx). */
  private revealStrips(lines: TypeLine[], lineIdx: number, charIdx: number): Array<{ l: number; t: number; r: number; b: number }> {
    const strips: Array<{ l: number; t: number; r: number; b: number }> = [];
    for (let i = 0; i < lineIdx; i++) {
      const l = lines[i];
      // Baris selesai: penuh, tapi ujung kanan dipangkas 1px dan atas/bawah 1,5px
      // agar huruf tinggi/descender tak bocor ke baris sebelah.
      strips.push({ l: l.left, t: l.top + 1.5, r: Math.max(l.left, l.right - 1), b: l.bottom - 1.5 });
    }
    const cur = lines[lineIdx];
    // Jendela berjalan berhenti ~2px sebelum tepi karakter saat ini.
    const edge = Math.max(cur.left + 1, cur.edges[charIdx] - 2);
    strips.push({ l: cur.left, t: cur.top + 1.5, r: edge, b: cur.bottom - 1.5 });
    return strips;
  }

  /** Poligon tangga (staircase) yang menutupi gabungan strip reveal. */
  private revealPolygon(strips: Array<{ l: number; t: number; r: number; b: number }>): string {
    if (!strips.length) return 'polygon(0px 0px, 0px 0px)';
    const p = (x: number, y: number) => `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    const pts: string[] = [];
    pts.push(p(strips[0].l, strips[0].t));
    for (let i = 0; i < strips.length; i++) {
      const s = strips[i];
      pts.push(p(s.r, s.t));
      pts.push(p(s.r, s.b));
      if (i + 1 < strips.length) pts.push(p(strips[i + 1].r, s.b));
    }
    const last = strips[strips.length - 1];
    pts.push(p(last.l, last.b));
    for (let i = strips.length - 1; i >= 0; i--) {
      const s = strips[i];
      pts.push(p(s.l, s.t));
      if (i > 0) pts.push(p(strips[i - 1].l, s.t));
    }
    return `polygon(${pts.join(', ')})`;
  }

  /**
   * Ketik tanpa mengubah isi teks: teks utuh sejak awal (layout lengkap),
   * jendela clip-path membesar satu lebar karakter setiap langkah, baris demi baris.
   * Kursor (I-beam + caret) menempel di tepi reveal.
   * reveal=false: elemen sudah terungkap (mis. habis diseret kotak) — caret hanya
   * menyapu teks tanpa menyembunyikan ulang elemen.
   */
  private async typeText(
    el: HTMLElement,
    cursor: Cursor,
    activeBuild: ActiveBuild,
    reveal = true
  ): Promise<void> {
    const gen = this.buildGen;
    const lines = this.measureTypeLines(el);
    el.style.opacity = '1';
    if (!lines) {
      // Pengukuran gagal: tampilkan sekaligus (tanpa mengubah isi teks).
      if (reveal) el.style.clipPath = '';
      return;
    }
    const total = lines.reduce((a, l) => a + l.edges.length, 0);
    if (!total) {
      if (reveal) el.style.clipPath = '';
      return;
    }
    const perChar = Math.max(3, Math.min(24, 1800 / total)) * this.tScale();
    cursor.caret = true;
    if (reveal) el.style.clipPath = 'polygon(0px 0px, 0px 0px)';
    let done = 0;
    try {
      for (let li = 0; li < lines.length; li++) {
        const line = lines[li];
        for (let ci = 0; ci < line.edges.length; ci++) {
          if (this.finished || gen !== this.buildGen) return;
          done++;
          activeBuild.progress = done / total;
          if (reveal) el.style.clipPath = this.revealPolygon(this.revealStrips(lines, li, ci));
          const elRect = el.getBoundingClientRect();
          const x = elRect.left + line.edges[ci];
          const y = elRect.top + line.top;
          cursor.tx = x;
          cursor.ty = y;
          cursor.x = x;
          cursor.y = y;
          if (done % 2 === 0) this.sound.tick();
          await new Promise((r) => setTimeout(r, perChar));
        }
      }
    } finally {
      cursor.caret = false;
      if (reveal && gen === this.buildGen) el.style.clipPath = '';
    }
  }

  /** Ketik label teks SVG per karakter (clip-path, isi teks tidak diubah). */
  private async typeSvgLabels(root: HTMLElement, cursor: Cursor): Promise<void> {
    const gen = this.buildGen;
    const labels = Array.from(root.querySelectorAll<SVGTextElement>('text'));
    for (const label of labels) {
      if (!label.textContent) continue;
      label.style.clipPath = 'inset(0 100% 0 0)';
    }
    for (const label of labels) {
      const full = label.textContent ?? '';
      if (!full) continue;
      const rect = label.getBoundingClientRect();
      cursor.tx = rect.left + rect.width / 2;
      cursor.ty = rect.top + rect.height / 2;
      for (let j = 1; j <= full.length; j++) {
        if (this.finished || gen !== this.buildGen) break;
        label.style.clipPath = `inset(0 ${((1 - j / full.length) * 100).toFixed(1)}% 0 0)`;
        if (j % 2 === 0) this.sound.tick();
        await new Promise((r) => setTimeout(r, 14 * this.tScale()));
      }
      label.style.clipPath = '';
    }
  }

  // ---------- jenis build ----------

  /**
   * Seret kotak dari sudut kiri atas ke kanan bawah dengan crosshair:
   * kotak terungkap mengikuti seretan (clip-path inset), badge ukuran hidup
   * mengikuti kursor. Menggantikan traceBox (kunjungan tiga sudut).
   */
  private async dragBox(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
    el.style.opacity = '1';
    const rect = el.getBoundingClientRect();
    const br = getComputedStyle(el).borderRadius || '0px';
    cursor.tx = rect.left + 6;
    cursor.ty = rect.top + 6;
    await this.waitCursor(cursor, gen);
    if (this.finished || gen !== this.buildGen) return;
    cursor.crosshair = true;
    activeBuild.showBadge = false; // badge drawSelection diganti badge di kursor
    const dur = 0.8 * this.tScale();
    const start = performance.now();
    this.sound.scratch(0.8);
    try {
      await new Promise<void>((resolve) => {
        const step = (): void => {
          if (this.finished || gen !== this.buildGen) {
            resolve();
            return;
          }
          const p = Math.min((performance.now() - start) / dur, 1);
          const eased = 1 - Math.pow(1 - p, 2);
          const cx = rect.left + 6 + Math.max(rect.width - 12, 0) * eased;
          const cy = rect.top + 6 + Math.max(rect.height - 12, 0) * eased;
          cursor.tx = cx;
          cursor.ty = cy;
          cursor.x = cx;
          cursor.y = cy;
          cursor.dragW = Math.max(Math.round(cx - rect.left), 0);
          cursor.dragH = Math.max(Math.round(cy - rect.top), 0);
          const rx = Math.max(rect.right - cx, 0).toFixed(1);
          const by = Math.max(rect.bottom - cy, 0).toFixed(1);
          el.style.clipPath = `inset(0 ${rx}px ${by}px 0 round ${br})`;
          activeBuild.progress = p;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        step();
      });
    } finally {
      cursor.crosshair = false;
      cursor.dragW = 0;
      cursor.dragH = 0;
      activeBuild.showBadge = true;
      if (gen === this.buildGen) el.style.clipPath = '';
    }
  }

  private async buildBox(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
    await this.dragBox(el, cursor, activeBuild);
    // Kotak sudah terungkap oleh seretan: caret hanya menyapu teks (tanpa clip ulang).
    await this.typeText(el, cursor, activeBuild, false);
    // Artikel proyek (P.01/P.02): mulai animasi strip di bawah gambar.
    if (gen === this.buildGen) this.startProjectStrips(el);
  }

  private async buildCard(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    this.sound.scratch(0.9);
    await this.drawSvg(el, cursor, activeBuild);
    await this.dragBox(el, cursor, activeBuild);
    await this.typeText(el, cursor, activeBuild, false);
  }

  // ---------- garis panduan & pembatas (Fase 3) ----------

  /** Buat (atau pakai lagi) garis panduan di dalam section; lacak untuk resize. */
  private ensureGuide(el: HTMLElement): HTMLElement {
    let line = el.querySelector<HTMLElement>(':scope > .swarm-guide');
    if (!line) {
      line = document.createElement('div');
      line.className = 'swarm-guide';
      line.setAttribute('aria-hidden', 'true');
      el.appendChild(line);
      this.guides.push({ host: el, line });
    }
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    return line;
  }

  /** Atur garis panduan ke ukuran penuh: dari x=0 sampai tepi kanan section. */
  private layoutGuide(host: HTMLElement, line: HTMLElement): void {
    const rect = host.getBoundingClientRect();
    line.style.left = `${-rect.left}px`;
    line.style.width = `${Math.max(Math.min(rect.right, window.innerWidth), 0).toFixed(1)}px`;
    line.style.opacity = '0.2';
  }

  /**
   * Garis panduan: kursor pergi ke penggaris kiri, lalu menarik garis 1px
   * sepanjang tepi atas section sampai ke tepi kanannya. Garis tetap tinggal
   * sebagai chrome halus (opacity 0.2) setelah build.
   */
  private async buildGuide(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
    el.style.opacity = '1';
    const rect = el.getBoundingClientRect();
    const line = this.ensureGuide(el);
    // Tepi atas sudah di atas viewport: garis langsung tampil penuh.
    if (rect.top < 0) {
      this.layoutGuide(el, line);
      return;
    }
    const y = Math.max(rect.top, 0) + 0.5;
    const startX = 12; // dari penggaris kiri
    const endX = Math.min(rect.right, window.innerWidth - 4);
    cursor.tx = startX;
    cursor.ty = y;
    await this.waitCursor(cursor, gen);
    if (this.finished || gen !== this.buildGen) return;
    this.sound.scratch(0.6);
    line.style.left = `${-rect.left}px`;
    line.style.width = '0px';
    line.style.opacity = '0';
    const dur = 0.9 * this.tScale();
    const start = performance.now();
    try {
      await new Promise<void>((resolve) => {
        const step = (): void => {
          if (this.finished || gen !== this.buildGen) {
            resolve();
            return;
          }
          const p = Math.min((performance.now() - start) / dur, 1);
          const eased = 1 - Math.pow(1 - p, 2);
          const cx = startX + (endX - startX) * eased;
          cursor.tx = cx;
          cursor.ty = y;
          cursor.x = cx;
          cursor.y = y;
          line.style.width = `${Math.max(cx, 0).toFixed(1)}px`;
          line.style.opacity = (0.2 * eased).toFixed(3);
          activeBuild.progress = p;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        step();
      });
    } finally {
      if (gen === this.buildGen) this.layoutGuide(el, line);
    }
  }

  /**
   * Pembatas: kursor menggambar garis 1px dengan pena dari jangkar kiri ke
   * jangkar kanan; garis tumbuh di belakang ujung pena.
   */
  private async buildLine(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
    el.style.opacity = '1';
    const rect = el.getBoundingClientRect();
    const y = rect.top + rect.height / 2;
    cursor.tx = rect.left;
    cursor.ty = y;
    await this.waitCursor(cursor, gen);
    if (this.finished || gen !== this.buildGen) return;
    cursor.pen = true;
    const dur = 0.8 * this.tScale();
    const start = performance.now();
    this.sound.scratch(0.7);
    try {
      await new Promise<void>((resolve) => {
        const step = (): void => {
          if (this.finished || gen !== this.buildGen) {
            resolve();
            return;
          }
          const p = Math.min((performance.now() - start) / dur, 1);
          const eased = 1 - Math.pow(1 - p, 2);
          const cx = rect.left + rect.width * eased;
          cursor.tx = cx;
          cursor.ty = y;
          cursor.x = cx;
          cursor.y = y;
          el.style.clipPath = `inset(0 ${((1 - eased) * 100).toFixed(1)}% 0 0)`;
          activeBuild.progress = p;
          if (p < 1) requestAnimationFrame(step);
          else resolve();
        };
        step();
      });
    } finally {
      cursor.pen = false;
      if (gen === this.buildGen) el.style.clipPath = '';
    }
  }

  private async buildVector(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
    el.style.opacity = '1';
    this.sound.scratch(1.1);
    await this.drawSvg(el, cursor, activeBuild);
    await this.typeSvgLabels(el, cursor);
    // Paket mulai berjalan setelah peta selesai digambar.
    if (gen === this.buildGen && !this.finished) this.startMapPackets(el);
  }

  private drawSvg(root: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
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
        duration: 1.0 * this.tScale(),
        ease: 'power2.inOut',
        stagger: 0.07,
        onUpdate: () => {
          if (gen !== this.buildGen) return; // Replay/Skip: biarkan tween selesai tanpa efek
          state.p += 0.02;
          activeBuild.progress = Math.min(state.p, 1);
          const rect = root.getBoundingClientRect();
          cursor.tx = rect.left + rect.width * (0.25 + 0.5 * activeBuild.progress);
          cursor.ty = rect.top + rect.height * (0.3 + 0.4 * Math.sin(activeBuild.progress * Math.PI));
        },
        onComplete: () => resolve(),
        onInterrupt: () => resolve(),
      });
    });
  }

  private async buildImage(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
    el.style.opacity = '1';
    this.sound.sweep();
    const rect = el.getBoundingClientRect();
    const state = { p: 0 };
    cursor.ty = rect.top + rect.height / 2;
    await new Promise<void>((resolve) => {
      gsap.to(state, {
        p: 100,
        duration: 1.0 * this.tScale(),
        ease: 'power2.inOut',
        onUpdate: () => {
          if (gen !== this.buildGen) return; // Replay/Skip: biarkan tween selesai tanpa efek
          el.style.clipPath = `inset(0 ${100 - state.p}% 0 0)`;
          cursor.tx = rect.left + (rect.width * state.p) / 100;
          activeBuild.progress = state.p / 100;
        },
        onComplete: () => resolve(),
        onInterrupt: () => resolve(),
      });
    });
    if (gen === this.buildGen) el.style.clipPath = '';
  }

  private async buildCount(el: HTMLElement, cursor: Cursor, activeBuild: ActiveBuild): Promise<void> {
    const gen = this.buildGen;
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
          duration: 1.2 * this.tScale(),
          ease: 'power3.out',
          onUpdate: () => {
            if (gen !== this.buildGen) return; // Replay/Skip: biarkan tween selesai tanpa efek
            counter.textContent = `${Math.round(state.v)}`;
            activeBuild.progress = target ? state.v / target : 1;
            this.sound.tick();
          },
          onComplete: () => resolve(),
          onInterrupt: () => resolve(),
        });
      });
      if (gen === this.buildGen) counter.textContent = `${target}`;
    }
    if (label) await this.typeText(label, cursor, activeBuild);
  }

  // ---------- gerak setelah build: paket peta & strip proyek (Fase 5) ----------

  /**
   * Rute paket di peta: 8 kaki — Angular→Supabase→GitHub, pulang, lalu naik ke
   * "9 peran akses", turun ke "ledger stok", dan kembali ke Angular.
   * paths dalam urutan DOM .map-links: [Angular→Supabase, Supabase→GitHub,
   * Supabase→peran (naik), Supabase→ledger (turun)].
   */
  private mapLegs(paths: SVGGeometryElement[]): Array<{ path: SVGGeometryElement; reverse: boolean }> {
    const [p0, p1, p2, p3] = paths;
    return [
      { path: p0, reverse: false },
      { path: p1, reverse: false },
      { path: p1, reverse: true },
      { path: p2, reverse: false },
      { path: p2, reverse: true },
      { path: p3, reverse: false },
      { path: p3, reverse: true },
      { path: p0, reverse: true },
    ];
  }

  /**
   * Paket di peta sistem: satu titik kecil (r=3,5, warna ink tema) mengelilingi
   * rute 8 kaki secara berulang — tiap kaki ~1,6 detik + jeda 0,4 detik di node.
   * Posisi dihitung manual dengan getPointAtLength (tanpa MotionPathPlugin).
   * Mulai hanya setelah peta selesai dibangun; berhenti bersih via stopMapPackets.
   */
  private startMapPackets(mapEl: HTMLElement): void {
    if (this.mapEl === mapEl && this.mapLoopTween) return; // sudah berjalan
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const svg = mapEl.querySelector('svg');
    const paths = Array.from(mapEl.querySelectorAll<SVGGeometryElement>('.map-links path'));
    if (!svg || paths.length < 4) return;
    this.stopMapPackets();
    this.mapEl = mapEl;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('class', 'map-packet');
    dot.setAttribute('r', '3.5');
    svg.appendChild(dot);
    const start = paths[0].getPointAtLength(0);
    dot.setAttribute('cx', `${start.x}`);
    dot.setAttribute('cy', `${start.y}`);
    this.bindMapHover(mapEl, paths);
    this.runMapLeg(0, dot);
  }

  /** Satu kaki rute, lalu jeda sebentar di node sebelum kaki berikutnya. */
  private runMapLeg(legIdx: number, dot: SVGCircleElement): void {
    const mapEl = this.mapEl;
    if (!mapEl || this.finished) return;
    const paths = Array.from(mapEl.querySelectorAll<SVGGeometryElement>('.map-links path'));
    if (paths.length < 4) return;
    const legs = this.mapLegs(paths);
    const leg = legs[legIdx % legs.length];
    const len = leg.path.getTotalLength();
    const state = { p: leg.reverse ? 1 : 0 };
    this.mapLoopTween = gsap.to(state, {
      p: leg.reverse ? 0 : 1,
      duration: 1.6,
      ease: 'power1.inOut',
      onUpdate: () => {
        if (this.mapEl !== mapEl) return;
        const pt = leg.path.getPointAtLength(state.p * len);
        dot.setAttribute('cx', `${pt.x.toFixed(1)}`);
        dot.setAttribute('cy', `${pt.y.toFixed(1)}`);
      },
      onComplete: () => {
        this.mapLoopDelay = gsap.delayedCall(0.4, () => this.runMapLeg(legIdx + 1, dot));
      },
      onInterrupt: () => { /* dimatikan stopMapPackets: jangan lanjut */ },
    });
  }

  /**
   * Hover node → satu paket langsung menyusuri jalur yang terhubung ke node itu.
   * Pemetaan (jalur selalu menuju/meninggalkan Supabase):
   * Angular→Supabase, Supabase→GitHub, GitHub→Supabase,
   * "9 peran akses"→Supabase, "ledger stok"→Supabase.
   */
  private bindMapHover(mapEl: HTMLElement, paths: SVGGeometryElement[]): void {
    if (this.mapHoverBound.has(mapEl)) return;
    this.mapHoverBound.add(mapEl);
    const rects = Array.from(mapEl.querySelectorAll<SVGRectElement>('.map-nodes rect'));
    const nodePath: Array<{ path: SVGGeometryElement; reverse: boolean }> = [
      { path: paths[0], reverse: false },
      { path: paths[1], reverse: false },
      { path: paths[1], reverse: true },
      { path: paths[2], reverse: true },
      { path: paths[3], reverse: true },
    ];
    rects.forEach((rect, i) => {
      const leg = nodePath[i];
      if (!leg) return;
      rect.addEventListener('mouseenter', () => this.sendMapPacket(mapEl, leg.path, leg.reverse));
    });
    // Label teks di atas node yang sama ikut memicu (indeks teks → indeks node).
    const texts = Array.from(mapEl.querySelectorAll<SVGTextElement>('.map-labels text'));
    const textToNode = [0, 0, 1, 1, 2, 2, 3, 4];
    texts.forEach((t, i) => {
      const leg = nodePath[textToNode[i]];
      if (!leg) return;
      t.addEventListener('mouseenter', () => this.sendMapPacket(mapEl, leg.path, leg.reverse));
    });
  }

  /** Satu paket sekali jalan (1,2 detik) lalu menghilang; loop utama tak terganggu. */
  private sendMapPacket(mapEl: HTMLElement, path: SVGGeometryElement, reverse: boolean): void {
    if (this.mapEl !== mapEl || this.finished || this.mapHoverActive) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const svg = mapEl.querySelector('svg');
    if (!svg) return;
    this.mapHoverActive = true;
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    dot.setAttribute('class', 'map-packet');
    dot.setAttribute('r', '3.5');
    svg.appendChild(dot);
    const len = path.getTotalLength();
    const state = { p: reverse ? 1 : 0 };
    this.mapHoverTween = gsap.to(state, {
      p: reverse ? 0 : 1,
      duration: 1.2,
      ease: 'power1.inOut',
      onUpdate: () => {
        const pt = path.getPointAtLength(state.p * len);
        dot.setAttribute('cx', `${pt.x.toFixed(1)}`);
        dot.setAttribute('cy', `${pt.y.toFixed(1)}`);
      },
      onComplete: () => {
        gsap.to(dot, {
          opacity: 0,
          duration: 0.3,
          onComplete: () => {
            dot.remove();
            this.mapHoverActive = false;
          },
        });
      },
      onInterrupt: () => {
        dot.remove();
        this.mapHoverActive = false;
      },
    });
  }

  /** Hentikan paket peta: bunuh tween/jeda, hapus semua titik, lupakan elemen. */
  private stopMapPackets(): void {
    this.mapLoopTween?.kill();
    this.mapLoopTween = null;
    this.mapLoopDelay?.kill();
    this.mapLoopDelay = null;
    this.mapHoverTween?.kill();
    this.mapHoverTween = null;
    this.mapHoverActive = false;
    document.querySelectorAll('.map-packet').forEach((d) => d.remove());
    this.mapEl = null;
  }

  /**
   * Mulai animasi strip di dalam satu artikel proyek (P.01 alur, P.02 tabungan).
   * Dipanggil saat artikel selesai dibangun; no-op untuk artikel lain.
   */
  private startProjectStrips(article: HTMLElement): void {
    if (this.finished) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const flow = article.querySelector<HTMLElement>('.flow-strip');
    if (flow && !this.flowActive) this.startFlowStrip(flow);
    const save = article.querySelector<HTMLElement>('.save-strip');
    if (save && !this.saveTl) this.startSaveStrip(save);
  }

  private startFlowStrip(strip: HTMLElement): void {
    const card = strip.querySelector<HTMLElement>('.flow-card');
    const nodes = Array.from(strip.querySelectorAll<HTMLElement>('.flow-node'));
    if (!card || nodes.length < 2) return;
    this.flowStrip = strip;
    this.flowActive = true;
    this.runFlowPass();
  }

  /**
   * Satu putaran kartu ORD-001: melompat dari node ke node (lompatan kecil 16px,
   * jeda 0,28 detik di tiap node), lalu kembali cepat ke node awal.
   * Posisi node diukur ulang tiap putaran agar wrap di HP dan resize selalu benar.
   */
  private runFlowPass(): void {
    if (!this.flowActive || !this.flowStrip) return;
    const strip = this.flowStrip;
    const card = strip.querySelector<HTMLElement>('.flow-card');
    const nodes = Array.from(strip.querySelectorAll<HTMLElement>('.flow-node'));
    if (!card || nodes.length < 2) return;
    this.flowTl?.kill();
    const sRect = strip.getBoundingClientRect();
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const pts = nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return {
        x: r.left - sRect.left + r.width / 2 - cw / 2,
        y: r.top - sRect.top + r.height / 2 - ch / 2,
      };
    });
    const tl = gsap.timeline({
      onComplete: () => {
        if (this.flowActive) this.runFlowPass();
      },
    });
    this.flowTl = tl;
    tl.set(card, { opacity: 1, x: pts[0].x, y: pts[0].y });
    for (let i = 1; i < pts.length; i++) {
      tl.to(card, { x: pts[i].x, y: pts[i].y - 16, duration: 0.22, ease: 'power2.out' });
      tl.to(card, { y: pts[i].y, duration: 0.16, ease: 'power2.in' });
      tl.to({}, { duration: 0.28 }); // diam sejenak di node
    }
    // Kembali ke node awal: lompat cepat mundur tanpa jeda.
    for (let i = pts.length - 2; i >= 0; i--) {
      tl.to(card, { x: pts[i].x, y: pts[i].y, duration: 0.14, ease: 'power1.inOut' });
    }
  }

  /**
   * Bar tabungan Nestly: terisi 0% → 72% (2,4 detik), tahan 1,2 detik,
   * kembali ke 0% (0,6 detik), lalu ulang setelah jeda 0,8 detik.
   * Data rekaan: target Rp5.000.000, 72% = Rp3.600.000 terkumpul.
   */
  private startSaveStrip(strip: HTMLElement): void {
    const fill = strip.querySelector<HTMLElement>('.save-fill');
    const pct = strip.querySelector<HTMLElement>('.save-pct');
    if (!fill || !pct) return;
    this.saveStrip = strip;
    const state = { v: 0 };
    gsap.set(fill, { width: '0%' });
    pct.textContent = '0%';
    const tl = gsap.timeline({ repeat: -1, repeatDelay: 0.8 });
    tl.to(fill, { width: '72%', duration: 2.4, ease: 'power2.inOut' }, 0);
    tl.to(
      state,
      {
        v: 72,
        duration: 2.4,
        ease: 'power2.inOut',
        onUpdate: () => {
          pct.textContent = `${Math.round(state.v)}%`;
        },
      },
      0
    );
    tl.to({}, { duration: 1.2 }); // tahan di 72%
    tl.to(fill, { width: '0%', duration: 0.6, ease: 'power2.inOut' });
    tl.to(
      state,
      {
        v: 0,
        duration: 0.6,
        ease: 'power2.inOut',
        onUpdate: () => {
          pct.textContent = `${Math.round(state.v)}%`;
        },
      },
      '<'
    );
    this.saveTl = tl;
  }

  /**
   * Keadaan statis strip (Skip / reveal instan / mesin mati): kartu di node
   * pertama, bar tabungan terisi penuh 72%.
   */
  private settleProjectStrips(article: HTMLElement): void {
    const flow = article.querySelector<HTMLElement>('.flow-strip');
    if (flow) {
      const card = flow.querySelector<HTMLElement>('.flow-card');
      const first = flow.querySelector<HTMLElement>('.flow-node');
      if (card && first) {
        const sRect = flow.getBoundingClientRect();
        const r = first.getBoundingClientRect();
        gsap.set(card, {
          opacity: 1,
          x: r.left - sRect.left + r.width / 2 - card.offsetWidth / 2,
          y: r.top - sRect.top + r.height / 2 - card.offsetHeight / 2,
        });
      }
    }
    const save = article.querySelector<HTMLElement>('.save-strip');
    if (save) {
      const fill = save.querySelector<HTMLElement>('.save-fill');
      const pct = save.querySelector<HTMLElement>('.save-pct');
      if (fill) gsap.set(fill, { width: '72%' });
      if (pct) pct.textContent = '72%';
    }
  }

  /**
   * Matikan semua gerak pasca-build (peta, strip P.01/P.02) dan kembalikan
   * strip ke keadaan statis. Dipakai Skip / Swarm off / failSafe / Replay /
   * destroy — agar tak ada tween atau loop yang tertinggal.
   */
  private stopAfterBuildMotion(): void {
    this.stopMapPackets();
    this.flowActive = false;
    this.flowTl?.kill();
    this.flowTl = null;
    this.flowStrip = null;
    this.saveTl?.kill();
    this.saveTl = null;
    this.saveStrip = null;
    document.querySelectorAll<HTMLElement>('.project').forEach((a) => this.settleProjectStrips(a));
  }

  // ---------- render ----------

  private loop = (): void => {
    if (!this.running || !this.ctx || !this.canvas) return;
    const ctx = this.ctx;
    const now = performance.now();
    const dt = Math.min(Math.max((now - this.lastFrameAt) / 1000, 0), 0.05) || 0.016;
    this.lastFrameAt = now;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    // Rotasi ring: satu putaran penuh ~24 detik, kaku sebagai satu formasi.
    this.ringAngle += (Math.PI * 2 / 24) * dt;

    // Pusat ring mengikuti pointer (atau kotak hover) dengan halus, bukan teleport.
    if (!this.isTouch) {
      this.updateHoverTarget();
      let anchor: { x: number; y: number };
      if (this.hoverTarget) {
        const r = this.hoverTarget.getBoundingClientRect();
        anchor = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      } else if (this.mouse.x >= 0) {
        anchor = this.mouse;
      } else {
        anchor = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      }
      this.ringCenter.x += (anchor.x - this.ringCenter.x) * 0.08;
      this.ringCenter.y += (anchor.y - this.ringCenter.y) * 0.08;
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

    this.cursors.forEach((c, i) => {
      c.wobble += 0.05;

      if (!c.busy) {
        if (this.isTouch) {
          // Perangkat sentuh: tak ada pointer — hanyut pelan, amplitudo kecil.
          if (now > c.idleAt) {
            c.tx = Math.min(Math.max(c.x + (Math.random() - 0.5) * 240, 20), window.innerWidth - 20);
            c.ty = Math.min(Math.max(c.y + (Math.random() - 0.5) * 180, 20), window.innerHeight - 20);
            c.idleAt = now + 2200 + Math.random() * 1800;
          }
        } else if (now < this.scatterUntil) {
          // Baru diklik: target sebar sudah dipasang di onPointerDown; diam.
        } else {
          // Formasi: ring di sekitar pointer, atau keliling kotak yang di-hover.
          const t = this.formationTarget(i);
          c.tx = t.x;
          c.ty = t.y;
        }
      }

      const scattering = !c.busy && !this.isTouch && now < this.scatterUntil;
      const ease = c.busy ? 0.14 : this.isTouch ? 0.02 : scattering ? 0.16 : 0.1;
      c.x += (c.tx - c.x) * ease;
      c.y += (c.ty - c.y) * ease;
      // Formasi ring harus tenang: tanpa goyangan. Hanya hanyutan sentuh yang bergoyang pelan.
      const inFormation = !c.busy && !this.isTouch && !scattering;
      const wx = inFormation || c.busy ? 0 : Math.sin(c.wobble) * 1.5;
      const wy = inFormation || c.busy ? 0 : Math.cos(c.wobble * 1.3) * 1.5;
      this.drawCursor(ctx, c.x + wx, c.y + wy, c, now);
      if (c.crosshair) this.drawCrosshair(ctx, c);
    });

    this.raf = requestAnimationFrame(this.loop);
  };

  private drawSelection(ctx: CanvasRenderingContext2D, a: ActiveBuild): void {
    const rect = a.el.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) return;
    const color = this.cursorColor();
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
    if (a.showBadge) {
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
    }
    ctx.restore();
  }

  /** Crosshair selebar viewport + badge ukuran hidup di samping kursor (saat menyeret kotak). */
  private drawCrosshair(ctx: CanvasRenderingContext2D, c: Cursor): void {
    const color = this.cursorColor();
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(c.x + 0.5, 0);
    ctx.lineTo(c.x + 0.5, window.innerHeight);
    ctx.moveTo(0, c.y + 0.5);
    ctx.lineTo(window.innerWidth, c.y + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
    const label = `${c.dragW} × ${c.dragH}`;
    ctx.font = '10px "Geist Mono", monospace';
    const w = ctx.measureText(label).width + 12;
    const bx = Math.min(c.x + 14, window.innerWidth - w - 8);
    const by = Math.min(c.y + 18, window.innerHeight - 24);
    ctx.beginPath();
    ctx.roundRect(bx, by, w, 16, 4);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.fillStyle = this.contrast;
    ctx.fillText(label, bx + 6, by + 11.5);
    ctx.restore();
  }

  private drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number, c: Cursor, now: number): void {
    const color = this.cursorColor();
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

    // Hanya tiga kursor berlabel (implement/review/verify); sisanya panah polos.
    if (c.name) {
      ctx.font = '10px "Geist Mono", monospace';
      const w = ctx.measureText(c.name).width + 12;
      ctx.beginPath();
      ctx.roundRect(10, 14, w, 16, 8);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.fillStyle = this.contrast;
      ctx.fillText(c.name, 16, 25.5);
    }

    if (c.caret && Math.floor(now / 400) % 2 === 0) {
      ctx.fillStyle = color;
      ctx.fillRect(-2, -2, 2, 20);
    }

    // Nib pena di ujung panah saat menggambar garis pembatas.
    if (c.pen) {
      ctx.beginPath();
      ctx.arc(7, 18, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = this.contrast;
      ctx.fill();
    }
    ctx.restore();
  }
}
