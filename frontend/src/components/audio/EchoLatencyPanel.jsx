import { useState, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { calculateEchoLatency } from '../../engines/miscEngines';
import {
  getSystemLatency,
  startMicCapture,
  stopMicCapture,
  measureEchoLatency,
} from '../../hardware/audio';
import MetricCard from '../shared/MetricCard';

export default function EchoLatencyPanel() {
  const { audio, setAudioState } = useDiagnostics();
  const [systemLatency, setSystemLatency] = useState(-1);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [messageBad, setMessageBad] = useState(false);

  useEffect(() => {
    return () => {
      stopMicCapture();
    };
  }, []);

  const measureSystem = () => {
    try {
      setSystemLatency(getSystemLatency());
      setMessage(null);
    } catch {
      setMessage('Could not read system latency.');
      setMessageBad(true);
    }
  };

  const measureEcho = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const ok = await startMicCapture();
      if (!ok) {
        setMessage('Microphone permission is required for the echo test.');
        setMessageBad(true);
        return;
      }
      await new Promise((r) => setTimeout(r, 200));
      const dt = await measureEchoLatency();
      const res = calculateEchoLatency(dt, dt > 0 ? 0.9 : 0);
      setAudioState({ echo: res });
      if (dt > 0) {
        setMessage('Click detected via the microphone.');
        setMessageBad(false);
      } else {
        setMessage(
          'No echo detected. Make sure sound plays through speakers (not headphones) and the mic can hear them.'
        );
        setMessageBad(true);
      }
      stopMicCapture();
    } catch {
      setMessage('Echo measurement failed.');
      setMessageBad(true);
    } finally {
      setBusy(false);
    }
  };

  const echo = audio.echo;

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Echo &amp; Latency</h3>
      </div>
      <p className="muted">
        <b>System latency</b> is the audio pipeline delay your browser reports. <b>Echo round-trip</b> plays a click through your speakers and times how long until your microphone hears it, so it needs speakers (not headphones) and mic permission.
      </p>

      <div className="result-grid">
        <MetricCard
          label="System latency"
          value={systemLatency >= 0 ? systemLatency.toFixed(1) : 'N/A'}
          unit="ms"
        />
        <MetricCard
          label="Echo round-trip"
          value={echo && echo.roundTripMs > 0 ? echo.roundTripMs.toFixed(0) : 'N/A'}
          unit="ms"
        />
        <MetricCard
          label="Confidence"
          value={
            echo && echo.roundTripMs > 0 ? `${(echo.confidence * 100).toFixed(0)}%` : 'N/A'
          }
        />
      </div>

      <div className="test-toolbar" style={{ marginTop: '1rem' }}>
        <button type="button" className="btn btn-primary" onClick={measureSystem}>
          Measure system latency
        </button>
        <button type="button" className="btn" disabled={busy} onClick={measureEcho}>
          {busy ? 'Listening…' : 'Measure echo round-trip'}
        </button>
      </div>

      {message && (
        <p className={messageBad ? 'validation-message' : 'muted'} style={{ marginTop: '.8rem' }}>
          {message}
        </p>
      )}
    </div>
  );
}
