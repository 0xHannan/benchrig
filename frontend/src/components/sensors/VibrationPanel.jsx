import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { isVibrationSupported, triggerVibration } from '../../hardware/sensors';
import CapabilityBadge from '../shared/CapabilityBadge';
import './sensors.css';

const PRESETS = [
  { label: 'Single Pulse (120ms)', pattern: 120 },
  { label: 'Double Tap', pattern: [80, 70, 80] },
  { label: 'SOS Pattern', pattern: [100, 60, 100, 60, 100, 120, 260, 80, 260, 80, 260, 120, 100, 60, 100, 60, 100] },
  { label: 'Rhythm', pattern: [60, 50, 120, 50, 60, 50, 180] },
];

export default function VibrationPanel() {
  const { setSensorsState } = useDiagnostics();
  const [customInput, setCustomInput] = useState('100, 50, 200');
  const [status, setStatus] = useState('');
  const supported = isVibrationSupported();

  const runPattern = (pattern, name) => {
    const ok = triggerVibration(pattern);
    setStatus(ok ? `Triggered: ${name}` : 'Vibration call ignored or unsupported on this device.');
    setSensorsState({ vibrationTested: true, vibrationSupported: supported });
  };

  const handleCustom = (e) => {
    e.preventDefault();
    const nums = customInput
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 5000);
    if (!nums.length) {
      setStatus('Enter comma-separated durations in ms (0–5000).');
      return;
    }
    runPattern(nums, `Custom [${nums.join(', ')}]`);
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Haptic Vibration Tester</h3>
        <CapabilityBadge
          kind="chromium"
          label="Android / Chromium"
          title="navigator.vibrate() works primarily on Android Chrome/Firefox; unsupported on iOS Safari and most desktop hardware."
        />
      </div>

      {!supported ? (
        <p className="muted" style={{ fontSize: '0.88rem' }}>
          <code>navigator.vibrate()</code> is not supported in this browser (e.g. iOS Safari or
          desktop Safari). Open on Android Chrome to test your device haptic motor.
        </p>
      ) : (
        <>
          <div className="sns-controls">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="btn btn-ghost"
                onClick={() => runPattern(p.pattern, p.label)}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => runPattern(0, 'Stop')}
            >
              Stop
            </button>
          </div>

          <form className="sns-controls" onSubmit={handleCustom}>
            <input
              className="input"
              style={{ maxWidth: 260 }}
              aria-label="Custom vibration pattern in milliseconds"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder="100, 50, 200"
            />
            <button type="submit" className="btn btn-primary">
              Test Custom Pattern
            </button>
          </form>

          {status && (
            <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.6rem' }} aria-live="polite">
              {status}
            </p>
          )}
        </>
      )}

      <div className="sns-note">
        <b>Platform Note:</b> Android browsers require a user gesture to trigger haptics and may
        suppress vibration in silent or battery-saver modes. iOS Safari does not implement{' '}
        <code>navigator.vibrate()</code>.
      </div>
    </div>
  );
}
