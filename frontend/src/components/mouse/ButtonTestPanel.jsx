import { useState } from 'react';
import MetricCard from '../shared/MetricCard';
import './ButtonTestPanel.css';

const BUTTONS = ['Left', 'Middle', 'Right', 'Back', 'Forward'];

function mapButton(btn) {
  switch (btn) {
    case 0: return 'Left';
    case 1: return 'Middle';
    case 2: return 'Right';
    case 3: return 'Back';
    case 4: return 'Forward';
    default: return 'Left';
  }
}

export default function ButtonTestPanel() {
  const [counts, setCounts] = useState({});
  const [pressed, setPressed] = useState({});

  const onDown = (e) => {
    e.preventDefault();
    const b = mapButton(e.button);
    setPressed((p) => ({ ...p, [b]: true }));
    setCounts((c) => ({ ...c, [b]: (c[b] || 0) + 1 }));
  };

  const onUp = (e) => {
    const b = mapButton(e.button);
    setPressed((p) => ({ ...p, [b]: false }));
  };

  const reset = () => {
    setCounts({});
    setPressed({});
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Button Registration</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>
      <p className="muted">
        Press every button (including side buttons and the wheel click) over this panel. Each lights up and counts presses.
      </p>

      <div
        className="bt-stage"
        onPointerDown={onDown}
        onPointerUp={onUp}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div className="mouse-diagram">
          <div className={`m-btn m-left ${pressed.Left ? 'lit' : ''}`}>
            L<span>{counts.Left || 0}</span>
          </div>
          <div className={`m-btn m-mid ${pressed.Middle ? 'lit' : ''}`}>
            <span>{counts.Middle || 0}</span>
          </div>
          <div className={`m-btn m-right ${pressed.Right ? 'lit' : ''}`}>
            R<span>{counts.Right || 0}</span>
          </div>
          <div className={`m-side m-back ${pressed.Back ? 'lit' : ''}`}>Back</div>
          <div className={`m-side m-fwd ${pressed.Forward ? 'lit' : ''}`}>Fwd</div>
        </div>
        <p className="bt-hint">Click anywhere in this box</p>
      </div>

      <div className="result-grid">
        {BUTTONS.map((b) => (
          <MetricCard
            key={b}
            label={b}
            value={String(counts[b] || 0)}
            sub={pressed[b] ? 'pressed' : undefined}
          />
        ))}
      </div>
    </div>
  );
}
