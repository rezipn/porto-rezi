import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { finePointer, prefersReducedMotion } from '../lib/motion';

interface Point { x: number; y: number; width: number; born: number; }

const MAGNETIC = '.hero__cta .btn, .menu-pill, .drawer__actions .btn, .drawer__close';
const INTERACTIVE = '[data-cursor], a, button, [role="button"]';
const TEXT_FIELD = 'input, textarea, select, [contenteditable="true"]';

/**
 * Sistem cursor premium (desktop pointer halus saja):
 * titik tengah kecil yang nyaris instan + ring follower berinersia halus
 * (GSAP quickTo), ribbon lime tebal ala coretan marker sebagai bintang
 * utama (jejak memanjang, ekor menipis/memudar ~1,4 detik), tag label
 * miring mengikuti arah gerak saat hover
 * elemen berlabel, preview proyek melayang mengikuti cursor di kartu
 * Selected, dan magnetic attraction pada CTA hero / pill Menu / tombol
 * drawer. Semua visual pointer-events:none sehingga klik native tetap
 * presisi; cursor native disembunyikan kecuali di field teks.
 * Mati total di touch device dan saat prefers-reduced-motion.
 */
export default function Cursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const previewTitleRef = useRef<HTMLSpanElement>(null);
  const previewImgRef = useRef<HTMLImageElement>(null);
  const previewMetaRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!finePointer() || prefersReducedMotion()) return;
    const canvas = canvasRef.current;
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    const preview = previewRef.current;
    const previewTitle = previewTitleRef.current;
    const previewImg = previewImgRef.current;
    const previewMeta = previewMetaRef.current;
    if (!canvas || !dot || !ring || !label || !preview || !previewTitle || !previewMeta) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    document.documentElement.classList.add('has-custom-cursor');

    // DPR dibatasi 1,25: ribbon difference full-screen jauh lebih ringan,
    // tepi coretan marker tetap halus.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
    };
    resize();
    window.addEventListener('resize', resize);

    // Posisi awal di luar layar, muncul halus pada gerakan pertama.
    gsap.set([dot, ring], { x: -100, y: -100, xPercent: -50, yPercent: -50, autoAlpha: 0 });
    gsap.set(preview, { x: -400, y: -400, yPercent: -50 });

    // Titik nyaris mengikuti pointer persis; ring tertinggal dengan inersia;
    // preview paling lambat agar terasa melayang. Transform saja.
    const dotX = gsap.quickTo(dot, 'x', { duration: 0.12, ease: 'power3.out' });
    const dotY = gsap.quickTo(dot, 'y', { duration: 0.12, ease: 'power3.out' });
    const ringX = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3.out' });
    const ringY = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3.out' });
    const previewX = gsap.quickTo(preview, 'x', { duration: 0.55, ease: 'power3.out' });
    const previewY = gsap.quickTo(preview, 'y', { duration: 0.55, ease: 'power3.out' });

    let tx = -100, ty = -100, rx = -100, ry = -100, pvx = 0, prevTx = -100;
    let points: Point[] = [];
    let ribbonDirty = false;
    let visible = false;
    // Hover link/tombol/nav/CTA (bukan kartu proyek): ribbon memudar
    // hilang ala mschristensen, tersisa ring indikator klik yang bersih.
    let ribbonSuppressed = false;
    let ribbonShowTimer: number | undefined;
    const setRibbonSuppressed = (on: boolean) => {
      if (on) {
        window.clearTimeout(ribbonShowTimer);
        if (ribbonSuppressed) return;
        ribbonSuppressed = true;
        gsap.to(canvas, { opacity: 0, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
      } else {
        if (!ribbonSuppressed) return;
        // Jeda singkat sebelum muncul lagi agar berpindah antar link
        // berdekatan (GitHub/LinkedIn/WhatsApp) tidak berkedip.
        window.clearTimeout(ribbonShowTimer);
        ribbonShowTimer = window.setTimeout(() => {
          ribbonSuppressed = false;
          points = [];
          rx = tx; ry = ty;
          gsap.to(canvas, { opacity: 1, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
        }, 90);
      }
    };
    let currentColor = '#aede7a';
    let previewEl: HTMLElement | null = null;

    const colorFor = (el: HTMLElement | null): string => {
      const dark = document.documentElement.dataset.theme === 'dark';
      if (el?.closest('.menu-overlay')) return '#3b2d6b';
      return dark ? '#aede7a' : '#4e8f3a';
    };

    // Ribbon lime ala coretan marker basah (mschristensen): SATU poligon
    // kontinu, bukan segmen-segmen terpisah. Spine dihaluskan Catmull-Rom,
    // lalu di-offset kiri/kanan mengikuti normal tangen; seluruh pita diisi
    // satu warna solid dengan alpha konstan sehingga tidak ada ruas/titik
    // sambungan. Taper hanya dari lebar yang mengecil ke ekor (fade visual),
    // bukan alpha per segmen. Kepala mengikuti pointer dengan smoothing
    // eksponensial frame-rate independent: cepat, tidak kaku, tanpa lag.
    const RIBBON_LIFE = 1300;
    let smoothWidth = 11;
    let lastT = performance.now();
    const ribbonTick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      const px = rx, py = ry;
      const k = 1 - Math.exp(-dt * 20);
      rx += (tx - rx) * k;
      ry += (ty - ry) * k;
      const step = Math.hypot(rx - px, ry - py);
      const speed = dt > 0 ? step / dt : 0;
      const targetWidth = Math.max(10, Math.min(16, 10 + speed * 0.004));
      smoothWidth += (targetWidth - smoothWidth) * (1 - Math.exp(-dt * 8));
      const head = points[points.length - 1];
      if (visible && !ribbonSuppressed && (!head || Math.hypot(rx - head.x, ry - head.y) > 2)) {
        points.push({ x: rx, y: ry, width: smoothWidth, born: now });
        if (points.length > 150) points.splice(0, points.length - 150);
      } else if (head && visible && !ribbonSuppressed) {
        head.x = rx; head.y = ry; head.width = smoothWidth; head.born = now;
      }
      points = points.filter((p) => now - p.born < RIBBON_LIFE);
      if (points.length < 2 && !ribbonDirty) return;
      ribbonDirty = points.length >= 2;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (points.length < 2) return;
      // Resample spine dengan Catmull-Rom: kurva mulus melewati semua titik.
      interface Sample { x: number; y: number; w: number; }
      const samples: Sample[] = [];
      const widthAt = (p: Point) => {
        const age = Math.min(1, (now - p.born) / RIBBON_LIFE);
        return Math.max(0.4, p.width * Math.pow(1 - age, 0.55));
      };
      for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(0, i - 1)], p1 = points[i];
        const p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
        const w1 = widthAt(p1), w2 = widthAt(p2);
        const subdiv = 3; // cukup mulus, alokasi per frame jauh lebih sedikit
        for (let j = 0; j < subdiv; j++) {
          const t = j / subdiv, t2 = t * t, t3 = t2 * t;
          samples.push({
            x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
            y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
            w: w1 + (w2 - w1) * t,
          });
        }
      }
      const last = points[points.length - 1];
      samples.push({ x: last.x, y: last.y, w: widthAt(last) });
      // Offset kiri/kanan sepanjang normal; satu path poligon tertutup.
      const left: { x: number; y: number }[] = [];
      const right: { x: number; y: number }[] = [];
      for (let i = 0; i < samples.length; i++) {
        const a = samples[Math.max(0, i - 1)], b = samples[Math.min(samples.length - 1, i + 1)];
        let nx = -(b.y - a.y), ny = b.x - a.x;
        const len = Math.hypot(nx, ny) || 1;
        nx /= len; ny /= len;
        const half = samples[i].w / 2;
        left.push({ x: samples[i].x + nx * half, y: samples[i].y + ny * half });
        right.push({ x: samples[i].x - nx * half, y: samples[i].y - ny * half });
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.globalAlpha = 1;
      // Difference: #b4ff99 di atas teal #06231f = lime #aedc7a;
      // di atas teks putih = ungu gelap #4b0066; di gambar terbalik.
      ctx.fillStyle = '#b4ff99';
      ctx.beginPath();
      ctx.moveTo(left[0].x, left[0].y);
      for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
      // Kepala bulat menyatu dalam poligon yang sama (tanpa lingkaran terpisah).
      const tipS = samples[samples.length - 1];
      const prevS = samples[samples.length - 2];
      const ang = Math.atan2(tipS.y - prevS.y, tipS.x - prevS.x);
      for (let sIdx = 1; sIdx < 8; sIdx++) {
        const a2 = ang - Math.PI / 2 + (Math.PI * sIdx) / 8;
        ctx.lineTo(tipS.x + Math.cos(a2) * (tipS.w / 2), tipS.y + Math.sin(a2) * (tipS.w / 2));
      }
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
    };
    gsap.ticker.add(ribbonTick);

    /* ---------- Magnetic attraction ---------- */
    interface MagState {
      el: HTMLElement;
      baseCx: number;
      baseCy: number;
      xTo: (v: number) => void;
      yTo: (v: number) => void;
    }
    let mag: MagState | null = null;
    const magCache = new WeakMap<HTMLElement, { xTo: (v: number) => void; yTo: (v: number) => void }>();

    const magBase = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      const ox = Number(gsap.getProperty(el, 'x')) || 0;
      const oy = Number(gsap.getProperty(el, 'y')) || 0;
      return { cx: rect.left + rect.width / 2 - ox, cy: rect.top + rect.height / 2 - oy };
    };

    const releaseMagnetic = () => {
      if (!mag) return;
      const el = mag.el;
      mag = null;
      gsap.to(el, {
        x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.45)', overwrite: 'auto',
        onComplete: () => {
          if (mag?.el === el) return; // sudah ter-engage lagi
          el.classList.remove('is-magnetic');
          gsap.set(el, { clearProps: 'transform' });
        },
      });
    };

    const engageMagnetic = (el: HTMLElement) => {
      el.classList.add('is-magnetic');
      // Pill Menu terpusat via translateX(-50%) CSS; pindahkan ke xPercent
      // GSAP agar tarikan magnetik tidak menggeser titik tengahnya.
      if (el.classList.contains('menu-pill')) {
        gsap.set(el, { x: 0, y: 0, xPercent: -50, scale: 1 });
      }
      let setters = magCache.get(el);
      if (!setters) {
        setters = {
          xTo: gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' }),
          yTo: gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' }),
        };
        magCache.set(el, setters);
      }
      const { cx, cy } = magBase(el);
      mag = { el, baseCx: cx, baseCy: cy, ...setters };
    };

    const onScroll = () => {
      if (!mag) return;
      const { cx, cy } = magBase(mag.el);
      mag.baseCx = cx;
      mag.baseCy = cy;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ---------- Gerakan utama ---------- */
    const setVisible = (on: boolean) => {
      if (visible === on) return;
      visible = on;
      gsap.to([dot, ring], { autoAlpha: on ? 1 : 0, duration: 0.25, ease: 'power2.out', overwrite: 'auto' });
      if (!on) preview.classList.remove('is-on');
    };

    const onMove = (e: MouseEvent) => {
      tx = e.clientX;
      ty = e.clientY;
      const el = e.target as HTMLElement;

      // Field teks: cursor native kembali, custom bersembunyi.
      if (el.closest(TEXT_FIELD)) {
        setVisible(false);
        setRibbonSuppressed(true);
        releaseMagnetic();
        previewEl = null;
        return;
      }
      if (!visible) {
        // Masuk pertama / kembali dari luar jendela: mulai tepat di pointer,
        // tanpa meluncur dari posisi lama dan tanpa jejak ribbon menyapu.
        rx = tx; ry = ty; points = [];
        gsap.set([dot, ring], { x: tx, y: ty });
      }
      setVisible(true);

      dotX(tx); dotY(ty);
      ringX(tx); ringY(ty);

      currentColor = colorFor(el);
      ring.style.setProperty('--cursor-c', currentColor);
      dot.style.background = currentColor;

      const target = el.closest<HTMLElement>(INTERACTIVE);
      // Kartu proyek mempertahankan ribbon + tag label; link/tombol/nav/
      // CTA lain ribbon-nya hilang, ring jadi indikator klik bersih.
      const projectCard = el.closest('[data-preview-title], .project-card, .case-card, .strip__col');
      const clickable = Boolean(target) && !projectCard;
      setRibbonSuppressed(clickable);
      const text = clickable ? '' : (target?.dataset.cursor ?? '');
      const tint = target?.dataset.cursorColor;
      ring.classList.toggle('is-hover', Boolean(target) && !text);
      dot.classList.toggle('is-hover', clickable);
      ring.classList.toggle('is-label', Boolean(text));
      if (label.textContent !== text) label.textContent = text;
      // Lebar pill diukur eksplisit agar morph ring->pill beranimasi mulus
      // (width:auto tidak bisa ditransisikan).
      ring.style.width = text ? `${label.scrollWidth + 38}px` : '';
      ring.style.background = text ? (tint ?? '') : '';
      dot.classList.toggle('is-in-label', Boolean(text));
      // Tag label miring mengikuti arah gerak horizontal, kembali tegak
      // saat berhenti / label hilang (ala tag 'Fancy a drink?' referensi).
      const tilt = text ? Math.max(-16, Math.min(16, (tx - prevTx) * 0.55)) : 0;
      gsap.to(ring, { rotation: tilt, duration: 0.45, ease: 'power3.out', overwrite: 'auto' });
      prevTx = tx;

      // Preview proyek melayang (kartu Selected); Archive punya preview
      // panel kanan sendiri dengan rasa gerak yang sama.
      const card = el.closest<HTMLElement>('[data-preview-title]');
      if (card !== previewEl) {
        previewEl = card;
        if (card) {
          previewTitle.textContent = card.dataset.previewTitle ?? '';
          previewMeta.textContent = card.dataset.previewMeta ?? '';
          preview.style.background = card.dataset.previewTint ?? '';
          if (previewImg) {
            const src = card.dataset.previewImage ?? '';
            if (src) previewImg.src = src;
            previewImg.style.display = src ? '' : 'none';
          }
          // Muncul dari sisi cursor, tidak melompat dari posisi lama.
          gsap.set(preview, { x: tx + 28, y: ty });
          pvx = tx;
        }
        preview.classList.toggle('is-on', Boolean(card));
      }
      if (card) {
        const flip = tx > window.innerWidth - 300;
        previewX(flip ? tx - 268 : tx + 28);
        previewY(Math.max(104, Math.min(window.innerHeight - 104, ty)));
        // Kemiringan subtil mengikuti arah gerak horizontal.
        const tilt = Math.max(-5, Math.min(5, (tx - pvx) * 0.08));
        gsap.to(preview, { rotation: tilt, duration: 0.5, ease: 'power3.out', overwrite: 'auto' });
        pvx = tx;
      }

      // Magnetic: elemen tertarik sebagian ke arah cursor.
      const magEl = el.closest<HTMLElement>(MAGNETIC);
      if (magEl !== (mag?.el ?? null)) {
        releaseMagnetic();
        if (magEl) engageMagnetic(magEl);
      }
      if (mag) {
        const strength = mag.el.classList.contains('menu-pill') ? 0.22 : 0.32;
        const clamp = (v: number) => Math.max(-20, Math.min(20, v));
        mag.xTo(clamp((tx - mag.baseCx) * strength));
        mag.yTo(clamp((ty - mag.baseCy) * strength));
      }
    };

    const onDown = () => {
      ring.classList.add('is-down');
      dot.classList.add('is-down');
      preview.classList.remove('is-on');
    };
    const onUp = () => {
      ring.classList.remove('is-down');
      dot.classList.remove('is-down');
    };
    const onLeave = () => { setVisible(false); releaseMagnetic(); previewEl = null; };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mousedown', onDown, { passive: true });
    window.addEventListener('mouseup', onUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onLeave);

    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', resize);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      gsap.ticker.remove(ribbonTick);
      window.clearTimeout(ribbonShowTimer);
      releaseMagnetic();
      document.documentElement.classList.remove('has-custom-cursor');
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="cursor-ribbon" aria-hidden="true" />
      <div ref={previewRef} className="cursor-preview" aria-hidden="true">
        <img ref={previewImgRef} alt="" />
        <span ref={previewTitleRef} />
        <small ref={previewMetaRef} />
      </div>
      <div ref={ringRef} className="cursor-ring" aria-hidden="true">
        <span ref={labelRef} />
      </div>
      <div ref={dotRef} className="cursor-dot" aria-hidden="true" />
    </>
  );
}
