import { Suspense, lazy, useEffect } from 'react';
import SceneBoundary from '../../scene/SceneBoundary';
import { setScenePaused } from '../../scene/director';
import { hasWebGL } from '../../scene/webgl';
import { KEYBOARD_LAYOUTS } from '../../engines/keyboardLayout';
import { useKeyboardSize } from '../../hooks/useKeyboardSize';
import FlatKeyboard from './FlatKeyboard';
import './TestKeyboard.css';

const KeyboardCanvas = lazy(() => import('../../scene/KeyboardCanvas'));
const NO_KEYS = new Set();

/** The keyboard under test, in 3D, with a flat version where WebGL is missing. */
export default function TestKeyboard({ down, tested = NO_KEYS }) {
  const supported = hasWebGL();
  const { size } = useKeyboardSize();

  // This view takes over from the page header, so only one scene ever draws.
  useEffect(() => {
    setScenePaused('test-keyboard', true);
    return () => setScenePaused('test-keyboard', false);
  }, []);

  const flat = <FlatKeyboard layout={KEYBOARD_LAYOUTS[size]} down={down} tested={tested} />;
  if (!supported) return flat;

  return (
    <SceneBoundary fallback={flat}>
      <div className="test-keyboard" role="img" aria-label="Keyboard showing the keys you press">
        <Suspense fallback={null}>
          <KeyboardCanvas size={size} down={down} tested={tested} />
        </Suspense>
      </div>
    </SceneBoundary>
  );
}
