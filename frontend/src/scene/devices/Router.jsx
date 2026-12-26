import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { live } from '../director';
import { mats, palette } from '../materials';

const ANTENNAS = [-1.15, -0.4, 0.4, 1.15];
const PACKETS = 48;

export default function Router() {
  const leds = useRef([]);
  const packets = useRef();
  const flow = useRef(0.12);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(
    () => Array.from({ length: PACKETS }, (_, i) => ({ p: (i * 0.618) % 1, a: i * 2.4, r: 0.5 + ((i * 7) % 10) / 9 })),
    []
  );
  const ledMats = useMemo(
    () =>
      Array.from(
        { length: 5 },
        () => new THREE.MeshStandardMaterial({ color: '#2a1a10', toneMapped: false })
      ),
    []
  );

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const d = Math.min(dt, 0.05);
    const target = live.networkBusy ? 0.45 + 0.55 * live.throughput : 0.14;
    flow.current = THREE.MathUtils.damp(flow.current, target, 3, d);
    ledMats.forEach((m, i) => {
      const blink = Math.sin(t * (3 + i * 1.9) * (0.5 + flow.current * 3) + i * 2) > -0.2 ? 1 : 0.15;
      m.emissive.set(palette.glow);
      m.emissiveIntensity = 2.2 * blink;
    });
    seeds.forEach((s, i) => {
      s.p = (s.p + d * flow.current * 0.75) % 1;
      const spread = 0.35 + s.p * 1.25;
      tmp.position.set(Math.cos(s.a) * s.r * spread, 0.55 + s.p * 2.2, Math.sin(s.a) * s.r * spread * 0.7 - 0.4);
      tmp.scale.setScalar(Math.sin(s.p * Math.PI) * (0.45 + flow.current));
      tmp.rotation.set(s.p * 5, s.a, 0);
      tmp.updateMatrix();
      packets.current.setMatrixAt(i, tmp.matrix);
    });
    packets.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      <RoundedBox args={[3, 0.36, 1.7]} radius={0.13} smoothness={5} material={mats.shell} position={[0, 0.24, 0]} castShadow receiveShadow />
      <RoundedBox args={[2.5, 0.06, 1.2]} radius={0.028} smoothness={3} material={mats.body} position={[0, 0.41, -0.05]} />
      {Array.from({ length: 13 }, (_, i) => (
        <mesh key={i} material={mats.shellDark} position={[(i - 6) * 0.17, 0.445, -0.05]}>
          <boxGeometry args={[0.05, 0.03, 0.95]} />
        </mesh>
      ))}
      {ledMats.map((m, i) => (
        <mesh
          key={i}
          ref={(el) => {
            leds.current[i] = el;
          }}
          material={m}
          position={[-0.5 + i * 0.25, 0.25, 0.852]}
        >
          <boxGeometry args={[0.13, 0.035, 0.012]} />
        </mesh>
      ))}
      {ANTENNAS.map((x, i) => (
        <group key={x} position={[x, 0.34, -0.86]} rotation={[-0.1, 0, (i - 1.5) * -0.13]}>
          <mesh material={mats.metal} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.075, 0.075, 0.2, 20]} />
          </mesh>
          <RoundedBox args={[0.17, 1.6, 0.07]} radius={0.034} smoothness={3} material={mats.body} position={[0, 0.84, 0]} castShadow />
          <mesh material={mats.accent} position={[0, 1.655, 0]}>
            <boxGeometry args={[0.1, 0.025, 0.055]} />
          </mesh>
        </group>
      ))}
      <instancedMesh ref={packets} args={[undefined, mats.glow, PACKETS]} frustumCulled={false}>
        <boxGeometry args={[0.055, 0.055, 0.055]} />
      </instancedMesh>
    </group>
  );
}
