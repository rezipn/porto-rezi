import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { finePointer, prefersReducedMotion } from '../lib/motion';

interface Point { x: number; y: number; }

const MAGNETIC = '.hero__cta .btn, .menu-pill, .drawer__actions .btn, .drawer__close';
const INTERACTIVE = '[data-cursor], a, button, [role="button"]';
const TEXT_FIELD = 'input, textarea, select, [contenteditable="true"]';

/**
 * Sistem cursor premium (desktop pointer halus saja), gerakannya
 * disamakan dengan zeerp-showcase agar smooth dan tidak patah:
 * SATU loop requestAnimationFrame, semua posisi di-lerp frame-rate
 * independent (kepala/dot + ribbon rate ~19/dtk setara lerp 0,27@60fps
 * showcase, ekor ribbon chain-lag 0,30@60fps per titik, ring dan
 * preview lebih lambat berinersia, rotasi label/preview dan tarikan
 * magnetic juga lerp di loop yang sama). Tidak ada tween baru per
 * mousemove, jadi tidak ada jitter saat event datang beruntun.
 * Hover state tetap: ring membesar di link/tombol, pill label miring
 * mengikuti arah gerak di elemen berlabel, ribbon hilang di elemen
 * klik biasa, preview proyek melayang di kartu Selected, magnetic
 * pada CTA hero / pill Menu / tombol drawer. Semua visual
 * pointer-events:none; cursor native disembunyikan kecuali field teks.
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

    // DPR dibatasi 1,25: ribbon difference full-screen jauh lebih ringan.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    // Target pointer + posisi hasil lerp untuk tiap elemen.
    let tx = -100, ty = -100;
    const head = { x: -100, y: -100 }; // dot + kepala ribbon
    const ringPos = { x: -100, y: -100 };
    const previewPos = { x: -400, y: -400 };
    const previewTgt = { x: -400, y: -400 };
    let ringRot = 0, previewRot = 0;
    let labelOn = false;
    let visible = false;
    let trail: Point[] = [];
    let smoothWidth = 11;
    let ribbonDirty = false;
    // Hover link/tombol/nav/CTA (bukan kartu proyek): ribbon memudar
    // hilang ala mschristensen, tersisa ring indikator klik yang bersih.
    let ribbonSuppressed = false;
    let ribbonShowTimer: number | undefined;
    const setRibbonSuppressed = (on: boolean) => {
      if (on) {
        window.clearTimeout(ribbonShowTimer);
        if (ribbonSuppressed) return;
        ribbonSuppressed = true;
        canvas.style.opacity = '0';
      } else {
        if (!ribbonSuppressed) return;
        // Jeda singkat sebelum muncul lagi agar berpindah antar link
        // berdekatan (GitHub/LinkedIn/WhatsApp) tidak berkedip.
        window.clearTimeout(ribbonShowTimer);
        ribbonShowTimer = window.setTimeout(() => {
          ribbonSuppressed = false;
          trail = [{ x: head.x, y: head.y }];
          canvas.style.opacity = '1';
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

    /* ---------- Magnetic attraction (lerp di loop utama) ---------- */
    interface MagState {
      el: HTMLElement;
      baseCx: number;
      baseCy: number;
      curX: number;
      curY: number;
      tgtX: number;
      tgtY: number;
      releasing: boolean;
    }
    let mag: MagState | null = null;

    const magBase = (el: HTMLElement) => {
      const rect = el.getBoundingClientRect();
      const ox = Number(gsap.getProperty(el, 'x')) || 0;
      const oy = Number(gsap.getProperty(el, 'y')) || 0;
      return { cx: rect.left + rect.width / 2 - ox, cy: rect.top + rect.height / 2 - oy };
    };

    const releaseMagnetic = () => {
      if (!mag || mag.releasing) return;
      mag.releasing = true;
      mag.tgtX = 0;
      mag.tgtY = 0;
    };

    const engageMagnetic = (el: HTMLElement) => {
      el.classList.add('is-magnetic');
      // Pill Menu terpusat via translateX(-50%) CSS; pindahkan ke xPercent
      // GSAP agar tarikan magnetik tidak menggeser titik tengahnya.
      if (el.classList.contains('menu-pill')) {
        gsap.set(el, { x: 0, y: 0, xPercent: -50, scale: 1 });
      }
      const { cx, cy } = magBase(el);
      mag = {
        el, baseCx: cx, baseCy: cy,
        curX: Number(gsap.getProperty(el, 'x')) || 0,
        curY: Number(gsap.getProperty(el, 'y')) || 0,
        tgtX: 0, tgtY: 0, releasing: false,
      };
    };

    const onScroll = () => {
      if (!mag) return;
      const { cx, cy } = magBase(mag.el);
      mag.baseCx = cx;
      mag.baseCy = cy;
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    /* ---------- Satu loop rAF: lerp semua gerakan ---------- */
    // Faktor lerp frame-rate independent: k = 1 - exp(-rate * dt).
    // Rate 19 ~ lerp 0,27/frame @60fps (kepala showcase),
    // rate 21 ~ chain-lag 0,30/frame @60fps (ekor showcase).
    const lerpK = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
    let raf = 0;
    let lastT = performance.now();
    let prevHeadX = head.x;

    const drawRibbon = (dt: number) => {
      if (!visible || ribbonSuppressed) {
        if (ribbonDirty) {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          ribbonDirty = false;
        }
        return;
      }
      // Kepala ribbon = posisi dot hasil lerp; titik baru hanya saat
      // kepala benar-benar bergerak, ekor mengejar berantai (chain-lag)
      // sehingga pita melengkung mulus dan menyusut halus saat berhenti.
      if (!trail.length || Math.hypot(head.x - trail[0].x, head.y - trail[0].y) > 1) {
        trail.unshift({ x: head.x, y: head.y });
      } else {
        trail[0].x = head.x;
        trail[0].y = head.y;
      }
      const kChain = lerpK(21, dt);
      for (let i = 1; i < trail.length; i++) {
        trail[i].x += (trail[i - 1].x - trail[i].x) * kChain;
        trail[i].y += (trail[i - 1].y - trail[i].y) * kChain;
      }
      while (trail.length > 52) trail.pop();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ribbonDirty = trail.length >= 3;
      if (trail.length < 3) return;
      const speed = Math.hypot(trail[0].x - trail[2].x, trail[0].y - trail[2].y);
      const targetWidth = Math.min(26, 11 + speed * 0.6);
      smoothWidth += (targetWidth - smoothWidth) * lerpK(10, dt);
      const left: Point[] = [], right: Point[] = [];
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        const q = trail[Math.min(i + 1, trail.length - 1)];
        const o = trail[Math.max(i - 1, 0)];
        let dx = o.x - q.x, dy = o.y - q.y;
        const len = Math.hypot(dx, dy) || 1;
        dx /= len; dy /= len;
        const w = (smoothWidth / 2) * Math.pow(1 - i / trail.length, 0.85);
        left.push({ x: p.x - dy * w, y: p.y + dx * w });
        right.push({ x: p.x + dy * w, y: p.y - dx * w });
      }
      const poly = [...left, ...right.reverse()];
      ctx.save();
      ctx.scale(dpr, dpr);
      // Difference: #b4ff99 di atas teal = lime; di atas teks putih =
      // ungu gelap; di gambar terbalik. Satu poligon, kurva kuadratik
      // melewati titik tengah antar titik agar tepi tidak patah.
      ctx.fillStyle = '#b4ff99';
      ctx.beginPath();
      ctx.moveTo((poly[0].x + poly[1].x) / 2, (poly[0].y + poly[1].y) / 2);
      for (let i = 1; i < poly.length; i++) {
        const p = poly[i], n = poly[(i + 1) % poly.length];
        ctx.quadraticCurveTo(p.x, p.y, (p.x + n.x) / 2, (p.y + n.y) / 2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;

      const kHead = lerpK(19, dt);
      head.x += (tx - head.x) * kHead;
      head.y += (ty - head.y) * kHead;
      const kRing = lerpK(11, dt);
      ringPos.x += (tx - ringPos.x) * kRing;
      ringPos.y += (ty - ringPos.y) * kRing;
      const kPreview = lerpK(9, dt);
      previewPos.x += (previewTgt.x - previewPos.x) * kPreview;
      previewPos.y += (previewTgt.y - previewPos.y) * kPreview;

      // Kecepatan horizontal kepala -> kemiringan label & preview,
      // di-lerp juga dan kembali tegak sendiri saat gerakan berhenti.
      const vx = (head.x - prevHeadX) / dt;
      prevHeadX = head.x;
      const clamp = (v: number, m: number) => Math.max(-m, Math.min(m, v));
      const ringRotTgt = labelOn ? clamp(vx * 0.012, 16) : 0;
      ringRot += (ringRotTgt - ringRot) * lerpK(10, dt);
      const previewRotTgt = previewEl ? clamp(vx * 0.004, 5) : 0;
      previewRot += (previewRotTgt - previewRot) * lerpK(8, dt);

      dot.style.transform =
        `translate3d(${head.x}px, ${head.y}px, 0) translate(-50%, -50%)`;
      ring.style.transform =
        `translate3d(${ringPos.x}px, ${ringPos.y}px, 0) translate(-50%, -50%) rotate(${ringRot}deg)`;
      preview.style.transform =
        `translate3d(${previewPos.x}px, ${previewPos.y}px, 0) translateY(-50%) rotate(${previewRot}deg)`;

      if (mag) {
        const kMag = lerpK(14, dt);
        mag.curX += (mag.tgtX - mag.curX) * kMag;
        mag.curY += (mag.tgtY - mag.curY) * kMag;
        gsap.set(mag.el, { x: mag.curX, y: mag.curY });
        if (mag.releasing && Math.abs(mag.curX) < 0.1 && Math.abs(mag.curY) < 0.1) {
          const el = mag.el;
          mag = null;
          el.classList.remove('is-magnetic');
          gsap.set(el, { clearProps: 'transform' });
        }
      }

      drawRibbon(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    /* ---------- Event pointer: hanya mencatat target + hover state ---------- */
    const setVisible = (on: boolean) => {
      if (visible === on) return;
      visible = on;
      dot.style.opacity = on ? '1' : '0';
      ring.style.opacity = on ? '1' : '0';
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
        head.x = tx; head.y = ty;
        ringPos.x = tx; ringPos.y = ty;
        prevHeadX = tx;
        trail = [{ x: tx, y: ty }];
      }
      setVisible(true);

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
      labelOn = Boolean(text);
      ring.classList.toggle('is-hover', Boolean(target) && !text);
      dot.classList.toggle('is-hover', clickable);
      ring.classList.toggle('is-label', Boolean(text));
      if (label.textContent !== text) label.textContent = text;
      // Lebar pill diukur eksplisit agar morph ring->pill beranimasi mulus
      // (width:auto tidak bisa ditransisikan).
      ring.style.width = text ? `${label.scrollWidth + 38}px` : '';
      ring.style.background = text ? (tint ?? '') : '';
      dot.classList.toggle('is-in-label', Boolean(text));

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
          previewPos.x = tx + 28;
          previewPos.y = ty;
        }
        preview.classList.toggle('is-on', Boolean(card));
      }
      if (card) {
        const flip = tx > window.innerWidth - 300;
        previewTgt.x = flip ? tx - 268 : tx + 28;
        previewTgt.y = Math.max(104, Math.min(window.innerHeight - 104, ty));
      }

      // Magnetic: elemen tertarik sebagian ke arah cursor.
      const magEl = el.closest<HTMLElement>(MAGNETIC);
      if (magEl && magEl !== (mag?.el ?? null)) {
        releaseMagnetic();
        engageMagnetic(magEl);
      } else if (!magEl) {
        releaseMagnetic();
      }
      if (mag && !mag.releasing) {
        const strength = mag.el.classList.contains('menu-pill') ? 0.22 : 0.32;
        const clampMag = (v: number) => Math.max(-20, Math.min(20, v));
        mag.tgtX = clampMag((tx - mag.baseCx) * strength);
        mag.tgtY = clampMag((ty - mag.baseCy) * strength);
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
      cancelAnimationFrame(raf);
      window.clearTimeout(ribbonShowTimer);
      if (mag) {
        mag.el.classList.remove('is-magnetic');
        gsap.set(mag.el, { clearProps: 'transform' });
      }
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
