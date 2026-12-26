import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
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
  { id: 1, name: 'CPS' },
  { id: 2, name: 'Kohi' },
  { id: 3, name: 'Scroll Wheel' },
  { id: 4, name: 'Jitter Click' },
  { id: 5, name: 'Double Click' },
  { id: 6, name: 'Buttons' },
  { id: 7, name: 'Polling Rate' },
  { id: 8, name: 'DPI' },
  { id: 9, name: 'Jitter / Dead Zone' },
  { id: 10, name: 'Accuracy' },
  { id: 11, name: 'Drag & Drop' },
];

export default function MouseDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <>
      <SuiteShell
        title="Mouse"
        lede="Clicking, scrolling, tracking and switch health. The model mirrors your buttons and wheel as you test."
        label="Mouse diagnostic tests"
        tests={TABS}
        active={active}
        onSelect={setActive}
      >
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
      </SuiteShell>
    </>
  );
}
