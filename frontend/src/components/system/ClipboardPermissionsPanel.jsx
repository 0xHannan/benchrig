import { useEffect, useState, useCallback } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { queryPermissionStatuses } from '../../hardware/system';
import CapabilityBadge from '../shared/CapabilityBadge';
import './system.css';

export default function ClipboardPermissionsPanel() {
  const { setSystemState } = useDiagnostics();
  const [permResult, setPermResult] = useState(null);
  const [clipMsg, setClipMsg] = useState('');
  const [clipReadText, setClipReadText] = useState('');

  const refreshPerms = useCallback(async () => {
    const res = await queryPermissionStatuses();
    setPermResult(res);
    if (res.supported) {
      setSystemState({ permissions: res.items });
    }
  }, [setSystemState]);

  useEffect(() => {
    refreshPerms();
  }, [refreshPerms]);

  const handleCopyTest = async () => {
    setClipMsg('');
    if (!navigator.clipboard?.writeText) {
      setClipMsg('Async Clipboard writeText is not available in this browser/context.');
      return;
    }
    const token = `BenchRig clipboard check @ ${new Date().toISOString()}`;
    try {
      await navigator.clipboard.writeText(token);
      setClipMsg(`Wrote test string: "${token}"`);
    } catch (err) {
      setClipMsg(`Clipboard write failed: ${err?.message || 'permission denied'}`);
    }
  };

  const handleReadTest = async () => {
    setClipMsg('');
    setClipReadText('');
    if (!navigator.clipboard?.readText) {
      setClipMsg('Async Clipboard readText is not available in this browser/context.');
      return;
    }
    try {
      const text = await navigator.clipboard.readText();
      setClipReadText(text.slice(0, 200));
      setClipMsg(text ? 'Clipboard read succeeded.' : 'Clipboard is currently empty.');
    } catch (err) {
      setClipMsg(`Clipboard read blocked: ${err?.message || 'permission denied'}`);
    }
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Clipboard &amp; Permissions</h3>
        <CapabilityBadge
          kind="permission"
          label="Permissions API"
          title="Reads browser permission states and runs explicit user-initiated Clipboard API tests."
        />
      </div>

      <div className="sys-controls">
        <button type="button" className="btn btn-primary" onClick={handleCopyTest}>
          Test Clipboard Write
        </button>
        <button type="button" className="btn btn-ghost" onClick={handleReadTest}>
          Test Clipboard Read
        </button>
        <button type="button" className="btn btn-ghost" onClick={refreshPerms}>
          Refresh Status Table
        </button>
      </div>

      {clipMsg && (
        <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.6rem' }} aria-live="polite">
          {clipMsg}
        </p>
      )}
      {clipReadText && (
        <div className="sys-hash-box" style={{ marginTop: '0.45rem' }}>
          {clipReadText}
        </div>
      )}

      {permResult && permResult.supported ? (
        <table className="sys-table">
          <thead>
            <tr>
              <th>Permission</th>
              <th>State</th>
            </tr>
          </thead>
          <tbody>
            {permResult.items.map((item) => (
              <tr key={item.name}>
                <td className="mono">{item.name}</td>
                <td>
                  <span
                    className={`badge ${
                      item.state === 'granted'
                        ? 'badge-ok'
                        : item.state === 'denied'
                          ? 'badge-bad'
                          : ''
                    }`}
                  >
                    {item.state}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="muted" style={{ marginTop: '0.75rem', fontSize: '0.84rem' }}>
          <code>navigator.permissions.query</code> is not supported in this browser.
        </p>
      )}
    </div>
  );
}
