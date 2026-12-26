import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { director, live } from '../director';
import Cpu from './Cpu';
import Gpu from './Gpu';

/** Swaps the graphics card for the processor with a spin when tests change. */
export default function Compute() {
  const gpu = useRef();
  const cpu = useRef();
  const mix = useRef(0);

  useFrame((_, dt) => {
    const target = live.computePart === 'cpu' ? 1 : 0;
    mix.current = director.reducedMotion
      ? target
      : THREE.MathUtils.damp(mix.current, target, 5, Math.min(dt, 0.05));
    const m = mix.current;
    const g = Math.max(0.001, 1 - m * 2);
    const c = Math.max(0.001, m * 2 - 1);
    gpu.current.visible = g > 0.01;
    cpu.current.visible = c > 0.01;
    gpu.current.scale.setScalar(g);
    cpu.current.scale.setScalar(c);
    gpu.current.rotation.y = m * 3;
    cpu.current.rotation.y = (m - 1) * 3;
  });

  // Both scale about the visual centre of the device.
  return (
    <group position={[0, 0.88, 0]}>
      <group ref={gpu}>
        <group position={[0, -0.88, 0]}>
          <Gpu />
        </group>
      </group>
      <group ref={cpu} visible={false}>
        <Cpu />
      </group>
    </group>
  );
}
