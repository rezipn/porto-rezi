import { navigateTo } from '../lib/motion';
import AsciiWater from './AsciiWater';

export default function Hero() {
  const go = (id: string) => navigateTo(id);

  return (
    <section className="hero" id="top">
      <div className="hero__ambient" aria-hidden="true" />
      <AsciiWater />
      <p className="hero__kicker hero-in">Portfolio — Semarang, Indonesia</p>
      <h1 className="hero__title">
        <span className="hero-in">Rezi Palifta</span>
        <span className="hero-in">Nadaredo</span>
      </h1>
      <p className="hero__subtitle hero-in">
        Custom Web App Development, ERP Systems &amp; Operational Dashboards
      </p>
      <p className="hero__lead hero-in">
        I build systems that follow real workflows on the ground — from
        orders, warehousing, and production to reports that are ready to
        support decisions.
      </p>
      <div className="hero__cta hero-in">
        <a
          className="btn btn--primary"
          href="https://wa.me/6282324164965"
          target="_blank"
          rel="noreferrer"
          data-cursor="Let's chat"
        >
          Chat on WhatsApp ↗
        </a>
        <button className="btn btn--ghost" onClick={() => go('selected')} data-cursor="View work">
          Selected Work ↓
        </button>
      </div>
      <p className="hero__scroll" aria-hidden="true">Scroll to explore</p>
    </section>
  );
}
