import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { MEMORY_PRESETS } from '../../engines/computePresets';
import { memoryScore } from '../../engines/miscEngines';
import { runMemoryTest } from '../../hardware/compute';
import MetricCard from '../shared/MetricCard';
import ProgressRing from '../shared/ProgressRing';

export default function MemoryBenchPanel() {
  const { compute, setComputeState } = useDiagnostics();
  const [presetIndex, setPresetIndex] = useState(1);

  const preset = MEMORY_PRESETS[presetIndex] || MEMORY_PRESETS[1];

  const run = async () => {
    setComputeState({
      isRunning: true,
      progressPercent: 0,
      phase: `Allocating ${preset.name} and measuring bandwidth…`,
    });
    try {
      const raw = await runMemoryTest(preset.targetMb, (pct) => {
        setComputeState({ progressPercent: pct });
      });
      setComputeState({
        isRunning: false,
        progressPercent: 100,
        phase: '',
        memory: {
          ...raw,
          score: memoryScore(raw.writeGBs, raw.readGBs, raw.peakMb),
        },
      });
    } catch {
      setComputeState({ isRunning: false, phase: '' });
    }
  };

  const m = compute.memory;

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Memory Overload &amp; Bandwidth</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="Memory benchmark preset"
            value={presetIndex}
            onChange={(e) => setPresetIndex(Number(e.target.value))}
            disabled={compute.isRunning}
          >
            {MEMORY_PRESETS.map((p, i) => (
              <option key={p.name} value={i}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary"
            disabled={compute.isRunning}
            onClick={run}
          >
            {compute.isRunning ? 'Running…' : 'Run'}
          </button>
        </div>
      </div>
      <p className="muted">
        {preset.desc} · progressively allocates and touches {preset.targetMb} MB in 32 MB chunks (released afterward), then measures sequential read/write bandwidth. The tab&apos;s JS heap limit caps how far it can go.
      </p>

      {compute.isRunning ? (
        <>
          <div className="centered">
            <ProgressRing percent={compute.progressPercent} />
          </div>
          <p className="muted" style={{ textAlign: 'center' }}>
            {compute.phase}
          </p>
        </>
      ) : m ? (
        <>
          <div className="result-grid">
            <MetricCard
              label="Peak allocated"
              value={m.peakMb >= 1024 ? `${(m.peakMb / 1024).toFixed(1)} GB` : `${m.peakMb.toFixed(0)} MB`}
            />
            <MetricCard label="Write bandwidth" value={m.writeGBs.toFixed(1)} unit="GB/s" />
            <MetricCard label="Read bandwidth" value={m.readGBs.toFixed(1)} unit="GB/s" />
            <MetricCard
              label="Heap limit"
              value={m.heapLimitMb > 0 ? `${(m.heapLimitMb / 1024).toFixed(1)} GB` : 'N/A'}
            />
          </div>
          {m.oom && (
            <p className="badge badge-warn ttoast">
              Hit the allocation limit before reaching the target. That is the browser tab&apos;s memory ceiling.
            </p>
          )}
        </>
      ) : (
        <p className="muted">
          Choose a target size and run. Larger targets stress allocation harder; 4 GB will usually hit the tab&apos;s heap ceiling (that&apos;s expected).
        </p>
      )}
    </div>
  );
}
