import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import PlaybackCheckPanel from '../components/audio/PlaybackCheckPanel';
import BalanceCheckPanel from '../components/audio/BalanceCheckPanel';
import MicLoopbackPanel from '../components/audio/MicLoopbackPanel';
import EchoLatencyPanel from '../components/audio/EchoLatencyPanel';
import DeviceSwitchPanel from '../components/audio/DeviceSwitchPanel';
import MobileQuickTestPanel from '../components/audio/MobileQuickTestPanel';

const TABS = [
  { id: 1, name: 'Playback / Surround' },
  { id: 2, name: 'Balance' },
  { id: 3, name: 'Microphone' },
  { id: 4, name: 'Echo & Latency' },
  { id: 5, name: 'Device Switching' },
  { id: 6, name: 'Mobile Quick Test' },
];

export default function AudioDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <>
      <SuiteShell
        title="Audio"
        lede="Speaker routing, stereo balance, microphone input, device switching and round-trip latency."
        label="Audio diagnostic tests"
        tests={TABS}
        active={active}
        onSelect={setActive}
      >
        {active === 1 && <PlaybackCheckPanel />}
        {active === 2 && <BalanceCheckPanel />}
        {active === 3 && <MicLoopbackPanel />}
        {active === 4 && <EchoLatencyPanel />}
        {active === 5 && <DeviceSwitchPanel />}
        {active === 6 && <MobileQuickTestPanel />}
      </SuiteShell>
    </>
  );
}
