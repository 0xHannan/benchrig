import { useState, useRef } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { GPU_PRESETS, REFERENCE_GPUS } from '../../engines/computePresets';
import { gpuScore } from '../../engines/miscEngines';
import { runGpuBenchmark } from '../../hardware/compute';
import MetricCard from '../shared/MetricCard';
import ProgressRing from '../shared/ProgressRing';
import './GpuBenchPanel.css';

export default function GpuBenchPanel() {
  const { compute, setComputeState } = useDiagnostics();
  const [presetIndex, setPresetIndex] = useState(1);
  const canvasRef = useRef(null);

  const preset = GPU_PRESETS[presetIndex] || GPU_PRESETS[1];
  const noWebgl2 = compute.hardware && compute.hardware.webgl2 === false;

  const run = async () => {
    if (!canvasRef.current) return;
    setComputeState({
      isRunning: true,
      progressPercent: 0,
      phase: `Rendering ${preset.width}×${preset.height} volumetric ray-march…`,
    });
    try {
      const raw = await runGpuBenchmark(
        canvasRef.current,
        preset.width,
        preset.height,
        preset.complexity,
        preset.durationMs,
        (pct) => setComputeState({ progressPercent: pct })
      );
      const score = raw.supported
        ? gpuScore(raw.avgFps, raw.width, raw.height, raw.complexity)
        : 0;
      setComputeState({
        isRunning: false,
        progressPercent: 100,
        phase: '',
        gpu: {
          supported: raw.supported,
          score,
          avgFps: raw.avgFps,
          frames: raw.frames,
          resolution: `${raw.width}×${raw.height}`,
          complexity: raw.complexity,
        },
      });
    } catch {
      setComputeState({ isRunning: false, phase: '' });
    }
  };

  const g = compute.gpu;

  const compareRows = (you) => {
    const entries = REFERENCE_GPUS.map((r) => ({ name: r.name, score: r.score, isYou: false }));
    entries.push({
      name: compute.gpuName?.trim() ? compute.gpuName : 'Your GPU',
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
        <h3>GPU Benchmark</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="GPU benchmark preset"
            value={presetIndex}
            onChange={(e) => setPresetIndex(Number(e.target.value))}
            disabled={compute.isRunning}
          >
            {GPU_PRESETS.map((p, i) => (
              <option key={p.name} value={i}>
                {p.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary"
            disabled={compute.isRunning || noWebgl2}
            onClick={run}
          >
            {compute.isRunning ? 'Running…' : 'Run'}
          </button>
        </div>
      </div>
      <p className="muted">
        {preset.desc} · WebGL2 volumetric ray-marching shader (Volume Shader style). Renders {preset.width}×{preset.height} with {preset.complexity} ray-march steps per pixel and measures sustained FPS with a real GPU sync (warm-up excluded).
      </p>

      {noWebgl2 && (
        <p className="validation-message">
          WebGL2 isn&apos;t available in this browser, so the GPU benchmark can&apos;t run.
        </p>
      )}

      <canvas ref={canvasRef} className={`gpu-canvas ${compute.isRunning ? 'live' : ''}`} />

      {compute.isRunning ? (
        <>
          <div className="centered">
            <ProgressRing percent={compute.progressPercent} size={90} />
          </div>
          <p className="muted" style={{ textAlign: 'center' }}>
            {compute.phase}
          </p>
        </>
      ) : g ? (
        !g.supported ? (
          <p className="validation-message">The shader could not run on this GPU/driver.</p>
        ) : (
          <>
            <div className="result-grid">
              <MetricCard label="GPU score" value={g.score.toFixed(0)} icon="✦" />
              <MetricCard label="Avg FPS" value={g.avgFps.toFixed(1)} unit="fps" />
              <MetricCard label="Resolution" value={g.resolution} />
              <MetricCard
                label="Ray-march steps"
                value={String(g.complexity)}
                sub={`${g.frames} frames`}
              />
            </div>

            <h4 className="cmp-title">
              vs reference GPUs <span className="muted">(approx. relative index)</span>
            </h4>
            <div className="cmp">
              {compareRows(g.score).map((row) => (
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
        )
      ) : (
        <p className="muted">
          Pick a resolution/complexity preset and run. Heavier presets stress the GPU harder and lower the FPS.
        </p>
      )}
    </div>
  );
}
