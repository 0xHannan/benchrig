/**
 * Keyboard layouts as positioned keys, in key units (1u = one letter key).
 * Shared by the 3D keyboard, its flat fallback and the key counters.
 */
const isMac = /Mac|iPhone|iPad/.test(globalThis.navigator?.platform || '');

const letters = (s) => [...s].map((c) => [`Key${c}`, c]);
const digits = [...'1234567890'].map((d) => [`Digit${d}`, d]);

// Entries are [code, label, width = 1].
const NUMBER_ROW = [...digits, ['Minus', '-'], ['Equal', '='], ['Backspace', 'Bksp', 2]];
const MODIFIERS = isMac
  ? [['ControlLeft', 'Ctrl', 1.25], ['AltLeft', 'Opt', 1.25], ['MetaLeft', 'Cmd', 1.25], ['Space', 'Space', 6.25],
     ['MetaRight', 'Cmd', 1.25], ['AltRight', 'Opt', 1.25], ['ContextMenu', 'Menu', 1.25], ['ControlRight', 'Ctrl', 1.25]]
  : [['ControlLeft', 'Ctrl', 1.25], ['MetaLeft', 'Win', 1.25], ['AltLeft', 'Alt', 1.25], ['Space', 'Space', 6.25],
     ['AltRight', 'Alt', 1.25], ['MetaRight', 'Win', 1.25], ['ContextMenu', 'Menu', 1.25], ['ControlRight', 'Ctrl', 1.25]];
const LETTER_ROWS = [
  [['Tab', 'Tab', 1.5], ...letters('QWERTYUIOP'), ['BracketLeft', '['], ['BracketRight', ']'], ['Backslash', '\\', 1.5]],
  [['CapsLock', 'Caps', 1.75], ...letters('ASDFGHJKL'), ['Semicolon', ';'], ['Quote', "'"], ['Enter', 'Enter', 2.25]],
  [['ShiftLeft', 'Shift', 2.25], ...letters('ZXCVBNM'), ['Comma', ','], ['Period', '.'], ['Slash', '/'], ['ShiftRight', 'Shift', 2.75]],
  MODIFIERS,
];
const fKeys = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => [`F${from + i}`, `F${from + i}`]);

/** Lays entries out left to right from (x, y). */
function place(entries, x, y) {
  let cursor = x;
  return entries.map(([code, label, w = 1]) => {
    const key = { code, label, x: cursor, y, w, h: 1 };
    cursor += w;
    return key;
  });
}

const mainBlock = (y, corner) => [
  ...place([corner, ...NUMBER_ROW], 0, y),
  ...LETTER_ROWS.flatMap((row, i) => place(row, 0, y + 1 + i)),
];

const ESC = ['Escape', 'Esc'];
const GRAVE = ['Backquote', '`'];
const SYSTEM_KEYS = isMac
  ? fKeys(13, 15)
  : [['PrintScreen', 'PrtSc'], ['ScrollLock', 'ScrLk'], ['Pause', 'Pause']];

const TKL_KEYS = [
  ...place([ESC], 0, 0),
  ...place(fKeys(1, 4), 2, 0),
  ...place(fKeys(5, 8), 6.5, 0),
  ...place(fKeys(9, 12), 11, 0),
  ...mainBlock(1.25, GRAVE),
  ...place(SYSTEM_KEYS, 15.25, 0),
  ...place([['Insert', 'Ins'], ['Home', 'Home'], ['PageUp', 'PgUp']], 15.25, 1.25),
  ...place([['Delete', 'Del'], ['End', 'End'], ['PageDown', 'PgDn']], 15.25, 2.25),
  ...place([['ArrowUp', '↑']], 16.25, 4.25),
  ...place([['ArrowLeft', '←'], ['ArrowDown', '↓'], ['ArrowRight', '→']], 15.25, 5.25),
];

const pad = (s) => [...s].map((n) => [`Numpad${n}`, n]);
const NUMPAD_KEYS = [
  ...place([['NumLock', isMac ? 'Clear' : 'Num'], ['NumpadDivide', '/'], ['NumpadMultiply', '*'], ['NumpadSubtract', '-']], 18.5, 1.25),
  ...place(pad('789'), 18.5, 2.25),
  ...place(pad('456'), 18.5, 3.25),
  ...place(pad('123'), 18.5, 4.25),
  ...place([['Numpad0', '0', 2], ['NumpadDecimal', '.']], 18.5, 5.25),
  { code: 'NumpadAdd', label: '+', x: 21.5, y: 2.25, w: 1, h: 2 },
  { code: 'NumpadEnter', label: 'Enter', x: 21.5, y: 4.25, w: 1, h: 2 },
];

export const KEYBOARD_LAYOUTS = {
  60: { name: '60%', width: 15, height: 5, keys: mainBlock(0, ESC) },
  tkl: { name: 'TKL', width: 18.25, height: 6.25, keys: TKL_KEYS },
  full: { name: 'Full size', width: 22.5, height: 6.25, keys: [...TKL_KEYS, ...NUMPAD_KEYS] },
  /** Neutral board shown around the app until a size is known. */
  compact: {
    name: 'Compact',
    width: 15,
    height: 6,
    keys: [
      ...place([ESC, ...fKeys(1, 12)].map(([c, l]) => [c, l, 15 / 13]), 0, 0),
      ...mainBlock(1, GRAVE),
    ],
  },
};

const TKL_ONLY =
  /^(F\d+|Arrow(Up|Down|Left|Right)|Insert|Delete|Home|End|PageUp|PageDown|PrintScreen|ScrollLock|Pause)$/;

/** Smallest size that has this key, or null when the key fits any board. */
export function sizeForKey(code) {
  if (/^Num(pad|Lock)/.test(code)) return 'full';
  return TKL_ONLY.test(code) ? 'tkl' : null;
}
