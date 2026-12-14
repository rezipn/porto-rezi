/** Utilitas gerak bersama: preferensi, navigasi transisi, kunci scroll overlay. */
export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const finePointer = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches;

export type NavSource = 'fade' | 'wipe';
export interface NavDetail { id: string; source: NavSource; }

/**
 * Minta App berpindah section ala mschristensen:
 * 'fade' = fade-through-dark (klik nav header), 'wipe' = panel hijau
 * pucat miring (klik item menu overlay).
 */
export function navigateTo(id: string, source: NavSource = 'fade') {
  window.dispatchEvent(
    new CustomEvent<NavDetail>('porto:navigate', { detail: { id, source } }),
  );
}

/** Beri tahu App agar Lenis berhenti/jalan saat drawer/menu terbuka. */
export function setScrollLocked(locked: boolean) {
  window.dispatchEvent(
    new CustomEvent<boolean>('porto:scroll-lock', { detail: locked }),
  );
}
