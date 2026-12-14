import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion';

/**
 * Lapisan riak air ASCII di hero: simulasi gelombang dua buffer yang
 * digambar sebagai karakter monospace di canvas. Pointer bergerak
 * membuat riak mengikuti kecepatan, pointer down riak lebih besar.
 * Canvas tidak menerima event (pointer-events: none) — listener
 * dipasang pasif di section hero, jadi klik CTA/nav dan scroll
 * vertikal di HP tidak terganggu.
 *
 * Versi ringan (anti patah-patah):
 * - Sel besar (font 18-20px) + batas kolom/baris: sel simulasi jauh
 *   lebih sedikit daripada versi awal (font 13px).
 * - DPR dikunci 1 (karakter ASCII tidak butuh retina).
 * - Render dibatasi ~30 FPS; simulasi melangkah 2x per frame agar
 *   kecepatan rambat gelombang tetap sama.
 * - Warna dari palet bucket yang sudah jadi (tanpa alokasi string
 *   per sel per frame), fillStyle hanya diganti saat bucket berubah.
 * - Ukuran host di-cache dari ResizeObserver; tidak ada
 *   getBoundingClientRect di loop render/pointer.
 * - Damping lebih kuat + ambang reda lebih tinggi: gelombang cepat
 *   reda, lalu loop tidur total. Berhenti juga saat hero keluar
 *   viewport (sekalian mem-pause animasi grid/glow via class) dan
 *   saat tab tidak aktif.
 */

const CHARS = '·.-~=+x*o';
const DAMPING = 0.94;
const WAVE_SPEED = 0.48; // koefisien rambat gelombang diskret
const MAX_ALPHA = 0.3;
const EPSILON = 0.01; // di bawah ini gelombang dianggap reda
const FRAME_MS = 1000 / 30; // batas render ~30 FPS
const MAX_COLS = 170;
const MAX_ROWS = 60;
const ALPHA_BUCKETS = 8;

/** Palet warna bucket siap pakai untuk tema gelap & terang. */
function buildPalette(crest: string, trough: string): string[][] {
  const make = (rgb: string) =>
    Array.from({ length: ALPHA_BUCKETS }, (_, i) => {
      const t = (i + 1) / ALPHA_BUCKETS;
      const alpha = Math.min(MAX_ALPHA, 0.05 + t * MAX_ALPHA);
      return `rgba(${rgb}, ${alpha.toFixed(3)})`;
    });
  return [make(trough), make(crest)]; // [lembah, puncak]
}
const PALETTE_DARK = buildPalette('196, 231, 172', '110, 199, 186');
const PALETTE_LIGHT = buildPalette('64, 145, 108', '10, 96, 84');

export default function AsciiWater() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host || prefersReducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // HP / layar kecil: sel lebih besar lagi, simulasi lebih ringan.
    const coarse =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    const fontSize = coarse ? 20 : 18;

    let cols = 0;
    let rows = 0;
    let cellW = fontSize * 0.62;
    let cellH = fontSize;
    let hostW = 0;
    let hostH = 0;
    let hostDocX = 0; // posisi host dalam koordinat dokumen (cache)
    let hostDocY = 0;
    let cur = new Float32Array(0);
    let prev = new Float32Array(0);
    let raf = 0;
    let running = false;
    let visible = true;
    let lastX = -1;
    let lastY = -1;
    let lastT = 0;
    let lastDisturbT = 0;
    let lastFrameT = 0;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      hostW = rect.width;
      hostH = rect.height;
      hostDocX = rect.left + window.scrollX;
      hostDocY = rect.top + window.scrollY;
      // DPR dikunci 1: canvas ASCII tidak perlu retina, jauh lebih ringan.
      canvas.width = Math.max(1, Math.round(hostW));
      canvas.height = Math.max(1, Math.round(hostH));
      // Sel membesar bila layar sangat lebar/tinggi agar jumlah sel
      // simulasi tidak pernah meledak.
      cellW = Math.max(fontSize * 0.62, hostW / MAX_COLS);
      cellH = Math.max(fontSize, hostH / MAX_ROWS);
      ctx.font = `${Math.round(cellH)}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      ctx.textBaseline = 'top';
      cols = Math.ceil(hostW / cellW) + 1;
      rows = Math.ceil(hostH / cellH) + 1;
      cur = new Float32Array(cols * rows);
      prev = new Float32Array(cols * rows);
    };

    /** Tambahkan gundukan gelombang (gaussian) di posisi piksel x,y. */
    const disturb = (x: number, y: number, radiusPx: number, strength: number) => {
      const cx = x / cellW;
      const cy = y / cellH;
      const r = Math.max(1, radiusPx / cellW);
      const x0 = Math.max(1, Math.floor(cx - r));
      const x1 = Math.min(cols - 2, Math.ceil(cx + r));
      const y0 = Math.max(1, Math.floor(cy - r));
      const y1 = Math.min(rows - 2, Math.ceil(cy + r));
      const aspect = cellH / cellW;
      for (let j = y0; j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          const dx = i - cx;
          const dy = (j - cy) * aspect;
          const d2 = (dx * dx + dy * dy) / (r * r);
          if (d2 < 1) cur[j * cols + i] += strength * Math.exp(-d2 * 3);
        }
      }
      wake();
    };

    const step = () => {
      const c2 = WAVE_SPEED * WAVE_SPEED;
      let maxAbs = 0;
      for (let j = 1; j < rows - 1; j++) {
        const row = j * cols;
        for (let i = 1; i < cols - 1; i++) {
          const idx = row + i;
          const lap =
            cur[idx - 1] + cur[idx + 1] + cur[idx - cols] + cur[idx + cols] - 4 * cur[idx];
          const next = cur[idx] + (cur[idx] - prev[idx]) * DAMPING + c2 * lap;
          prev[idx] = next;
          const a = next < 0 ? -next : next;
          if (a > maxAbs) maxAbs = a;
        }
      }
      const swap = cur;
      cur = prev;
      prev = swap;
      return maxAbs;
    };

    const draw = () => {
      ctx.clearRect(0, 0, hostW, hostH);
      const palette =
        document.documentElement.dataset.theme === 'dark' ? PALETTE_DARK : PALETTE_LIGHT;
      let lastStyle = '';
      for (let j = 0; j < rows; j++) {
        const row = j * cols;
        const y = j * cellH;
        for (let i = 0; i < cols; i++) {
          const h = cur[row + i];
          const a = h < 0 ? -h : h;
          if (a < EPSILON) continue;
          const t = a * 1.6 > 1 ? 1 : a * 1.6;
          const bucket = Math.min(ALPHA_BUCKETS - 1, (t * ALPHA_BUCKETS) | 0);
          const style = palette[h >= 0 ? 1 : 0][bucket];
          if (style !== lastStyle) {
            ctx.fillStyle = style;
            lastStyle = style;
          }
          const ch = CHARS[Math.min(CHARS.length - 1, (t * CHARS.length) | 0)];
          ctx.fillText(ch, i * cellW, y);
        }
      }
    };

    const frame = (now: number) => {
      if (!visible || document.hidden) {
        running = false;
        return;
      }
      raf = requestAnimationFrame(frame);
      // Batas ~30 FPS: frame yang terlalu rapat dilewati.
      if (now - lastFrameT < FRAME_MS) return;
      lastFrameT = now;
      // Dua langkah simulasi per frame render: rambat gelombang tetap
      // secepat versi 60 FPS, biaya gambar separuhnya.
      step();
      const maxAbs = step();
      draw();
      if (maxAbs < EPSILON) {
        // Gelombang reda: bersihkan dan tidur sampai riak berikutnya.
        cancelAnimationFrame(raf);
        ctx.clearRect(0, 0, hostW, hostH);
        running = false;
      }
    };

    const wake = () => {
      if (!running && visible && !document.hidden) {
        running = true;
        lastFrameT = 0;
        raf = requestAnimationFrame(frame);
      }
    };

    const localPos = (e: PointerEvent) => ({
      x: e.clientX + window.scrollX - hostDocX,
      y: e.clientY + window.scrollY - hostDocY,
    });

    const onMove = (e: PointerEvent) => {
      const { x, y } = localPos(e);
      const now = performance.now();
      if (lastX >= 0) {
        const dx = x - lastX;
        const dy = y - lastY;
        const dist = Math.hypot(dx, dy);
        // Throttle: riak baru hanya bila pointer cukup jauh bergerak
        // atau cukup lama sejak riak terakhir.
        if (dist > 10 && (dist > 28 || now - lastDisturbT > 40)) {
          const dt = Math.max(1, now - lastT);
          const speed = dist / dt; // px per ms
          const strength = Math.min(0.8, 0.1 + speed * 0.5);
          // Isi celah antar-event agar jejak riak tidak putus.
          const steps = Math.min(6, Math.ceil(dist / 24));
          for (let s = 1; s <= steps; s++) {
            disturb(lastX + (dx * s) / steps, lastY + (dy * s) / steps, 30, strength / Math.sqrt(steps));
          }
          lastDisturbT = now;
          lastX = x;
          lastY = y;
          lastT = now;
        }
      } else {
        lastX = x;
        lastY = y;
        lastT = now;
      }
    };

    const onDown = (e: PointerEvent) => {
      const { x, y } = localPos(e);
      disturb(x, y, 70, 1.4);
      lastX = x;
      lastY = y;
      lastT = performance.now();
    };

    const onLeave = () => {
      lastX = -1;
      lastY = -1;
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        running = false;
      }
    };

    resize();
    // Riak pembuka lembut agar efeknya ketahuan tanpa menunggu pointer.
    disturb(hostW * 0.72, hostH * 0.34, 80, 0.9);

    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
        // Sekalian pause animasi grid/glow saat hero di luar layar.
        host.classList.toggle('hero--offscreen', !visible);
        if (visible) {
          wake();
        } else {
          cancelAnimationFrame(raf);
          running = false;
        }
      },
      { threshold: 0 },
    );
    io.observe(host);
    document.addEventListener('visibilitychange', onVisibility);

    // Pasif: tidak pernah memblokir scroll sentuh vertikal.
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerdown', onDown, { passive: true });
    host.addEventListener('pointerleave', onLeave, { passive: true });
    host.addEventListener('pointercancel', onLeave, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      host.classList.remove('hero--offscreen');
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointercancel', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="hero__ascii" aria-hidden="true" />;
}
