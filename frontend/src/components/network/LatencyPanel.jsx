import { useDiagnostics } from '../../context/DiagnosticContext';
import CapabilityBadge from '../shared/CapabilityBadge';
import './LatencyPanel.css';

function fmt(v) {
  return !v || v <= 0 ? 'N/A' : v.toFixed(1);
}

export default function LatencyPanel() {
  const { network } = useDiagnostics();
  const loss = network.stabilityResult ? network.stabilityResult.packetLossPercent.toFixed(0) : '0';
  const loaded = network.loadedPingMs || 0;
  const bloat = network.bufferbloat || 0;

  const bloatGrade = bloat < 30 ? 'A' : bloat < 60 ? 'B' : bloat < 120 ? 'C' : 'D';
  const bloatClass =
    bloat < 30 ? 'grade-a' : bloat < 60 ? 'grade-b' : bloat < 120 ? 'grade-c' : 'grade-d';

  const history = network.latencyHistory || [];
  const maxPing = Math.max(50, ...history.map((l) => l.pingMs));

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Latency &amp; Jitter</h3>
      </div>

      <div className="lat-grid">
        <div className="lat-cell">
          <span className="lat-k">Idle</span>
          <span className="lat-v mono">
            {fmt(network.pingMs)}
            <small>ms</small>
          </span>
        </div>
        <div className="lat-cell">
          <span className="lat-k">Average</span>
          <span className="lat-v mono">
            {fmt(network.avgPingMs)}
            <small>ms</small>
          </span>
        </div>
        <div className="lat-cell">
          <span className="lat-k">Max</span>
          <span className="lat-v mono">
            {fmt(network.maxPingMs)}
            <small>ms</small>
          </span>
        </div>
        <div className="lat-cell">
          <span className="lat-k">Jitter</span>
          <span className="lat-v mono">
            {fmt(network.jitterMs)}
            <small>ms</small>
          </span>
        </div>
        <div className="lat-cell">
          <span className="lat-k">Loaded</span>
          <span className="lat-v mono">
            {fmt(loaded)}
            <small>ms</small>
          </span>
        </div>
        <div className="lat-cell">
          <span className="lat-k">Bufferbloat</span>
          <span className="lat-v mono">
            {fmt(bloat)}
            <small>ms</small>
          </span>
          {loaded > 0 && <span className={`lat-grade ${bloatClass}`}>{bloatGrade}</span>}
        </div>
      </div>

      <div className="lat-foot" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span className="muted">
          HTTP Probe Failure Rate: <b className="mono">{loss}%</b>
        </span>
        <CapabilityBadge
          kind="heuristic"
          label="Heuristic"
          title="Measures failed HTTP requests only; TCP/HTTP cannot see raw UDP or ICMP packet loss."
        />
      </div>

      {history.length > 0 && (
        <>
          <div className="spark">
            {history.map((l) => {
              const h = Math.max(4, Math.min(100, (l.pingMs / Math.max(1, maxPing)) * 100));
              return (
                <span
                  key={l.sample}
                  className="bar"
                  style={{ height: `${h}%` }}
                  title={`${l.pingMs.toFixed(0)} ms`}
                />
              );
            })}
          </div>
          <p className="muted lat-note">
            Round-trip time across {history.length} samples · loaded latency measures lag while the link is saturated (bufferbloat).
          </p>
        </>
      )}
    </div>
  );
}
