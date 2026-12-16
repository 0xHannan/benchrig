import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { estimateDpi } from '../../engines/mouseEngines';
import { initDpiLock } from '../../hardware/mouse';
import MetricCard from '../shared/MetricCard';
import './DpiCheckPanel.css';

function nearestPreset(dpi) {
  const presets = [400, 800, 1200, 1600, 2400, 3200, 6400];
  return presets.reduce((best, p) => (Math.abs(p - dpi) < Math.abs(best - dpi) ? p : best));
}

export default function DpiCheckPanel() {
  const { setMouseState } = useDiagnostics();
  const [distanceCm, setDistanceCm] = useState(5);
  const [counts, setCounts] = useState(0);
  const [dpi, setDpi] = useState(0);
  const [capturing, setCapturing] = useState(false);

  const stageRef = useRef(null);
  const distRef = useRef(distanceCm);
  distRef.current = distanceCm;
  const capturingRef = useRef(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    return initDpiLock(el, {
      onMove: (total) => {
        if (capturingRef.current) setCounts(total);
      },
      onLockChange: (locked, total) => {
        if (locked) {
          capturingRef.current = true;
          setCapturing(true);
          setCounts(0);
          setDpi(0);
        } else if (capturingRef.current) {
          capturingRef.current = false;
          setCapturing(false);
          setCounts(total);
          const inches = distRef.current / 2.54;
          const est = estimateDpi(total, inches);
          setDpi(est.estimatedDpi);
          setMouseState({ dpi: est });
        }
      },
    });
  }, [setMouseState]);

  return (
    <div className="card">
      <div className="panel-head">
        <h3>DPI Check</h3>
        <div className="test-toolbar">
          <label htmlFor="dpi-distance" style={{ margin: 0 }}>
            Distance
          </label>
          <input
            id="dpi-distance"
            className="input"
            style={{ width: '80px' }}
            type="number"
            min="1"
            step="0.5"
            value={distanceCm}
            onChange={(e) => setDistanceCm(Math.max(0.5, Number(e.target.value) || 5))}
          />
          <span className="muted">cm</span>
        </div>
      </div>
      <p className="muted">
        Place a ruler under your mouse. Click inside the box to begin (the cursor hides), slide the mouse{' '}
        <b>horizontally</b> exactly the distance set above, then click again or press Esc. Turn off mouse acceleration (&quot;enhance pointer precision&quot;) for an accurate reading.
      </p>

      <div ref={stageRef} className="dpi-stage">
        <div className="dpi-readout">
          {capturing ? (
            <>
              <div className="pad-big">{counts.toFixed(0)}</div>
              <div className="pad-sub">counts measured · slide {distanceCm} cm, then click</div>
            </>
          ) : dpi > 0 ? (
            <>
              <div className="pad-big">{dpi.toFixed(0)}</div>
              <div className="pad-sub">estimated DPI over {counts.toFixed(0)} counts</div>
            </>
          ) : (
            <div className="pad-hint">
              Click here, slide horizontally {distanceCm} cm, then click again.
            </div>
          )}
        </div>
      </div>

      {dpi > 0 && !capturing && (
        <div className="result-grid">
          <MetricCard label="Estimated DPI" value={dpi.toFixed(0)} />
          <MetricCard label="Counts measured" value={counts.toFixed(0)} />
          <MetricCard label="Nearest preset" value={String(nearestPreset(dpi))} unit="DPI" />
        </div>
      )}
    </div>
  );
}
