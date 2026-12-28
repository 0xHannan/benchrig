import { useState, useRef, useEffect, useCallback } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import CapabilityBadge from '../shared/CapabilityBadge';
import MetricCard from '../shared/MetricCard';
import {
  getTouchCapabilities,
  computePressureStats,
  classifyWheelGesture,
} from '../../hardware/touch';
import './peripherals.css';

const POINTER_COLORS = ['#6b1a22', '#35602f', '#7c4e00', '#1e4a7a', '#7a2c6e', '#2c6b64'];

export default function TouchTrackpadPanel() {
  const { setPeripheralsState } = useDiagnostics();
  const [caps] = useState(() => getTouchCapabilities());
  const [activeCount, setActiveCount] = useState(0);
  const [peakTouches, setPeakTouches] = useState(0);
  const [lastPointerType, setLastPointerType] = useState('none');
  const [pressureStats, setPressureStats] = useState({ current: 0, min: 0, max: 0, avg: 0 });
  const [gesture, setGesture] = useState({
    type: 'None yet',
    deltaX: 0,
    deltaY: 0,
    pinchCount: 0,
    scrollCount: 0,
  });

  const canvasRef = useRef(null);
  const pointersRef = useRef(new Map());
  const pressureSamplesRef = useRef([]);
  const firstPressureRef = useRef(null);
  const hasVariablePressureRef = useRef(false);
  const peakPressureRef = useRef(0);
  const peakRef = useRef(0);
  const gestureCountsRef = useRef({ pinchCount: 0, scrollCount: 0 });

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    // Subtle grid
    ctx.strokeStyle = 'rgba(44, 30, 24, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 32; x < rect.width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, rect.height);
      ctx.stroke();
    }
    for (let y = 32; y < rect.height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(rect.width, y);
      ctx.stroke();
    }

    let idx = 0;
    pointersRef.current.forEach((pt, id) => {
      const color = POINTER_COLORS[idx % POINTER_COLORS.length];
      idx++;
      const radius = 16 + (pt.pressure || 0.5) * 24;

      if (pt.trail.length > 1) {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 3;
        ctx.moveTo(pt.trail[0].x, pt.trail[0].y);
        for (let i = 1; i < pt.trail.length; i++) {
          ctx.lineTo(pt.trail[i].x, pt.trail[i].y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `${color}28`;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = color;
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.font = '600 11px ui-monospace, monospace';
      ctx.fillText(
        `#${id % 100} p:${(pt.pressure || 0).toFixed(2)}`,
        pt.x + radius + 6,
        pt.y + 4
      );
    });
  }, []);

  useEffect(() => {
    draw();
    const onResize = () => draw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [draw]);

  const persistTouchSummary = useCallback(
    (nextPeak, nextPressure, nextGesture) => {
      setPeripheralsState?.({
        touch: {
          maxTouchPoints: caps.maxTouchPoints,
          peakActiveTouches: nextPeak,
          maxPressure: Number(nextPressure.max.toFixed(3)),
          pinchDetected: nextGesture.pinchCount > 0,
          scrollDetected: nextGesture.scrollCount > 0,
          testedAt: new Date().toISOString(),
        },
      });
    },
    [caps.maxTouchPoints, setPeripheralsState]
  );

  const getLocalPoint = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const recordPressure = (pointerType, p) => {
    if (p > 0) {
      if (firstPressureRef.current === null) {
        firstPressureRef.current = p;
      } else if (Math.abs(p - firstPressureRef.current) > 0.001) {
        hasVariablePressureRef.current = true;
      }
    }
    const isPen = pointerType === 'pen';
    const isDefaultMouseHalf = !isPen && !hasVariablePressureRef.current && p === 0.5;
    if (isDefaultMouseHalf || p <= 0) return null;

    pressureSamplesRef.current.push(p);
    if (pressureSamplesRef.current.length > 200) pressureSamplesRef.current.shift();
    const stats = computePressureStats(pressureSamplesRef.current);
    setPressureStats(stats);
    return stats;
  };

  const handlePointerDown = (e) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const { x, y } = getLocalPoint(e);
    const p = typeof e.pressure === 'number' ? e.pressure : 0;
    pointersRef.current.set(e.pointerId, { x, y, pressure: p, type: e.pointerType, trail: [{ x, y }] });
    setLastPointerType(e.pointerType || 'unknown');

    const count = pointersRef.current.size;
    setActiveCount(count);
    if (count > peakRef.current) {
      peakRef.current = count;
      setPeakTouches(count);
    }

    const stats = recordPressure(e.pointerType, p);
    const nextStats = stats || pressureStats;
    if (stats && stats.max > peakPressureRef.current) {
      peakPressureRef.current = stats.max;
    }
    persistTouchSummary(peakRef.current, nextStats, gestureCountsRef.current);
    draw();
  };

  const handlePointerMove = (e) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    const { x, y } = getLocalPoint(e);
    const p = typeof e.pressure === 'number' ? e.pressure : 0;
    const entry = pointersRef.current.get(e.pointerId);
    entry.x = x;
    entry.y = y;
    entry.pressure = p;
    entry.trail.push({ x, y });
    if (entry.trail.length > 36) entry.trail.shift();

    const stats = recordPressure(e.pointerType, p);
    if (stats && stats.max > peakPressureRef.current) {
      peakPressureRef.current = stats.max;
      persistTouchSummary(peakRef.current, stats, gestureCountsRef.current);
    }
    draw();
  };

  const handlePointerUp = (e) => {
    pointersRef.current.delete(e.pointerId);
    setActiveCount(pointersRef.current.size);
    draw();
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const kind = classifyWheelGesture(e);
    if (kind === 'pinch') gestureCountsRef.current.pinchCount += 1;
    else gestureCountsRef.current.scrollCount += 1;

    const next = {
      type:
        kind === 'pinch'
          ? 'Pinch-Zoom (ctrlKey + wheel)'
          : kind === 'scroll-2d'
            ? '2D Scroll'
            : kind === 'scroll-horizontal'
              ? 'Horizontal Scroll'
              : 'Vertical Scroll',
      deltaX: Number((e.deltaX || 0).toFixed(1)),
      deltaY: Number((e.deltaY || 0).toFixed(1)),
      pinchCount: gestureCountsRef.current.pinchCount,
      scrollCount: gestureCountsRef.current.scrollCount,
    };
    setGesture(next);
    persistTouchSummary(peakRef.current, pressureStats, gestureCountsRef.current);
  };

  const reset = () => {
    pointersRef.current.clear();
    pressureSamplesRef.current = [];
    firstPressureRef.current = null;
    hasVariablePressureRef.current = false;
    peakPressureRef.current = 0;
    peakRef.current = 0;
    gestureCountsRef.current = { pinchCount: 0, scrollCount: 0 };
    setActiveCount(0);
    setPeakTouches(0);
    setLastPointerType('none');
    setPressureStats({ current: 0, min: 0, max: 0, avg: 0 });
    setGesture({ type: 'None yet', deltaX: 0, deltaY: 0, pinchCount: 0, scrollCount: 0 });
    draw();
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Touch &amp; Trackpad</h3>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Clear canvas
        </button>
      </div>
      <div className="periph-badge-row">
        <CapabilityBadge
          kind="exact"
          label="Pointer & Touch Events"
          title="Uses browser PointerEvent, TouchEvent, and navigator.maxTouchPoints."
        />
        <CapabilityBadge
          kind="heuristic"
          label="Trackpad Gestures"
          title="Detects wheel + ctrlKey pinch-zoom and two-axis scrolling."
        />
      </div>
      <p className="muted">
        Touch, drag with multiple fingers, or draw with a stylus/mouse on the pad below to inspect active contact points, pressure sensitivity, and trails.
      </p>

      <div className="result-grid">
        <MetricCard label="Max Touch Points" value={String(caps.maxTouchPoints)} />
        <MetricCard label="Active / Peak" value={`${activeCount} / ${peakTouches}`} />
        <MetricCard
          label="Last Pointer Type"
          value={lastPointerType}
        />
        <MetricCard
          label="Peak Pressure"
          value={pressureStats.max.toFixed(2)}
          sub={`Cur ${pressureStats.current.toFixed(2)} · Avg ${pressureStats.avg.toFixed(2)}`}
        />
      </div>

      <div className="touch-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="touch-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        />
        {activeCount === 0 && peakTouches === 0 && (
          <div className="touch-canvas-hint">
            Touch with multiple fingers, drag, or press with a stylus here
          </div>
        )}
      </div>

      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
          <span className="muted">Live pressure readout (0.00 – 1.00)</span>
          <span className="mono">{pressureStats.current.toFixed(3)}</span>
        </div>
        <div className="pressure-meter-track">
          <div
            className="pressure-meter-fill"
            style={{ width: `${Math.min(100, Math.max(0, pressureStats.current * 100))}%` }}
          />
        </div>
      </div>

      <div className="gesture-zone" onWheel={handleWheel}>
        <div>
          <strong>2-Finger Scroll &amp; Pinch-Zoom Detector</strong>
          <div className="muted" style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>
            Scroll or pinch with two fingers over this box.
          </div>
        </div>
        <div className="mono" style={{ fontSize: '0.82rem', textAlign: 'right' }}>
          <div>{gesture.type}</div>
          <div className="muted">
            dx {gesture.deltaX} · dy {gesture.deltaY} · scrolls {gesture.scrollCount} · pinches{' '}
            {gesture.pinchCount}
          </div>
        </div>
      </div>

      <div className="periph-note">
        <strong>Browser / OS limitation:</strong> Firmware-level palm rejection, raw capacitive
        electrode matrices, and edge-touch rejection accuracy are handled inside OS/touch-controller
        firmware and are not exposed to web pages.
      </div>
    </div>
  );
}
