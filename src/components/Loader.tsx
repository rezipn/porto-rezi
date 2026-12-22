import { useEffect, useRef, useState } from 'react';
import { selectedProjects } from '../data/content';

/**
 * Loader ala referensi mschristensen: latar terang, nama + peran di atas
 * tengah, gambar proyek berganti di tengah sambil berubah ukuran/rasio
 * (portrait kecil -> lebar besar -> sedang -> lebar final) dengan
 * crossfade + scale + de-blur, persen kecil di bawah gambar, dan bidang
 * hijau naik dari bawah mengikuti persen sambil menggelap sampai teal
 * gelap di 100%. Setelah itu loader meluncur ke atas membuka hero
 * (onReveal dipanggil saat luncuran mulai agar hero ikut beranimasi).
 */

const DURATION = 2600; // ms sampai 100%
const HOLD = 300; // tahan sebentar di 100% sebelum meluncur naik
const EXIT = 900; // durasi luncuran keluar (samakan dengan CSS)

// Warna bidang hijau yang naik: hijau pucat -> teal gelap hero.
const FILL_STOPS: Array<[number, [number, number, number]]> = [
  [0, [185, 226, 174]],
  [35, [147, 196, 141]],
  [55, [111, 154, 125]],
  [75, [63, 95, 79]],
  [100, [6, 35, 31]],
];

function fillColor(pct: number): string {
  for (let i = 1; i < FILL_STOPS.length; i++) {
    const [p1, c1] = FILL_STOPS[i];
    if (pct <= p1) {
      const [p0, c0] = FILL_STOPS[i - 1];
      const t = (pct - p0) / (p1 - p0);
      const c = c0.map((v, k) => Math.round(v + (c1[k] - v) * t));
      return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
    }
  }
  return 'rgb(6, 35, 31)';
}

// Persen naik halus tanpa macet: ease-in-out lembut.
function progressAt(elapsed: number): number {
  const t = Math.min(1, Math.max(0, elapsed / DURATION));
  return ((1 - Math.cos(Math.PI * t)) / 2) * 100;
}

export default function Loader({
  onReveal,
  onDone,
}: {
  onReveal: () => void;
  onDone: () => void;
}) {
  const [pct, setPct] = useState(0);
  const [frame, setFrame] = useState(0);
  const [exiting, setExiting] = useState(false);
  const revealed = useRef(false);

  useEffect(() => {
    const projects = selectedProjects.filter((p) => p.image);
    projects.forEach((p) => { const i = new Image(); i.src = p.image as string; });
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const start = performance.now();
    let raf = 0;
    let doneTimer = 0;
    const tick = (now: number) => {
      const elapsed = now - start;
      setPct(progressAt(elapsed));
      const count = Math.max(1, projects.length);
      setFrame(Math.min(count - 1, Math.floor((elapsed / DURATION) * count)));
      if (elapsed < DURATION + HOLD) {
        raf = requestAnimationFrame(tick);
      } else if (!revealed.current) {
        revealed.current = true;
        setPct(100);
        setExiting(true);
        onReveal();
        doneTimer = window.setTimeout(onDone, EXIT);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(doneTimer);
      document.documentElement.style.overflow = prevOverflow;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const projects = selectedProjects.filter((p) => p.image);
  const shown = Math.round(pct);
  const nameLight = pct > 84;
  const pctLight = pct > 60;

  return (
    <div className={`loader${exiting ? ' loader--exit' : ''}`} aria-hidden="true">
      <div
        className="loader__fill"
        style={{ transform: `scaleY(${pct / 100})`, background: fillColor(pct) }}
      />
      <div className="loader__inner">
        <div className="loader__name">
          <p
            className="loader__person"
            style={{ color: nameLight ? '#f2f2f0' : '#0a201c' }}
          >
            Rezi Palifta Nadaredo
          </p>
          <p
            className="loader__role"
            style={{ color: nameLight ? 'rgba(242,242,240,0.66)' : '#6b7672' }}
          >
            Custom Web Apps · ERP · Dashboards
          </p>
        </div>
        <div className={`loader__window loader__window--s${frame}`}>
          {projects.map((p, i) => (
            <img
              key={p.id}
              className={`loader__img${i === frame ? ' is-active' : ''}`}
              src={p.image}
              alt=""
              fetchPriority={i === 0 ? 'high' : 'auto'}
            />
          ))}
        </div>
        <p
          className="loader__pct"
          style={{ color: pctLight ? '#f2f2f0' : '#0a201c' }}
        >
          {shown}%
        </p>
      </div>
    </div>
  );
}
