import './shared.css';

const ARC = Math.PI * 80;

export default function GaugeChart({ value = 0, max = 100, unit = '', label }) {
  const ratio = max <= 0 ? 0 : Math.min(1, Math.max(0, value / max));
  const offset = ARC * (1 - ratio);

  return (
    <div className="gauge">
      <svg viewBox="0 0 200 120" width="100%">
        <path className="gauge-track" d="M20,110 A80,80 0 0 1 180,110" />
        <path
          className="gauge-fill"
          d="M20,110 A80,80 0 0 1 180,110"
          strokeDasharray={ARC}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="gauge-readout">
        <div className="gauge-value mono">{Number(value || 0).toFixed(1)}</div>
        <div className="gauge-unit">{unit}</div>
      </div>
      {label ? <div className="gauge-caption">{label}</div> : null}
    </div>
  );
}
