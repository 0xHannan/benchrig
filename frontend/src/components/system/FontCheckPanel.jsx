import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { probeFonts, queryLocalFonts } from '../../hardware/system';
import CapabilityBadge from '../shared/CapabilityBadge';
import './system.css';

export default function FontCheckPanel() {
  const { system, setSystemState } = useDiagnostics();
  const [results, setResults] = useState(system?.fonts?.probes || []);
  const [localFonts, setLocalFonts] = useState(null);
  const [localError, setLocalError] = useState('');

  const handleProbe = () => {
    const probes = probeFonts();
    setResults(probes);
    setSystemState({
      fonts: {
        detectedCount: probes.filter((p) => p.detected).length,
        totalProbed: probes.length,
        probes,
      },
    });
  };

  const handleLocalFonts = async () => {
    setLocalError('');
    try {
      const res = await queryLocalFonts();
      if (!res.supported) {
        setLocalError('window.queryLocalFonts() is only supported on Chromium browsers.');
        return;
      }
      setLocalFonts(res);
    } catch (err) {
      setLocalError(err?.message || 'Permission denied or Local Font Access unavailable.');
    }
  };

  const detectedCount = results.filter((r) => r.detected).length;

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Font Rendering Check</h3>
        <CapabilityBadge
          kind="heuristic"
          label="Canvas Probe"
          title="Detects installed fonts by comparing Canvas measureText widths against base fallbacks."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
        Probes common system and web-safe fonts via Canvas width comparison. Optionally use the
        Chromium Local Font Access API to enumerate installed families.
      </p>

      <div className="sys-controls">
        <button type="button" className="btn btn-primary" onClick={handleProbe}>
          {results.length ? 'Re-run Font Probe' : 'Run Font Probe'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={handleLocalFonts}>
          Query Local Fonts (Chromium)
        </button>
      </div>

      {localError && (
        <p style={{ color: 'var(--bad)', fontSize: '0.82rem', marginTop: '0.6rem' }} aria-live="polite">
          {localError}
        </p>
      )}

      {results.length > 0 && (
        <>
          <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.75rem' }}>
            Detected <b>{detectedCount}</b> of {results.length} probed fonts.
          </p>
          <div className="sys-font-grid">
            {results.map((r) => (
              <div key={r.font} className={`sys-font-chip ${r.detected ? '' : 'is-missing'}`}>
                <span style={{ fontFamily: `"${r.font}", sans-serif` }}>{r.font}</span>
                <span className={`badge ${r.detected ? 'badge-ok' : ''}`}>
                  {r.detected ? 'yes' : 'no'}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {localFonts && (
        <div style={{ marginTop: '1rem' }}>
          <div className="sys-label">
            Local Font Access: {localFonts.families.length} families ({localFonts.count} faces)
          </div>
          <p className="muted mono" style={{ fontSize: '0.78rem', marginTop: '0.4rem', lineHeight: 1.55 }}>
            {localFonts.families.slice(0, 60).join(', ')}
            {localFonts.families.length > 60 ? ` … (+${localFonts.families.length - 60} more)` : ''}
          </p>
        </div>
      )}
    </div>
  );
}
