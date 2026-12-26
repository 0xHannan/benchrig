import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { director } from '../director';
import { mats, palette } from '../materials';

const W = 3.7;
const CHIPS = 8;
const PINS = 46;
const NOTCH = 25;
const chipX = (i) => (i - (CHIPS - 1) / 2) * 0.42;

/** Gold edge contacts, split by the key notch. */
function Contacts() {
  const ref = useRef();
  useEffect(() => {
    const o = new THREE.Object3D();
    const step = (W - 0.3) / (PINS - 1);
    for (let i = 0; i < PINS; i += 1) {
      o.position.x = i * step - (W - 0.3) / 2;
      o.scale.setScalar(i === NOTCH || i === NOTCH + 1 ? 0 : 1);
      o.updateMatrix();
      ref.current.setMatrixAt(i, o.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  }, []);
  return (
    <instancedMesh ref={ref} args={[undefined, mats.gold, PINS]} position={[0, -0.56, 0]} frustumCulled={false}>
      <boxGeometry args={[0.048, 0.15, 0.078]} />
    </instancedMesh>
  );
}

function Spreader() {
  return (
    <>
      <RoundedBox args={[W, 1.02, 0.07]} radius={0.033} smoothness={3} material={mats.shell} castShadow receiveShadow />
      {[-1.42, -1.2, -0.98, 0.98, 1.2, 1.42].map((x) => (
        <mesh key={x} material={mats.shellDark} position={[x, 0, 0.034]} rotation={[0, 0, -0.32]}>
          <boxGeometry args={[0.07, 0.66, 0.02]} />
        </mesh>
      ))}
      <RoundedBox args={[1.3, 0.34, 0.03]} radius={0.014} smoothness={2} material={mats.metal} position={[0, 0, 0.042]} />
    </>
  );
}

const glowing = () => new THREE.MeshStandardMaterial({ color: '#2a1a10', toneMapped: false });

/**
 * Memory module in exploded view. The heat spreader hovers above the chips,
 * which light in sequence as if a block were being written and read back.
 */
export default function Ram() {
  const cover = useRef();
  const board = useRef();
  const chips = useMemo(() => Array.from({ length: CHIPS }, glowing), []);
  const bars = useMemo(() => Array.from({ length: CHIPS }, glowing), []);

  useFrame(({ clock }) => {
    const still = director.reducedMotion;
    const t = still ? 0 : clock.elapsedTime;
    const lift = Math.sin(t * 0.9);
    cover.current.position.set(0, 0.6 + lift * 0.09, 0.3 + lift * 0.05);
    cover.current.rotation.x = -0.16 - lift * 0.05;
    board.current.position.y = -0.48 - lift * 0.05;

    // The sweep runs forwards, then back.
    const head = still ? 3 : (0.5 - 0.5 * Math.cos(t * 1.8)) * (CHIPS - 1);
    for (let i = 0; i < CHIPS; i += 1) {
      const lit = Math.exp(-((i - head) ** 2) * 0.6);
      chips[i].emissive.set(palette.glow);
      chips[i].emissiveIntensity = 0.1 + lit * 0.9;
      bars[i].emissive.set(palette.glow);
      bars[i].emissiveIntensity = 0.3 + lit * 0.7;
    }
  });

  return (
    <group position={[0, -0.08, 0]} rotation={[0.2, 0.42, 0.02]} scale={0.96}>
      <group ref={board}>
        <RoundedBox args={[W, 1.24, 0.06]} radius={0.02} smoothness={2} material={mats.body} castShadow receiveShadow />
        <Contacts />
        {chips.map((m, i) => (
          <group key={i} position={[chipX(i), 0.02, 0.055]}>
            <mesh material={mats.shellDark} castShadow>
              <boxGeometry args={[0.33, 0.6, 0.06]} />
            </mesh>
            <mesh material={m} position={[0, 0, 0.032]}>
              <boxGeometry args={[0.2, 0.42, 0.006]} />
            </mesh>
          </group>
        ))}
      </group>
      <group ref={cover}>
        <Spreader />
        {bars.map((m, i) => (
          <mesh key={i} material={m} position={[(i - (CHIPS - 1) / 2) * 0.45, 0.555, 0]}>
            <boxGeometry args={[0.45, 0.09, 0.09]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
