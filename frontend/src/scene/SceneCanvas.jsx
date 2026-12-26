import { useEffect, useState, useSyncExternalStore } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import World from './World';
import { FOV } from './shots';
import { isScenePaused, subscribeScene } from './director';

/** Low, steady frame rate used while a speed test is measuring throughput. */
function Throttle() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const id = setInterval(() => invalidate(), 50);
    return () => clearInterval(id);
  }, [invalidate]);
  return null;
}

export default function SceneCanvas({ theme, throttled, onReady }) {
  const paused = useSyncExternalStore(subscribeScene, isScenePaused);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.75));

  return (
    <Canvas
      shadows="percentage"
      dpr={dpr}
      frameloop={paused ? 'never' : throttled ? 'demand' : 'always'}
      camera={{ fov: FOV, near: 0.5, far: 80, position: [0, 0, 26] }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={() => requestAnimationFrame(onReady)}
    >
      {!paused && !throttled ? (
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.8, d * 0.8))} flipflops={2} />
      ) : null}
      {throttled ? <Throttle /> : null}
      <World theme={theme} />
    </Canvas>
  );
}
