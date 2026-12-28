import { useState, useRef, useEffect } from 'react';
import MetricCard from '../shared/MetricCard';

function getConsistency(irr) {
  if (irr < 20) return 'Very steady';
  if (irr < 40) return 'Steady';
  if (irr < 70) return 'Typical jitter';
  return 'Erratic';
}

export default function JitterClickPanel() {
  const [durationSec, setDurationSec] = useState(5);
  const [clicks, setClicks] = useState(0);
  const [cps, setCps] = useState(0);
  const [remaining, setRemaining] = useState(5);
  const [irregularity, setIrregularity] = useState(0);
  const [active, setActive] = useState(false);
  const [done, setDone] = useState(false);
  const [cooldown, setCooldown] = useState(false);

  const startRef = useRef(0);
  const clicksRef = useRef(0);
  const timesRef = useRef([]);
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

  const stdDevOfIntervals = () => {
    const times = timesRef.current;
    if (times.length < 3) return 0;
    const intervals = [];
    for (let i = 1; i < times.length; i++) {
      intervals.push(times[i] - times[i - 1]);
    }
    const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    return Math.sqrt(
      intervals.reduce((sum, x) => sum + (x - mean) * (x - mean), 0) / intervals.length
    );
  };

  const finish = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const dur = durationRef.current;
    const scoredClicks = Math.max(0, clicksRef.current - 1);
    setCps(scoredClicks / dur);
    setIrregularity(stdDevOfIntervals());
    setActive(false);
    setDone(true);
    setCooldown(true);
    if (cooldownRef.current) clearTimeout(cooldownRef.current);
    cooldownRef.current = setTimeout(() => setCooldown(false), 2000);
  };

  const onClick = (e) => {
    e.preventDefault();
    const nowMs = performance.now();
    if (active) {
      clicksRef.current += 1;
      timesRef.current.push(nowMs);
      setClicks(clicksRef.current);
      const el = (nowMs - startRef.current) / 1000;
      setCps(el > 0 && clicksRef.current > 1 ? (clicksRef.current - 1) / Math.min(el, durationSec) : 0);
      return;
    }
    if (cooldown) return;
    setDone(false);
    clicksRef.current = 1;
    timesRef.current = [nowMs];
    setClicks(1);
    setCps(0);
    setIrregularity(0);
    setRemaining(durationSec);
    setActive(true);
    startRef.current = nowMs;
    timerRef.current = setInterval(() => {
      const el = (performance.now() - startRef.current) / 1000;
      setRemaining(Math.max(0, durationRef.current - el));
      if (el >= durationRef.current) finish();
    }, 100);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Jitter Click Test</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="Jitter test duration"
            value={durationSec}
            onChange={(e) => setDurationSec(Number(e.target.value))}
            disabled={active}
          >
            <option value={5}>5 seconds</option>
            <option value={10}>10 seconds</option>
          </select>
        </div>
      </div>
      <p className="muted">
        Jitter clicking trades steadiness for speed. This measures your jitter CPS and how consistent your click intervals are.
      </p>

      <div
        className={`click-pad ${active ? 'armed' : ''}`}
        onPointerDown={onClick}
        onContextMenu={(e) => e.preventDefault()}
      >
        {active ? (
          <div>
            <div className="pad-big">{cps.toFixed(1)}</div>
            <div className="pad-sub">
              CPS · {remaining.toFixed(1)}s left · {clicks} clicks
            </div>
          </div>
        ) : done ? (
          <div>
            <div className="pad-big">{cps.toFixed(1)}</div>
            <div className="pad-sub">
              {cooldown ? 'Ready again in a moment…' : 'jitter CPS · click to retry'}
            </div>
          </div>
        ) : (
          <div className="pad-hint">Use your jitter technique and click as fast as you can.</div>
        )}
      </div>

      {done && (
        <div className="result-grid">
          <MetricCard label="Jitter CPS" value={cps.toFixed(1)} />
          <MetricCard label="Irregularity" value={irregularity.toFixed(0)} unit="ms σ" />
          <MetricCard label="Consistency" value={getConsistency(irregularity)} />
        </div>
      )}
    </div>
  );
}
