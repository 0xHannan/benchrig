import { useState, useRef } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { GPU_PRESETS, REFERENCE_GPUS } from '../../engines/computePresets';
import { gpuScore, computeStats } from '../../engines/miscEngines';
import { runGpuBenchmark } from '../../hardware/compute';
import CapabilityBadge from '../shared/CapabilityBadge';
import MetricCard from '../shared/MetricCard';
import ProgressRing from '../shared/ProgressRing';
import VarianceBadge from './VarianceBadge';
import './GpuBenchPanel.css';
import './ComputePanels.css';

export default function GpuBenchPanel() {
  const { compute, setComputeState } = useDiagnostics();
  const [presetIndex, setPresetIndex] = useState(2); // 1080p · Medium default
  const [activeEngine, setActiveEngine] = useState('');
  const canvasRef = useRef(null);

  const preset = GPU_PRESETS[presetIndex] || GPU_PRESETS[2];
  const hasWebGpu = Boolean(compute.hardware?.webgpu || (typeof navigator !== 'undefined' && navigator.gpu));
  const noWebgl2 = compute.hardware && compute.hardware.webgl2 === false;
  const unsupported = !hasWebGpu && noWebgl2;

  const run = async () => {
    setComputeState({
      isRunning: true,
      progressPercent: 0,
      phase: `Starting GPU benchmark (${preset.width}×${preset.height})…`,
    });
    try {
      const raw = await runGpuBenchmark(
        canvasRef.current,
        preset.width,
        preset.height,
        preset.complexity,
        preset.durationMs,
        (pct) => setComputeState({ progressPercent: pct }),
        {
          preferWebGpu: true,
          onEngine: (eng) => {
            setActiveEngine(eng);
            setComputeState({
              phase:
                eng === 'WebGPU'
                  ? `Running WebGPU WGSL compute shader (${preset.width}×${preset.height})…`
                  : `Rendering WebGL2 volumetric ray-march (${preset.width}×${preset.height})…`,
            });
          },
        }
      );
      const score = raw.supported
        ? gpuScore(raw.avgFps, raw.width, raw.height, raw.complexity, raw.engine)
        : 0;
      const stats = computeStats(raw.samples || []);

      setComputeState({
        isRunning: false,
        progressPercent: 100,
        phase: '',
        gpu: {
          supported: raw.supported,
          engine: raw.engine,
          fallbackReason: raw.fallbackReason || null,
          score,
          avgFps: raw.avgFps,
          frames: raw.frames,
          resolution: `${raw.width}×${raw.height}`,
          requestedResolution: raw.requestedWidth && raw.requestedHeight
            ? `${raw.requestedWidth}×${raw.requestedHeight}`
            : `${raw.width}×${raw.height}`,
          clamped: Boolean(raw.clamped),
          workgroups: raw.workgroups || 0,
          complexity: raw.complexity,
          stats,
        },
      });
    } catch {
      setComputeState({ isRunning: false, phase: '' });
    }
  };

  const g = compute.gpu;
  const displayedEngine = compute.isRunning
    ? activeEngine
    : g?.engine || (hasWebGpu ? 'WebGPU' : 'WebGL2');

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
            disabled={compute.isRunning || unsupported}
            onClick={run}
          >
            {compute.isRunning ? 'Running…' : 'Run'}
          </button>
        </div>
      </div>

      <div className="engine-row">
        <span className={`badge ${displayedEngine === 'WebGPU' ? 'badge-ok' : ''}`}>
          Engine: {displayedEngine}
        </span>
        <CapabilityBadge
          kind="exact"
          label={displayedEngine === 'WebGPU' ? 'WGSL Compute + mapAsync' : 'WebGL2 Fallback'}
          title={
            displayedEngine === 'WebGPU'
              ? 'Uses a calibrated WebGPU WGSL compute shader with mapAsync GPU readback sync.'
              : 'Falls back to WebGL2 volumetric ray-march when WebGPU is unavailable.'
          }
        />
        {g?.fallbackReason && (
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            (WebGPU fallback: {g.fallbackReason})
          </span>
        )}
      </div>

      <p className="muted">
        {preset.desc} · runs {preset.width}×{preset.height} with {preset.complexity} volumetric ray-march steps per pixel (warm-up excluded). Includes a lightweight <strong>Mobile · 540p</strong> preset for phones and integrated GPUs.
      </p>

      {unsupported && (
        <p className="validation-message">
          Neither WebGPU nor WebGL2 is available in this browser, so the GPU benchmark can&apos;t run.
        </p>
      )}

      <canvas
        ref={canvasRef}
        className={`gpu-canvas ${compute.isRunning && activeEngine === 'WebGL2' ? 'live' : ''}`}
      />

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
              <MetricCard label="GPU score" value={g.score.toFixed(0)} sub={`${g.engine} index`} />
              <MetricCard label="Avg FPS" value={g.avgFps.toFixed(1)} unit="fps" />
              <MetricCard
                label="Resolution"
                value={g.resolution}
                sub={g.clamped ? `Clamped from ${g.requestedResolution}` : undefined}
              />
              <MetricCard
                label="Ray-march steps"
                value={String(g.complexity)}
                sub={
                  g.workgroups > 0
                    ? `${g.frames} passes · ${g.workgroups} workgroups`
                    : `${g.frames} passes`
                }
              />
            </div>

            <VarianceBadge stats={g.stats} unit="fps" label="Frame stability" />

            {g.engine === 'WebGPU' ? (
              <p className="muted" style={{ marginTop: '0.9rem', fontSize: '0.84rem' }}>
                Measured with the <strong>WebGPU WGSL compute</strong> engine ({g.resolution}
                {g.clamped ? `, clamped by maxStorageBufferBindingSize from ${g.requestedResolution}` : ''}).
                Reference GPU bars are calibrated for WebGL2 ray-march and are not directly comparable to WebGPU compute scores.
              </p>
            ) : (
              <>
                <h4 className="cmp-title">
                  vs WebGL2 reference GPUs <span className="muted">(WebGL2 relative index, approx.)</span>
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
            )}
          </>
        )
      ) : (
        <p className="muted">
          Pick a resolution/complexity preset and run. WebGPU compute is used automatically when available, falling back cleanly to WebGL2.
        </p>
      )}
    </div>
  );
}
