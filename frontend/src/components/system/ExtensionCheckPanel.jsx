import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { runExtensionHeuristic } from '../../hardware/system';
import CapabilityBadge from '../shared/CapabilityBadge';
import './system.css';

export default function ExtensionCheckPanel() {
  const { system, setSystemState } = useDiagnostics();
  const [result, setResult] = useState(system?.extensions || null);

  const handleRun = () => {
    const res = runExtensionHeuristic();
    setResult(res);
    setSystemState({ extensions: res });
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Extension Interference Check</h3>
        <CapabilityBadge
          kind="heuristic"
          label="Heuristic"
          title="Browsers forbid listing installed extensions; this checks a bait DOM element and native API wrappers."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
        Tests whether an ad/content blocker or privacy extension appears to be modifying the DOM
        or wrapping native browser APIs (<code>fetch</code>, <code>XHR</code>, <code>Canvas</code>).
      </p>

      <div className="sys-controls">
        <button type="button" className="btn btn-primary" onClick={handleRun}>
          {result ? 'Re-run Heuristic Check' : 'Run Heuristic Check'}
        </button>
      </div>

      {result && (
        <div className="sys-grid">
          <div className="sys-stat">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span className="sys-label">Ad-Blocker DOM Bait</span>
              <CapabilityBadge kind="heuristic" label="DOM Check" />
            </div>
            <span className="sys-val" style={{ fontSize: '1rem' }}>
              {(result.adBlockerBait?.blocked ?? result.baitBlocked)
                ? 'Blocked / Hidden'
                : 'Visible (Clean)'}
            </span>
            <span className="muted" style={{ fontSize: '0.76rem' }}>
              Checks whether ad-style DOM classes are hidden by content blockers.
            </span>
          </div>

          <div className="sys-stat">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
              <span className="sys-label">Native Function Wrappers</span>
              <CapabilityBadge kind="heuristic" label="Polyfill-sensitive" />
            </div>
            <span className="sys-val" style={{ fontSize: '1rem' }}>
              {(result.nativeWrapperCheck?.patchedApis ?? result.patchedApis).length > 0
                ? (result.nativeWrapperCheck?.patchedApis ?? result.patchedApis).join(', ')
                : 'None detected'}
            </span>
            <span className="muted" style={{ fontSize: '0.76rem' }}>
              Reported separately from ad blockers because browser polyfills or devtools can wrap native APIs.
            </span>
          </div>
        </div>
      )}

      {result?.findings?.length > 0 && (
        <ul style={{ marginTop: '0.75rem', paddingLeft: '1.2rem', fontSize: '0.84rem', color: 'var(--text-1)' }}>
          {result.findings.map((f) => (
            <li key={f}>{f}</li>
          ))}
        </ul>
      )}

      <div className="sys-note">
        <b>Browser Limit:</b> Websites cannot enumerate installed browser extensions. A positive
        signal does not mean an extension is malicious — it commonly indicates an ad blocker or
        anti-fingerprinting shield.
      </div>
    </div>
  );
}
