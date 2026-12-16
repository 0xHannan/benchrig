import { useState } from 'react';
import KeyRegistrationPanel from '../components/keyboard/KeyRegistrationPanel';
import KeyDoubleClickPanel from '../components/keyboard/KeyDoubleClickPanel';
import KeyPollingRatePanel from '../components/keyboard/KeyPollingRatePanel';
import TypingTestPanel from '../components/keyboard/TypingTestPanel';
import RolloverTestPanel from '../components/keyboard/RolloverTestPanel';
import GhostingTestPanel from '../components/keyboard/GhostingTestPanel';
import StuckKeyPanel from '../components/keyboard/StuckKeyPanel';
import SpecialKeyPanel from '../components/keyboard/SpecialKeyPanel';

const TABS = [
  { id: 1, name: 'Key Registration', icon: '▦' },
  { id: 2, name: 'Double Press', icon: '⧉' },
  { id: 3, name: 'Polling Rate', icon: '⟳' },
  { id: 4, name: 'Typing Speed', icon: '✎' },
  { id: 5, name: 'Rollover', icon: '⊞' },
  { id: 6, name: 'Ghosting', icon: '◍' },
  { id: 7, name: 'Stuck Key', icon: '⚠' },
  { id: 8, name: 'Special Keys', icon: '✦' },
];

export default function KeyboardDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <>
      <div className="page-intro">
        <h1>Keyboard Diagnostics</h1>
        <p>
          Verify key registration, switch health, rollover and ghosting, and typing speed, captured live through the browser&apos;s keyboard events. Click a test&apos;s panel to give it focus, then start pressing keys.
        </p>
      </div>

      <div className="tabbar" role="tablist" aria-label="Keyboard diagnostic tests">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === active}
            className={`tab ${t.id === active ? 'on' : ''}`}
            onClick={() => setActive(t.id)}
          >
            <span className="tab-ico">{t.icon}</span> {t.name}
          </button>
        ))}
      </div>

      <div className="tab-body" key={active}>
        {active === 1 && <KeyRegistrationPanel />}
        {active === 2 && <KeyDoubleClickPanel />}
        {active === 3 && <KeyPollingRatePanel />}
        {active === 4 && <TypingTestPanel />}
        {active === 5 && <RolloverTestPanel />}
        {active === 6 && <GhostingTestPanel />}
        {active === 7 && <StuckKeyPanel />}
        {active === 8 && <SpecialKeyPanel />}
      </div>
    </>
  );
}
