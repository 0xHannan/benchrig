import { useState, useEffect, useRef, useCallback } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import CapabilityBadge from '../shared/CapabilityBadge';
import MetricCard from '../shared/MetricCard';
import {
  isGamepadSupported,
  readGamepads,
  computeStickMetrics,
  triggerDualRumble,
} from '../../hardware/gamepad';
import './peripherals.css';

const STANDARD_BTN_LABELS = [
  'A / ×',
  'B / ○',
  'X / □',
  'Y / △',
  'LB / L1',
  'RB / R1',
  'LT / L2',
  'RT / R2',
  'Back',
  'Start',
  'L3',
  'R3',
  'D-Up',
  'D-Down',
  'D-Left',
  'D-Right',
  'Home',
];

function StickVisualizer({ label, x, y, idleMetrics, sweepMetrics, deadzone }) {
  const cx = 84;
  const cy = 84;
  const r = 68;
  const dzR = r * deadzone;
  const px = cx + Math.max(-1, Math.min(1, x)) * r;
  const py = cy + Math.max(-1, Math.min(1, y)) * r;
  const avgX = cx + Math.max(-1, Math.min(1, idleMetrics.offsetX)) * r;
  const avgY = cy + Math.max(-1, Math.min(1, idleMetrics.offsetY)) * r;
  const jitterR = Math.min(r, idleMetrics.jitterRadius * r);

  return (
    <div className="gp-stick-card">
      <strong>{label}</strong>
      <svg className="gp-stick-svg" viewBox="0 0 168 168" aria-label={`${label} visualizer`}>
        <circle cx={cx} cy={cy} r={r} fill="var(--surface-2)" stroke="var(--border-strong)" strokeWidth="1.5" />
        <circle
          cx={cx}
          cy={cy}
          r={dzR}
          fill="var(--bg-0)"
          stroke="var(--warn)"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <line x1={cx - r} y1={cy} x2={cx + r} y2={cy} stroke="var(--border)" strokeWidth="1" />
        <line x1={cx} y1={cy - r} x2={cx} y2={cy + r} stroke="var(--border)" strokeWidth="1" />
        {jitterR > 1 && (
          <circle
            cx={avgX}
            cy={avgY}
            r={jitterR}
            fill="rgba(107, 26, 34, 0.12)"
            stroke="var(--accent-strong)"
            strokeWidth="1"
            strokeDasharray="2 2"
          />
        )}
        <line x1={cx} y1={cy} x2={px} y2={py} stroke="var(--accent)" strokeWidth="1.5" />
        <circle cx={px} cy={py} r="6.5" fill="var(--accent)" />
      </svg>
      <div className="gp-stick-meta">
        <span>
          X: {x.toFixed(3)} · Y: {y.toFixed(3)}
        </span>
        <span>
          Idle drift: {idleMetrics.offsetMagnitude.toFixed(3)}{' '}
          {idleMetrics.insideDeadzone ? '(in deadzone)' : '(outside deadzone)'}
        </span>
        <span>Idle jitter radius: {idleMetrics.jitterRadius.toFixed(3)}</span>
        <span>
          Circularity:{' '}
          {sweepMetrics.circularityPct > 0
            ? `${sweepMetrics.circularityPct.toFixed(1)}% (${sweepMetrics.activeBins}/72 bins)`
            : `Sweep stick (${sweepMetrics.activeBins}/72 bins)`}
        </span>
        {sweepMetrics.activeBins > 0 && (
          <span>
            Err: {sweepMetrics.avgErrorPct.toFixed(1)}% · Under: {sweepMetrics.underReachPct.toFixed(1)}% · Over: {sweepMetrics.overshootPct.toFixed(1)}%
          </span>
        )}
      </div>
    </div>
  );
}

const IDLE_CAPTURE_MS = 2000;

export default function GamepadPanel() {
  const { setPeripheralsState } = useDiagnostics();
  const [supported] = useState(() => isGamepadSupported());
  const [pads, setPads] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [deadzone, setDeadzone] = useState(0.1);
  const [rumbleMsg, setRumbleMsg] = useState('');

  // Separate Idle Drift (2s time-windowed) and Circularity Sweep captures
  const [idleCapturing, setIdleCapturing] = useState(false);
  const [idleRemainingMs, setIdleRemainingMs] = useState(0);
  const [idleStatus, setIdleStatus] = useState('');
  const [sweepActive, setSweepActive] = useState(false);

  const [leftIdleMetrics, setLeftIdleMetrics] = useState(() => computeStickMetrics([]));
  const [rightIdleMetrics, setRightIdleMetrics] = useState(() => computeStickMetrics([]));
  const [leftSweepMetrics, setLeftSweepMetrics] = useState(() => computeStickMetrics([]));
  const [rightSweepMetrics, setRightSweepMetrics] = useState(() => computeStickMetrics([]));

  const leftIdleSamplesRef = useRef([]);
  const rightIdleSamplesRef = useRef([]);
  const leftSweepSamplesRef = useRef([]);
  const rightSweepSamplesRef = useRef([]);

  const idleCapturingRef = useRef(false);
  const idleStartMsRef = useRef(0);
  const sweepActiveRef = useRef(false);
  const selectedIndexRef = useRef(0);
  const deadzoneRef = useRef(0.1);
  const frameCounterRef = useRef(0);

  const leftIdleRef = useRef(leftIdleMetrics);
  const rightIdleRef = useRef(rightIdleMetrics);
  const leftSweepRef = useRef(leftSweepMetrics);
  const rightSweepRef = useRef(rightSweepMetrics);

  useEffect(() => {
    selectedIndexRef.current = selectedIndex;
  }, [selectedIndex]);

  useEffect(() => {
    deadzoneRef.current = deadzone;
  }, [deadzone]);

  useEffect(() => {
    leftIdleRef.current = leftIdleMetrics;
    rightIdleRef.current = rightIdleMetrics;
    leftSweepRef.current = leftSweepMetrics;
    rightSweepRef.current = rightSweepMetrics;
  }, [leftIdleMetrics, rightIdleMetrics, leftSweepMetrics, rightSweepMetrics]);

  const saveSummary = useCallback(
    (padList, lIdle, rIdle, lSweep, rSweep) => {
      const current =
        padList.find((p) => p.index === selectedIndexRef.current) || padList[0] || null;
      setPeripheralsState?.({
        gamepad: {
          connectedCount: padList.length,
          id: current ? current.id : '',
          hasRumble: current ? current.hasRumble : false,
          leftDriftOffset: Number(lIdle.offsetMagnitude.toFixed(3)),
          rightDriftOffset: Number(rIdle.offsetMagnitude.toFixed(3)),
          leftCircularityPct: Number(lSweep.circularityPct.toFixed(1)),
          rightCircularityPct: Number(rSweep.circularityPct.toFixed(1)),
          leftErrorPct: Number(lSweep.avgErrorPct.toFixed(1)),
          rightErrorPct: Number(rSweep.avgErrorPct.toFixed(1)),
          leftUnderReachPct: Number(lSweep.underReachPct.toFixed(1)),
          rightUnderReachPct: Number(rSweep.underReachPct.toFixed(1)),
          leftOvershootPct: Number(lSweep.overshootPct.toFixed(1)),
          rightOvershootPct: Number(rSweep.overshootPct.toFixed(1)),
          testedAt: new Date().toISOString(),
        },
      });
    },
    [setPeripheralsState]
  );

  useEffect(() => {
    if (!supported) return undefined;
    let rafId = 0;

    const tick = () => {
      const now = performance.now();
      const currentPads = readGamepads();
      setPads(currentPads);

      const pad =
        currentPads.find((p) => p.index === selectedIndexRef.current) || currentPads[0] || null;
      if (pad) {
        const lx = pad.axes[0] || 0;
        const ly = pad.axes[1] || 0;
        const rx = pad.axes[2] || 0;
        const ry = pad.axes[3] || 0;

        frameCounterRef.current += 1;

        // Time-windowed 2-second Idle Drift Capture
        if (idleCapturingRef.current) {
          const elapsed = now - idleStartMsRef.current;
          leftIdleSamplesRef.current.push({ x: lx, y: ly });
          rightIdleSamplesRef.current.push({ x: rx, y: ry });

          const rem = Math.max(0, IDLE_CAPTURE_MS - elapsed);
          if (frameCounterRef.current % 6 === 0 || rem <= 0) {
            setIdleRemainingMs(rem);
          }

          if (elapsed >= IDLE_CAPTURE_MS) {
            idleCapturingRef.current = false;
            setIdleCapturing(false);
            setIdleRemainingMs(0);
            const li = computeStickMetrics(leftIdleSamplesRef.current, deadzoneRef.current);
            const ri = computeStickMetrics(rightIdleSamplesRef.current, deadzoneRef.current);
            setLeftIdleMetrics(li);
            setRightIdleMetrics(ri);
            setIdleStatus(
              `Captured ${leftIdleSamplesRef.current.length} rest samples over 2.0s.`
            );
            saveSummary(currentPads, li, ri, leftSweepRef.current, rightSweepRef.current);
          }
        }

        // Independent Circularity Sweep Capture
        if (sweepActiveRef.current) {
          leftSweepSamplesRef.current.push({ x: lx, y: ly });
          rightSweepSamplesRef.current.push({ x: rx, y: ry });
          if (frameCounterRef.current % 6 === 0) {
            const ls = computeStickMetrics(leftSweepSamplesRef.current, deadzoneRef.current);
            const rs = computeStickMetrics(rightSweepSamplesRef.current, deadzoneRef.current);
            setLeftSweepMetrics(ls);
            setRightSweepMetrics(rs);
            if (frameCounterRef.current % 60 === 0) {
              saveSummary(currentPads, leftIdleRef.current, rightIdleRef.current, ls, rs);
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    const onConnect = () => {
      const list = readGamepads();
      setPads(list);
      if (list.length > 0) setSelectedIndex(list[0].index);
    };

    window.addEventListener('gamepadconnected', onConnect);
    window.addEventListener('gamepaddisconnected', onConnect);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', onConnect);
      window.removeEventListener('gamepaddisconnected', onConnect);
    };
  }, [supported, saveSummary]);

  const activePad = pads.find((p) => p.index === selectedIndex) || pads[0] || null;

  const startIdleCapture = () => {
    if (!activePad) return;
    leftIdleSamplesRef.current = [];
    rightIdleSamplesRef.current = [];
    idleStartMsRef.current = performance.now();
    idleCapturingRef.current = true;
    setIdleCapturing(true);
    setIdleRemainingMs(IDLE_CAPTURE_MS);
    setIdleStatus('Hold both sticks untouched at rest…');
  };

  const toggleSweep = () => {
    if (sweepActiveRef.current) {
      sweepActiveRef.current = false;
      setSweepActive(false);
      const ls = computeStickMetrics(leftSweepSamplesRef.current, deadzoneRef.current);
      const rs = computeStickMetrics(rightSweepSamplesRef.current, deadzoneRef.current);
      setLeftSweepMetrics(ls);
      setRightSweepMetrics(rs);
      saveSummary(pads, leftIdleRef.current, rightIdleRef.current, ls, rs);
    } else {
      sweepActiveRef.current = true;
      setSweepActive(true);
    }
  };

  const resetSweep = () => {
    leftSweepSamplesRef.current = [];
    rightSweepSamplesRef.current = [];
    setLeftSweepMetrics(computeStickMetrics([]));
    setRightSweepMetrics(computeStickMetrics([]));
  };

  const resetStickSamples = () => {
    idleCapturingRef.current = false;
    sweepActiveRef.current = false;
    setIdleCapturing(false);
    setIdleRemainingMs(0);
    setIdleStatus('');
    setSweepActive(false);
    leftIdleSamplesRef.current = [];
    rightIdleSamplesRef.current = [];
    leftSweepSamplesRef.current = [];
    rightSweepSamplesRef.current = [];
    setLeftIdleMetrics(computeStickMetrics([]));
    setRightIdleMetrics(computeStickMetrics([]));
    setLeftSweepMetrics(computeStickMetrics([]));
    setRightSweepMetrics(computeStickMetrics([]));
  };

  const runRumble = async () => {
    if (!activePad) return;
    setRumbleMsg('Sending rumble pulse…');
    const res = await triggerDualRumble(activePad.index, {
      duration: 450,
      strongMagnitude: 0.85,
      weakMagnitude: 0.45,
    });
    setRumbleMsg(res.message);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Gamepad / Controller</h3>
        <div className="test-toolbar">
          {pads.length > 1 && (
            <select
              className="select"
              aria-label="Select controller"
              value={activePad?.index ?? 0}
              onChange={(e) => {
                setSelectedIndex(Number(e.target.value));
                resetStickSamples();
              }}
            >
              {pads.map((p) => (
                <option key={p.index} value={p.index}>
                  #{p.index + 1} {p.id.slice(0, 32)}
                </option>
              ))}
            </select>
          )}
          <button type="button" className="btn btn-ghost" onClick={resetStickSamples}>
            Reset all stats
          </button>
        </div>
      </div>

      <div className="periph-badge-row">
        <CapabilityBadge
          kind="exact"
          label="Gamepad API"
          title="Reads live button presses, analog triggers, and stick axes via navigator.getGamepads()."
        />
        <CapabilityBadge
          kind="chromium"
          label="Dual-Rumble Haptics"
          title="vibrationActuator.playEffect('dual-rumble') is best supported in Chromium browsers."
        />
      </div>

      {!supported ? (
        <p className="validation-message">
          This browser does not expose the Gamepad API (<code>navigator.getGamepads()</code>).
        </p>
      ) : !activePad ? (
        <div className="periph-note">
          No controller detected yet. Connect a USB or Bluetooth controller and{' '}
          <strong>press any button</strong> to wake it for browser detection.
        </div>
      ) : (
        <>
          <div className="result-grid">
            <MetricCard label="Connected" value={String(pads.length)} />
            <MetricCard label="Mapping" value={activePad.mapping} />
            <MetricCard label="Buttons" value={String(activePad.buttons.length)} />
            <MetricCard label="Rumble" value={activePad.hasRumble ? 'Available' : 'Unsupported'} />
          </div>
          <p className="muted" style={{ marginTop: '0.6rem', fontSize: '0.84rem' }}>
            Active: <span className="mono">{activePad.id}</span>
          </p>

          <div className="test-toolbar" style={{ marginTop: '0.7rem', flexWrap: 'wrap' }}>
            <label className="muted" style={{ fontSize: '0.84rem' }}>
              Deadzone threshold:{' '}
              <input
                type="range"
                min="0.02"
                max="0.3"
                step="0.01"
                value={deadzone}
                onChange={(e) => setDeadzone(Number(e.target.value))}
                style={{ verticalAlign: 'middle', marginLeft: '0.4rem' }}
              />{' '}
              <span className="mono">{deadzone.toFixed(2)}</span>
            </label>
            <button
              type="button"
              className="btn btn-primary"
              onClick={startIdleCapture}
              disabled={idleCapturing}
            >
              {idleCapturing
                ? `Sampling rest… ${(idleRemainingMs / 1000).toFixed(1)}s`
                : 'Capture idle drift (2s)'}
            </button>
            <button
              type="button"
              className={`btn ${sweepActive ? 'btn-primary' : ''}`}
              onClick={toggleSweep}
            >
              {sweepActive ? 'Stop circularity sweep' : 'Start circularity sweep'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={resetSweep}>
              Reset sweep
            </button>
            <button
              type="button"
              className="btn"
              onClick={runRumble}
              disabled={!activePad.hasRumble}
            >
              Test dual rumble
            </button>
          </div>
          {(idleStatus || rumbleMsg) && (
            <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.45rem' }}>
              {idleStatus}
              {idleStatus && rumbleMsg ? ' · ' : ''}
              {rumbleMsg}
            </p>
          )}

          <div className="gp-sticks-grid">
            <StickVisualizer
              label="Left Stick (Axes 0 / 1)"
              x={activePad.axes[0] || 0}
              y={activePad.axes[1] || 0}
              idleMetrics={leftIdleMetrics}
              sweepMetrics={leftSweepMetrics}
              deadzone={deadzone}
            />
            <StickVisualizer
              label="Right Stick (Axes 2 / 3)"
              x={activePad.axes[2] || 0}
              y={activePad.axes[3] || 0}
              idleMetrics={rightIdleMetrics}
              sweepMetrics={rightSweepMetrics}
              deadzone={deadzone}
            />
          </div>

          <h4 style={{ marginTop: '1rem', fontSize: '0.92rem' }}>Buttons &amp; Analog Triggers</h4>
          <div className="gp-buttons-grid">
            {activePad.buttons.map((b, i) => (
              <div key={i} className={`gp-btn-cell ${b.pressed ? 'pressed' : ''}`}>
                <div>{STANDARD_BTN_LABELS[i] || `B${i}`}</div>
                <div className="mono" style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                  {(b.value * 100).toFixed(0)}%
                </div>
                <div className="gp-btn-bar">
                  <div className="gp-btn-fill" style={{ width: `${b.value * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
