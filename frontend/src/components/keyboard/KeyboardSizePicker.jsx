import { KEYBOARD_LAYOUTS } from '../../engines/keyboardLayout';
import { SIZE_CHOICES, chooseKeyboardSize, useKeyboardSize } from '../../hooks/useKeyboardSize';

/** Lets the user match the on-screen keyboard to theirs, or have it detected. */
export default function KeyboardSizePicker({ onPick }) {
  const { choice, detected } = useKeyboardSize();

  return (
    <div className="size-picker" role="group" aria-label="Keyboard size">
      {SIZE_CHOICES.map((c) => (
        <button
          key={c}
          type="button"
          aria-pressed={c === choice}
          className={c === choice ? 'on' : ''}
          onClick={() => {
            chooseKeyboardSize(c);
            onPick?.();
          }}
        >
          {c === 'auto'
            ? `Auto${choice === 'auto' && detected ? `: ${KEYBOARD_LAYOUTS[detected].name}` : ''}`
            : KEYBOARD_LAYOUTS[c].name}
        </button>
      ))}
    </div>
  );
}
