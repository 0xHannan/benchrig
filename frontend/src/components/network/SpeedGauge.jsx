import './SpeedGauge.css';

const START_DEG = 135;
const SWEEP_DEG = 270;
const R = 100;
const CX = 120;
const CY = 120;

function polar(deg) {
  const rad = (deg * Math.PI) / 180;
  return { x: CX + R * Math.cos(rad), y: CY + R * Math.sin(rad) };
}

const s = polar(START_DEG);
const e = polar(START_DEG + SWEEP_DEG);
const TRACK_PATH = `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${R} ${R} 0 1 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
const ARC_LEN = Math.PI * R * (SWEEP_DEG / 180);

export default function SpeedGauge({ value = 0, max = 100, unit = 'Mbps', caption = '' }) {
  const fraction = max <= 0 ? 0 : Math.max(0, Math.min(1, value / max));
  const offset = ARC_LEN * (1 - fraction);
  const tip = polar(START_DEG + SWEEP_DEG * fraction);

  return (
    <div className="speed-gauge">
      <svg viewBox="0 0 240 240" preserveAspectRatio="xMidYMid meet">
        <defs>
          <linearGradient id="sgGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--ember-deep)" />
            <stop offset="55%" stopColor="var(--ember)" />
            <stop offset="100%" stopColor="var(--ember-2)" />
          </linearGradient>
        </defs>
        <path d={TRACK_PATH} className="sg-track" />
        <path
          d={TRACK_PATH}
          className="sg-fill"
          strokeDasharray={ARC_LEN}
          strokeDashoffset={offset}
        />
        <circle cx={tip.x} cy={tip.y} r="6" className="sg-tip" />
      </svg>
      <div className="sg-readout">
        {caption && <div className="sg-caption">{caption}</div>}
        <div className="sg-value mono">{Number(value || 0).toFixed(1)}</div>
        <div className="sg-unit">{unit}</div>
        {max > 0 && (
          <div className="sg-scale">
            0 to {max.toFixed(0)} {unit}
          </div>
        )}
      </div>
    </div>
  );
}
