import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { startBalanceTone, setPan as setAudioPan, stopPlayback } from '../../hardware/audio';
import MetricCard from '../shared/MetricCard';
import './BalanceCheckPanel.css';

export default function BalanceCheckPanel() {
  const { setAudioState } = useDiagnostics();
  const [playing, setPlaying] = useState(false);
  const [sweeping, setSweeping] = useState(false);
  const [pan, setPan] = useState(0);

  const sweepTimerRef = useRef(null);
  const sweepTRef = useRef(0);

  const stopSweep = () => {
    if (sweepTimerRef.current) {
      clearInterval(sweepTimerRef.current);
      sweepTimerRef.current = null;
    }
    setSweeping(false);
  };

  useEffect(() => {
    return () => {
      stopSweep();
      stopPlayback();
    };
  }, []);

  const leftPct = Math.round((1 - Math.max(0, pan)) * 100);
  const rightPct = Math.round((1 + Math.min(0, pan)) * 100);
  const knobPct = ((pan + 1) / 2) * 100;
  const panLabel =
    Math.abs(pan) < 0.05
      ? 'Center'
      : pan < 0
        ? `${(Math.abs(pan) * 100).toFixed(0)}% L`
        : `${(pan * 100).toFixed(0)}% R`;

  const start = () => {
    setPlaying(true);
    setPan(0);
    startBalanceTone(440);
    setAudioState({ isPlaying: true, balanceTested: true });
  };

  const stop = () => {
    stopSweep();
    setPlaying(false);
    stopPlayback();
    setAudioState({ isPlaying: false });
  };

  const onSlider = (e) => {
    const v = Number(e.target.value) / 100;
    setPan(v);
    setAudioPan(v);
  };

  const quick = (val) => {
    stopSweep();
    setPan(val);
    setAudioPan(val);
  };

  const sweep = () => {
    setSweeping(true);
    sweepTRef.current = 0;
    sweepTimerRef.current = setInterval(() => {
      sweepTRef.current += 0.04;
      const p = Math.sin(sweepTRef.current * 1.3);
      setPan(p);
      setAudioPan(p);
      if (sweepTRef.current > 10) {
        stopSweep();
      }
    }, 40);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Audio Balance</h3>
        {!playing ? (
          <button type="button" className="btn btn-primary" onClick={start}>
            ▶ Play tone
          </button>
        ) : (
          <button type="button" className="btn" onClick={stop}>
            Stop
          </button>
        )}
      </div>
      <p className="muted">
        Play a tone and pan it left to right. Both speakers should sound equally loud at center, and the side you pan to should match the labelled side.
      </p>

      <div className="balance-meter">
        <span className={`bal-end ${pan < -0.15 ? 'on' : ''}`}>L</span>
        <div className="bal-track">
          <div className="bal-fill-l" style={{ width: `${leftPct}%` }} />
          <div className="bal-fill-r" style={{ width: `${rightPct}%` }} />
          <div className="bal-knob" style={{ left: `${knobPct}%` }} />
        </div>
        <span className={`bal-end ${pan > 0.15 ? 'on' : ''}`}>R</span>
      </div>

      <input
        className="bal-slider"
        aria-label="Stereo balance"
        type="range"
        min="-100"
        max="100"
        step="1"
        value={Math.round(pan * 100)}
        onChange={onSlider}
        disabled={!playing}
      />

      <div className="test-toolbar" style={{ justifyContent: 'center', marginTop: '1rem' }}>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => quick(-1)}
          disabled={!playing}
        >
          ◀ Left only
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => quick(0)}
          disabled={!playing}
        >
          ● Center
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => quick(1)}
          disabled={!playing}
        >
          Right only ▶
        </button>
        <button
          type="button"
          className="btn btn-ghost"
          onClick={sweep}
          disabled={!playing || sweeping}
        >
          {sweeping ? 'Sweeping…' : '↔ Auto sweep'}
        </button>
      </div>

      <div className="result-grid">
        <MetricCard label="Pan" value={panLabel} />
        <MetricCard label="Left" value={String(leftPct)} unit="%" />
        <MetricCard label="Right" value={String(rightPct)} unit="%" />
      </div>
    </div>
  );
}
