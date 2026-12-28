import { useState } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import BatteryPanel from '../components/sensors/BatteryPanel';
import MotionPanel from '../components/sensors/MotionPanel';
import VibrationPanel from '../components/sensors/VibrationPanel';
import CameraPanel from '../components/sensors/CameraPanel';

const TESTS = [
  { id: 'battery', name: 'Battery' },
  { id: 'motion', name: 'Motion & Gyro' },
  { id: 'vibration', name: 'Haptics' },
  { id: 'camera', name: 'Camera' },
];

export default function SensorsDiagPage() {
  const [active, setActive] = useState('battery');

  return (
    <SuiteShell
      title="Power & Sensors"
      lede="Battery status, motion/gyroscope telemetry, haptic vibration, and webcam diagnostics."
      label="Power and sensor diagnostics"
      tests={TESTS}
      active={active}
      onSelect={setActive}
    >
      {active === 'battery' && <BatteryPanel />}
      {active === 'motion' && <MotionPanel />}
      {active === 'vibration' && <VibrationPanel />}
      {active === 'camera' && <CameraPanel />}
    </SuiteShell>
  );
}
