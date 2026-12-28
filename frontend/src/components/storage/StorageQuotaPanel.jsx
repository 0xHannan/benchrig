import { useEffect, useState, useCallback } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { formatBytes, getStorageEstimate, requestPersistentStorage } from '../../hardware/storage';
import CapabilityBadge from '../shared/CapabilityBadge';
import './storage.css';

export default function StorageQuotaPanel() {
  const { storage, setStorageState } = useDiagnostics();
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    const estimate = await getStorageEstimate();
    setStorageState({ quota: estimate });
    setLoading(false);
  }, [setStorageState]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handlePersist = async () => {
    setMsg('');
    const res = await requestPersistentStorage();
    if (!res.supported) {
      setMsg('Persistent storage API is not supported in this browser.');
    } else if (res.persisted) {
      setMsg('Persistent storage granted for this origin.');
    } else {
      setMsg('Browser kept this origin on best-effort (non-persistent) storage.');
    }
    refresh();
  };

  const quota = storage?.quota;

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Origin Quota &amp; Persistence</h3>
        <CapabilityBadge
          kind="sandboxed"
          label="Origin Estimate"
          title="navigator.storage.estimate() returns an obfuscated browser quota, not exact OS disk free space."
        />
      </div>

      {quota ? (
        <>
          <div className="st-grid">
            <div className="st-stat">
              <span className="st-stat-label">Estimated Quota</span>
              <span className="st-stat-val">{formatBytes(quota.quota)}</span>
              <span className="st-stat-sub">Available to this origin</span>
            </div>
            <div className="st-stat">
              <span className="st-stat-label">Current Usage</span>
              <span className="st-stat-val">{formatBytes(quota.usage)}</span>
              <span className="st-stat-sub">
                {quota.percentUsed != null ? `${quota.percentUsed.toFixed(2)}% of quota` : 'N/A'}
              </span>
            </div>
            <div className="st-stat">
              <span className="st-stat-label">Persistence</span>
              <span className="st-stat-val">{quota.persisted ? 'Yes' : 'No'}</span>
              <span className="st-stat-sub">
                {quota.persisted ? 'Protected from eviction' : 'Best-effort eviction'}
              </span>
            </div>
          </div>

          <div className="quota-bar-track" aria-label="Storage quota usage">
            <div
              className="quota-bar-fill"
              style={{ width: `${Math.max(quota.percentUsed ? 1 : 0, quota.percentUsed || 0)}%` }}
            />
          </div>

          <div className="st-controls">
            <button type="button" className="btn btn-ghost" onClick={refresh} disabled={loading}>
              {loading ? 'Refreshing…' : 'Refresh Estimate'}
            </button>
            {!quota.persisted && (
              <button type="button" className="btn btn-primary" onClick={handlePersist}>
                Request Persistent Storage
              </button>
            )}
          </div>

          {msg && (
            <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.6rem' }} aria-live="polite">
              {msg}
            </p>
          )}
        </>
      ) : (
        <p className="muted">Reading storage estimate…</p>
      )}

      <div className="st-note">
        <b>Note:</b> Browsers intentionally obfuscate <code>navigator.storage.estimate()</code> to
        prevent disk-size fingerprinting. It does not represent total physical drive capacity or raw
        OS free space.
      </div>
    </div>
  );
}
