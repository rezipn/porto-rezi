import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { finePointer, prefersReducedMotion } from '../lib/motion';
import gsap from 'gsap';
import { projects, type Category, type Project } from '../data/content';
import ProjectDrawer from './ProjectDrawer';
import ZeeShopDashboard from './ZeeShopDashboard';

const FILTERS: Array<'All' | Category> = [
  'All',
  'Web App & ERP',
  'Dashboard & Data',
  'UI & Visual',
];

export default function Archive() {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [detail, setDetail] = useState<Project | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [hoverIdx, setHoverIdx] = useState(0); // baris pertama aktif default
  const [gridHover, setGridHover] = useState(false);
  const showPreview = finePointer() && !prefersReducedMotion();
  const visible = projects.filter((p) => filter === 'All' || p.category === filter);

  // Reveal kartu ditangani ScrollTrigger reversible di App (pelan,
  // hilang saat scroll ke atas, muncul lagi saat scroll ke bawah).
  // Setiap filter berubah, minta App membuat ulang trigger kartunya.
  const firstFilter = useRef(true);
  useLayoutEffect(() => {
    if (firstFilter.current) { firstFilter.current = false; return; }
    window.dispatchEvent(new CustomEvent('porto:archive-filter'));
  }, [filter]);

  // Preview melayang mengikuti cursor (x+y) via gsap.quickTo dengan lag
  // halus, muncul hanya saat cursor menempel di kartu, isi crossfade.
  const quickX = useRef<((v: number) => void) | null>(null);
  const quickY = useRef<((v: number) => void) | null>(null);
  const previewOn = useRef(false);
  useEffect(() => {
    if (!showPreview || !previewRef.current) return;
    quickX.current = gsap.quickTo(previewRef.current, 'x', {
      duration: 0.55, ease: 'power3.out',
    });
    quickY.current = gsap.quickTo(previewRef.current, 'y', {
      duration: 0.55, ease: 'power3.out',
    });
  }, [showPreview]);
  const movePreview = (clientX: number, clientY: number) => {
    if (!previewRef.current) return;
    const W = 340, H = 400, GAP = 28;
    // Di kanan cursor; flip ke kiri dekat tepi kanan layar.
    let x = clientX + GAP;
    if (x + W > window.innerWidth - 16) x = clientX - GAP - W;
    x = Math.max(16, Math.min(window.innerWidth - W - 16, x));
    const y = Math.max(16, Math.min(window.innerHeight - H - 16, clientY - H / 2));
    if (!previewOn.current) {
      // Muncul langsung di posisi cursor, tidak terbang dari pojok.
      gsap.set(previewRef.current, { x, y });
      previewOn.current = true;
    }
    quickX.current?.(x);
    quickY.current?.(y);
  };

  return (
    <section className="section" id="archive">
      <div className="section__head" data-reveal>
        <h2>The Ongoing Record</h2>
        <p>
          {projects.length} real works: web apps &amp; ERP systems I have
          built, data dashboards, and UI/visual explorations from Figma
          &amp; Dribbble.
        </p>
      </div>

      <div className="filters" data-reveal role="tablist" aria-label="Project category filter">
        {FILTERS.map((f) => {
          const count = f === 'All' ? projects.length : projects.filter((p) => p.category === f).length;
          return (
            <button
              key={f}
              role="tab"
              aria-selected={filter === f}
              className={`filters__btn${filter === f ? ' is-active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f} <sup>({count})</sup>
            </button>
          );
        })}
      </div>

      <div
        className="project-grid"
        ref={gridRef}
        onMouseMove={(e) => movePreview(e.clientX, e.clientY)}
        onMouseLeave={() => { setGridHover(false); previewOn.current = false; }}
      >
        {visible.map((p, i) => {
          // Baris terakhir direntangkan agar grid 3 kolom tidak menyisakan slot kosong menggantung.
          const remainder = visible.length % 3;
          const isLast = i === visible.length - 1;
          const spanClass =
            isLast && remainder === 1
              ? ' project-card--span3'
              : isLast && remainder === 2
                ? ' project-card--span2'
                : '';
          return (
            <button
              key={p.id}
              type="button"
              className={`project-card${spanClass}`}
              data-reveal
              onClick={() => setDetail(p)}
              onMouseEnter={(e) => { setHoverIdx(i); setGridHover(true); movePreview(e.clientX, e.clientY); }}
              data-cursor={p.link?.includes('dribbble') ? 'View design' : 'View project'}
              data-cursor-color={p.tint}
              aria-label={`Open details for ${p.title}`}
            >
              <span className={`project-card__visual${p.id === 'dribbble-ecommerce-dashboard' ? ' project-card__visual--zee' : ''}`} style={{ background: p.tint }}>
                {p.id === 'dribbble-ecommerce-dashboard' ? (
                  <ZeeShopDashboard />
                ) : p.image ? (
                  <img src={p.image} alt={p.title} loading="lazy" style={p.imagePosition ? { objectPosition: p.imagePosition } : undefined} />
                ) : (
                  <span>{p.title.split('—')[0].trim()}</span>
                )}
              </span>
              <span className="project-card__meta">
                {p.year} · {p.category}
              </span>
              <span className="project-card__title">{p.title}</span>
              <span className="project-card__client">{p.client}</span>
              <span className="project-card__summary">{p.summary}</span>
              <span className="project-card__stack">
                {p.role} · {p.stack.join(' · ')}
              </span>
            </button>
          );
        })}
      </div>

      {showPreview && (
        <div
          ref={previewRef}
          className={`archive-preview${gridHover ? ' is-on' : ''}`}
          aria-hidden="true"
        >
          {visible.map((p, i) => (
            <div
              key={p.id}
              className={`archive-preview__frame${i === hoverIdx ? ' is-active' : ''}`}
              style={{ background: p.tint }}
            >
              {p.image ? (
                <img src={p.image} alt="" loading="lazy" style={p.imagePosition ? { objectPosition: p.imagePosition } : undefined} />
              ) : (
                <>
                  <span>{p.title.split('—')[0].trim()}</span>
                  <small>{p.category}</small>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      <ProjectDrawer project={detail} onClose={() => setDetail(null)} />
    </section>
  );
}
