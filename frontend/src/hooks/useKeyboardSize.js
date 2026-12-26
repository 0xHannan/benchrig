import { useSyncExternalStore } from 'react';
import { sizeForKey } from '../engines/keyboardLayout';

/**
 * Which keyboard the user has. Browsers do not report this, so "auto" infers it:
 * it starts at 60% and grows when a key arrives that only a larger board has.
 */
export const SIZE_CHOICES = ['auto', 'full', 'tkl', '60'];
const STORAGE_KEY = 'benchrig-keyboard';
const RANK = { 60: 0, tkl: 1, full: 2 };
const listeners = new Set();

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (SIZE_CHOICES.includes(saved?.choice)) {
      return { choice: saved.choice, detected: saved.detected in RANK ? saved.detected : null };
    }
  } catch {
    /* nothing saved, or private mode */
  }
  return { choice: 'auto', detected: null };
}

let state = load();

function update(next) {
  state = next;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* private mode */
  }
  listeners.forEach((fn) => fn());
}

/** Choosing "auto" again starts detection over. */
export const chooseKeyboardSize = (choice) => update({ choice, detected: null });

/** Called for every key press in the app. */
export function observeKey(code) {
  if (state.choice !== 'auto') return;
  const size = sizeForKey(code);
  if (size && (!state.detected || RANK[size] > RANK[state.detected])) {
    update({ ...state, detected: size });
  }
}

const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export function useKeyboardSize() {
  const { choice, detected } = useSyncExternalStore(subscribe, () => state);
  const known = choice === 'auto' ? detected : choice;
  return { choice, detected, known, size: known || '60' };
}
