import { useState, useEffect } from 'react';
import { useDiagnostics } from '../context/DiagnosticContext';
import { detectHardware } from '../hardware/compute';
import HardwarePanel from '../components/compute/HardwarePanel';
import CpuBenchPanel from '../components/compute/CpuBenchPanel';
import GpuBenchPanel from '../components/compute/GpuBenchPanel';
import MemoryBenchPanel from '../components/compute/MemoryBenchPanel';

const TABS = [
  { id: 1, name: 'Hardware', icon: '▥' },
  { id: 2, name: 'CPU', icon: '⚙' },
  { id: 3, name: 'GPU', icon: '✦' },
  { id: 4, name: 'Memory', icon: '▦' },
];

export default function ComputeDiagPage() {
  const { setComputeState } = useDiagnostics();
  const [active, setActive] = useState(1);

  useEffect(() => {
    const hw = detectHardware();
    setComputeState({ hardware: hw });
  }, [setComputeState]);

  return (
    <>
      <div className="page-intro">
        <h1>Compute Benchmarks</h1>
        <p>
          Intensive CPU (multi-threaded), GPU (WebGL2 volumetric ray-marcher, Volume Shader style), and memory benchmarks with selectable presets. Scores are normalized and compared against reference hardware (approximate, Geekbench/relative-scaled).
        </p>
      </div>

      <div className="tabbar" role="tablist" aria-label="Compute benchmark suites">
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
        {active === 1 && <HardwarePanel />}
        {active === 2 && <CpuBenchPanel />}
        {active === 3 && <GpuBenchPanel />}
        {active === 4 && <MemoryBenchPanel />}
      </div>
    </>
  );
}
