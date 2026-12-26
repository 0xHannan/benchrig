import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { KEYBOARD_LAYOUTS } from '../engines/keyboardLayout';
import { useTheme } from '../hooks/useTheme';
import { director } from './director';
import { applyPalette } from './materials';
import Studio from './Studio';
import Keyboard from './devices/Keyboard';

const FOV = 24;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

function Board({ size: board, input }) {
  const group = useRef();
  const dist = useRef(0);
  const { width, height } = KEYBOARD_LAYOUTS[board];

  // Swing into place whenever the board changes size.
  useEffect(() => {
    if (!director.reducedMotion) group.current.rotation.set(0.45, -0.55, 0);
  }, [board]);

  useFrame(({ camera, size }, delta) => {
    const dt = Math.min(delta, 0.05);
    const { damp } = THREE.MathUtils;
    const still = director.reducedMotion;
    const g = group.current;
    // Tilted enough to read as an object, flat enough to read every legend.
    g.rotation.x = damp(g.rotation.x, 1.1 + (still ? 0 : director.pointer.y * 0.09), still ? 60 : 4, dt);
    g.rotation.y = damp(g.rotation.y, still ? 0 : director.pointer.x * 0.13, 4, dt);

    const aspect = size.width / size.height;
    const fitW = (width * 0.3 + 0.75) / (2 * TAN * aspect);
    const fitH = (height * 0.3 + 0.75) / (2 * TAN);
    const target = Math.max(fitW, fitH) + height * 0.08;
    dist.current = dist.current && !still ? damp(dist.current, target, 5, dt) : target;
    camera.position.set(0, 0, dist.current);
    camera.lookAt(0, 0, 0);
  });

  return (
    <group ref={group}>
      <Keyboard key={board} size={board} input={input} />
    </group>
  );
}

export default function KeyboardCanvas({ size, down, tested }) {
  const { theme } = useTheme();
  const input = useRef({ down, tested });

  useEffect(() => {
    input.current = { down, tested };
  }, [down, tested]);

  useEffect(() => {
    applyPalette(theme);
  }, [theme]);

  return (
    <Canvas shadows="percentage" dpr={[1, 2]} camera={{ fov: FOV, near: 0.5, far: 60 }}>
      <Studio theme={theme} />
      <directionalLight
        position={[-3, 5, 7]}
        intensity={theme === 'dark' ? 1.7 : 1.9}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-normalBias={0.02}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
      />
      <Board size={size} input={input} />
    </Canvas>
  );
}
