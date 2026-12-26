import { useEffect } from 'react';

const TARGETS = '.tile, .post-card, .kb-card, .da, .rig-row';
const GLASS = '.card, .tile, .post-card, .kb-card, .rig-row';
const MAX_DEG = 7;

/** One delegated listener drives the 3D tilt and the light on glass panels. */
export function useTilt() {
  useEffect(() => {
    const allowed = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    let current = null;
    let lit = null;

    const light = (e) => {
      const el = allowed.matches ? e.target.closest?.(GLASS) : null;
      if (el !== lit) {
        lit?.classList.remove('is-lit');
        el?.classList.add('is-lit');
        lit = el;
      }
      if (!el) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', `${e.clientX - r.left}px`);
      el.style.setProperty('--my', `${e.clientY - r.top}px`);
    };

    const reset = () => {
      if (!current) return;
      current.classList.remove('is-tilting');
      current.style.removeProperty('--rx');
      current.style.removeProperty('--ry');
      current = null;
    };
    const onMove = (e) => {
      light(e);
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
