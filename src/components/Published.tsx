import { useState } from 'react';
import { notes, type Note } from '../data/content';
import Drawer from './Drawer';

export default function Published() {
  const [active, setActive] = useState<Note | null>(null);

  return (
    <section className="section" id="published">
      <div className="section__head" data-reveal>
        <h2>Published</h2>
        <p>
          Case notes from real work: how operational systems are designed,
          built, and used by teams on the ground.
        </p>
      </div>

      <div className="note-list">
        {notes.map((n) => (
          <button
            key={n.id}
            className="note-row"
            data-reveal
            data-cursor="Read more"
            onClick={() => setActive(n)}
          >
            <span className="note-row__year">{n.year}</span>
            <span className="note-row__main">
              <span className="note-row__title">{n.title}</span>
              <span className="note-row__summary">{n.summary}</span>
            </span>
            <span className="note-row__cat">{n.category}</span>
            <span className="note-row__arrow" aria-hidden="true">
              ↗
            </span>
          </button>
        ))}
      </div>

      <Drawer
        open={active !== null}
        onClose={() => setActive(null)}
        label={active?.title ?? 'Case note'}
      >
        {active && (
          <article className="reader">
            <p className="drawer__kicker">
              {active.category} · {active.year}
            </p>
            <h3 className="drawer__title reader__title">{active.title}</h3>
            <p className="reader__summary">{active.summary}</p>
            {active.body.map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </article>
        )}
      </Drawer>
    </section>
  );
}
