import { KEYBOARD_LAYOUTS } from '../../engines/keyboardLayout';
import { useKeyboardSize } from '../../hooks/useKeyboardSize';
import Keyboard from './Keyboard';

/** The rig's keyboard: takes the user's size once known, at a constant width. */
export default function RigKeyboard() {
  const size = useKeyboardSize().known || 'compact';
  const scale = KEYBOARD_LAYOUTS.compact.width / KEYBOARD_LAYOUTS[size].width;
  return (
    <group scale={scale}>
      <Keyboard key={size} size={size} />
    </group>
  );
}
