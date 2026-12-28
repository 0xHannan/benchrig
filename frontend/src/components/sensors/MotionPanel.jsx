import { useEffect, useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { needsMotionPermission, requestMotionPermission } from '../../hardware/sensors';
import CapabilityBadge from '../shared/CapabilityBadge';
import './sensors.css';

function fmt(v) {
  return v == null || Number.isNaN(v) ? '—' : Number(v).toFixed(2);
}

export default function MotionPanel() {
  const { setSensorsState } = useDiagnostics();
  const [active, setActive] = useState(false);
  const [permState, setPermState] = useState(needsMotionPermission() ? 'prompt' : 'ready');
  const [accel, setAccel] = useState({ x: null, y: null, z: null });
  const [rotRate, setRotRate] = useState({ alpha: null, beta: null, gamma: null });
  const [orient, setOrient] = useState({ alpha: 0, beta: 0, gamma: 0, hasData: false });

  useEffect(() => {
    if (!active) return;

    const onMotion = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (a) setAccel({ x: a.x, y: a.y, z: a.z });
      if (e.rotationRate) {
        setRotRate({
          alpha: e.rotationRate.alpha,
          beta: e.rotationRate.beta,
          gamma: e.rotationRate.gamma,
        });
      }
    };

    const onOrient = (e) => {
      if (e.alpha == null && e.beta == null && e.gamma == null) return;
      const next = {
        alpha: e.alpha || 0,
        beta: e.beta || 0,
        gamma: e.gamma || 0,
        hasData: true,
      };
      setOrient(next);
      setSensorsState({
        motion: {
          available: true,
          lastOrientation: {
            alpha: Number(next.alpha.toFixed(1)),
            beta: Number(next.beta.toFixed(1)),
            gamma: Number(next.gamma.toFixed(1)),
          },
        },
      });
    };

    window.addEventListener('devicemotion', onMotion);
    window.addEventListener('deviceorientation', onOrient);
    return () => {
      window.removeEventListener('devicemotion', onMotion);
      window.removeEventListener('deviceorientation', onOrient);
    };
  }, [active, setSensorsState]);

  const handleStart = async () => {
    if (needsMotionPermission()) {
      const res = await requestMotionPermission();
      setPermState(res);
      if (res !== 'granted') return;
    }
    setActive(true);
  };

  // Map gamma (-90..90) and beta (-90..90) to bubble offset inside SVG circle
  const bubbleX = 60 + Math.max(-42, Math.min(42, (orient.gamma || 0) * 0.8));
  const bubbleY = 60 + Math.max(-42, Math.min(42, (orient.beta || 0) * 0.8));

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Accelerometer &amp; Gyroscope</h3>
        <CapabilityBadge
          kind="permission"
          label="Sensor Permission"
          title="iOS Safari requires an explicit user gesture calling DeviceMotionEvent.requestPermission()."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.86rem', lineHeight: 1.5 }}>
        Streams live 3-axis acceleration (<code>DeviceMotionEvent</code>) and device orientation (
        <code>DeviceOrientationEvent</code>). Best tested on a phone or tablet.
      </p>

      <div className="sns-controls">
        {!active ? (
          <button type="button" className="btn btn-primary" onClick={handleStart}>
            {needsMotionPermission() ? 'Request Permission & Start' : 'Start Motion Stream'}
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={() => setActive(false)}>
            Stop Stream
          </button>
        )}
        {permState === 'denied' && (
          <span style={{ color: 'var(--bad)', fontSize: '0.82rem' }} aria-live="polite">
            Motion permission denied by browser/OS.
          </span>
        )}
      </div>

      <div className="sns-motion-wrap">
        <div className="sns-tilt-box">
          <svg width="120" height="120" viewBox="0 0 120 120" aria-label="Live tilt level indicator">
            <circle cx="60" cy="60" r="54" fill="var(--surface-1)" stroke="var(--border-strong)" strokeWidth="2" />
            <circle cx="60" cy="60" r="24" fill="none" stroke="var(--border)" strokeDasharray="3 3" />
            <line x1="6" y1="60" x2="114" y2="60" stroke="var(--border)" strokeWidth="1" />
            <line x1="60" y1="6" x2="60" y2="114" stroke="var(--border)" strokeWidth="1" />
            <circle
              cx={bubbleX}
              cy={bubbleY}
              r="11"
              fill={orient.hasData ? 'var(--accent)' : 'var(--text-2)'}
              opacity="0.9"
            />
          </svg>
          <span className="muted mono" style={{ fontSize: '0.76rem' }}>
            {orient.hasData
              ? `β ${orient.beta.toFixed(1)}° · γ ${orient.gamma.toFixed(1)}°`
              : active
                ? 'Waiting for sensor events…'
                : 'Idle'}
          </span>
        </div>

        <div className="sns-grid" style={{ marginTop: 0 }}>
          <div className="sns-stat">
            <span className="sns-label">Accel (m/s²)</span>
            <span className="sns-val" style={{ fontSize: '0.95rem' }}>
              X {fmt(accel.x)}<br />
              Y {fmt(accel.y)}<br />
              Z {fmt(accel.z)}
            </span>
          </div>
          <div className="sns-stat">
            <span className="sns-label">Gyro (°/s)</span>
            <span className="sns-val" style={{ fontSize: '0.95rem' }}>
              α {fmt(rotRate.alpha)}<br />
              β {fmt(rotRate.beta)}<br />
              γ {fmt(rotRate.gamma)}
            </span>
          </div>
          <div className="sns-stat">
            <span className="sns-label">Orientation (°)</span>
            <span className="sns-val" style={{ fontSize: '0.95rem' }}>
              α {fmt(orient.hasData ? orient.alpha : null)}<br />
              β {fmt(orient.hasData ? orient.beta : null)}<br />
              γ {fmt(orient.hasData ? orient.gamma : null)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
