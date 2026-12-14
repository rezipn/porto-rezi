import { navigateTo } from '../lib/motion';
import Logo from './Logo';
import HoverGridReveal from './HoverGridReveal';
import CapabilityArt from './CapabilityArt';
const CAPABILITIES = [
  {
    title: 'Custom Web App Development',
    items: ['Internal company applications', 'Team portals & dashboards', 'Forms, approvals, and notifications'],
  },
  {
    title: 'ERP & Production Systems',
    items: ['Orders, BOM, and purchasing', 'Raw material & finished goods warehouses', 'Production, QC, and shipping'],
  },
  {
    title: 'Real-Time Dashboards & Report Automation',
    items: ['KPIs and operational progress', 'Line efficiency & production targets', 'Presentation-ready Excel exports'],
  },
  {
    title: 'Business Workflow Integration',
    items: ['Mapping manual processes to digital', 'Role-based access per department', 'Team training and support'],
  },
];

export default function Info() {
  return (
    <>
      <section className="section" id="info">
        <div className="section__head" data-reveal>
          <h2>Info</h2>
          <p>
            Experience in operations, logistics, and customer service —
            including Workforce Management at Telkomsel — applied to building
            systems that keep teams effective and on target.
          </p>
        </div>

        <div className="info-grid">
          <figure className="info-grid__portrait" data-reveal>
            <img src="https://rezipn.github.io/porto-rezi-ms/rezi.webp" alt="Rezi Palifta Nadaredo" loading="lazy" />
            <figcaption>Rezi Palifta Nadaredo</figcaption>
          </figure>

          <div className="info-grid__bio" data-reveal>
            <p>
              Professional with experience in operations, logistics
              administration, and customer service. Skilled in monitoring
              performance, managing data, and coordinating across teams to
              ensure processes run effectively and meet targets.
            </p>
            <p>
              Experienced as a Team Leader and Point of Contact (PIC) in
              managing team performance, including monitoring KPIs such as
              AHT and ART, and resolving operational issues quickly and
              effectively. Proficient in handling administrative documents,
              performing data validation, and working with a high level of
              attention to detail.
            </p>
            <p>
              Possesses strong communication skills, is solution-oriented, and
              capable of working under pressure. Ready to contribute to
              improving operational efficiency and service quality in a
              dynamic work environment.
            </p>
          </div>

          <dl className="info-grid__facts" data-reveal>
            <div>
              <dt>Education</dt>
              <dd>Bachelor's degree in Informatics Engineering, Universitas Semarang</dd>
            </div>
            <div>
              <dt>Current Role</dt>
              <dd>IT Inventory Staff, PT Jumpwin Sports Indonesia</dd>
            </div>
            <div>
              <dt>Background</dt>
              <dd>Team Leader &amp; Workforce Management (WFM) at Telkomsel</dd>
            </div>
            <div>
              <dt>Focus</dt>
              <dd>Custom web apps, ERP systems, operational dashboards</dd>
            </div>
            <div>
              <dt>Based in</dt>
              <dd>Semarang, Indonesia · WIB (UTC+7)</dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="section" id="capabilities">
        <div className="section__head" data-reveal>
          <h2>Capabilities</h2>
          <p>Services I can deliver for your business and operations team.</p>
        </div>
        <div className="cap-grid">
          {CAPABILITIES.map((cap, i) => (
            <article className="cap-card" key={cap.title} data-reveal>
              <span className="cap-card__num">0{i + 1}</span>
              <CapabilityArt index={i} />
              <h3>{cap.title}</h3>
              <ul>
                {cap.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </article>
          ))}
        </div>
      </section>

      <div className="contact-zone">
        <HoverGridReveal />
        <section className="section contact" id="contact">
        <p className="contact__kicker" data-reveal>
          Have a manual process you'd like to turn into a system?
        </p>
        <h2 className="contact__title" data-reveal>
          Let's discuss
          <br />
          your project.
        </h2>
        <div className="contact__actions" data-reveal>
          <a
            className="btn btn--primary"
            href="https://wa.me/6282324164965"
            target="_blank"
            rel="noreferrer"
            data-cursor="Let's chat"
          >
            Chat on WhatsApp ↗
          </a>
          <a className="btn btn--ghost" href="mailto:reziipn@gmail.com" data-cursor="Send email">
            reziipn@gmail.com
          </a>
          <a
            className="btn btn--ghost"
            href="https://rezipn.github.io/porto-rezi-ms/"
            target="_blank"
            rel="noreferrer"
            data-cursor="View portfolio"
          >
            Portfolio ↗
          </a>
        </div>
        <a className="contact__email" href="mailto:reziipn@gmail.com" data-reveal>
          reziipn@gmail.com
        </a>
        </section>
      </div>

      <footer className="footer">
        <p className="footer__brand"><Logo className="footer__logo" /><span>© 2026 Rezi Palifta Nadaredo. All rights reserved.</span></p>
        <p>
          <a href="https://github.com/rezipn" target="_blank" rel="noreferrer">GitHub</a>
          {' · '}
          <a href="https://www.linkedin.com/in/reziipn" target="_blank" rel="noreferrer">LinkedIn</a>
          {' · '}
          <a href="https://wa.me/6282324164965" target="_blank" rel="noreferrer">WhatsApp</a>
        </p>
        <button
          className="footer__top"
          onClick={() => navigateTo('top')}
        >
          Back to top ↑
        </button>
      </footer>
    </>
  );
}
