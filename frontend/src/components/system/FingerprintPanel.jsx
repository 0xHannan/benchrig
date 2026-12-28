import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { collectBrowserFingerprint } from '../../hardware/system';
import CapabilityBadge from '../shared/CapabilityBadge';
import './system.css';

export default function FingerprintPanel() {
  const { system, setSystemState } = useDiagnostics();
  const [loading, setLoading] = useState(false);

  const fp = system?.fingerprint || null;

  const handleGenerate = async () => {
    setLoading(true);
    const result = await collectBrowserFingerprint();
    setSystemState({ fingerprint: result });
    setLoading(false);
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Browser Fingerprint &amp; Surface Report</h3>
        <CapabilityBadge
          kind="exact"
          label="Client SHA-256"
          title="Computes a local SHA-256 digest over Canvas, WebGL, Audio, Navigator, and Screen surfaces."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
        Generates a local privacy surface report combining Canvas, WebGL, OfflineAudioContext,
        Navigator, and Screen attributes into a SHA-256 hash. Nothing leaves your device.
      </p>

      <div className="sys-controls">
        <button type="button" className="btn btn-primary" onClick={handleGenerate} disabled={loading}>
          {loading ? 'Hashing surfaces…' : fp ? 'Recompute Surface Hash' : 'Generate Surface Report'}
        </button>
      </div>

      {fp && (
        <>
          <div className="sys-label" style={{ marginTop: '0.9rem' }}>Combined SHA-256 Digest</div>
          <div className="sys-hash-box">{fp.hash}</div>

          <div className="sys-grid">
            <div className="sys-stat">
              <span className="sys-label">Canvas Hash</span>
              <span className="sys-val">{fp.components.canvas}…</span>
            </div>
            <div className="sys-stat">
              <span className="sys-label">WebGL Hash</span>
              <span className="sys-val">{fp.components.webgl}…</span>
            </div>
            <div className="sys-stat">
              <span className="sys-label">Audio Hash</span>
              <span className="sys-val">{fp.components.audio}…</span>
            </div>
            <div className="sys-stat">
              <span className="sys-label">Screen</span>
              <span className="sys-val" style={{ fontSize: '0.95rem' }}>
                {fp.screen.width}×{fp.screen.height} @{fp.screen.devicePixelRatio}x
              </span>
            </div>
          </div>

          <table className="sys-table">
            <thead>
              <tr>
                <th>Surface</th>
                <th>Reported Value</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>WebGL Vendor / Renderer</td>
                <td className="mono">{fp.webgl.supported ? `${fp.webgl.vendor} / ${fp.webgl.renderer}` : 'Unavailable'}</td>
              </tr>
              <tr>
                <td>Platform / Threads</td>
                <td className="mono">{fp.navigator.platform} · {fp.navigator.hardwareConcurrency || 'N/A'} threads</td>
              </tr>
              <tr>
                <td>Device Memory</td>
                <td className="mono">{fp.navigator.deviceMemory ? `${fp.navigator.deviceMemory} GB` : 'Hidden'}</td>
              </tr>
              <tr>
                <td>Languages</td>
                <td className="mono">{fp.navigator.languages || 'N/A'}</td>
              </tr>
              <tr>
                <td>Timezone / Color Depth</td>
                <td className="mono">{fp.screen.timezone || 'N/A'} · {fp.screen.colorDepth}-bit</td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}
