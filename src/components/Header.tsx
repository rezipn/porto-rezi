import { useEffect, useState } from 'react';
import { notes, projects, selectedProjects } from '../data/content';
import { navigateTo } from '../lib/motion';
import Logo from './Logo';

const NAV = [
  { id: 'selected', label: 'Selected', count: selectedProjects.length },
  { id: 'archive', label: 'Archive', count: projects.length },
  { id: 'published', label: 'Published', count: notes.length },
  { id: 'info', label: 'Info', count: null as number | null },
];

interface Props {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenMenu: () => void;
}

export default function Header({ theme, onToggleTheme, onOpenMenu }: Props) {
  const [active, setActive] = useState('selected');
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const sections = NAV.map((n) => document.getElementById(n.id)).filter(Boolean) as HTMLElement[];
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-40% 0px -55% 0px' },
    );
    sections.forEach((s) => obs.observe(s));
    const onActive = (e: Event) => setActive((e as CustomEvent<string>).detail);
    window.addEventListener('porto:active', onActive);
    return () => { obs.disconnect(); window.removeEventListener('porto:active', onActive); };
  }, []);

  const go = (id: string) => {
    // Indikator aktif TIDAK pindah di sini; App memindahkannya saat
    // halaman baru muncul di balik fade-through-dark.
    setMobileOpen(false);
    navigateTo(id, 'fade');
  };

  return (
    <>
      <header className="header">
        <a
          className="brand"
          href="#top"
          onClick={(e) => { e.preventDefault(); navigateTo('top', 'fade'); }}
          aria-label="Rezi Palifta Nadaredo — back to top"
        >
          <Logo className="brand__logo" /><span className="brand__text"><span>R.</span><span>P.</span><span className="brand__name">Nadaredo</span></span>
        </a>

        <nav className="nav" aria-label="Main navigation">
          {NAV.map((n) => (
            <button
              key={n.id}
              className={`nav__link${active === n.id ? ' is-active' : ''}`}
              onClick={() => go(n.id)}
            >
              <span className="nav__dot" aria-hidden="true" />
              {n.label}
              {n.count !== null && <sup>({n.count})</sup>}
            </button>
          ))}
        </nav>

        <div className="header__actions">
          <button
            className="theme-toggle"
            onClick={onToggleTheme}
            aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
            data-cursor={theme === 'light' ? 'Dark' : 'Light'}
          >
            {theme === 'light' ? '◐' : '◑'}
          </button>
          <button
            className="burger"
            onClick={() => setMobileOpen((v) => !v)}
            aria-expanded={mobileOpen}
            aria-label="Open navigation menu"
          >
            <span /><span />
          </button>
        </div>
      </header>

      {mobileOpen && (
        <nav className="mobile-nav" aria-label="Mobile navigation">
          {NAV.map((n, i) => (
            <button key={n.id} onClick={() => go(n.id)}>
              <small>0{i + 1}</small> {n.label}
              {n.count !== null && <sup>({n.count})</sup>}
            </button>
          ))}
        </nav>
      )}

      <button className="menu-pill" onClick={onOpenMenu} data-cursor="Menu">
        Menu
      </button>
    </>
  );
}
