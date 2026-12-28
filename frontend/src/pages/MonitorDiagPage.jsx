import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import SuiteShell from '../components/shared/SuiteShell';
import { useDiagnostics } from '../context/DiagnosticContext';
import { calculateRefreshRate, fromFrameDeltas } from '../engines/miscEngines';
import { measureFrameDeltas } from '../hardware/monitor';
import MonitorStage from '../components/monitor/MonitorStage';
import ColorGamutPanel from '../components/monitor/ColorGamutPanel';
import MultiMonitorPanel from '../components/monitor/MultiMonitorPanel';
import CapabilityBadge from '../components/shared/CapabilityBadge';
import MetricCard from '../components/shared/MetricCard';
import { live, setScenePaused } from '../scene/director';
import './MonitorDiagPage.css';

/** Which pattern the 3D monitor previews for each test. */
const SCREEN_PATTERN = {
  DeadPixel: 1,
  Uniformity: 2,
  Gradient: 3,
  Contrast: 4,
  Sharpness: 5,
  ViewingAngle: 3,
  Backlight: 6,
  Ghosting: 7,
  RefreshBars: 7,
  Gamma: 4,
  ResponseTime: 7,
  ColorGamut: 3,
  MultiMonitor: 2,
};

const TABS = [
  {
    id: 1,
    name: 'Dead Pixel',
    mode: 'DeadPixel',
    badge: { kind: 'visual', label: 'Visual inspection' },
    desc: 'Cycle solid colors fullscreen to visually find stuck (always-on) or dead (always-off) pixels.',
    tips: [
      'Use Black to find bright stuck pixels, White to find dark dead ones.',
      'Cycle R/G/B to catch single sub-pixel faults.',
      'Arrow keys or the buttons change color.',
    ],
  },
  {
    id: 2,
    name: 'Uniformity',
    mode: 'Uniformity',
    badge: { kind: 'visual', label: 'Visual inspection' },
    desc: 'Solid mid-tones reveal visible brightness or tint uniformity issues across the panel.',
    tips: [
      'Look for darker corners or edges, or tinted patches.',
      'The 3x3 grid helps compare zones.',
      'Best judged on 50% gray and white.',
    ],
  },
  {
    id: 3,
    name: 'Color & Gradients',
    mode: 'Gradient',
    badge: { kind: 'visual', label: 'Visual inspection' },
    desc: 'Smooth gradients expose visible colour banding and posterization.',
    tips: [
      'A good panel shows a smooth ramp with no visible steps.',
      'Check grayscale and each primary.',
      'Banding often means 6-bit + dithering or heavy compression.',
    ],
  },
  {
    id: 4,
    name: 'Visual Black/White Level Check',
    mode: 'Contrast',
    badge: {
      kind: 'visual',
      label: 'Visual only',
      title: 'Checks shadow/highlight clipping visually; cannot measure hardware contrast ratio.',
    },
    desc: 'Near-black and near-white steps visually test shadow and highlight detail (black & white crush). This does not measure a numeric hardware contrast ratio.',
    tips: [
      'You should distinguish every adjacent step.',
      'Lost dark steps = black crush; lost bright steps = white clipping.',
      'Adjust brightness/contrast until all steps are visible.',
    ],
  },
  {
    id: 5,
    name: 'Sharpness & Text',
    mode: 'Sharpness',
    badge: { kind: 'visual', label: 'Visual inspection' },
    desc: 'A 1-pixel checkerboard and text samples reveal softness or scaling artifacts.',
    tips: [
      'The checker should look crisp, not shimmering or gray.',
      'Text should be sharp at every size.',
      'Set the OS to 100% scale and native resolution.',
    ],
  },
  {
    id: 6,
    name: 'Viewing Angles',
    mode: 'ViewingAngle',
    badge: { kind: 'visual', label: 'Visual inspection' },
    desc: 'A uniform field + gradient to visually judge colour/brightness shift off-axis.',
    tips: [
      'Move your head side to side and up/down.',
      'TN panels shift noticeably; IPS/VA much less.',
      'Watch the corners for colour change.',
    ],
  },
  {
    id: 7,
    name: 'Backlight Bleed',
    mode: 'Backlight',
    badge: { kind: 'visual', label: 'Visual inspection' },
    desc: 'Pure black in a dark room reveals backlight bleed, clouding, and IPS glow.',
    tips: [
      'Dim the lights for an accurate visual check.',
      'Look for lighter glow at edges/corners.',
      'Some IPS glow is normal at an angle.',
    ],
  },
  {
    id: 8,
    name: 'Visual Motion/Ghosting Test',
    mode: 'Ghosting',
    badge: {
      kind: 'visual',
      label: 'Visual only',
      title: 'Eye-tracked motion blur/ghosting check; cannot measure pixel GtG milliseconds.',
    },
    desc: 'Moving blocks on light/dark rows help you visually inspect ghosting and motion blur. It does not output quantitative response-time milliseconds.',
    tips: [
      'Track a block with your eyes. Trails behind it are ghosting.',
      'Raise the speed to stress the panel.',
      'Compare overdrive settings in your monitor OSD.',
    ],
  },
  {
    id: 9,
    name: 'Refresh Rate',
    mode: 'RefreshBars',
    badge: {
      kind: 'exact',
      label: 'rAF Timing',
      title: 'Measured via requestAnimationFrame intervals; subject to browser/OS frame pacing caps.',
    },
    desc: 'Measure the actual refresh rate your browser renders at, with frame jitter and dropped frames.',
    tips: [
      "Pick your panel's rated rate, then measure.",
      'Measured should match within ~1 Hz when uncapped.',
      'Use the motion pattern to spot tearing or stutter.',
    ],
  },
  {
    id: 10,
    name: 'Gamma',
    mode: 'Gamma',
    badge: { kind: 'visual', label: 'Visual estimate' },
    desc: 'Match the 1-pixel line blocks to the solid patches to visually estimate your display gamma.',
    tips: [
      'Step back from the screen.',
      'The patch that blends with the lines beside it is close to your gamma.',
      'Most SDR content targets 2.2.',
    ],
  },
  {
    id: 11,
    name: 'Visual Pixel Transition Check',
    mode: 'ResponseTime',
    badge: {
      kind: 'visual',
      label: 'Visual only',
      title: 'Qualitative transition blur/overshoot check; cannot measure true GtG ms without a photodiode.',
    },
    desc: 'A fast, sharp-edged moving box highlights visual smearing and overdrive overshoot. Browsers cannot measure true GtG response time in milliseconds without a hardware photodiode.',
    tips: [
      'Dark or bright trails indicate slower pixel transitions.',
      'A faint inverted halo means aggressive overdrive overshoot.',
      'Compare overdrive settings in your monitor OSD.',
    ],
  },
  {
    id: 12,
    name: 'Color Gamut & HDR',
    mode: 'ColorGamut',
    badge: { kind: 'exact', label: 'Media Queries + Visual' },
    desc: 'Inspect browser-reported gamut and HDR support (sRGB, Display P3, Rec.2020, dynamic-range, bit depth) plus a visual P3 vs sRGB canvas comparison.',
    tips: [
      'Media queries reflect what the browser/OS reports for this display.',
      'Wide-gamut differences are only visible on P3/HDR-capable panels.',
      'Calibrated Delta-E and gamut % require a hardware colorimeter.',
    ],
  },
  {
    id: 13,
    name: 'Multi-Monitor',
    mode: 'MultiMonitor',
    badge: { kind: 'chromium', label: 'Window Mgmt API' },
    desc: 'View current display properties on any browser, or enumerate all connected monitors on Chromium-based browsers.',
    tips: [
      'Single-screen info (resolution, DPR, orientation, colorDepth) works everywhere.',
      'Multi-monitor enumeration uses window.getScreenDetails() and requires permission.',
      'Drag the browser window to another screen to re-check current display details.',
    ],
  },
];

export default function MonitorDiagPage() {
  const { setMonitorState } = useDiagnostics();
  const [active, setActive] = useState(1);
  const [stageMode, setStageMode] = useState(null);
  const [stageTitle, setStageTitle] = useState('');
  const [expectedHz, setExpectedHz] = useState(60);
  const [measuring, setMeasuring] = useState(false);
  const [stats, setStats] = useState(null);
  const measureAbortRef = useRef(null);

  const tab = TABS.find((t) => t.id === active) || TABS[0];

  const cancelMeasure = useCallback(() => {
    if (measureAbortRef.current) {
      measureAbortRef.current.abort();
      measureAbortRef.current = null;
    }
    setMeasuring(false);
  }, []);

  useEffect(() => {
    return () => {
      if (measureAbortRef.current) {
        measureAbortRef.current.abort();
        measureAbortRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (active !== 9) {
      cancelMeasure();
    }
  }, [active, cancelMeasure]);

  useEffect(() => {
    live.screenPattern = SCREEN_PATTERN[tab.mode] || 0;
    return () => {
      live.screenPattern = 0;
    };
  }, [tab.mode]);

  // Nothing else may draw while frames are being timed or a pattern is open.
  useEffect(() => {
    setScenePaused('monitor', measuring || Boolean(stageMode));
    return () => setScenePaused('monitor', false);
  }, [measuring, stageMode]);

  const launch = (mode) => {
    const found = TABS.find((t) => t.mode === mode);
    setStageMode(mode);
    setStageTitle(found ? found.name : mode);
    setMonitorState({ testMode: mode, isFullscreen: true });
  };

  const closeStage = () => {
    setStageMode(null);
    setMonitorState({ isFullscreen: false });
  };

  const handleColorCaps = useCallback(
    (caps) => {
      setMonitorState({ colorCapabilities: caps });
    },
    [setMonitorState]
  );

  const handleScreens = useCallback(
    (screenInfo) => {
      setMonitorState({ screens: screenInfo });
    },
    [setMonitorState]
  );

  const measureRefresh = async () => {
    cancelMeasure();
    const controller = new AbortController();
    measureAbortRef.current = controller;
    setMeasuring(true);
    try {
      const deltas = await measureFrameDeltas(2500, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!deltas || deltas.length === 0) {
        setStats(null);
        return;
      }
      const hz = fromFrameDeltas(deltas);
      const instRates = deltas.filter((d) => d > 0).map((d) => 1000 / d);
      const minHz = instRates.length ? Math.min(...instRates) : hz;
      const maxHz = instRates.length ? Math.max(...instRates) : hz;
      const avgDelta = deltas.reduce((a, b) => a + b, 0) / deltas.length;
      const jitterMs = Math.sqrt(
        deltas.reduce((s, d) => s + (d - avgDelta) * (d - avgDelta), 0) / deltas.length
      );
      const expectedDelta = 1000 / expectedHz;
      const dropped = deltas.filter((d) => d > expectedDelta * 1.5).length;

      const s = { hz, minHz, maxHz, jitterMs, dropped, frames: deltas.length };
      setStats(s);
      setMonitorState({ refreshRate: calculateRefreshRate(hz, expectedHz) });
    } catch {
      if (!controller.signal.aborted) {
        setStats(null);
      }
    } finally {
      if (measureAbortRef.current === controller) {
        measureAbortRef.current = null;
        setMeasuring(false);
      }
    }
  };

  const compliance = (measured) => {
    if (measured <= 0) return '-';
    const ratio = measured / expectedHz;
    if (ratio >= 0.97) return 'Compliant';
    if (ratio >= 0.85) return 'Slightly low';
    return 'Below rated';
  };

  return (
    <>
      <SuiteShell
        title="Monitor"
        lede="Fullscreen visual patterns, colour gamut & HDR checks, multi-monitor info, and live refresh-rate timing. Press Esc to leave a pattern."
        label="Monitor diagnostic tests"
        tests={TABS}
        active={active}
        onSelect={setActive}
      >
        <div className="card">
          <div className="panel-head">
            <h3>{tab.name}</h3>
            {tab.badge && (
              <CapabilityBadge
                kind={tab.badge.kind}
                label={tab.badge.label}
                title={tab.badge.title}
              />
            )}
          </div>
          <p className="muted">{tab.desc}</p>
          <ul className="mon-tips">
            {tab.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>

          {active === 9 ? (
            <>
              <div className="test-toolbar" style={{ margin: '1rem 0' }}>
                <label htmlFor="mon-expected-hz" style={{ margin: 0 }}>
                  Expected
                </label>
                <select
                  id="mon-expected-hz"
                  className="select"
                  style={{ width: 'auto' }}
                  value={expectedHz}
                  onChange={(e) => setExpectedHz(Number(e.target.value))}
                >
                  <option value={60}>60 Hz</option>
                  <option value={75}>75 Hz</option>
                  <option value={90}>90 Hz</option>
                  <option value={120}>120 Hz</option>
                  <option value={144}>144 Hz</option>
                  <option value={165}>165 Hz</option>
                  <option value={240}>240 Hz</option>
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={measuring}
                  onClick={measureRefresh}
                >
                  {measuring ? 'Measuring…' : 'Measure refresh rate'}
                </button>
              </div>
              <div className="mon-cap-notice">
                <CapabilityBadge
                  kind="heuristic"
                  label="Mobile / Safari Cap"
                  title="Safari on iOS/macOS and Low Power Mode cap requestAnimationFrame at 60 Hz even on 120 Hz ProMotion panels."
                />
                <span className="muted">
                  On mobile ProMotion displays, Safari and battery-saver modes commonly cap web rendering at 60 Hz even when the hardware panel supports 90–120 Hz.
                </span>
              </div>
              {stats && stats.frames > 0 && (
                <div className="result-grid">
                  <MetricCard label="Measured" value={stats.hz.toFixed(1)} unit="Hz" />
                  <MetricCard
                    label="Range"
                    value={`${stats.minHz.toFixed(0)}-${stats.maxHz.toFixed(0)}`}
                    unit="Hz"
                  />
                  <MetricCard label="Frame jitter" value={stats.jitterMs.toFixed(1)} unit="ms" />
                  <MetricCard
                    label="Dropped"
                    value={String(stats.dropped)}
                    sub={`of ${stats.frames} frames`}
                  />
                  <MetricCard label="Compliance" value={compliance(stats.hz)} />
                </div>
              )}
              <button
                type="button"
                className="btn"
                style={{ marginTop: '1rem' }}
                onClick={() => launch('RefreshBars')}
              >
                Launch motion smoothness pattern
              </button>
            </>
          ) : active === 12 ? (
            <ColorGamutPanel onDetected={handleColorCaps} />
          ) : active === 13 ? (
            <MultiMonitorPanel onDetected={handleScreens} />
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ marginTop: '.5rem' }}
              onClick={() => launch(tab.mode)}
            >
              Launch fullscreen test
            </button>
          )}
        </div>
      </SuiteShell>

      {stageMode &&
        createPortal(
          <MonitorStage mode={stageMode} title={stageTitle} onExit={closeStage} />,
          document.body
        )}
    </>
  );
}
