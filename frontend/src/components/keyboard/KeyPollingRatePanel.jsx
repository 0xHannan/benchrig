import { useState, useRef, useEffect } from 'react';
import { analyzeKeyPollingRate } from '../../engines/keyboardEngines';
import MetricCard from '../shared/MetricCard';

export default function KeyPollingRatePanel() {
  const [focused, setFocused] = useState(false);
  const [sampleCount, setSampleCount] = useState(0);
  const [tapHz, setTapHz] = useState(0);
  const [peakHz, setPeakHz] = useState(0);
  const [repeatHz, setRepeatHz] = useState(0);

  const tapTimesRef = useRef([]);
  const repeatIntervalsRef = useRef([]);
  const lastRepeatRef = useRef(0);
  const elRef = useRef(null);

  useEffect(() => {
    try {
      elRef.current?.focus();
    } catch {
      // ignore
    }
  }, []);

  const calcPeakHz = (times) => {
    if (times.length < 3) return 0;
    const deltas = [];
    for (let i = 1; i < times.length; i++) {
      const d = times[i] - times[i - 1];
      if (d > 0) deltas.push(d);
    }
    if (deltas.length === 0) return 0;
    deltas.sort((a, b) => a - b);
    // Use 3rd-smallest delta when >= 5 samples to reject single-sample outliers
    const targetDelta = deltas.length >= 5 ? deltas[2] : deltas[0];
    return targetDelta > 0 ? 1000.0 / targetDelta : 0;
  };

  const onDown = (e) => {
    e.preventDefault();
    const now = performance.now();
    if (e.repeat) {
      if (lastRepeatRef.current > 0) {
        repeatIntervalsRef.current.push(now - lastRepeatRef.current);
        if (repeatIntervalsRef.current.length > 30) repeatIntervalsRef.current.shift();
        const avg =
          repeatIntervalsRef.current.reduce((a, b) => a + b, 0) /
          repeatIntervalsRef.current.length;
        setRepeatHz(avg > 0 ? 1000.0 / avg : 0);
      }
      lastRepeatRef.current = now;
      return;
    }
    tapTimesRef.current.push(now);
    if (tapTimesRef.current.length > 60) tapTimesRef.current.shift();
    setSampleCount(tapTimesRef.current.length);
    const r = analyzeKeyPollingRate(tapTimesRef.current);
    setTapHz(r.hz);
    setPeakHz(calcPeakHz(tapTimesRef.current));
  };

  const onUp = () => {
    lastRepeatRef.current = 0;
  };

  const reset = () => {
    tapTimesRef.current = [];
    repeatIntervalsRef.current = [];
    lastRepeatRef.current = 0;
    setSampleCount(0);
    setTapHz(0);
    setPeakHz(0);
    setRepeatHz(0);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Polling / Key Rate</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>

      <div className={`kbd-focusbar ${focused ? 'active' : ''}`}>
        <span>
          <span className="kbd-dot" />{' '}
          {focused ? 'Mash a key as fast as you can' : 'Click below to start'}
        </span>
        <span className="muted">{sampleCount} samples</span>
      </div>

      <div
        ref={elRef}
        className="kbd-capture click-pad"
        tabIndex={0}
        style={{ minHeight: '200px' }}
        onKeyDown={onDown}
        onKeyUp={onUp}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onClick={() => elRef.current?.focus()}
      >
        <div>
          <div className="pad-big">{tapHz.toFixed(0)}</div>
          <div className="pad-sub">
            key events / sec (tap) · peak {peakHz.toFixed(0)}
          </div>
        </div>
      </div>

      <div className="result-grid">
        <MetricCard label="Tap rate" value={tapHz.toFixed(0)} unit="Hz" />
        <MetricCard label="Peak interval" value={peakHz.toFixed(0)} unit="Hz" />
        <MetricCard
          label="OS repeat rate"
          value={repeatHz > 0 ? repeatHz.toFixed(0) : '—'}
          unit="Hz"
        />
        <MetricCard label="Samples" value={String(sampleCount)} />
      </div>
      <p className="muted" style={{ marginTop: '.6rem' }}>
        Browsers can&apos;t read a keyboard&apos;s raw hardware polling rate — the OS masks it. This measures how fast key <i>events</i> arrive: tap rate (rapid distinct presses) and the OS auto-repeat rate when you hold a key.
      </p>
    </div>
  );
}
