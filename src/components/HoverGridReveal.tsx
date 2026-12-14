import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion';

/**
 * HoverGridReveal di zona kontak saja (berhenti sebelum footer): grid ubin canvas yang
 * menyala mengikuti pointer lalu memudar perlahan meninggalkan jejak.
 * Ubin dekat cursor menyala lime, tepinya teal — mengikuti tema
 * emerald situs. Canvas tidak menerima event (pointer-events: none),
 * listener pasif di pembungkusnya, jadi klik tombol WhatsApp/email/
 * portofolio dan scroll vertikal di HP tidak terganggu. Tidur total
 * saat semua ubin padam.
 */

const CELL = 46; // ukuran ubin (px)
const GAP = 2; // celah antar-ubin agar grid-nya terbaca
const RADIUS = 120; // jangkauan nyala di sekitar pointer (px)
const DECAY = 1.7; // laju pudar per detik (eksponensial)
const EPSILON = 0.004; // di bawah ini ubin dianggap padam

export default function HoverGridReveal() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host || prefersReducedMotion()) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cols = 0;
    let rows = 0;
    let energy = new Float32Array(0);
    let raf = 0;
    let running = false;
    let visible = false;
    let lastX = -1;
    let lastY = -1;
    let lastT = 0;
    let lastFrame = 0;
    let swept = false; // sapuan pembuka sekali saat pertama terlihat
    let sweepStart = 0;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const nextCols = Math.ceil(rect.width / CELL) + 1;
      const nextRows = Math.ceil(rect.height / CELL) + 1;
      if (nextCols !== cols || nextRows !== rows) {
        cols = nextCols;
        rows = nextRows;
        energy = new Float32Array(cols * rows);
      }
      draw();
    };

    /** Nyalakan ubin di sekitar titik piksel x,y (gaussian). */
    const ignite = (x: number, y: number, radius: number, strength: number) => {
      const cx = x / CELL;
      const cy = y / CELL;
      const r = radius / CELL;
      const x0 = Math.max(0, Math.floor(cx - r));
      const x1 = Math.min(cols - 1, Math.ceil(cx + r));
      const y0 = Math.max(0, Math.floor(cy - r));
      const y1 = Math.min(rows - 1, Math.ceil(cy + r));
      for (let j = y0; j <= y1; j++) {
        for (let i = x0; i <= x1; i++) {
          const dx = i + 0.5 - cx;
          const dy = j + 0.5 - cy;
          const d2 = (dx * dx + dy * dy) / (r * r);
          if (d2 < 1) {
            const idx = j * cols + i;
            energy[idx] = Math.min(1, energy[idx] + strength * Math.exp(-d2 * 2.6));
          }
        }
      }
      wake();
    };

    const draw = () => {
      const rect = host.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
      const dark = document.documentElement.dataset.theme === 'dark';
      // Isyarat grid samar agar ubinnya terasa ada sebelum disentuh.
      ctx.strokeStyle = dark ? 'rgba(196, 231, 172, 0.05)' : 'rgba(10, 96, 84, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= cols; i++) {
        ctx.moveTo(i * CELL + 0.5, 0);
        ctx.lineTo(i * CELL + 0.5, rect.height);
      }
      for (let j = 0; j <= rows; j++) {
        ctx.moveTo(0, j * CELL + 0.5);
        ctx.lineTo(rect.width, j * CELL + 0.5);
      }
      ctx.stroke();

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const e = energy[j * cols + i];
          if (e < EPSILON) continue;
          const t = Math.min(1, e);
          // Tepi jejak teal, inti nyala lime.
          const r = Math.round((dark ? 96 : 16) + t * (dark ? 78 : 60));
          const g = Math.round((dark ? 190 : 130) + t * (dark ? 32 : 40));
          const b = Math.round((dark ? 172 : 110) - t * (dark ? 50 : 20));
          const alpha = (dark ? 0.62 : 0.4) * Math.pow(t, 1.25);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.fillRect(i * CELL + GAP / 2, j * CELL + GAP / 2, CELL - GAP, CELL - GAP);
        }
      }
    };

    const frame = (now: number) => {
      if (!visible) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
      lastFrame = now;

      // Sapuan pembuka diagonal sekali, biar efeknya ketahuan.
      if (sweepStart > 0) {
        const rect = host.getBoundingClientRect();
        const p = (now - sweepStart) / 1100;
        if (p >= 1) {
          sweepStart = 0;
        } else {
          const x = p * (rect.width + 240) - 120;
          for (let s = 0; s <= 4; s++) {
            ignite(x - s * 26, rect.height * (0.25 + 0.14 * s), 96, 0.32);
          }
        }
      }

      const fade = Math.exp(-DECAY * dt);
      let maxE = 0;
      for (let i = 0; i < energy.length; i++) {
        energy[i] *= fade;
        if (energy[i] > maxE) maxE = energy[i];
      }
      draw();
      if (maxE < EPSILON && sweepStart === 0) {
        energy.fill(0);
        draw(); // tinggal isyarat grid samar, lalu tidur
        running = false;
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!running && visible) {
        running = true;
        lastFrame = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const localPos = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onMove = (e: PointerEvent) => {
      const { x, y } = localPos(e);
      const now = performance.now();
      if (lastX >= 0) {
        const dx = x - lastX;
        const dy = y - lastY;
        const dist = Math.hypot(dx, dy);
        const dt = Math.max(1, now - lastT);
        const speed = dist / dt; // px per ms
        if (dist > 2) {
          const strength = Math.min(0.85, 0.3 + speed * 0.4);
          // Isi celah antar-event agar jejak nyala tidak putus.
          const steps = Math.min(14, Math.ceil(dist / 22));
          for (let s = 1; s <= steps; s++) {
            ignite(lastX + (dx * s) / steps, lastY + (dy * s) / steps, RADIUS, strength / steps ** 0.4);
          }
        }
      } else {
        ignite(x, y, RADIUS, 0.55);
      }
      lastX = x;
      lastY = y;
      lastT = now;
    };

    const onDown = (e: PointerEvent) => {
      const { x, y } = localPos(e);
      ignite(x, y, RADIUS * 1.7, 1);
      lastX = x;
      lastY = y;
      lastT = performance.now();
    };

    const onLeave = () => {
      lastX = -1;
      lastY = -1;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? false;
        if (visible) {
          if (!swept) {
            swept = true;
            sweepStart = performance.now();
          }
          wake();
        }
      },
      { threshold: 0 },
    );
    io.observe(host);

    // Pasif: tidak pernah memblokir klik tombol atau scroll sentuh.
    host.addEventListener('pointermove', onMove, { passive: true });
    host.addEventListener('pointerdown', onDown, { passive: true });
    host.addEventListener('pointerleave', onLeave, { passive: true });
    host.addEventListener('pointercancel', onLeave, { passive: true });

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener('pointermove', onMove);
      host.removeEventListener('pointerdown', onDown);
      host.removeEventListener('pointerleave', onLeave);
      host.removeEventListener('pointercancel', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="contact-zone__grid" aria-hidden="true" />;
}
