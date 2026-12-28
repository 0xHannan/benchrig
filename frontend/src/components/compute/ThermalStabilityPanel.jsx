import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { computeStats } from '../../engines/miscEngines';
import { runThermalStabilityTest } from '../../hardware/compute';
import CapabilityBadge from '../shared/CapabilityBadge';
import MetricCard from '../shared/MetricCard';
import ProgressRing from '../shared/ProgressRing';
import VarianceBadge from './VarianceBadge';
import './ComputePanels.css';

const INTERVAL_OPTIONS = [
  { label: '6 intervals (~9s)', count: 6, intervalMs: 1500 },
  { label: '8 intervals (~12s)', count: 8, intervalMs: 1500 },
  { label: '10 intervals (~15s)', count: 10, intervalMs: 1500 },
];

function DecayChart({ samples, baseline }) {
  if (!samples || samples.length === 0) return null;

  const W = 560;
  const H = 190;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const vals = samples.map((s) => s.ups);
  const maxVal = Math.max(baseline || 1, ...vals) * 1.08;
  const minVal = Math.min(...vals) * 0.88;
  const span = Math.max(1, maxVal - minVal);

  const xOf = (idx) =>
    samples.length === 1 ? padL + plotW / 2 : padL + (idx / (samples.length - 1)) * plotW;
  const yOf = (v) => padT + ((maxVal - v) / span) * plotH;

  const path = samples
    .map((s, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(s.ups).toFixed(1)}`)
    .join(' ');
  const baseY = yOf(baseline);

  return (
    <div className="thermal-chart-wrap">
      <div className="thermal-chart-head">
        <span>Sustained Throughput Curve (units/s)</span>
        <span className="muted mono">Dashed line = baseline ({baseline.toFixed(0)} u/s)</span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="thermal-svg"
        role="img"
        aria-label="Sustained load throughput decay chart"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + t * plotH;
          const v = maxVal - t * span;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} className="thermal-grid-line" />
              <text x={padL - 6} y={y + 3} textAnchor="end" className="thermal-label">
                {v.toFixed(0)}
              </text>
            </g>
          );
        })}

        <line x1={padL} y1={baseY} x2={W - padR} y2={baseY} className="thermal-baseline" />
        <path d={path} className="thermal-line" />

        {samples.map((s, i) => (
          <g key={s.index}>
            <circle cx={xOf(i)} cy={yOf(s.ups)} r={4} className="thermal-dot">
              <title>
                Burst #{s.index} ({s.elapsedSec}s): {s.ups.toFixed(0)} u/s
              </title>
            </circle>
            <text x={xOf(i)} y={H - 10} textAnchor="middle" className="thermal-label">
              {s.elapsedSec}s
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function classifyDecay(decayPct) {
  if (decayPct >= 10) return { label: 'Possible throttling', cls: 'badge-bad' };
  if (decayPct >= 5) return { label: 'Mild drift', cls: 'badge-warn' };
  return { label: 'Stable', cls: 'badge-ok' };
}

export default function ThermalStabilityPanel() {
  const { compute, setComputeState } = useDiagnostics();
  const [optIndex, setOptIndex] = useState(1);
  const [liveSamples, setLiveSamples] = useState([]);

  const option = INTERVAL_OPTIONS[optIndex] || INTERVAL_OPTIONS[1];
  const threads =
    compute.hardware?.threads > 0
      ? compute.hardware.threads
      : navigator.hardwareConcurrency || 4;

  const run = async () => {
    setLiveSamples([]);
    setComputeState({
      isRunning: true,
      progressPercent: 0,
      phase: `Running ${option.count} sustained CPU bursts across ${threads} threads…`,
    });
    try {
      const res = await runThermalStabilityTest(
        threads,
        option.count,
        option.intervalMs,
        (pct) => setComputeState({ progressPercent: pct }),
        (_sample, all) => setLiveSamples(all)
      );
      const upsList = res.samples.map((s) => s.ups);
      const stats = computeStats(upsList);
      const baseline = computeStats(upsList.slice(0, Math.min(3, upsList.length))).median;
      const finalUps = upsList[upsList.length - 1] || 0;
      const decayPct = baseline > 0 ? ((baseline - finalUps) / baseline) * 100 : 0;
      const status = classifyDecay(decayPct);

      setComputeState({
        isRunning: false,
        progressPercent: 100,
        phase: '',
        thermal: {
          samples: res.samples,
          threads: res.threads,
          baseline,
          finalUps,
          decayPct,
          statusLabel: status.label,
          stats,
        },
      });
    } catch {
      setComputeState({ isRunning: false, phase: '' });
    }
  };

  const t = compute.thermal;
  const chartSamples = compute.isRunning ? liveSamples : t?.samples || [];
  const chartBaseline = compute.isRunning
    ? chartSamples.length
      ? computeStats(chartSamples.slice(0, Math.min(3, chartSamples.length)).map((s) => s.ups)).median
      : 0
    : t?.baseline || 0;

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Thermal Throttling Detector</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="Stability test duration"
            value={optIndex}
            onChange={(e) => setOptIndex(Number(e.target.value))}
            disabled={compute.isRunning}
          >
            {INTERVAL_OPTIONS.map((o, i) => (
              <option key={o.label} value={i}>
                {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-primary"
            disabled={compute.isRunning}
            onClick={run}
          >
            {compute.isRunning ? 'Running…' : 'Run stability test'}
          </button>
        </div>
      </div>

      <div className="engine-row">
        <CapabilityBadge
          kind="heuristic"
          label="Sustained Load Heuristic"
          title="Infers possible thermal/power throttling from score decay over time; cannot read hardware CPU temperature or clock sensors."
        />
        <span className="muted" style={{ fontSize: '0.84rem' }}>
          Browsers cannot read hardware CPU temperatures or clock speeds. This test infers possible throttling by watching throughput decay across repeated {threads}-thread bursts.
        </span>
      </div>

      {compute.isRunning ? (
        <>
          <div className="centered">
            <ProgressRing percent={compute.progressPercent} />
          </div>
          <p className="muted" style={{ textAlign: 'center' }}>
            {compute.phase}
          </p>
          {chartSamples.length > 0 && (
            <DecayChart samples={chartSamples} baseline={chartBaseline} />
          )}
        </>
      ) : t ? (
        <>
          <div className="result-grid">
            <MetricCard
              label="Score decay"
              value={`${t.decayPct >= 0 ? '-' : '+'}${Math.abs(t.decayPct).toFixed(1)}`}
              unit="%"
              sub={t.decayPct >= 10 ? 'Noticeable drop' : t.decayPct >= 5 ? 'Slight drop' : 'Held steady'}
            />
            <MetricCard label="Baseline" value={t.baseline.toFixed(0)} unit="u/s" />
            <MetricCard label="Final burst" value={t.finalUps.toFixed(0)} unit="u/s" />
            <MetricCard label="Status" value={t.statusLabel} />
          </div>

          <VarianceBadge stats={t.stats} unit="u/s" label="Burst stability" />
          <DecayChart samples={t.samples} baseline={t.baseline} />
        </>
      ) : (
        <p className="muted">
          Run repeated short CPU bursts to plot a score-decay curve. Drops of 10% or more suggest possible thermal throttling, power limits, or background CPU contention.
        </p>
      )}
    </div>
  );
}
