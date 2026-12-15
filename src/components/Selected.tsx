import { useEffect, useRef, useState } from 'react';
import { finePointer, prefersReducedMotion } from '../lib/motion';
import { selectedProjects, zeerpModules, type Project } from '../data/content';
import Drawer from './Drawer';
import ProjectDrawer from './ProjectDrawer';
import ZeerpCollage from './ZeerpCollage';

export default function Selected() {
  const [open, setOpen] = useState(false);
  const [detail, setDetail] = useState<Project | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const state = useRef({ offset: 0, velocity: 0, paused: false, dragging: false, lastX: 0, moved: 0 });
  const zeerp = selectedProjects[0];
  // Tepat 5 karya Dribbble pilihan berdampingan zeerp = 6 slot Selected, tanpa sisa kosong.
  const strip = selectedProjects.slice(1);
  const reduced = prefersReducedMotion();

  // Strip drift: selalu bergerak pelan; wheel/drag menambah kecepatan yang
  // meluruh kembali ke drift (bukan nol). Loop infinite via kloning 3x.
  useEffect(() => {
    if (reduced) return;
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) return;
    const drift = () => Math.max(34, window.innerWidth * 0.031); // 3,1vw/dtk desktop, min 34px/s mobile
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const st = state.current;
      const setWidth = track.scrollWidth / 3;
      if (!st.paused && !st.dragging && !document.hidden) {
        st.velocity += (drift() - st.velocity) * Math.min(1, dt * 1.6);
        st.offset += st.velocity * dt;
      }
      if (setWidth > 0) {
        st.offset = ((st.offset % setWidth) + setWidth) % setWidth;
      }
      track.style.transform = `translate3d(${-st.offset}px, 0, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        e.preventDefault();
        state.current.velocity += e.deltaX * 2.2;
      }
    };
    viewport.addEventListener('wheel', onWheel, { passive: false });
    return () => { cancelAnimationFrame(raf); viewport.removeEventListener('wheel', onWheel); };
  }, [reduced]);

  useEffect(() => {
    state.current.paused = open || detail !== null;
  }, [open, detail]);

  const nudge = (dir: 1 | -1) => {
    state.current.velocity += dir * 520;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (reduced) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    state.current.dragging = true;
    state.current.lastX = e.clientX;
    state.current.moved = 0;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const st = state.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    st.lastX = e.clientX;
    st.moved += Math.abs(dx);
    st.offset -= dx;
    st.velocity = -dx * 22;
  };
  const endDrag = () => {
    state.current.dragging = false;
    if (!finePointer()) state.current.paused = open || detail !== null;
    window.setTimeout(() => { state.current.moved = 0; }, 80);
  };
  const guardClick = (fn: () => void) => () => {
    if (state.current.moved > 6) { state.current.moved = 0; return; }
    fn();
  };

  return (
    <section className="section" id="selected">
      <div className="section__head" data-reveal>
        <h2>Selected Work</h2>
        <p>
          Six selected works: the zeerp case study, a garment production
          ERP for daily operations, alongside five UI/visual explorations
          from Figma &amp; Dribbble.
        </p>
      </div>

      <article
        className="case-card"
        data-reveal
        data-cursor="Open showcase"
        data-cursor-color="#c4e7ac"
        data-preview-title="zeerp"
        data-preview-meta="Garment Production ERP"
        data-preview-tint="#c4e7ac"
        data-preview-image={zeerp.image}
        onClick={() => { window.location.href = 'https://rezipn.github.io/zeerp-showcase/'; }}
        tabIndex={0}
        role="button"
        aria-label="Open zeerp showcase"
        onKeyDown={(e) => e.key === 'Enter' && (window.location.href = 'https://rezipn.github.io/zeerp-showcase/')}
      >
        <div className="case-card__meta">
          <span>{zeerp.client}</span>
          <span>{zeerp.year}</span>
        </div>
        <h3>zeerp</h3>
        <p className="case-card__sub">Garment Production Management ERP</p>
        <p>{zeerp.summary}</p>
        <ul className="chip-list">
          {zeerpModules.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
        <ZeerpCollage />
        <span className="case-card__more">Open zeerp showcase ↗</span>
      </article>

      <div className="strip-head" data-reveal>
        <h3 className="strip-head__title">Selected design work — Figma &amp; Dribbble</h3>
        <div className="strip-head__buttons">
          <button onClick={() => nudge(-1)} aria-label="Scroll left">←</button>
          <button onClick={() => nudge(1)} aria-label="Scroll right">→</button>
        </div>
      </div>

      <div
        className={`strip${reduced ? ' strip--static' : ''}`}
        ref={viewportRef}
        onMouseEnter={() => { if (finePointer()) state.current.paused = true; }}
        onMouseLeave={() => { state.current.paused = open || detail !== null; endDrag(); }}
        onFocus={() => { if (finePointer()) state.current.paused = true; }}
        onBlur={() => { state.current.paused = open || detail !== null; }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div className="strip__track" ref={trackRef}>
          {(reduced ? [0] : [0, 1, 2]).flatMap((copy) =>
            strip.map((p) => (
              <button
                key={`${copy}-${p.id}`}
                type="button"
                className="strip__col"
                onClick={guardClick(() => setDetail(p))}
                data-cursor="View design"
                data-cursor-color={p.tint}
                data-preview-title={p.title.split('—')[0].trim()}
                data-preview-meta={`${p.client} · ${p.category}`}
                data-preview-tint={p.tint}
                data-preview-image={p.image}
                aria-label={`Open details for ${p.title}`}
                aria-hidden={copy > 0 || undefined}
                tabIndex={copy > 0 ? -1 : undefined}
              >
                <span className="strip__title">{p.title}</span>
                <span className="strip__client">{p.client} · {p.category}</span>
                <span className="strip__visual" data-visual style={{ background: p.tint }}>
                  {p.image ? (
                    <img src={p.image} alt={p.title} loading="lazy" style={p.imagePosition ? { objectPosition: p.imagePosition } : undefined} />
                  ) : (
                    <span>{p.title.split('—')[0].trim()}</span>
                  )}
                </span>
                <span className="strip__summary">{p.summary}</span>
                <span className="strip__stack">{p.role} · {p.stack.join(' · ')}</span>
              </button>
            )),
          )}
        </div>
      </div>

      <Drawer open={open} onClose={() => setOpen(false)} label="zeerp case study">
        <p className="drawer__kicker">Case Study — {zeerp.client}</p>
        <h3 className="drawer__title">zeerp</h3>
        <p className="drawer__sub">Garment Production Management ERP</p>
        <ZeerpCollage compact />

        <h4>The Problem</h4>
        <p>
          Order data, material stock, production progress, and shipments were
          scattered across separate recaps. Every department recalculated the
          same figures, goods were hard to trace, and bottlenecks only became
          visible once it was too late.
        </p>

        <h4>The Solution</h4>
        <p>
          One centralized web system that follows the flow of goods: orders
          and BOMs define material requirements, the warehouse records stock
          movements per color, cutting produces panels, production logs hourly
          output, QC inspects the results, and finished goods ship with
          delivery notes and invoices. Access rights are separated by
          department role.
        </p>

        <h4>Key Modules</h4>
        <ul className="chip-list">
          {zeerpModules.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>

        <h4>Technology</h4>
        <p>{zeerp.stack.join(' · ')}</p>

        <div className="drawer__actions">
          <a className="btn btn--primary" href={zeerp.link} target="_blank" rel="noreferrer">
            Open zeerp showcase ↗
          </a>
          <a
            className="btn btn--ghost"
            href="https://wa.me/6282324164965"
            target="_blank"
            rel="noreferrer"
          >
            Discuss a similar project
          </a>
        </div>
      </Drawer>
      <ProjectDrawer project={detail} onClose={() => setDetail(null)} />
    </section>
  );
}
