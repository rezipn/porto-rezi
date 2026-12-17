import { useEffect, type ReactNode } from 'react';
import { setScrollLocked } from '../lib/motion';

interface Props {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
}

/** Drawer/modal preview yang meluncur dari kanan. */
export default function Drawer({ open, onClose, label, children }: Props) {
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

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside
        className="drawer"
        data-lenis-prevent
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="drawer__close" onClick={onClose} aria-label="Close">
          Close ✕
        </button>
        {children}
      </aside>
    </div>
  );
}
