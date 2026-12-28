import { useEffect, useState } from 'react';
import {
  getSingleScreenInfo,
  isMultiScreenSupported,
  requestMultiScreenDetails,
} from '../../hardware/monitor';
import CapabilityBadge from '../shared/CapabilityBadge';

export default function MultiMonitorPanel({ onDetected }) {
  const [supported] = useState(() => isMultiScreenSupported());
  const [screens, setScreens] = useState(() => [getSingleScreenInfo()]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [queried, setQueried] = useState(false);

  useEffect(() => {
    onDetected?.({ count: screens.length, screens, multiScreenApi: supported });
  }, [screens, supported, onDetected]);

  const detectAll = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await requestMultiScreenDetails();
      setScreens(res.screens);
      setQueried(true);
      if (res.error) setError(res.error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mon-subpanel">
      <div className="mon-badge-row">
        <CapabilityBadge
          kind="chromium"
          label="Multi-Screen API"
          title="window.getScreenDetails() requires a Chromium-based browser."
        />
        <CapabilityBadge
          kind="permission"
          title="Detecting all connected displays requires a user click and browser permission."
        />
        <CapabilityBadge
          kind="exact"
          label="Current Screen Fallback"
          title="Uses window.screen and devicePixelRatio on all browsers."
        />
      </div>

      <div className="test-toolbar" style={{ margin: '0.8rem 0 1rem' }}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={!supported || loading}
          onClick={detectAll}
        >
          {loading
            ? 'Requesting display details…'
            : queried
              ? 'Refresh connected displays'
              : 'Detect all displays'}
        </button>
        {!supported && (
          <span className="muted" style={{ fontSize: '0.86rem' }}>
            Showing single-screen fallback (Window Management API unavailable in this browser).
          </span>
        )}
      </div>

      {error && (
        <p className="badge badge-warn" style={{ marginBottom: '0.8rem' }}>
          {error}
        </p>
      )}

      <div className="mon-screen-grid">
        {screens.map((scr, idx) => (
          <div key={`${scr.label}-${scr.left}-${scr.top}-${idx}`} className="mon-screen-card">
            <div className="mon-screen-head">
              <strong>{scr.label}</strong>
              <span className="mon-screen-tags">
                {scr.isPrimary && <span className="badge badge-ok">Primary</span>}
                {scr.isInternal === true && <span className="badge">Internal</span>}
                {scr.isInternal === false && <span className="badge">External</span>}
              </span>
            </div>
            <dl className="kvs" style={{ marginTop: '0.5rem' }}>
              <dt>Resolution</dt>
              <dd className="mono">
                {scr.width} × {scr.height} px
              </dd>
              <dt>Available area</dt>
              <dd className="mono">
                {scr.availWidth} × {scr.availHeight} px
              </dd>
              <dt>Scale (DPR)</dt>
              <dd className="mono">{scr.devicePixelRatio.toFixed(2)}×</dd>
              <dt>Orientation</dt>
              <dd>
                {scr.orientation}
                {scr.angle ? ` (${scr.angle}°)` : ''}
              </dd>
              <dt>Color depth</dt>
              <dd className="mono">{scr.colorDepth > 0 ? `${scr.colorDepth}-bit` : 'N/A'}</dd>
              {screens.length > 1 && (
                <>
                  <dt>Position</dt>
                  <dd className="mono">
                    ({scr.left}, {scr.top})
                  </dd>
                </>
              )}
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}
