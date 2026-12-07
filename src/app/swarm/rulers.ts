/**
 * Penggaris ala Figma di tepi atas dan kiri viewport.
 *
 * - Tick tiap 10px (pendek), tick panjang tiap 50px, angka tiap 100px.
 * - Angka mengikuti koordinat dokumen (bukan viewport): saat halaman di-scroll,
 *   isi penggaris bergeser mengikuti scroll.
 * - Digambar di canvas dan digambar ulang saat scroll (di-throttle lewat rAF),
 *   resize, atau ganti tema — murah, tanpa satu DOM pun per tick.
 * - Monokrom, mengikuti variabel tema situs (--bg, --ink-3, --line).
 * - z-index 45: di bawah gerbang (100) dan kanvas kursor (50), di atas konten.
 * - pointer-events: none, jadi tidak pernah menghalangi klik.
 */
export class Rulers {
  private top: HTMLCanvasElement | null = null;
  private left: HTMLCanvasElement | null = null;
  private raf = 0;
  private themeObs: MutationObserver | null = null;
  /** Animasi muncul hanya dimainkan sekali per sesi. */
  private animated = false;
  private appearTimer = 0;
  /** Tebal penggaris: 22px di desktop, 14px di HP (hemat ruang). */
  private size(): number {
    return window.innerWidth < 640 ? 14 : 22;
  }

  create(): void {
    if (this.top || this.left) return;
    const mk = (id: string): HTMLCanvasElement => {
      const c = document.createElement('canvas');
      c.id = id;
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:fixed;pointer-events:none;z-index:45;';
      document.body.appendChild(c);
      return c;
    };
    this.top = mk('swarm-ruler-top');
    this.left = mk('swarm-ruler-left');
    this.top.style.top = '0';
    this.top.style.left = '0';
    this.left.style.top = `${this.size()}px`;
    this.left.style.left = '0';
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize);
    this.themeObs = new MutationObserver(() => this.draw());
    this.themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    this.draw();
    this.playAppear();
  }

  /**
 * Animasi muncul sekali per sesi: penggaris atas meluncur masuk dari kiri
 * (1,4 detik), penggaris kiri menyusul dari atas (stagger 0,25 detik) —
 * sengaja pelan supaya gerakannya terbaca jelas sebagai animasi. Tanpa
 * animasi bila prefers-reduced-motion aktif.
 *
 * URUTAN PENTING: transform dipasang DULU tanpa transition (langsung
 * menempel di luar layar), reflow, BARU transition dipasang, lalu transform
 * dihapus di frame berikut. Kalau transition dipasang dulu, penempatan
 * awalnya ikut teranimasikan dan langsung diinterupsi — yang terlihat
 * cuma kedipan ~80 ms, bukan luncuran penuh (terbukti di Chromium headless).
 */
private playAppear(): void {
  if (this.animated || !this.top || !this.left) return;
  this.animated = true;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const top = this.top;
  const left = this.left;
  const ease = 'cubic-bezier(0.22, 1, 0.36, 1)';
  // 1) Posisi awal DULU, tanpa transition — langsung di luar layar.
  top.style.transform = 'translateX(-100%)';
  left.style.transform = 'translateY(-100%)';
  // 2) Paksa reflow supaya posisi awal terkunci sebagai nilai saat ini.
  void top.offsetWidth;
  void left.offsetWidth;
  // 3) BARU pasang transition.
  top.style.transition = `transform 1.4s ${ease}`;
  left.style.transition = `transform 1.4s ${ease} 0.25s`;
  // 4) Hapus transform di frame berikut — transisi berjalan penuh.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (!this.top || !this.left) return;
      top.style.transform = '';
      left.style.transform = '';
    });
  });
  // Bersihkan transition setelah animasi selesai (1,4 dtk + stagger 0,25 dtk).
  this.appearTimer = window.setTimeout(() => {
    top.style.transition = '';
    left.style.transition = '';
    this.appearTimer = 0;
  }, 2000);
}

  destroy(): void {
    window.removeEventListener('scroll', this.onScroll);
    window.removeEventListener('resize', this.onResize);
    this.themeObs?.disconnect();
    this.themeObs = null;
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    clearTimeout(this.appearTimer);
    this.appearTimer = 0;
    this.top?.remove();
    this.left?.remove();
    this.top = null;
    this.left = null;
  }

  private onScroll = (): void => {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => {
      this.raf = 0;
      this.draw();
    });
  };

  private onResize = (): void => {
    this.draw();
  };

  private colors(): { bg: string; ink: string; line: string } {
    const cs = getComputedStyle(document.documentElement);
    const v = (name: string, fallback: string): string => cs.getPropertyValue(name).trim() || fallback;
    return { bg: v('--bg', '#fbfbfa'), ink: v('--ink-3', '#8a8a8a'), line: v('--line', '#e4e4e0') };
  }

  private setup(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D | null {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.max(Math.round(w * dpr), 1);
    const ph = Math.max(Math.round(h * dpr), 1);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  private draw(): void {
    if (!this.top || !this.left) return;
    const { bg, ink, line } = this.colors();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sx = window.scrollX;
    const sy = window.scrollY;
    const S = this.size();
    const small = S <= 16;
    // Tick dan angka mengecil mengikuti tebal penggaris (14px di HP).
    const tickLen = (d: number): number =>
      d % 100 === 0 ? (small ? 9 : 12) : d % 50 === 0 ? (small ? 6 : 8) : (small ? 3 : 4);

    // --- penggaris atas: koordinat dokumen = viewport x + scrollX ---
    const tctx = this.setup(this.top, vw, S);
    if (tctx) {
      tctx.clearRect(0, 0, vw, S);
      tctx.fillStyle = bg;
      tctx.fillRect(0, 0, vw, S);
      tctx.strokeStyle = ink;
      tctx.fillStyle = ink;
      tctx.lineWidth = 1;
      tctx.font = small ? '8px "Geist Mono", monospace' : '10px "Geist Mono", monospace';
      const start = Math.floor(sx / 10) * 10;
      for (let d = start; d <= sx + vw; d += 10) {
        const x = Math.round(d - sx) + 0.5;
        const len = tickLen(d);
        tctx.beginPath();
        tctx.moveTo(x, S);
        tctx.lineTo(x, S - len);
        tctx.stroke();
        if (d % 100 === 0) tctx.fillText(String(d), x + 3, small ? S - 3 : S - 14);
      }
      tctx.strokeStyle = line;
      tctx.beginPath();
      tctx.moveTo(0, S - 0.5);
      tctx.lineTo(vw, S - 0.5);
      tctx.stroke();
    }

    // --- penggaris kiri: kanvas mulai S px di bawah viewport,
    //     jadi koordinat dokumen = scrollY + S + y kanvas ---
    const h = Math.max(vh - S, 1);
    const lctx = this.setup(this.left, S, h);
    if (lctx) {
      lctx.clearRect(0, 0, S, h);
      lctx.fillStyle = bg;
      lctx.fillRect(0, 0, S, h);
      lctx.strokeStyle = ink;
      lctx.fillStyle = ink;
      lctx.lineWidth = 1;
      const y0 = sy + S;
      const start = Math.floor(y0 / 10) * 10;
      for (let d = start; d <= y0 + h; d += 10) {
        const y = Math.round(d - y0) + 0.5;
        const len = tickLen(d);
        lctx.beginPath();
        lctx.moveTo(S, y);
        lctx.lineTo(S - len, y);
        lctx.stroke();
        if (d % 100 === 0) {
          // Angka diputar 90° (membaca dari bawah ke atas, seperti Figma).
          lctx.save();
          lctx.font = small ? '8px "Geist Mono", monospace' : '9px "Geist Mono", monospace';
          lctx.translate(small ? S - 9 : S - 11, y + 3);
          lctx.rotate(-Math.PI / 2);
          lctx.fillText(String(d), 0, 0);
          lctx.restore();
        }
      }
      lctx.strokeStyle = line;
      lctx.beginPath();
      lctx.moveTo(S - 0.5, 0);
      lctx.lineTo(S - 0.5, h);
      lctx.stroke();
    }
  }
}