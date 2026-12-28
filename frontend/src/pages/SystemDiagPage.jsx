import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import FingerprintPanel from '../components/system/FingerprintPanel';
import FontCheckPanel from '../components/system/FontCheckPanel';
import ClockDriftPanel from '../components/system/ClockDriftPanel';
import ClipboardPermissionsPanel from '../components/system/ClipboardPermissionsPanel';
import ExtensionCheckPanel from '../components/system/ExtensionCheckPanel';
import CapabilityMatrixPanel from '../components/system/CapabilityMatrixPanel';

const TESTS = [
  { id: 'fingerprint', name: 'Surface Hash' },
  { id: 'fonts', name: 'Fonts' },
  { id: 'clock', name: 'Clock Drift' },
  { id: 'clipboard', name: 'Clipboard & Perms' },
  { id: 'extensions', name: 'Extensions' },
  { id: 'capabilities', name: 'Capability Matrix' },
];

export default function SystemDiagPage() {
  const [active, setActive] = useState('fingerprint');

  return (
    <SuiteShell
      title="System & Software"
      lede="Browser surface hash, font rendering, clock drift, clipboard/permissions, extension heuristics, and Web API capability matrix."
      label="System and software diagnostics"
      tests={TESTS}
      active={active}
      onSelect={setActive}
    >
      {active === 'fingerprint' && <FingerprintPanel />}
      {active === 'fonts' && <FontCheckPanel />}
      {active === 'clock' && <ClockDriftPanel />}
      {active === 'clipboard' && <ClipboardPermissionsPanel />}
      {active === 'extensions' && <ExtensionCheckPanel />}
      {active === 'capabilities' && <CapabilityMatrixPanel />}
    </SuiteShell>
  );
}
