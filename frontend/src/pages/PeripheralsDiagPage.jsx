import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import TouchTrackpadPanel from '../components/peripherals/TouchTrackpadPanel';
import GamepadPanel from '../components/peripherals/GamepadPanel';
import UsbSerialMidiPanel from '../components/peripherals/UsbSerialMidiPanel';

const TABS = [
  { id: 1, name: 'Touch & Trackpad' },
  { id: 2, name: 'Gamepad / Controller' },
  { id: 3, name: 'USB / Serial / MIDI' },
];

export default function PeripheralsDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <SuiteShell
      title="Peripherals"
      lede="Multi-touch & gestures, gamepad drift and rumble, plus Chromium USB, serial and MIDI checks."
      label="Peripherals diagnostic tests"
      tests={TABS}
      active={active}
      onSelect={setActive}
    >
      {active === 1 && <TouchTrackpadPanel />}
      {active === 2 && <GamepadPanel />}
      {active === 3 && <UsbSerialMidiPanel />}
    </SuiteShell>
  );
}
