import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import Header from './components/Header';
import MenuOverlay from './components/MenuOverlay';
import Cursor from './components/Cursor';
import Loader from './components/Loader';
import Hero from './components/Hero';
import Selected from './components/Selected';
import Archive from './components/Archive';
import Published from './components/Published';
import Info from './components/Info';
import { finePointer, prefersReducedMotion, type NavDetail } from './lib/motion';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [loading, setLoading] = useState(() => !prefersReducedMotion());
  const [loaderMounted, setLoaderMounted] = useState(() => !prefersReducedMotion());
  const lenisRef = useRef<Lenis | null>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);
  const lockCount = useRef(0);
  const transitioning = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Lenis smooth scroll kental, terintegrasi ticker GSAP ScrollTrigger.
  useEffect(() => {
    if (prefersReducedMotion() || !finePointer()) return;
    const lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
    lenisRef.current = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Kunci scroll saat drawer/menu terbuka.
  useEffect(() => {
    const onLock = (e: Event) => {
      const locked = (e as CustomEvent<boolean>).detail;
      lockCount.current = Math.max(0, lockCount.current + (locked ? 1 : -1));
      if (lockCount.current > 0 || transitioning.current) lenisRef.current?.stop();
      else lenisRef.current?.start();
    };
    window.addEventListener('porto:scroll-lock', onLock);
    return () => window.removeEventListener('porto:scroll-lock', onLock);
  }, []);

  // Navigasi antar-section ala mschristensen (satu halaman, rasa rute):
  // klik nav header = fade-through-dark; klik menu overlay = wipe panel
  // hijau pucat miring -2,5deg. Swap instan di balik cover, reveal jalan
  // saat cover membuka, indikator aktif pindah bersama halaman baru.
  useEffect(() => {
    let busy = false;
    let queued: NavDetail | null = null;

    const jump = (id: string) => {
      const el = id === 'top' ? null : document.getElementById(id);
      const y = el ? el.getBoundingClientRect().top + window.scrollY - 8 : 0;
      if (lenisRef.current) lenisRef.current.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
      ScrollTrigger.refresh();
      return el;
    };

    // Reveal section tujuan ditangani ScrollTrigger reversible di bawah:
    // lompatan posisi memicu play/reverse yang sama seperti scroll biasa,
    // jadi animasinya tetap hidup dua arah setelah navigasi fade/wipe.
    // Di sini cukup indikator aktif + pill outline transparan lalu terisi.
    const reveal = (id: string) => {
      window.dispatchEvent(new CustomEvent<string>('porto:active', { detail: id }));
      gsap.fromTo('.menu-pill',
        { backgroundColor: 'rgba(6, 35, 31, 0)', boxShadow: '0 0 0 1px rgba(242,242,240,0.65)' },
        { backgroundColor: '', boxShadow: '', duration: 0.6, delay: 0.15,
          ease: 'power2.out', clearProps: 'backgroundColor,boxShadow' });
      const el = id === 'top' ? null : document.getElementById(id);
      el?.setAttribute('tabindex', '-1');
      el?.focus({ preventScroll: true });
    };

    const run = (nav: NavDetail) => {
      busy = true;
      transitioning.current = true;
      lenisRef.current?.stop();
      const done = () => {
        busy = false;
        transitioning.current = false;
        lenisRef.current?.start();
        if (queued) { const q = queued; queued = null; run(q); }
      };
      const swap = () => { setMenuOpen(false); jump(nav.id); reveal(nav.id); };

      if (nav.source === 'wipe' && wipeRef.current) {
        const panel = wipeRef.current;
        const travel = window.innerHeight * 1.18;
        gsap.timeline({ onComplete: done })
          .set(panel, { visibility: 'visible' })
          .fromTo(panel, { y: travel, rotate: -2.5 },
            { y: 0, duration: 0.8, ease: 'power3.inOut' })
          .add(swap)
          .to(panel, { y: -travel, duration: 0.8, ease: 'power3.inOut' }, '+=0.05')
          .set(panel, { visibility: 'hidden' });
      } else if (fadeRef.current) {
        const cover = fadeRef.current;
        gsap.timeline({ onComplete: done })
          .set(cover, { visibility: 'visible' })
          .fromTo(cover, { opacity: 0 },
            { opacity: 1, duration: 0.5, ease: 'power2.inOut' })
          .add(swap)
          .to(cover, { opacity: 0, duration: 0.65, ease: 'power2.out' }, '+=0.05')
          .set(cover, { visibility: 'hidden' });
      } else { swap(); done(); }
    };

    const onNav = (e: Event) => {
      const nav = (e as CustomEvent<NavDetail>).detail;
      if (nav.id !== 'top' && !document.getElementById(nav.id)) return;
      if (prefersReducedMotion()) {
        setMenuOpen(false);
        jump(nav.id);
        window.dispatchEvent(new CustomEvent<string>('porto:active', { detail: nav.id }));
        return;
      }
      if (busy) { queued = nav; return; } // klik beruntun: tujuan terakhir diantre
      run(nav);
    };
    window.addEventListener('porto:navigate', onNav);
    return () => window.removeEventListener('porto:navigate', onNav);
  }, []);

  // Koreografi reveal reversible mengikuti scroll (permintaan Rezi):
  // scroll ke bawah elemen muncul pelan (fade + rise + blur halus,
  // 1,25-1,6 dtk, power3.out, stagger lembut antar-saudara), scroll ke
  // atas elemen ikut hilang lagi dengan halus, scroll ke bawah lagi
  // animasinya muncul lagi dari awal. toggleActions play/reverse dua
  // arah: elemen hanya tampil selama berada di zona viewport-nya.
  // Bukan scrub, jadi saat diam tidak berkedip dan tidak setengah tampil.
  useEffect(() => {
    if (loading) return;
    if (prefersReducedMotion()) return;
    const mobile = window.matchMedia('(max-width: 640px)').matches;
    // Mobile: trigger sedikit lebih dalam + gerak lebih pendek agar
    // scroll sentuh yang cepat tidak terasa terlalu sensitif.
    const startAt = mobile ? 'top 90%' : 'top 88%';
    const rise = mobile ? 34 : 48;
    const blur = mobile ? 4 : 6;
    const TOGGLE = 'play reverse play reverse' as const;

    // Stagger lembut: urutan elemen di antara saudara reveal-nya.
    const siblingDelay = (el: HTMLElement) => {
      const parent = el.parentElement;
      if (!parent) return 0;
      const sibs = parent.querySelectorAll(':scope > [data-reveal]');
      const i = Array.from(sibs).indexOf(el);
      return i > 0 ? Math.min(i, 4) * 0.09 : 0;
    };

    const revealEl = (el: HTMLElement) => {
      gsap.fromTo(el,
        { opacity: 0, y: rise, scale: 0.985, filter: `blur(${blur}px)` },
        { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)',
          duration: mobile ? 1.25 : 1.4, delay: siblingDelay(el),
          ease: 'power3.out',
          scrollTrigger: { trigger: el, start: startAt, end: 'bottom top',
            toggleActions: TOGGLE } });
    };

    const ctx = gsap.context(() => {
      // Hero: muncul setelah loader, hilang pelan saat hero ditinggal
      // scroll ke bawah, muncul lagi saat kembali scroll ke atas.
      gsap.utils.toArray<HTMLElement>('.hero-in').forEach((el, i) => {
        gsap.fromTo(el,
          { opacity: 0, y: mobile ? 40 : 54, filter: 'blur(10px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 1.4,
            delay: i * 0.12, ease: 'power3.out',
            scrollTrigger: { trigger: '.hero', start: 'top 95%',
              end: 'bottom 15%', toggleActions: TOGGLE } });
      });

      // Headline section + judul kontak: mask + blur, paling pelan.
      gsap.utils.toArray<HTMLElement>('.section__head h2, .contact__title').forEach((el) => {
        gsap.fromTo(el,
          { opacity: 0, y: mobile ? 48 : 72, filter: 'blur(12px)',
            clipPath: 'inset(0 0 100% 0)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', clipPath: 'inset(0 0 0% 0)',
            duration: 1.6, ease: 'power3.out',
            scrollTrigger: { trigger: el, start: mobile ? 'top 92%' : 'top 88%',
              end: 'bottom top', toggleActions: TOGGLE } });
      });

      // Semua teks/kartu/baris data-reveal (kartu Archive ditangani
      // terpisah di bawah karena daftarnya berubah saat filter).
      gsap.utils.toArray<HTMLElement>('[data-reveal]:not(.project-card)').forEach((el) => {
        if (el.querySelector(':scope > h2')) {
          // Wadah headline: paragraf pendampingnya ikut reveal pelan,
          // h2-nya sendiri ditangani tween headline di atas.
          el.querySelectorAll<HTMLElement>(':scope > p').forEach(revealEl);
          return;
        }
        revealEl(el);
      });

      // Panel visual strip: clip reveal dari bawah + isi scale/de-blur,
      // reversible juga; parallax scrub ringan tetap jalan di dalamnya.
      gsap.utils.toArray<HTMLElement>('[data-visual]').forEach((el) => {
        const inner = el.firstElementChild as HTMLElement | null;
        gsap.fromTo(el,
          { clipPath: 'inset(100% 0 0 0)' },
          { clipPath: 'inset(0% 0 0 0)', duration: 1.5, ease: 'power3.out',
            scrollTrigger: { trigger: el, start: startAt, end: 'bottom top',
              toggleActions: TOGGLE } });
        if (inner) {
          gsap.fromTo(inner,
            { scale: 1.12, filter: 'blur(10px)' },
            { scale: 1, filter: 'blur(0px)', duration: 1.5, ease: 'power3.out',
              scrollTrigger: { trigger: el, start: startAt, end: 'bottom top',
                toggleActions: TOGGLE } });
          gsap.fromTo(inner, { yPercent: -4 },
            { yPercent: 4, ease: 'none',
              scrollTrigger: { trigger: el, start: 'top bottom',
                end: 'bottom top', scrub: true } });
        }
      });
    });

    // Kartu Archive: konteks sendiri, dibuat ulang setiap filter berubah
    // agar kartu yang baru tampil tetap reversible (yang di viewport
    // langsung muncul pelan berstagger, yang di bawah menunggu scroll).
    let archiveCtx: gsap.Context | null = null;
    const setupArchiveCards = () => {
      archiveCtx?.revert();
      archiveCtx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('.project-card').forEach(revealEl);
      });
      ScrollTrigger.refresh();
    };
    setupArchiveCards();
    window.addEventListener('porto:archive-filter', setupArchiveCards);

    ScrollTrigger.refresh();
    const refreshTimers = [300, 900].map((ms) =>
      window.setTimeout(() => ScrollTrigger.refresh(), ms));
    const onLoad = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoad);
    window.addEventListener('orientationchange', onLoad);
    return () => {
      refreshTimers.forEach(clearTimeout);
      window.removeEventListener('load', onLoad);
      window.removeEventListener('orientationchange', onLoad);
      window.removeEventListener('porto:archive-filter', setupArchiveCards);
      archiveCtx?.revert();
      ctx.revert();
    };
  }, [loading]);

  return (
    <>
      {loaderMounted && (
        <Loader
          onReveal={() => setLoading(false)}
          onDone={() => setLoaderMounted(false)}
        />
      )}
      <div ref={fadeRef} className="nav-fade" aria-hidden="true" />
      <div ref={wipeRef} className="nav-wipe" aria-hidden="true" />
      <Cursor />
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
        onOpenMenu={() => setMenuOpen(true)}
      />
      <MenuOverlay open={menuOpen} onClose={() => setMenuOpen(false)} />
      <main>
        <Hero />
        <Selected />
        <Archive />
        <Published />
        <Info />
      </main>
    </>
  );
}
