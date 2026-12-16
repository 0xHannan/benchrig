import { useState } from 'react';
import CpsTestPanel from '../components/mouse/CpsTestPanel';
import KohiClickPanel from '../components/mouse/KohiClickPanel';
import ScrollTestPanel from '../components/mouse/ScrollTestPanel';
import JitterClickPanel from '../components/mouse/JitterClickPanel';
import DoubleClickPanel from '../components/mouse/DoubleClickPanel';
import ButtonTestPanel from '../components/mouse/ButtonTestPanel';
import PollingRatePanel from '../components/mouse/PollingRatePanel';
import DpiCheckPanel from '../components/mouse/DpiCheckPanel';
import DeadZonePanel from '../components/mouse/DeadZonePanel';
import AccuracyTestPanel from '../components/mouse/AccuracyTestPanel';
import DragDropPanel from '../components/mouse/DragDropPanel';

const TABS = [
  { id: 1, name: 'CPS', icon: '⚡' },
  { id: 2, name: 'Kohi', icon: '◉' },
  { id: 3, name: 'Scroll Wheel', icon: '↕' },
  { id: 4, name: 'Jitter Click', icon: '〜' },
  { id: 5, name: 'Double Click', icon: '⧉' },
  { id: 6, name: 'Buttons', icon: '▲' },
  { id: 7, name: 'Polling Rate', icon: '⟳' },
  { id: 8, name: 'DPI', icon: '⊹' },
  { id: 9, name: 'Jitter / Dead Zone', icon: '✛' },
  { id: 10, name: 'Accuracy', icon: '◎' },
  { id: 11, name: 'Drag & Drop', icon: '⠿' },
];

export default function MouseDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <>
      <div className="page-intro">
        <h1>Mouse Diagnostics</h1>
        <p>
          A full suite for clicking, scrolling, tracking, and switch-health checks, all captured directly through the browser&apos;s pointer APIs.
        </p>
      </div>

      <div className="tabbar" role="tablist" aria-label="Mouse diagnostic tests">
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

      <div className="tab-body">
        {active === 1 && <CpsTestPanel />}
        {active === 2 && <KohiClickPanel />}
        {active === 3 && <ScrollTestPanel />}
        {active === 4 && <JitterClickPanel />}
        {active === 5 && <DoubleClickPanel />}
        {active === 6 && <ButtonTestPanel />}
        {active === 7 && <PollingRatePanel />}
        {active === 8 && <DpiCheckPanel />}
        {active === 9 && <DeadZonePanel />}
        {active === 10 && <AccuracyTestPanel />}
        {active === 11 && <DragDropPanel />}
      </div>
    </>
  );
}
