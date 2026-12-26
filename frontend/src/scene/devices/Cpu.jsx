import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { director } from '../director';
import { mats, palette } from '../materials';

const SIZE = 2.1;
const PINS = 15;

/** Laser-etched marking on the heat spreader. */
function etching(threads) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2c1e18';
  ctx.font = '600 72px Onest, system-ui, sans-serif';
  ctx.fillText('BenchRig', 58, 170);
  ctx.font = '500 34px Onest, system-ui, sans-serif';
  ctx.fillText(`${threads} threads`, 60, 226);
  ctx.beginPath();
  ctx.arc(420, 420, 24, 0, Math.PI * 2);
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Processor in exploded view: heat spreader, die and substrate with contacts.
 * The die has one tile per thread the browser reports for this machine.
 */
export default function Cpu() {
  const lid = useRef();
  const base = useRef();
  const pins = useRef();
  const threads = Math.min(64, navigator.hardwareConcurrency || 8);

  const { tiles, tileSize, tileMats } = useMemo(() => {
    const cols = Math.ceil(Math.sqrt(threads));
    const rows = Math.ceil(threads / cols);
    const span = 0.86;
    return {
      tileSize: [(span / cols) * 0.84, (span / rows) * 0.84],
      tiles: Array.from({ length: threads }, (_, i) => [
        ((i % cols) + 0.5) * (span / cols) - span / 2,
        (Math.floor(i / cols) + 0.5) * (span / rows) - span / 2,
      ]),
      tileMats: Array.from(
        { length: threads },
        () => new THREE.MeshStandardMaterial({ color: '#2a1a10', toneMapped: false })
      ),
    };
  }, [threads]);
  const mark = useMemo(
    () => new THREE.MeshBasicMaterial({ map: etching(threads), transparent: true, opacity: 0.85, depthWrite: false }),
    [threads]
  );

  useEffect(() => {
    const o = new THREE.Object3D();
    for (let i = 0; i < PINS * PINS; i += 1) {
      const step = (SIZE - 0.24) / (PINS - 1);
      o.position.set((i % PINS) * step - (SIZE - 0.24) / 2, 0, Math.floor(i / PINS) * step - (SIZE - 0.24) / 2);
      o.updateMatrix();
      pins.current.setMatrixAt(i, o.matrix);
    }
    pins.current.instanceMatrix.needsUpdate = true;
  }, []);

  useFrame(({ clock }) => {
    const t = director.reducedMotion ? 0 : clock.elapsedTime;
    const gap = 0.66 + Math.sin(t * 0.9) * 0.1;
    lid.current.position.y = gap;
    base.current.position.y = -gap * 0.45;
    tileMats.forEach((m, i) => {
      m.emissive.set(palette.glow);
      m.emissiveIntensity = 0.7 + 1.5 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.3 + i * 2.4), 3);
    });
  });

  return (
    <group rotation={[0.72, 0.98, -0.12]} scale={1.28}>
      <group ref={lid}>
        <RoundedBox args={[1.72, 0.07, 1.72]} radius={0.034} smoothness={3} material={mats.lid} castShadow receiveShadow />
        <RoundedBox args={[1.42, 0.15, 1.42]} radius={0.05} smoothness={4} material={mats.lid} position={[0, 0.075, 0]} castShadow receiveShadow />
        <mesh material={mark} position={[0, 0.152, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.36, 1.36]} />
        </mesh>
      </group>

      <group ref={base}>
        <RoundedBox args={[SIZE, 0.09, SIZE]} radius={0.03} smoothness={3} material={mats.body} castShadow receiveShadow />
        <mesh material={mats.metal} position={[0, 0.07, 0]} castShadow>
          <boxGeometry args={[1, 0.06, 1]} />
        </mesh>
        {tiles.map(([x, z], i) => (
          <mesh key={i} material={tileMats[i]} position={[x, 0.104, z]}>
            <boxGeometry args={[tileSize[0], 0.012, tileSize[1]]} />
          </mesh>
        ))}
        {[-1, 1].flatMap((s) =>
          Array.from({ length: 9 }, (_, i) => (
            <group key={`${s}${i}`}>
              <mesh material={mats.gold} position={[(i - 4) * 0.19, 0.06, s * 0.86]}>
                <boxGeometry args={[0.09, 0.04, 0.12]} />
              </mesh>
              <mesh material={mats.gold} position={[s * 0.86, 0.06, (i - 4) * 0.19]}>
                <boxGeometry args={[0.12, 0.04, 0.09]} />
              </mesh>
            </group>
          ))
        )}
        <instancedMesh ref={pins} args={[undefined, mats.gold, PINS * PINS]} position={[0, -0.09, 0]}>
          <cylinderGeometry args={[0.022, 0.016, 0.12, 8]} />
        </instancedMesh>
      </group>
    </group>
  );
}
