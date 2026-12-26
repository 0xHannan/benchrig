import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import {
  getMaxChannels,
  playChannelTone,
  startSpatialSweep,
  stopPlayback,
} from '../../hardware/audio';
import './PlaybackCheckPanel.css';

const SPEAKERS = {
  stereo: [
    { label: 'Left', index: 0, x: 22, y: 40 },
    { label: 'Right', index: 1, x: 78, y: 40 },
  ],
  surround51: [
    { label: 'Front L', index: 0, x: 18, y: 18 },
    { label: 'Front R', index: 1, x: 82, y: 18 },
    { label: 'Center', index: 2, x: 50, y: 10 },
    { label: 'LFE', index: 3, x: 50, y: 82 },
    { label: 'Surround L', index: 4, x: 12, y: 78 },
    { label: 'Surround R', index: 5, x: 88, y: 78 },
  ],
  surround71: [
    { label: 'Front L', index: 0, x: 18, y: 14 },
    { label: 'Front R', index: 1, x: 82, y: 14 },
    { label: 'Center', index: 2, x: 50, y: 8 },
    { label: 'LFE', index: 3, x: 50, y: 90 },
    { label: 'Side L', index: 6, x: 8, y: 48 },
    { label: 'Side R', index: 7, x: 92, y: 48 },
    { label: 'Rear L', index: 4, x: 22, y: 86 },
    { label: 'Rear R', index: 5, x: 78, y: 86 },
  ],
};

export default function PlaybackCheckPanel() {
  const { setAudioState } = useDiagnostics();
  const [config, setConfig] = useState('stereo');
  const [maxChannels, setMaxChannels] = useState(2);
  const [playing, setPlaying] = useState(-1);
  const [sequencing, setSequencing] = useState(false);
  const [spinning, setSpinning] = useState(false);

  const cancelRef = useRef(false);

  useEffect(() => {
    setMaxChannels(getMaxChannels());
    return () => {
      cancelRef.current = true;
      stopPlayback();
    };
  }, []);

  const total = config === 'surround51' ? 6 : config === 'surround71' ? 8 : 2;
  const speakers = SPEAKERS[config] || SPEAKERS.stereo;

  const stop = () => {
    cancelRef.current = true;
    setSequencing(false);
    setSpinning(false);
    setPlaying(-1);
    stopPlayback();
    setAudioState({ isPlaying: false });
  };

  const onConfigChange = (val) => {
    stop();
    setConfig(val);
    setAudioState({ channel: val });
  };

  const playChannel = (index) => {
    cancelRef.current = true;
    setSequencing(false);
    setSpinning(false);
    setPlaying(index);
    playChannelTone(index, total, 440);
    setAudioState({ isPlaying: true });
  };

  const playSpatial = () => {
    cancelRef.current = true;
    setSequencing(false);
    setSpinning(true);
    setPlaying(-1);
    startSpatialSweep();
    setAudioState({ isPlaying: true });
  };

  const playAll = async () => {
    cancelRef.current = false;
    setSequencing(true);
    setSpinning(false);
    setAudioState({ isPlaying: true });
    for (const s of speakers) {
      if (cancelRef.current) break;
      setPlaying(s.index);
      playChannelTone(s.index, total, 440);
      await new Promise((r) => setTimeout(r, 950));
    }
    if (!cancelRef.current) {
      setSequencing(false);
      setPlaying(-1);
      stopPlayback();
      setAudioState({ isPlaying: false });
    }
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Playback Check</h3>
        <div className="test-toolbar">
          <select
            className="select"
            aria-label="Audio channel layout"
            value={config}
            onChange={(e) => onConfigChange(e.target.value)}
          >
            <option value="stereo">Stereo (2.0)</option>
            <option value="surround51">5.1 Surround</option>
            <option value="surround71">7.1 Surround</option>
            <option value="immersive">Immersive / Soundbar</option>
          </select>
          <button type="button" className="btn btn-ghost" onClick={stop}>
            Stop
          </button>
        </div>
      </div>
      <p className="muted">
        Click a speaker to play a test tone on that exact channel and confirm it comes from the right place. Your output device exposes{' '}
        <b>{maxChannels} channels</b>
        {maxChannels < total
          ? ` — this layout needs ${total}, so higher channels may be inaudible.`
          : '.'}
      </p>

      {config === 'immersive' ? (
        <>
          <div className="speaker-room">
            <div className="listener">
              <span className="svg-icon ico-listener" aria-label="You" />
            </div>
            {spinning && <div className="orbit" />}
          </div>
          <div className="test-toolbar" style={{ justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={playSpatial}>
              Play orbiting sweep
            </button>
          </div>
          <p className="muted" style={{ textAlign: 'center', marginTop: '.6rem' }}>
            A tone circles around you (HRTF spatial audio). Best with headphones or a soundbar with virtual surround.
          </p>
        </>
      ) : (
        <>
          <div className="speaker-room">
            <div className="listener">
              <span className="svg-icon ico-listener" aria-label="You" />
            </div>
            {speakers.map((s) => (
              <button
                key={s.label}
                type="button"
                className={`speaker ${playing === s.index ? 'on' : ''}`}
                style={{ left: `${s.x}%`, top: `${s.y}%` }}
                onClick={() => playChannel(s.index)}
              >
                <span className="sp-ico svg-icon ico-speaker" aria-hidden="true" />
                <span className="sp-lbl">{s.label}</span>
              </button>
            ))}
          </div>
          <div className="test-toolbar" style={{ justifyContent: 'center' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={playAll}
              disabled={sequencing}
            >
              {sequencing ? 'Testing…' : 'Test all channels'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
