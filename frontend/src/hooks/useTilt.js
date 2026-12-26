import { useEffect } from 'react';

const TARGETS = '.tile, .post-card, .kb-card, .da, .rig-row';
const MAX_DEG = 7;

/** One delegated listener gives every card a pointer-tracked 3D tilt. */
export function useTilt() {
  useEffect(() => {
    const allowed = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    let current = null;

    const reset = () => {
      if (!current) return;
      current.classList.remove('is-tilting');
      current.style.removeProperty('--rx');
      current.style.removeProperty('--ry');
      current = null;
    };
    const onMove = (e) => {
      const el = allowed.matches && e.target.closest?.(TARGETS);
      if (el !== current) reset();
      if (!el) return;
      const r = el.getBoundingClientRect();
      const damp = Math.min(1, 420 / r.width);
      el.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 2 * MAX_DEG * damp}deg`);
      el.style.setProperty('--rx', `${(0.5 - (e.clientY - r.top) / r.height) * 2 * MAX_DEG * damp}deg`);
      el.classList.add('is-tilting');
      current = el;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', reset);
    return () => {
      reset();
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', reset);
    };
  }, []);
}
