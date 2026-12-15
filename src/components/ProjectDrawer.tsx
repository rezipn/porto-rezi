import type { Project } from '../data/content';
import Drawer from './Drawer';
import ZeeShopDashboard from './ZeeShopDashboard';

interface Props {
  project: Project | null;
  onClose: () => void;
}

/** Drawer detail bersama untuk kartu proyek (Selected & Archive). */
export default function ProjectDrawer({ project, onClose }: Props) {
  const isDribbble = project?.client.startsWith('Dribbble');
  return (
    <Drawer open={Boolean(project)} onClose={onClose} label={project ? `${project.title} details` : 'Project details'}>
      {project && (
        <>
          <p className="drawer__kicker">
            {project.category} — {project.client}
          </p>
          <h3 className="drawer__title reader__title">{project.title}</h3>
          <div
            className={`drawer__visual${project.id === 'dribbble-ecommerce-dashboard' ? ' drawer__visual--zee' : ''}`}
            style={{ background: project.tint }}
            aria-hidden="true"
          >
            {project.id === 'dribbble-ecommerce-dashboard' ? (
              <ZeeShopDashboard />
            ) : project.image ? (
              <img src={project.image} alt={project.title} style={project.imagePosition ? { objectPosition: project.imagePosition } : undefined} />
            ) : (
              <span>{project.title.split('—')[0].trim()}</span>
            )}
          </div>

          <h4>Summary</h4>
          <p>{project.summary}</p>

          <h4>Role</h4>
          <p>{project.role}</p>

          <h4>Tools / Technologies</h4>
          <ul className="chip-list">
            {project.stack.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>

          <div className="drawer__actions">
            {project.link && (
              <a className="btn btn--primary" href={project.link} target="_blank" rel="noreferrer">
                {isDribbble ? 'View on Dribbble ↗' : 'Visit website ↗'}
              </a>
            )}
            <a
              className="btn btn--ghost"
              href="https://wa.me/6282324164965"
              target="_blank"
              rel="noreferrer"
            >
              Discuss a similar project
            </a>
          </div>
        </>
      )}
    </Drawer>
  );
}
