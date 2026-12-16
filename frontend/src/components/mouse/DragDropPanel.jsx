import { useState, useRef } from 'react';
import MetricCard from '../shared/MetricCard';
import './DragDropPanel.css';

const TARGET_X = 420;
const TARGET_Y = 150;
const TARGET_R = 44;

export default function DragDropPanel() {
  const [hx, setHx] = useState(60);
  const [hy, setHy] = useState(150);
  const [dragging, setDragging] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [success, setSuccess] = useState(0);
  const [interrupted, setInterrupted] = useState(0);
  const [lastSuccess, setLastSuccess] = useState(null);
  const [lastResult, setLastResult] = useState(null);
  const [lastOffset, setLastOffset] = useState(-1);

  const stageRef = useRef(null);
  const posRef = useRef({ x: 60, y: 150 });
  const draggingRef = useRef(false);

  const endDrag = (interruptedMidair) => {
    draggingRef.current = false;
    setDragging(false);
    setAttempts((a) => a + 1);
    const dx = posRef.current.x - TARGET_X;
    const dy = posRef.current.y - TARGET_Y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const onTarget = dist <= TARGET_R;

    if (interruptedMidair) {
      setInterrupted((i) => i + 1);
      setLastSuccess(false);
      setLastResult('Click dropped mid-drag!');
      setLastOffset(-1);
    } else if (onTarget) {
      setSuccess((s) => s + 1);
      setLastSuccess(true);
      setLastOffset(dist);
      setLastResult('Dropped on target');
      posRef.current = { x: 60, y: 150 };
      setHx(60);
      setHy(150);
    } else {
      setLastSuccess(false);
      setLastOffset(dist);
      setLastResult('Missed the target');
      posRef.current = { x: 60, y: 150 };
      setHx(60);
      setHy(150);
    }
  };

  const onDown = (e) => {
    e.stopPropagation();
    draggingRef.current = true;
    setDragging(true);
    setLastResult(null);
    setLastSuccess(null);
  };

  const onMove = (e) => {
    if (!draggingRef.current) return;
    if (e.buttons === 0) {
      endDrag(true);
      return;
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    posRef.current = { x, y };
    setHx(x);
    setHy(y);
  };

  const onUp = () => {
    if (!draggingRef.current) return;
    endDrag(false);
  };

  const reset = () => {
    draggingRef.current = false;
    setAttempts(0);
    setSuccess(0);
    setInterrupted(0);
    setLastResult(null);
    setLastSuccess(null);
    setLastOffset(-1);
    posRef.current = { x: 60, y: 150 };
    setHx(60);
    setHy(150);
    setDragging(false);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Drag &amp; Drop Check</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
      </div>
      <p className="muted">
        Press and hold the handle, drag it into the target, and release. If your switch drops the click mid-drag, the attempt is flagged as interrupted.
      </p>

      <div
        ref={stageRef}
        className="dd-stage"
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerLeave={onUp}
      >
        <div
          className={`dd-handle ${dragging ? 'dragging' : ''}`}
          style={{ left: `${hx}px`, top: `${hy}px` }}
          onPointerDown={onDown}
        >
          ⠿
        </div>
        <div
          className={`dd-target ${lastSuccess === true ? 'hit' : ''}`}
          style={{ left: `${TARGET_X}px`, top: `${TARGET_Y}px` }}
        >
          <span>drop here</span>
        </div>
        {lastResult && (
          <div className={`dd-flash ${lastSuccess === true ? 'ok' : 'bad'}`}>
            {lastResult}
          </div>
        )}
      </div>

      <div className="result-grid">
        <MetricCard label="Attempts" value={String(attempts)} />
        <MetricCard label="Successful" value={String(success)} />
        <MetricCard
          label="Interrupted"
          value={String(interrupted)}
          sub={interrupted > 0 ? 'check switch' : ''}
        />
        <MetricCard
          label="Last drop offset"
          value={lastOffset >= 0 ? lastOffset.toFixed(0) : 'N/A'}
          unit="px"
        />
      </div>
    </div>
  );
}
