import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { live } from '../director';
import { mats } from '../materials';

const SEG_U = 40;
const SEG_V = 56;

/**
 * Lofts the top shell of the mouse. `side` cuts it into the palm rest and the
 * two main buttons so each button can hinge on its own.
 */
function shellGeometry(side) {
  const pos = [];
  const idx = [];
  const L = 2.1;
  const split = 0.46;
  const [v0, v1] = side === 'palm' ? [split, 1] : [0, split - 0.012];
  const [a0, a1] =
    side === 'left' ? [Math.PI * 0.512, Math.PI] : side === 'right' ? [0, Math.PI * 0.488] : [0, Math.PI];

  for (let j = 0; j <= SEG_V; j += 1) {
    const v = v0 + ((v1 - v0) * j) / SEG_V;
    const z = -L / 2 + v * L;
    // Rounded nose and tail, narrower waist, hump towards the palm.
    const cap = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * v - 1), 4.2)), 0.42);
    const w = 0.62 * cap * (1 - 0.09 * Math.exp(-Math.pow((v - 0.48) / 0.2, 2)));
    const h = (0.36 + 0.4 * Math.exp(-Math.pow((v - 0.62) / 0.34, 2))) * Math.pow(cap, 0.8);
    for (let i = 0; i <= SEG_U; i += 1) {
      const a = a0 + ((a1 - a0) * i) / SEG_U;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.72) * w;
      const y = Math.pow(Math.abs(s), 0.72) * h;
      pos.push(x, y, z);
    }
  }
  const row = SEG_U + 1;
  for (let j = 0; j < SEG_V; j += 1) {
    for (let i = 0; i < SEG_U; i += 1) {
      const a = j * row + i;
      idx.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export default function Mouse() {
  const left = useRef();
  const right = useRef();
  const wheel = useRef();
  const geo = useMemo(
    () => ({ palm: shellGeometry('palm'), left: shellGeometry('left'), right: shellGeometry('right') }),
    []
  );
  const shell = useMemo(() => {
    const m = mats.shell;
    m.side = THREE.DoubleSide;
    return m;
  }, []);

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const k = THREE.MathUtils.damp;
    left.current.rotation.x = k(left.current.rotation.x, live.buttons.left ? -0.085 : 0, 34, d);
    right.current.rotation.x = k(right.current.rotation.x, live.buttons.right ? -0.085 : 0, 34, d);
    wheel.current.rotation.x = k(wheel.current.rotation.x, live.wheel * 0.012, 12, d);
    wheel.current.position.y = k(wheel.current.position.y, live.buttons.middle ? 0.36 : 0.415, 30, d);
  });

  return (
    <group>
      <mesh geometry={geo.palm} material={shell} castShadow receiveShadow />
      <group position={[0, 0, -0.08]}>
        <group ref={left}>
          <mesh geometry={geo.left} material={shell} position={[0, 0, 0.08]} castShadow receiveShadow />
        </group>
        <group ref={right}>
          <mesh geometry={geo.right} material={shell} position={[0, 0, 0.08]} castShadow receiveShadow />
        </group>
      </group>
      {/* dark chassis visible through the seams */}
      <mesh material={mats.body} scale={[0.5, 0.4, 0.96]} position={[0, 0.02, 0]}>
        <sphereGeometry args={[1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh material={mats.rubber} position={[0, -0.015, 0]} scale={[0.5, 0.03, 0.97]}>
        <cylinderGeometry args={[1, 1, 1, 48]} />
      </mesh>
      <group ref={wheel} position={[0, 0.415, -0.56]}>
        <mesh material={mats.rubber} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.17, 0.17, 0.12, 32]} />
        </mesh>
        {Array.from({ length: 18 }, (_, i) => (
          <mesh
            key={i}
            material={mats.glow}
            position={[0, Math.sin((i / 18) * Math.PI * 2) * 0.17, Math.cos((i / 18) * Math.PI * 2) * 0.17]}
            rotation={[-(i / 18) * Math.PI * 2, 0, 0]}
          >
            <boxGeometry args={[0.1, 0.012, 0.016]} />
          </mesh>
        ))}
      </group>
      {[0.07, 0.37].map((z) => (
        <mesh key={z} material={mats.accent} position={[-0.535, 0.34, z]} rotation={[Math.PI / 2, 0, 0.35]} scale={[0.6, 1, 1]}>
          <capsuleGeometry args={[0.05, 0.17, 6, 16]} />
        </mesh>
      ))}
    </group>
  );
}
