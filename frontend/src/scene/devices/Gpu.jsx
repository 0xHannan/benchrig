import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { director } from '../director';
import { mats } from '../materials';

const FANS = [-1.42, 0, 1.42];
const BLADES = 11;

function bladeGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0.15, -0.05);
  s.bezierCurveTo(0.3, -0.13, 0.5, -0.12, 0.585, 0.03);
  s.lineTo(0.565, 0.2);
  s.bezierCurveTo(0.45, 0.07, 0.3, 0.05, 0.15, 0.07);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false, curveSegments: 10 });
  g.rotateX(0.42);
  return g;
}

/** Graphics card, modelled lying back with its fans towards +z. */
export default function Gpu() {
  const fans = useRef([]);
  const speed = useRef(3);
  const blade = useMemo(bladeGeometry, []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    speed.current = THREE.MathUtils.damp(speed.current, director.focus === 'compute' ? 13 : 4, 1.4, d);
    fans.current.forEach((f, i) => {
      if (f) f.rotation.z -= d * speed.current * (i === 1 ? -1 : 1);
    });
  });

  return (
    <group position={[0, 0.88, 0]}>
      <RoundedBox args={[4.6, 1.62, 0.34]} radius={0.12} smoothness={5} material={mats.shell} position={[0, 0, 0.06]} castShadow receiveShadow />
      {Array.from({ length: 44 }, (_, i) => (
        <mesh key={i} material={mats.metal} position={[(i - 21.5) * 0.1, 0, -0.22]}>
          <boxGeometry args={[0.022, 1.46, 0.28]} />
        </mesh>
      ))}
      <RoundedBox args={[4.7, 1.58, 0.05]} radius={0.024} smoothness={2} material={mats.body} position={[0, 0, -0.4]} castShadow />
      {FANS.map((x, i) => (
        <group key={x} position={[x, 0, 0.235]}>
          <mesh material={mats.body}>
            <circleGeometry args={[0.665, 56]} />
          </mesh>
          <mesh material={mats.metal}>
            <torusGeometry args={[0.665, 0.022, 12, 72]} />
          </mesh>
          <group
            position={[0, 0, 0.035]}
            ref={(el) => {
              fans.current[i] = el;
            }}
          >
            {Array.from({ length: BLADES }, (_, b) => (
              <mesh key={b} geometry={blade} material={mats.shellDark} rotation={[0, 0, (b / BLADES) * Math.PI * 2]} />
            ))}
            <mesh material={mats.metal} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]}>
              <cylinderGeometry args={[0.17, 0.19, 0.08, 36]} />
            </mesh>
            <mesh material={mats.accent} position={[0, 0, 0.073]}>
              <circleGeometry args={[0.085, 28]} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh material={mats.glow} position={[0, 0.812, 0.06]}>
        <boxGeometry args={[3.4, 0.014, 0.05]} />
      </mesh>
      <mesh material={mats.metal} position={[-2.4, -0.05, -0.12]} castShadow>
        <boxGeometry args={[0.04, 1.8, 0.62]} />
      </mesh>
      <mesh material={mats.accent} position={[-0.6, -0.84, -0.36]}>
        <boxGeometry args={[1.9, 0.12, 0.03]} />
      </mesh>
    </group>
  );
}
