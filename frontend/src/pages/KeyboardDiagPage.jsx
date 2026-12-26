import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import KeyRegistrationPanel from '../components/keyboard/KeyRegistrationPanel';
import KeyDoubleClickPanel from '../components/keyboard/KeyDoubleClickPanel';
import KeyPollingRatePanel from '../components/keyboard/KeyPollingRatePanel';
import TypingTestPanel from '../components/keyboard/TypingTestPanel';
import RolloverTestPanel from '../components/keyboard/RolloverTestPanel';
import GhostingTestPanel from '../components/keyboard/GhostingTestPanel';
import StuckKeyPanel from '../components/keyboard/StuckKeyPanel';
import SpecialKeyPanel from '../components/keyboard/SpecialKeyPanel';

const TABS = [
  { id: 1, name: 'Key Registration' },
  { id: 2, name: 'Double Press' },
  { id: 3, name: 'Polling Rate' },
  { id: 4, name: 'Typing Speed' },
  { id: 5, name: 'Rollover' },
  { id: 6, name: 'Ghosting' },
  { id: 7, name: 'Stuck Key' },
  { id: 8, name: 'Special Keys' },
];

/** Tests that show the 3D keyboard inside the panel. */
const OWN_KEYBOARD = new Set([1, 6]);

export default function KeyboardDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <>
      <SuiteShell
        title="Keyboard"
        lede="Registration, chatter, rollover and typing speed. Focus a test, press any key, and watch it move."
        label="Keyboard diagnostic tests"
        tests={TABS}
        active={active}
        compact={OWN_KEYBOARD.has(active)}
        onSelect={setActive}
      >
        {active === 1 && <KeyRegistrationPanel />}
        {active === 2 && <KeyDoubleClickPanel />}
        {active === 3 && <KeyPollingRatePanel />}
        {active === 4 && <TypingTestPanel />}
        {active === 5 && <RolloverTestPanel />}
        {active === 6 && <GhostingTestPanel />}
        {active === 7 && <StuckKeyPanel />}
        {active === 8 && <SpecialKeyPanel />}
      </SuiteShell>
    </>
  );
}
