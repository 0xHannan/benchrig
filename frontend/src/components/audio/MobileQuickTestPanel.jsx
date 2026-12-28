import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import CapabilityBadge from '../shared/CapabilityBadge';
import {
  isIOSDevice,
  playQuickBeep,
  startMicCapture,
  stopMicCapture,
  getMicLevelDb,
} from '../../hardware/audio';
import './AudioExtras.css';

export default function MobileQuickTestPanel() {
  const { audio, setAudioState } = useDiagnostics();
  const [ios] = useState(() => isIOSDevice());
  const [toneBusy, setToneBusy] = useState(false);
  const [toneDone, setToneDone] = useState(false);
  const [micBusy, setMicBusy] = useState(false);
  const [micPeakDb, setMicPeakDb] = useState(-100);
  const [micHeard, setMicHeard] = useState(false);
  const [error, setError] = useState('');

  const timerRef = useRef(null);
  const pollRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (pollRef.current) clearInterval(pollRef.current);
      stopMicCapture();
    };
  }, []);

  const runSpeakerTest = async () => {
    setError('');
    setToneBusy(true);
    await playQuickBeep(660, 500);
    setToneBusy(false);
    setToneDone(true);
    setAudioState({ mobileQuickTest: { speakerTested: true, micHeard } });
  };

  const runMicQuickCheck = async () => {
    setError('');
    setMicBusy(true);
    setMicPeakDb(-100);
    setMicHeard(false);
    const ok = await startMicCapture(audio?.inputDeviceId || '');
    if (!ok) {
      setMicBusy(false);
      setError('Microphone permission denied or unavailable.');
      return;
    }

    let peak = -100;
    pollRef.current = setInterval(() => {
      const db = getMicLevelDb();
      if (db > peak) {
        peak = db;
        setMicPeakDb(db);
      }
      setAudioState({ micLevelDb: db });
    }, 60);

    timerRef.current = setTimeout(() => {
      clearInterval(pollRef.current);
      pollRef.current = null;
      stopMicCapture();
      const detected = peak > -45;
      setMicHeard(detected);
      setMicBusy(false);
      setAudioState({
        mobileQuickTest: {
          speakerTested: toneDone,
          micHeard: detected,
          micPeakDb: Number(peak.toFixed(1)),
          testedAt: new Date().toISOString(),
        },
        micState: { isCapturing: false, loopbackEnabled: false },
      });
    }, 2500);
  };

  const levelPct = Math.max(0, Math.min(100, ((micPeakDb + 60) / 60) * 100));

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Mobile Speaker / Mic Quick Test</h3>
      </div>

      <div className="audio-badge-row">
        <CapabilityBadge
          kind="exact"
          label="Touch-Friendly Quick Check"
          title="Runs a short 660 Hz tone and a 2.5-second microphone peak-level check."
        />
        {ios && (
          <CapabilityBadge
            kind="heuristic"
            label="iOS Earpiece Limitation"
            title="iOS Safari does not let web apps switch between earpiece and main speaker."
          />
        )}
      </div>

      <p className="muted">
        Large tap targets for quickly checking a phone, tablet, or laptop speaker and microphone.
      </p>

      <div className="mobile-qt-grid">
        <button
          type="button"
          className="mobile-qt-btn"
          onClick={runSpeakerTest}
          disabled={toneBusy}
        >
          <span className="mobile-qt-title">
            {toneBusy ? 'Playing 660 Hz…' : '1. Test Speaker Tone'}
          </span>
          <span className="mobile-qt-sub">
            {toneDone ? 'Tone played — tap to replay' : 'Plays a clean 0.5 s chime'}
          </span>
        </button>

        <button
          type="button"
          className="mobile-qt-btn"
          onClick={runMicQuickCheck}
          disabled={micBusy}
        >
          <span className="mobile-qt-title">
            {micBusy ? 'Listening (2.5 s)…' : '2. Test Microphone'}
          </span>
          <span className="mobile-qt-sub">
            {micBusy
              ? 'Say something or tap near the mic'
              : micPeakDb > -99
                ? micHeard
                  ? `Voice detected (peak ${micPeakDb.toFixed(0)} dB)`
                  : `Very quiet (peak ${micPeakDb.toFixed(0)} dB)`
                : 'Captures 2.5 s and checks peak dB'}
          </span>
        </button>
      </div>

      <div className="meter" style={{ marginTop: '0.9rem' }}>
        <div className="meter-fill" style={{ width: `${levelPct}%` }} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.4rem', fontSize: '0.82rem' }}>
        <span className="muted">Peak level during check</span>
        <span className="mono">{micPeakDb > -99 ? `${micPeakDb.toFixed(1)} dB` : '—'}</span>
      </div>

      {error && (
        <p className="validation-message" style={{ marginTop: '0.7rem' }}>
          {error}
        </p>
      )}

      <div className="audio-ios-note">
        <strong>Mobile routing note:</strong> On iOS (Safari and WebKit browsers), web apps cannot
        programmatically switch audio output between the earpiece receiver and the loudspeaker —
        iOS manages that at the system level.
      </div>
    </div>
  );
}
