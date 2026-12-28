import { useState, useEffect } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
import { useDiagnostics } from '../context/DiagnosticContext';
import { live } from '../scene/director';
import { detectHardware } from '../hardware/compute';
import HardwarePanel from '../components/compute/HardwarePanel';
import CpuBenchPanel from '../components/compute/CpuBenchPanel';
import GpuBenchPanel from '../components/compute/GpuBenchPanel';
import MemoryBenchPanel from '../components/compute/MemoryBenchPanel';
import ThermalStabilityPanel from '../components/compute/ThermalStabilityPanel';

const TABS = [
  { id: 1, name: 'Hardware' },
  { id: 2, name: 'CPU' },
  { id: 3, name: 'GPU' },
  { id: 4, name: 'Memory' },
  { id: 5, name: 'Thermal Stability' },
];

/** The part shown for each test; the rest show the graphics card. */
const PARTS = { 2: 'cpu', 4: 'ram', 5: 'cpu' };

export default function ComputeDiagPage() {
  const { setComputeState } = useDiagnostics();
  const [active, setActive] = useState(1);

  useEffect(() => {
    const hw = detectHardware();
    setComputeState({ hardware: hw });
  }, [setComputeState]);

  useEffect(() => {
    live.computePart = PARTS[active] || 'gpu';
    return () => {
      live.computePart = 'gpu';
    };
  }, [active]);

  return (
    <>
      <SuiteShell
        title="Compute"
        lede="CPU, GPU (WebGPU / WebGL2), memory, and sustained-load stability benchmarks. The 3D scene pauses while they run."
        label="Compute benchmark suites"
        tests={TABS}
        active={active}
        onSelect={setActive}
      >
        {active === 1 && <HardwarePanel />}
        {active === 2 && <CpuBenchPanel />}
        {active === 3 && <GpuBenchPanel />}
        {active === 4 && <MemoryBenchPanel />}
        {active === 5 && <ThermalStabilityPanel />}
      </SuiteShell>
    </>
  );
}
