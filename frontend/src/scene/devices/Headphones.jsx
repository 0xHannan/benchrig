import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live } from '../director';
import { mats, palette } from '../materials';

const RINGS = 4;

export default function Headphones() {
  const rings = useRef([]);
  const level = useRef(0);
  const { band, pad, ringMats } = useMemo(() => {
    const arc = (r, drop, from, to) =>
      new THREE.CatmullRomCurve3(
        Array.from({ length: 25 }, (_, i) => {
          const a = from + ((to - from) * i) / 24;
          return new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 1.12 - drop, 0);
        })
      );
    return {
      band: new THREE.TubeGeometry(arc(1.12, 0, -0.12, Math.PI + 0.12), 72, 0.055, 14),
      pad: new THREE.TubeGeometry(arc(1.0, 0.0, 0.62, Math.PI - 0.62), 48, 0.12, 16),
      ringMats: Array.from(
        { length: RINGS },
        () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })
      ),
    };
  }, []);

  useFrame(({ clock }, dt) => {
    level.current = THREE.MathUtils.damp(level.current, live.audioLevel, 9, Math.min(dt, 0.05));
    const t = clock.elapsedTime;
    ringMats.forEach((m, i) => {
      const p = (t * 0.7 + i / RINGS) % 1;
      m.color.set(palette.glow);
      m.opacity = (1 - p) * level.current * 0.9;
      [0, 1].forEach((s) => {
        const mesh = rings.current[i * 2 + s];
        if (!mesh) return;
        mesh.position.x = 0.22 + p * 1.1;
        mesh.scale.setScalar(0.45 + p * 0.75);
        mesh.visible = m.opacity > 0.01;
      });
    });
  });

  return (
    <group position={[0, 1.02, 0]}>
      <mesh geometry={band} material={mats.metal} castShadow />
      <mesh geometry={pad} material={mats.rubber} castShadow />
      {[-1, 1].map((side, s) => (
        <group key={side} position={[side * 1.1, -0.42, 0]} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
          <mesh material={mats.metal} position={[0.02, 0.3, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.56, 16]} />
          </mesh>
          <group rotation={[0, 0, -Math.PI / 2]} scale={[1.16, 1, 0.94]}>
            <mesh material={mats.shell} castShadow receiveShadow>
              <cylinderGeometry args={[0.47, 0.55, 0.26, 56]} />
            </mesh>
            <mesh material={mats.body} position={[0, 0.135, 0]}>
              <cylinderGeometry args={[0.38, 0.4, 0.02, 48]} />
            </mesh>
            <mesh material={mats.accent} position={[0, 0.145, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.31, 0.02, 12, 56]} />
            </mesh>
            <mesh material={mats.metal} position={[0, 0.15, 0]}>
              <cylinderGeometry args={[0.13, 0.13, 0.03, 32]} />
            </mesh>
            <mesh material={mats.rubber} position={[0, -0.2, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <torusGeometry args={[0.38, 0.14, 18, 56]} />
            </mesh>
          </group>
          {ringMats.map((m, i) => (
            <mesh
              key={i}
              ref={(el) => {
                rings.current[i * 2 + s] = el;
              }}
              material={m}
              rotation={[0, Math.PI / 2, 0]}
            >
              <torusGeometry args={[0.8, 0.012, 8, 72]} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
