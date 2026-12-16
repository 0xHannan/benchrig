import { useState } from 'react';
import PlaybackCheckPanel from '../components/audio/PlaybackCheckPanel';
import BalanceCheckPanel from '../components/audio/BalanceCheckPanel';
import MicLoopbackPanel from '../components/audio/MicLoopbackPanel';
import EchoLatencyPanel from '../components/audio/EchoLatencyPanel';

const TABS = [
  { id: 1, name: 'Playback / Surround', icon: '🔊' },
  { id: 2, name: 'Balance', icon: '↔' },
  { id: 3, name: 'Microphone', icon: '🎤' },
  { id: 4, name: 'Echo & Latency', icon: '⟲' },
];

export default function AudioDiagPage() {
  const [active, setActive] = useState(1);

  return (
    <>
      <div className="page-intro">
        <h1>Audio Diagnostics</h1>
        <p>
          Check speaker routing across stereo and surround layouts, stereo balance, microphone input with live playback, and echo or latency, all via the Web Audio API.
        </p>
      </div>

      <div className="tabbar" role="tablist" aria-label="Audio diagnostic tests">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === active}
            className={`tab ${t.id === active ? 'on' : ''}`}
            onClick={() => setActive(t.id)}
          >
            <span className="tab-ico">{t.icon}</span> {t.name}
          </button>
        ))}
      </div>

      <div className="tab-body" key={active}>
        {active === 1 && <PlaybackCheckPanel />}
        {active === 2 && <BalanceCheckPanel />}
        {active === 3 && <MicLoopbackPanel />}
        {active === 4 && <EchoLatencyPanel />}
      </div>
    </>
  );
}
