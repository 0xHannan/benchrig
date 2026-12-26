import { Component, Suspense, lazy, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useDiagnostics } from '../context/DiagnosticContext';
import { director, live, setScenePaused, shotForPath } from './director';
import './scene.css';

const SceneCanvas = lazy(() => import('./SceneCanvas'));

const BUTTONS = ['left', 'middle', 'right'];

function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}

/** The scene is decoration: if WebGL fails, the app carries on without it. */
class SceneBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function useHardwareInput() {
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      director.reducedMotion = motion.matches;
    };
    syncMotion();

    const onMove = (e) => {
      director.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      director.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const onButton = (e) => {
      live.buttons.left = Boolean(e.buttons & 1);
      live.buttons.right = Boolean(e.buttons & 2);
      live.buttons.middle = Boolean(e.buttons & 4);
      if (e.type === 'pointerdown' && BUTTONS[e.button]) live.buttons[BUTTONS[e.button]] = true;
    };
    const onWheel = (e) => {
      live.wheel += e.deltaY;
    };
    const onKeyDown = (e) => live.keys.add(e.code);
    const onKeyUp = (e) => {
      live.keys.delete(e.code);
      // macOS never sends keyup for keys released while Command is held.
      if (e.code.startsWith('Meta')) live.keys.clear();
    };
    const release = () => {
      live.keys.clear();
      live.buttons.left = live.buttons.right = live.buttons.middle = false;
    };

    const passive = { passive: true, capture: true };
    motion.addEventListener('change', syncMotion);
    window.addEventListener('pointermove', onMove, passive);
    window.addEventListener('pointerdown', onButton, passive);
    window.addEventListener('pointerup', onButton, passive);
    window.addEventListener('pointercancel', release, passive);
    window.addEventListener('wheel', onWheel, passive);
    window.addEventListener('keydown', onKeyDown, passive);
    window.addEventListener('keyup', onKeyUp, passive);
    window.addEventListener('blur', release);
    return () => {
      motion.removeEventListener('change', syncMotion);
      window.removeEventListener('pointermove', onMove, passive);
      window.removeEventListener('pointerdown', onButton, passive);
      window.removeEventListener('pointerup', onButton, passive);
      window.removeEventListener('pointercancel', release, passive);
      window.removeEventListener('wheel', onWheel, passive);
      window.removeEventListener('keydown', onKeyDown, passive);
      window.removeEventListener('keyup', onKeyUp, passive);
      window.removeEventListener('blur', release);
    };
  }, []);
}

export default function SceneLayer({ theme }) {
  const { pathname } = useLocation();
  const { network, audio, compute } = useDiagnostics();
  const [ready, setReady] = useState(false);
  const [supported] = useState(hasWebGL);
  const isHome = pathname === '/';
  // A single forum thread is for reading, so it gets a plain backdrop.
  const isHidden = shotForPath(pathname).mode === 'hidden';

  useHardwareInput();

  useEffect(() => {
    Object.assign(director, shotForPath(pathname));
  }, [pathname]);

  useEffect(() => {
    live.networkBusy = network.isRunning;
    live.throughput = Math.min(1, Math.log10(1 + (network.liveMbps || 0)) / 3);
  }, [network.isRunning, network.liveMbps]);

  useEffect(() => {
    const mic = audio.micState?.isCapturing ? Math.max(0, (audio.micLevelDb + 60) / 60) : 0;
    live.audioLevel = Math.max(audio.isPlaying ? 0.9 : 0, mic);
  }, [audio.isPlaying, audio.micState, audio.micLevelDb]);

  // Benchmarks get the whole machine to themselves.
  useEffect(() => setScenePaused('benchmark', compute.isRunning), [compute.isRunning]);

  useEffect(() => setScenePaused('hidden', isHidden), [isHidden]);

  // Outside the home journey the scene sits in the page header; stop drawing
  // once it has been scrolled away.
  useEffect(() => {
    if (isHome) {
      setScenePaused('offscreen', false);
      return undefined;
    }
    const onScroll = () => setScenePaused('offscreen', window.scrollY > window.innerHeight * 0.72);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isHome, pathname]);

  if (!supported) return null;

  return (
    <div className={`scene-layer ${isHome ? 'is-fixed' : 'is-header'} ${ready && !isHidden ? 'is-ready' : ''}`} aria-hidden="true">
      <SceneBoundary>
        <Suspense fallback={null}>
          <SceneCanvas theme={theme} throttled={network.isRunning} onReady={() => setReady(true)} />
        </Suspense>
      </SceneBoundary>
    </div>
  );
}
