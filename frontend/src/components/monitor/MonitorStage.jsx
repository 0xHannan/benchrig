import { useState, useRef, useEffect, useCallback } from 'react';
import { enterFullscreen, exitFullscreen, watchFullscreenExit } from '../../hardware/monitor';
import './MonitorStage.css';

const DEAD_COLORS = [
  { name: 'Black', css: '#000000' },
  { name: 'White', css: '#ffffff' },
  { name: 'Red', css: '#ff0000' },
  { name: 'Green', css: '#00ff00' },
  { name: 'Blue', css: '#0000ff' },
  { name: 'Cyan', css: '#00ffff' },
  { name: 'Magenta', css: '#ff00ff' },
  { name: 'Yellow', css: '#ffff00' },
  { name: '50% Gray', css: '#808080' },
  { name: '25% Gray', css: '#404040' },
  { name: '75% Gray', css: '#c0c0c0' },
];

const UNIFORM_COLORS = [
  { name: '50% Gray', css: '#808080' },
  { name: 'White', css: '#ffffff' },
  { name: '75% Gray', css: '#bfbfbf' },
  { name: '25% Gray', css: '#404040' },
];

const GRADIENTS = [
  { name: 'Grayscale', css: 'linear-gradient(90deg,#000,#fff)' },
  { name: 'Red', css: 'linear-gradient(90deg,#000,#f00)' },
  { name: 'Green', css: 'linear-gradient(90deg,#000,#0f0)' },
  { name: 'Blue', css: 'linear-gradient(90deg,#000,#00f)' },
  { name: 'Hue', css: 'linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)' },
  { name: 'Vertical gray', css: 'linear-gradient(180deg,#000,#fff)' },
];

const MOTION_ROWS = ['#000000', '#808080', '#ffffff'];
const GAMMA_VALUES = [1.8, 2.0, 2.2, 2.4, 2.6];

function gammaGray(gamma) {
  const v = Math.round(Math.pow(0.5, 1.0 / gamma) * 255);
  return `rgb(${v},${v},${v})`;
}

export default function MonitorStage({ mode, title, onExit }) {
  const [colorIndex, setColorIndex] = useState(0);
  const [gradIndex, setGradIndex] = useState(0);
  const [grid, setGrid] = useState(true);
  const [pxPerFrame, setPxPerFrame] = useState(12);
  const [dpr, setDpr] = useState(() =>
    typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
  );

  const stageRef = useRef(null);
  const closingRef = useRef(false);
  const motionRowRefs = useRef([]);
  const refreshBarRef = useRef(null);
  const refreshContainerRef = useRef(null);
  const speedRef = useRef(pxPerFrame);

  useEffect(() => {
    speedRef.current = pxPerFrame;
  }, [pxPerFrame]);

  useEffect(() => {
    const updateDpr = () => setDpr(window.devicePixelRatio || 1);
    window.addEventListener('resize', updateDpr);
    return () => window.removeEventListener('resize', updateDpr);
  }, []);

  const isMotionMode =
    mode === 'Ghosting' || mode === 'ResponseTime' || mode === 'RefreshBars';

  useEffect(() => {
    if (!isMotionMode) return undefined;
    let rafId = 0;
    let pos = 0;
    let dir = 1;

    const tick = () => {
      const speed = speedRef.current;
      if (mode === 'RefreshBars') {
        const container = refreshContainerRef.current;
        const bar = refreshBarRef.current;
        if (container && bar) {
          const maxX = Math.max(0, container.clientWidth - bar.offsetWidth);
          pos += dir * speed;
          if (pos >= maxX) {
            pos = maxX;
            dir = -1;
          } else if (pos <= 0) {
            pos = 0;
            dir = 1;
          }
          bar.style.transform = `translate3d(${pos}px, 0, 0)`;
        }
      } else {
        const boxes = motionRowRefs.current.filter(Boolean);
        if (boxes.length > 0) {
          const parent = boxes[0].parentElement;
          const maxX = parent ? Math.max(0, parent.clientWidth - boxes[0].offsetWidth) : 0;
          pos += dir * speed;
          if (pos >= maxX) {
            pos = maxX;
            dir = -1;
          } else if (pos <= 0) {
            pos = 0;
            dir = 1;
          }
          const tf = `translate3d(${pos}px, 0, 0)`;
          for (const el of boxes) {
            el.style.transform = tf;
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isMotionMode, mode]);

  const physPx = 1 / dpr;

  const exit = useCallback(async () => {
    if (closingRef.current) return;
    closingRef.current = true;
    await exitFullscreen();
    onExit?.();
  }, [onExit]);

  useEffect(() => {
    closingRef.current = false;
    enterFullscreen(stageRef.current);
    const unwatch = watchFullscreenExit(() => {
      if (!closingRef.current) exit();
    });
    try {
      stageRef.current?.focus();
    } catch {
      // ignore
    }
    return () => {
      closingRef.current = true;
      unwatch();
      exitFullscreen();
    };
  }, [exit]);

  const colorSet = mode === 'Uniformity' ? UNIFORM_COLORS : DEAD_COLORS;
  const currentColorName = colorSet[colorIndex % colorSet.length].name;

  const next = () => {
    if (mode === 'Gradient') setGradIndex((i) => (i + 1) % GRADIENTS.length);
    else setColorIndex((i) => (i + 1) % colorSet.length);
  };

  const prev = () => {
    if (mode === 'Gradient') setGradIndex((i) => (i - 1 + GRADIENTS.length) % GRADIENTS.length);
    else setColorIndex((i) => (i - 1 + colorSet.length) % colorSet.length);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') exit();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') prev();
  };

  let fillBackground = '#101418';
  if (mode === 'DeadPixel' || mode === 'Uniformity') {
    fillBackground = colorSet[colorIndex % colorSet.length].css;
  } else if (mode === 'Gradient') {
    fillBackground = GRADIENTS[gradIndex].css;
  } else if (mode === 'Backlight') {
    fillBackground = '#000000';
  } else if (mode === 'Sharpness' || mode === 'Contrast' || mode === 'Gamma') {
    fillBackground = '#7f7f7f';
  } else if (mode === 'ViewingAngle') {
    fillBackground = '#808080';
  }

  const blackSteps = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18];
  const whiteSteps = [236, 238, 240, 242, 244, 246, 248, 250, 252, 254];

  return (
    <div
      ref={stageRef}
      className="mon-stage"
      tabIndex={0}
      onKeyDown={onKeyDown}
    >
      <div className="mon-fill" style={{ background: fillBackground }}>
        {mode === 'Uniformity' && grid && (
          <div className="mon-grid">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} />
            ))}
          </div>
        )}

        {mode === 'Contrast' && (
          <div className="mon-contrast">
            <div className="mon-contrast-row">
              <span className="mon-clabel">Black detail (can you see each step?)</span>
              <div className="mon-steps">
                {blackSteps.map((v) => (
                  <div key={v} style={{ background: `rgb(${v},${v},${v})` }} title={String(v)} />
                ))}
              </div>
            </div>
            <div className="mon-contrast-row">
              <span className="mon-clabel">White detail</span>
              <div className="mon-steps">
                {whiteSteps.map((v) => (
                  <div key={v} style={{ background: `rgb(${v},${v},${v})` }} title={String(v)} />
                ))}
              </div>
            </div>
          </div>
        )}

        {mode === 'Sharpness' && (
          <div className="mon-sharp">
            <div
              className="mon-checker"
              style={{ backgroundSize: `${physPx * 2}px ${physPx * 2}px` }}
            />
            <div className="mon-sharp-text">
              <p style={{ fontSize: '28px' }}>Sharpness 28px — the quick brown fox</p>
              <p style={{ fontSize: '16px' }}>
                Sharpness 16px — the quick brown fox jumps over the lazy dog
              </p>
              <p style={{ fontSize: '11px' }}>
                Sharpness 11px — the quick brown fox jumps over the lazy dog 0123456789
              </p>
            </div>
          </div>
        )}

        {mode === 'ViewingAngle' && (
          <div className="mon-angle">
            <div className="mon-angle-bar" />
            <span className="va-corner tl">◤</span>
            <span className="va-corner tr">◥</span>
            <span className="va-corner bl">◣</span>
            <span className="va-corner br">◢</span>
          </div>
        )}

        {mode === 'Gamma' && (
          <div className="mon-gamma">
            <div className="gamma-cols">
              {GAMMA_VALUES.map((g) => (
                <div key={g} className="gamma-col">
                  <div
                    className="gamma-lines"
                    style={{
                      background: `repeating-linear-gradient(0deg, #000 0 ${physPx}px, #fff ${physPx}px ${physPx * 2}px)`,
                    }}
                  >
                    <div className="gamma-solid" style={{ background: gammaGray(g) }} />
                  </div>
                  <span className="gamma-num">{g.toFixed(1)}</span>
                </div>
              ))}
            </div>
            <p className="gamma-help">
              Step back from the screen. The panel whose centre square blends into the striped surround is your display gamma. Most content targets 2.2.
            </p>
          </div>
        )}

        {(mode === 'Ghosting' || mode === 'ResponseTime') && (
          <div className="mon-motion">
            {MOTION_ROWS.map((bg, idx) => (
              <div key={bg} className="motion-row" style={{ background: bg }}>
                <div
                  ref={(el) => {
                    motionRowRefs.current[idx] = el;
                  }}
                  className={`motion-box ${mode === 'ResponseTime' ? 'sharp' : ''}`}
                />
              </div>
            ))}
          </div>
        )}

        {mode === 'RefreshBars' && (
          <div className="mon-refresh" ref={refreshContainerRef}>
            <div className="refresh-bar" ref={refreshBarRef} />
          </div>
        )}
      </div>

      <div className="mon-bar">
        <span className="mon-name">{title}</span>
        {(mode === 'DeadPixel' || mode === 'Uniformity') && (
          <>
            <button type="button" className="mon-btn" onClick={prev}>
              ◀
            </button>
            <span className="mon-cur">{currentColorName}</span>
            <button type="button" className="mon-btn" onClick={next}>
              ▶
            </button>
            {mode === 'Uniformity' && (
              <button type="button" className="mon-btn" onClick={() => setGrid((g) => !g)}>
                {grid ? 'Hide grid' : 'Show grid'}
              </button>
            )}
          </>
        )}
        {mode === 'Gradient' && (
          <>
            <button type="button" className="mon-btn" onClick={prev}>
              ◀
            </button>
            <span className="mon-cur">{GRADIENTS[gradIndex].name}</span>
            <button type="button" className="mon-btn" onClick={next}>
              ▶
            </button>
          </>
        )}
        {(mode === 'Ghosting' || mode === 'ResponseTime' || mode === 'RefreshBars') && (
          <>
            <span className="mon-cur">{pxPerFrame} px/frame</span>
            <input
              type="range"
              aria-label="Animation speed in pixels per frame"
              min="2"
              max="40"
              step="1"
              value={pxPerFrame}
              onChange={(e) => setPxPerFrame(Math.max(2, Math.min(40, Number(e.target.value))))}
              className="mon-range"
            />
          </>
        )}
        <span className="mon-tip">Arrow keys cycle · Esc to exit</span>
        <button type="button" className="mon-btn mon-exit" onClick={exit}>
          ✕ Exit
        </button>
      </div>
    </div>
  );
}
