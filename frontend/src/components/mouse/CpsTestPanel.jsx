import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { calculateCps } from '../../engines/mouseEngines';
import MetricCard from '../shared/MetricCard';

function getRating(cps) {
  if (cps >= 10) return 'Excellent';
  if (cps >= 7) return 'Great';
  if (cps >= 5) return 'Good';
  if (cps >= 3) return 'Average';
  return 'Keep practicing';
}

export default function CpsTestPanel() {
  const { setMouseState } = useDiagnostics();
  const [durationSec, setDurationSec] = useState(5);
  const [clicks, setClicks] = useState(0);
  const [cps, setCps] = useState(0);
  const [remaining, setRemaining] = useState(5);
  const [active, setActive] = useState(false);
  const [done, setDone] = useState(false);
  const [cooldown, setCooldown] = useState(false);

  const startRef = useRef(0);
  const clicksRef = useRef(0);
  const timerRef = useRef(null);
  const cooldownRef = useRef(null);
  const durationRef = useRef(durationSec);
  durationRef.current = durationSec;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (cooldownRef.current) clearTimeout(cooldownRef.current);
    };
  }, []);

  const finish = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const dur = durationRef.current;
    const finalClicks = clicksRef.current;
    const scoredClicks = Math.max(0, finalClicks - 1);
    const finalCps = calculateCps(scoredClicks, dur);
    setCps(finalCps);
    setActive(false);
    setDone(true);
    setCooldown(true);
    if (cooldownRef.current) clearTimeout(cooldownRef.current);
    cooldownRef.current = setTimeout(() => setCooldown(false), 2000);
    setMouseState({
      click: { cps: finalCps, totalClicks: finalClicks, durationSec: dur },
    });
  };

  const onClick = (e) => {
    e.preventDefault();
    if (active) {
      clicksRef.current += 1;
      setClicks(clicksRef.current);
      const elapsed = (performance.now() - startRef.current) / 1000;
      setCps(elapsed > 0 && clicksRef.current > 1 ? (clicksRef.current - 1) / elapsed : 0);
      return;
    }
    if (cooldown) return;
    setDone(false);
    clicksRef.current = 1;
    setClicks(1);
    setCps(0);
    setRemaining(durationSec);
    setActive(true);
    startRef.current = performance.now();
    timerRef.current = setInterval(() => {
      const elapsed = (performance.now() - startRef.current) / 1000;
      const rem = Math.max(0, durationRef.current - elapsed);
      setRemaining(rem);
      setCps(
        elapsed > 0 && clicksRef.current > 1
          ? (clicksRef.current - 1) / Math.min(elapsed, durationRef.current)
          : 0
      );
      if (elapsed >= durationRef.current) {
        finish();
      }
    }, 100);
  };

  const reset = () => {
    setDone(false);
    setClicks(0);
    clicksRef.current = 0;
    setCps(0);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>CPS Test</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="CPS test duration"
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            disabled={active}
          >
            <option value={1}>1 second</option>
            <option value={5}>5 seconds</option>
            <option value={10}>10 seconds</option>
            <option value={100}>100 seconds</option>
          </select>
          <button type="button" className="btn btn-ghost" onClick={reset} disabled={active}>
            Reset
          </button>
        </div>
      </div>

      <div
        className={`click-pad ${active ? 'armed' : ''}`}
        onPointerDown={onClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        {active ? (
          <div>
            <div className="pad-big">{cps.toFixed(1)}</div>
            <div className="pad-sub">
              CPS · {clicks} clicks · {remaining.toFixed(1)}s left
            </div>
          </div>
        ) : done ? (
          <div>
            <div className="pad-big">{cps.toFixed(1)}</div>
            <div className="pad-sub">
              {cooldown
                ? 'Ready again in a moment…'
                : `${clicks} clicks in ${durationSec}s · click to try again`}
            </div>
          </div>
        ) : (
          <div className="pad-hint">
            Click here as fast as you can.
            <br />
            The {durationSec}-second timer starts on your first click.
          </div>
        )}
      </div>

      {done && (
        <div className="result-grid">
          <MetricCard label="CPS" value={cps.toFixed(1)} />
          <MetricCard label="Total clicks" value={String(clicks)} />
          <MetricCard label="Rating" value={getRating(cps)} />
        </div>
      )}
    </div>
  );
}
