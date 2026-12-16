import './shared.css';

export default function MetricCard({ label = '', value = 'N/A', unit = '', sub, icon }) {
  return (
    <div className="metric-card fade-in">
      <div className="metric-head">
        {icon ? <span className="metric-icon">{icon}</span> : null}
        <span className="metric-label">{label}</span>
      </div>
      <div className="metric-value">
        {value}
        {unit ? <span className="metric-unit">{unit}</span> : null}
      </div>
      {sub ? <div className="metric-sub">{sub}</div> : null}
    </div>
  );
}
