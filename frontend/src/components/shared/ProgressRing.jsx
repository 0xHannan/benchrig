import './shared.css';

const CIRCUMFERENCE = 2 * Math.PI * 52;

export default function ProgressRing({ percent = 0, size = 120 }) {
  const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
  const offset = CIRCUMFERENCE * (1 - clamped / 100);

  return (
    <div className="progress-ring" style={{ width: `${size}px`, height: `${size}px` }}>
      <svg viewBox="0 0 120 120" width={size} height={size}>
        <circle className="ring-track" cx="60" cy="60" r="52" />
        <circle
          className="ring-fill"
          cx="60"
          cy="60"
          r="52"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="ring-label">
        <span className="ring-value">{Math.round(clamped)}</span>
        <span className="ring-pct">%</span>
      </div>
    </div>
  );
}
