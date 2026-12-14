import { useEffect, useState } from 'react';
import { selectedProjects } from '../data/content';
import Logo from './Logo';

/**
 * Loader gelap bergradasi (~2,3 dtk): progress naik tidak linear —
 * cepat, tertahan/macet di beberapa persen, merayap, lalu selesai.
 * Flipbook gambar proyek berdenyut kecil -> membesar -> sedang -> mengecil.
 */

// Titik henti progress: [waktu ms, persen]. Segmen datar = rasa macet.
const STOPS: Array<[number, number]> = [
  [0, 0],
  [380, 23],
  [760, 25],
  [1220, 57],
  [1580, 59],
  [1920, 84],
  [2100, 86],
  [2320, 100],
];
const DURATION = 2320;
const FRAME_MS = 390;

function progressAt(elapsed: number): number {
  if (elapsed <= 0) return 0;
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, p1] = STOPS[i];
    if (elapsed <= t1) {
      const [t0, p0] = STOPS[i - 1];
      const t = (elapsed - t0) / (t1 - t0);
      const eased = t * t * (3 - 2 * t);
      return p0 + (p1 - p0) * eased;
    }
  }
  return 100;
}

export default function Loader({ onDone }: { onDone: () => void }) {
  const [pct, setPct] = useState(0);
  const [frame, setFrame] = useState(0);

  useEffect(() => {
    selectedProjects.forEach((p) => { if (p.image) { const i = new Image(); i.src = p.image; } });
    const start = performance.now();
    let raf = 0;
    let doneTimer = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      setPct(Math.round(progressAt(elapsed)));
      setFrame(Math.floor(elapsed / FRAME_MS) % Math.max(1, selectedProjects.length));
      if (elapsed < DURATION) raf = requestAnimationFrame(tick);
      else doneTimer = window.setTimeout(onDone, 260);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); window.clearTimeout(doneTimer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const project = selectedProjects[frame % Math.max(1, selectedProjects.length)] ?? {
    id: 'fallback',
    title: 'Rezi Palifta Nadaredo',
    tint: '#123a32',
  };

  return (
    <div className="loader" aria-hidden="true">
      <div className="loader__glow" />
      <div className="loader__fill" style={{ transform: `scaleY(${pct / 100})` }} />
      <div className="loader__center">
        <Logo className="loader__logo" />
        <div
          key={frame}
          className="loader__window loader__window--pulse"
          style={{ background: project.tint }}
        >
          {'image' in project && project.image ? (
            <img className="loader__img" src={project.image} alt="" fetchPriority="high" />
          ) : (
            <span className="loader__frame">
              {project.title.split('—')[0].trim()}
            </span>
          )}
        </div>
        <p className="loader__pct">{pct}%</p>
      </div>
      <div className="loader__name">
        <span className="loader__line"><span>Rezi Palifta Nadaredo</span></span>
        <span className="loader__line loader__line--sub">
          <span>Custom Web Apps · ERP · Dashboards</span>
        </span>
      </div>
    </div>
  );
}
