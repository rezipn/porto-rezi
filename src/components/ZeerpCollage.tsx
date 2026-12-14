import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../lib/motion';

type Cell =
  | { kind: 'shot'; src: string; caption: string; cls: string }
  | { kind: 'accent'; cls: string }
  | { kind: 'kpi'; cls: string }
  | { kind: 'chart'; cls: string }
  | { kind: 'chips'; cls: string };

const cells: Cell[] = [
  { kind: 'shot', src: 'https://rezipn.github.io/porto-rezi-ms/projects/zeerp-dashboard-produksi.webp?v=2', caption: 'Production Dashboard', cls: 'zb--wide' },
  { kind: 'kpi', cls: 'zb--kpi' },
  { kind: 'shot', src: 'https://rezipn.github.io/porto-rezi-ms/projects/zeerp-sidebar.webp?v=2', caption: 'Operations Menu', cls: 'zb--tall' },
  { kind: 'accent', cls: 'zb--accent' },
  { kind: 'shot', src: 'https://rezipn.github.io/porto-rezi-ms/projects/zeerp-style-bom.webp?v=2', caption: 'Style & BOM', cls: 'zb--bom' },
  { kind: 'chart', cls: 'zb--chart' },
  { kind: 'chips', cls: 'zb--chips' },
  { kind: 'shot', src: 'https://rezipn.github.io/porto-rezi-ms/projects/zeerp-traceability.webp?v=2', caption: 'Traceability', cls: 'zb--trace' },
];

const bars = [38, 62, 48, 80, 58, 92, 70];

/** Bento grid gelap zeerp: mozaik sel screenshot + widget mini, reveal reversible stagger. */
export default function ZeerpCollage({ compact = false }: { compact?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('.zb'));
    if (prefersReducedMotion()) {
      items.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)),
      { threshold: 0.15 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <div ref={rootRef} className={`zeerp-bento${compact ? ' zeerp-bento--compact' : ''}`}>
      {cells.map((c, i) => (
        <div key={i} className={`zb ${c.cls}`} style={{ transitionDelay: `${i * 80}ms` }}>
          {c.kind === 'shot' && (
            <figure className="zb__shot">
              <img src={c.src} alt={`zeerp — ${c.caption}`} loading="lazy" />
              <figcaption>{c.caption}</figcaption>
            </figure>
          )}
          {c.kind === 'accent' && (
            <div className="zb__accent">
              <p>One system for the entire production floor.</p>
              <span aria-hidden="true">↗</span>
            </div>
          )}
          {c.kind === 'kpi' && (
            <div className="zb__widget">
              <small>Active orders</small>
              <strong>19</strong>
              <span>in progress</span>
            </div>
          )}
          {c.kind === 'chart' && (
            <div className="zb__widget">
              <small>Hourly production</small>
              <div className="zb__bars" aria-hidden="true">
                {bars.map((h, j) => (
                  <i key={j} style={{ height: `${h}%` }} />
                ))}
              </div>
              <span>Line efficiency at a glance</span>
            </div>
          )}
          {c.kind === 'chips' && (
            <div className="zb__widget">
              <small>Modules</small>
              <div className="zb__chips">
                {['Order', 'BOM', 'Cutting', 'QC', 'FG Warehouse', 'Invoice'].map((m) => (
                  <em key={m}>{m}</em>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
