import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { checkClockDrift } from '../../hardware/system';
import CapabilityBadge from '../shared/CapabilityBadge';
import './system.css';

function formatOffset(min) {
  const sign = min >= 0 ? '+' : '-';
  const abs = Math.abs(min);
  const h = String(Math.floor(abs / 60)).padStart(2, '0');
  const m = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${h}:${m}`;
}

export default function ClockDriftPanel() {
  const { system, setSystemState } = useDiagnostics();
  const [loading, setLoading] = useState(false);

  const drift = system?.clockDrift || null;

  const handleCheck = async () => {
    setLoading(true);
    const result = await checkClockDrift();
    setSystemState({ clockDrift: result });
    setLoading(false);
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Clock Drift &amp; Timezone Sanity</h3>
        <CapabilityBadge
          kind="exact"
          label="RTT/2 Compensated"
          title="Compares local Date.now() against GET /api/network/time with half-RTT compensation."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
        Checks whether your system clock is skewed relative to the BenchRig API server (
        <code>/api/network/time</code>) and displays your resolved IANA timezone.
      </p>

      <div className="sys-controls">
        <button type="button" className="btn btn-primary" onClick={handleCheck} disabled={loading}>
          {loading ? 'Syncing…' : drift ? 'Re-check Clock Drift' : 'Check Clock Drift'}
        </button>
      </div>

      {drift && (
        <>
          <div className="sys-grid">
            <div className="sys-stat">
              <span className="sys-label">Estimated Drift</span>
              <span className="sys-val">
                {drift.driftMs != null ? `${drift.driftMs > 0 ? '+' : ''}${drift.driftMs} ms` : 'N/A'}
              </span>
              <span className="muted" style={{ fontSize: '0.76rem' }}>
                {drift.ok
                  ? drift.source === 'HTTP Date header'
                    ? '±1 s resolution (HTTP Date header)'
                    : Math.abs(drift.driftMs) < 500
                      ? 'Healthy (< 500 ms)'
                      : 'Noticeable skew (>= 500 ms)'
                  : 'Server time unavailable'}
              </span>
            </div>
            <div className="sys-stat">
              <span className="sys-label">API RTT</span>
              <span className="sys-val">{drift.rttMs.toFixed(1)} ms</span>
              <span className="muted" style={{ fontSize: '0.76rem' }}>{drift.source || '—'}</span>
            </div>
            <div className="sys-stat">
              <span className="sys-label">Timezone</span>
              <span className="sys-val" style={{ fontSize: '0.95rem' }}>{drift.timezone}</span>
              <span className="muted" style={{ fontSize: '0.76rem' }}>{formatOffset(drift.utcOffsetMin)}</span>
            </div>
          </div>

          {drift.source === 'HTTP Date header' && (
            <div className="sys-note" aria-live="polite">
              <b>±1 s Resolution Caveat:</b> This reading fell back to the HTTP <code>Date</code>{' '}
              header, which only carries whole-second precision. Sub-second clock drift cannot be
              determined reliably without the JSON <code>/api/network/time</code> payload.
            </div>
          )}

          {drift.error && (
            <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.65rem' }} aria-live="polite">
              {drift.error}
            </p>
          )}
        </>
      )}
    </div>
  );
}
