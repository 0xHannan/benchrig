import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { CPU_PRESETS, REFERENCE_CPUS } from '../../engines/computePresets';
import { cpuSingleScore, cpuMultiScore, cpuEstGeekbench } from '../../engines/miscEngines';
import { runCpuBenchmark } from '../../hardware/compute';
import MetricCard from '../shared/MetricCard';
import ProgressRing from '../shared/ProgressRing';

export default function CpuBenchPanel() {
  const { compute, setComputeState } = useDiagnostics();
  const [presetIndex, setPresetIndex] = useState(1);

  const preset = CPU_PRESETS[presetIndex] || CPU_PRESETS[1];
  const threads =
    compute.hardware?.threads > 0
      ? compute.hardware.threads
      : navigator.hardwareConcurrency || 4;

  const run = async () => {
    setComputeState({
      isRunning: true,
      progressPercent: 0,
      phase: 'Running single-core & multi-core CPU passes…',
    });
    try {
      const raw = await runCpuBenchmark(threads, preset.durationMsPerPass, (pct) => {
        setComputeState({ progressPercent: pct });
      });
      const singleScore = cpuSingleScore(raw.singleUps);
      const multiScore = cpuMultiScore(raw.multiUps);
      const estGeekbenchSingle = cpuEstGeekbench(singleScore);
      const estGeekbenchMulti = cpuEstGeekbench(multiScore);
      const multiThreadRatio = singleScore > 0 ? multiScore / singleScore : 1;

      setComputeState({
        isRunning: false,
        progressPercent: 100,
        phase: '',
        cpu: {
          score: multiScore,
          singleScore,
          multiScore,
          estGeekbenchSingle,
          estGeekbenchMulti,
          threadsUsed: raw.threads,
          multiThreadRatio,
        },
      });
    } catch {
      setComputeState({ isRunning: false, phase: '' });
    }
  };

  const c = compute.cpu;

  const compareRows = (you) => {
    const entries = REFERENCE_CPUS.map((r) => ({ name: r.name, score: r.multi, isYou: false }));
    entries.push({
      name: compute.cpuName?.trim() ? compute.cpuName : 'Your CPU',
      score: you,
      isYou: true,
    });
    const max = Math.max(1, ...entries.map((e) => e.score));
    return entries
      .sort((a, b) => b.score - a.score)
      .map((e) => ({ ...e, pct: (e.score / max) * 100 }));
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>CPU Benchmark</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="CPU benchmark preset"
            value={presetIndex}
            onChange={(e) => setPresetIndex(Number(e.target.value))}
            disabled={compute.isRunning}
          >
            {CPU_PRESETS.map((p, i) => (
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
        {preset.desc} · multi-threaded integer + floating-point + memory kernel across {threads} threads. Measures single-core and multi-core throughput.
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
      ) : c ? (
        <>
          <div className="result-grid">
            <MetricCard
              label="Single-core"
              value={c.singleScore.toFixed(0)}
              sub={`≈ GB6 ${c.estGeekbenchSingle.toFixed(0)}`}
            />
            <MetricCard
              label="Multi-core"
              value={c.multiScore.toFixed(0)}
              sub={`≈ GB6 ${c.estGeekbenchMulti.toFixed(0)}`}
            />
            <MetricCard label="Threads" value={String(c.threadsUsed)} />
            <MetricCard label="MT scaling" value={c.multiThreadRatio.toFixed(1)} unit="×" />
          </div>

          <h4 className="cmp-title">
            Multi-core vs reference CPUs <span className="muted">(approx., Geekbench-scaled)</span>
          </h4>
          <div className="cmp">
            {compareRows(c.multiScore).map((row) => (
              <div key={row.name} className={`cmp-row ${row.isYou ? 'you' : ''}`}>
                <span className="cmp-name">{row.name}</span>
                <div className="cmp-bar">
                  <div style={{ width: `${row.pct}%` }} />
                </div>
                <span className="cmp-val mono">{row.score.toFixed(0)}</span>
              </div>
            ))}
          </div>
        </>
      ) : (
        <p className="muted">
          Pick a preset and run. Longer presets give steadier results under sustained load.
        </p>
      )}
    </div>
  );
}
