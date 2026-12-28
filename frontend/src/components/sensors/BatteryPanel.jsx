import { useEffect, useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { getBatteryManager, snapshotBattery } from '../../hardware/sensors';
import CapabilityBadge from '../shared/CapabilityBadge';
import './sensors.css';

export default function BatteryPanel() {
  const { setSensorsState } = useDiagnostics();
  const [supported, setSupported] = useState(true);
  const [battery, setBattery] = useState(null);

  useEffect(() => {
    let mounted = true;
    let batt = null;

    const update = () => {
      if (!mounted || !batt) return;
      const snap = snapshotBattery(batt);
      setBattery(snap);
      setSensorsState({ battery: snap });
    };

    (async () => {
      batt = await getBatteryManager();
      if (!mounted) return;
      if (!batt) {
        setSupported(false);
        return;
      }
      update();
      batt.addEventListener('levelchange', update);
      batt.addEventListener('chargingchange', update);
      batt.addEventListener('chargingtimechange', update);
      batt.addEventListener('dischargingtimechange', update);
    })();

    return () => {
      mounted = false;
      if (batt) {
        batt.removeEventListener('levelchange', update);
        batt.removeEventListener('chargingchange', update);
        batt.removeEventListener('chargingtimechange', update);
        batt.removeEventListener('dischargingtimechange', update);
      }
    };
  }, [setSensorsState]);

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Battery Status</h3>
        <CapabilityBadge
          kind="chromium"
          label="Chromium-only"
          title="navigator.getBattery() is supported in Chromium browsers and unavailable in Firefox and Safari."
        />
      </div>

      {!supported ? (
        <p className="muted" style={{ fontSize: '0.9rem' }}>
          The Battery Status API (<code>navigator.getBattery()</code>) is not supported in this
          browser (typically disabled in Firefox and Safari/iOS).
        </p>
      ) : battery ? (
        <>
          <div className="sns-battery-bar" aria-label={`Battery level ${battery.levelPercent}%`}>
            <div
              className={`sns-battery-fill ${battery.levelPercent <= 20 ? 'is-low' : ''}`}
              style={{ width: `${battery.levelPercent}%` }}
            />
          </div>

          <div className="sns-grid">
            <div className="sns-stat">
              <span className="sns-label">Charge Level</span>
              <span className="sns-val">{battery.levelPercent}%</span>
              <span className="sns-sub">{battery.charging ? 'Plugged in / charging' : 'On battery'}</span>
            </div>
            <div className="sns-stat">
              <span className="sns-label">Time to Full</span>
              <span className="sns-val" style={{ fontSize: '1rem' }}>
                {battery.charging ? battery.chargingTimeLabel : 'Not charging'}
              </span>
              <span className="sns-sub">OS estimate (may be Infinity)</span>
            </div>
            <div className="sns-stat">
              <span className="sns-label">Time Remaining</span>
              <span className="sns-val" style={{ fontSize: '1rem' }}>
                {!battery.charging ? battery.dischargingTimeLabel : 'Plugged in'}
              </span>
              <span className="sns-sub">OS estimate (may be Infinity)</span>
            </div>
          </div>
        </>
      ) : (
        <p className="muted">Reading battery status…</p>
      )}

      <div className="sns-note">
        <b>Browser Limit:</b> Web apps cannot measure real hardware wattage (W), current (mA),
        voltage (V), or battery health/cycle count. Desktops without a battery typically report
        100% charging.
      </div>
    </div>
  );
}
