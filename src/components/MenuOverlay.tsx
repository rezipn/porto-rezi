import { useEffect, useRef, useState } from 'react';
import { navigateTo, prefersReducedMotion, setScrollLocked } from '../lib/motion';
import Logo from './Logo';

interface Props {
  open: boolean;
  onClose: () => void;
}

const ITEMS = [
  { num: '01', label: 'Index', target: 'selected' },
  { num: '02', label: 'Capabilities', target: 'capabilities' },
  { num: '03', label: 'Info', target: 'info' },
];

export default function MenuOverlay({ open, onClose }: Props) {
  const [closing, setClosing] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => { if (open) { setClosing(false); setLeaving(false); } }, [open]);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    if (open) {
      document.body.style.overflow = 'hidden';
      setScrollLocked(true);
      window.addEventListener('keydown', onKey);
    }
    return () => {
      document.body.style.overflow = '';
      if (open) setScrollLocked(false);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  // Tutup overlay dengan animasi dulu, baru smooth-scroll ke tujuan.
  const closeThen = (after?: () => void) => {
    if (closing) return;
    if (prefersReducedMotion()) { onClose(); after?.(); return; }
    setClosing(true);
    timer.current = window.setTimeout(() => {
      onClose();
      requestAnimationFrame(() => after?.());
    }, 350);
  };
  // Klik item: baris menu fade 0,25 dtk, lalu panel wipe hijau pucat miring
  // naik menutup; App menutup overlay + mereset pill di balik cover.
  const go = (id: string) => {
    if (leaving || closing) return;
    if (prefersReducedMotion()) { onClose(); navigateTo(id, 'wipe'); return; }
    setLeaving(true);
    timer.current = window.setTimeout(() => navigateTo(id, 'wipe'), 250);
  };

  return (
    <div className={`menu-overlay${closing ? ' is-closing' : ''}${leaving ? ' is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label="Menu" data-lenis-prevent>
      <div className="menu-overlay__top">
        <Logo className="menu-overlay__logo" />
        <p className="menu-overlay__status">
          <span className="status-dot" aria-hidden="true" />
          Available for custom web app projects
        </p>
        <p>Semarang, Indonesia · WIB (UTC+7)</p>
        <p>
          <a href="mailto:reziipn@gmail.com">reziipn@gmail.com</a>
          {' · '}
          <a href="https://wa.me/6282324164965" target="_blank" rel="noreferrer">WhatsApp</a>
          {' · '}
          <a href="https://github.com/rezipn" target="_blank" rel="noreferrer">GitHub</a>
          {' · '}
          <a href="https://www.linkedin.com/in/reziipn" target="_blank" rel="noreferrer">LinkedIn</a>
        </p>
      </div>

      <nav className="menu-overlay__nav" aria-label="Main menu">
        {ITEMS.map((item) => (
          <button key={item.num} onClick={() => go(item.target)}>
            <small>{item.num}</small>
            <span>{item.label}</span>
            <span className="menu-overlay__arrow" aria-hidden="true">↗</span>
          </button>
        ))}
      </nav>

      <button className="menu-pill menu-pill--close" onClick={() => closeThen()}>
        Close ✕
      </button>
    </div>
  );
}
