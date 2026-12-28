import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import {
  startMicCapture,
  stopMicCapture,
  startLoopback,
  stopLoopback,
  getMicLevelDb,
  getMicWaveform,
} from '../../hardware/audio';
import './MicLoopbackPanel.css';

export default function MicLoopbackPanel() {
  const { audio, setAudioState } = useDiagnostics();
  const [capturing, setCapturing] = useState(false);
  const [loopback, setLoopback] = useState(false);
  const [levelDb, setLevelDb] = useState(-60);
  const [wave, setWave] = useState([]);
  const [error, setError] = useState('');

  const pollRef = useRef(null);

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
      stopMicCapture();
    };
  }, []);

  const meterPercent = Math.max(0, Math.min(100, ((levelDb + 60) / 60) * 100));

  const startMic = async () => {
    setError('');
    const ok = await startMicCapture(audio?.inputDeviceId || '');
    if (!ok) {
      setError('Microphone permission denied or no input device found.');
      return;
    }
    setCapturing(true);
    setAudioState({ micState: { isCapturing: true, loopbackEnabled: false } });
    pollRef.current = setInterval(() => {
      const db = getMicLevelDb();
      const wf = getMicWaveform();
      setLevelDb(db);
      setWave(wf);
      setAudioState({ micLevelDb: db });
    }, 80);
  };

  const stopMic = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    setLoopback(false);
    setCapturing(false);
    setWave([]);
    stopMicCapture();
    setAudioState({ micState: { isCapturing: false, loopbackEnabled: false } });
  };

  const toggleLoopback = () => {
    const next = !loopback;
    setLoopback(next);
    if (next) startLoopback();
    else stopLoopback();
    setAudioState({ micState: { isCapturing: true, loopbackEnabled: next } });
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Microphone Input</h3>
        {!capturing ? (
          <button type="button" className="btn btn-primary" onClick={startMic}>
            Enable microphone
          </button>
        ) : (
          <button type="button" className="btn" onClick={stopMic}>
            Stop
          </button>
        )}
      </div>

      {capturing ? (
        <>
          <p className="muted">
            Speak into your mic — the level and live waveform respond below. Turn on <b>Hear myself</b> to play your input back through the speakers (use headphones to avoid feedback).
          </p>

          <div className="wave">
            {wave.length === 0 ? (
              <span className="muted">…</span>
            ) : (
              wave.map((v, i) => {
                const h = Math.max(4, Math.min(100, (Math.abs(v - 128) / 128) * 100 + 4));
                return <span key={i} className="wbar" style={{ height: `${h}%` }} />;
              })
            )}
          </div>

          <div className="meter">
            <div className="meter-fill" style={{ width: `${meterPercent}%` }} />
          </div>
          <div className="test-toolbar" style={{ justifyContent: 'space-between', marginTop: '.7rem' }}>
            <span className="muted">
              Input level: <span className="mono">{levelDb.toFixed(0)} dB</span>
            </span>
            <button
              type="button"
              className={`btn ${loopback ? 'btn-primary' : 'btn-ghost'}`}
              onClick={toggleLoopback}
            >
              {loopback ? 'Hearing yourself' : 'Hear myself'}
            </button>
          </div>
          {loopback && (
            <p className="badge badge-warn" style={{ marginTop: '.7rem' }}>
              Feedback risk — use headphones
            </p>
          )}
        </>
      ) : (
        <p className="muted">
          Enable the microphone to see a live level meter and waveform, and to play your input back.
        </p>
      )}
      {error && <p className="validation-message" style={{ marginTop: '.7rem' }}>{error}</p>}
    </div>
  );
}
