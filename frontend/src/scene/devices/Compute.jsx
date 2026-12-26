import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { director, live } from '../director';
import Cpu from './Cpu';
import Gpu from './Gpu';
import Ram from './Ram';

const PARTS = ['gpu', 'cpu', 'ram'];

/** Shows one part at a time, spinning the old one out and the new one in. */
export default function Compute() {
  const groups = useRef({});
  const shown = useRef('gpu');
  const amount = useRef(1);

  useFrame((_, dt) => {
    const wanted = live.computePart;
    const leaving = shown.current !== wanted;
    if (director.reducedMotion) {
      shown.current = wanted;
      amount.current = 1;
    } else {
      amount.current = THREE.MathUtils.damp(amount.current, leaving ? 0 : 1, leaving ? 13 : 6, Math.min(dt, 0.05));
      if (leaving && amount.current < 0.03) shown.current = wanted;
    }
    PARTS.forEach((part) => {
      const group = groups.current[part];
      group.visible = part === shown.current;
      group.scale.setScalar(Math.max(0.001, amount.current));
      group.rotation.y = (1 - amount.current) * (leaving ? 1.6 : -1.6);
    });
  });

  const keep = (part) => (el) => {
    groups.current[part] = el;
  };

  // Everything scales about the visual centre of the device.
  return (
    <group position={[0, 0.88, 0]}>
      <group ref={keep('gpu')}>
        <group position={[0, -0.88, 0]}>
          <Gpu />
        </group>
      </group>
      <group ref={keep('cpu')} visible={false}>
        <Cpu />
      </group>
      <group ref={keep('ram')} visible={false}>
        <Ram />
      </group>
    </group>
  );
}
