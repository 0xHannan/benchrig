import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import { DEVICES, director } from './director';
import { PALETTES, applyPalette } from './materials';
import { SPEC, buildShots } from './shots';
import Mouse from './devices/Mouse';
import Keyboard from './devices/Keyboard';
import Monitor from './devices/Monitor';
import Headphones from './devices/Headphones';
import Router from './devices/Router';
import Gpu from './devices/Gpu';

const MODELS = {
  network: Router,
  mouse: Mouse,
  keyboard: Keyboard,
  audio: Headphones,
  monitor: Monitor,
  compute: Gpu,
};

const { damp, lerp, smoothstep, clamp } = THREE.MathUtils;

function radialAlpha() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, '#fff');
  g.addColorStop(0.45, '#bbb');
  g.addColorStop(1, '#000');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/** Picks the two shots to blend for the current page and scroll position. */
function currentShots(shots) {
  if (director.mode === 'journey') {
    const p = clamp(director.progress, 0, shots.journey.length - 1);
    const i = Math.min(Math.floor(p), shots.journey.length - 2);
    return [shots.journey[i], shots.journey[i + 1], smoothstep(p - i, 0.18, 0.82)];
  }
  const s = director.mode === 'focus' ? shots.focus[director.focus] : shots[director.mode] || shots.cluster;
  return [s, s, 0];
}

export default function World({ theme }) {
  const { camera, size, scene } = useThree();
  const shots = useMemo(() => buildShots(size), [size]);
  const groups = useRef({});
  const floor = useRef();
  const key = useRef();
  const alpha = useMemo(radialAlpha, []);

  const state = useMemo(
    () => ({
      target: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 0.3, 1),
      dist: 26,
      sx: 0.2,
      sy: 0,
      assemble: 0,
      px: 0,
      py: 0,
      age: 0,
      v: new THREE.Vector3(),
      q: new THREE.Quaternion(),
      q2: new THREE.Quaternion(),
      e: new THREE.Euler(),
    }),
    []
  );

  useEffect(() => {
    const p = applyPalette(theme);
    scene.fog = new THREE.Fog(p.fog, 16, 38);
  }, [theme, scene]);

  // Parts start scattered and fly into formation on first load.
  useEffect(() => {
    DEVICES.forEach((id, i) => {
      const g = groups.current[id];
      const [p, r, s] = SPEC[id].float;
      g.position.set(p[0] * 2.8, p[1] * 2.8, p[2] - 9);
      g.rotation.set(r[0] + 2, r[1] + 2.4 * (i % 2 ? 1 : -1), r[2]);
      g.scale.setScalar(s);
    });
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const still = director.reducedMotion;
    const t = clock.elapsedTime;
    const S = state;
    S.age += dt;
    const settle = still ? 60 : lerp(1.7, 4.2, smoothstep(S.age, 0.8, 2.6));
    const [a, b, f] = currentShots(shots);

    S.assemble = damp(S.assemble, lerp(a.assemble, b.assemble, f), settle, dt);
    S.px = damp(S.px, still ? 0 : director.pointer.x, 3, dt);
    S.py = damp(S.py, still ? 0 : director.pointer.y, 3, dt);

    DEVICES.forEach((id, i) => {
      const g = groups.current[id];
      const da = a.devices[id];
      const db = b.devices[id];
      const drift = still ? 0 : 1 - S.assemble;
      S.v.lerpVectors(da.pos, db.pos, f);
      S.v.y += Math.sin(t * 0.75 + i * 1.7) * 0.1 * drift;
      S.q.slerpQuaternions(da.quat, db.quat, f);
      S.e.set(
        (Math.sin(t * 0.55 + i) * 0.045 + S.py * 0.16) * drift,
        (Math.cos(t * 0.45 + i * 2.1) * 0.07 + S.px * 0.3) * drift,
        Math.sin(t * 0.4 + i * 0.8) * 0.03 * drift
      );
      S.q.premultiply(S.q2.setFromEuler(S.e));
      const k = 1 - Math.exp(-settle * dt);
      g.position.lerp(S.v, k);
      g.quaternion.slerp(S.q, k);
      g.scale.setScalar(damp(g.scale.x, lerp(da.scale, db.scale, f), settle, dt));
    });

    const k = 1 - Math.exp(-settle * dt);
    S.target.lerp(S.v.lerpVectors(a.target, b.target, f), k);
    S.dir.lerp(S.v.lerpVectors(a.dir, b.dir, f), k);
    // Pull back slightly mid-flight so moves between devices arc instead of slide.
    const arc = 1 + Math.sin(f * Math.PI) * 0.22;
    S.dist = damp(S.dist, lerp(a.dist, b.dist, f) * arc, settle, dt);
    S.sx = damp(S.sx, lerp(a.sx, b.sx, f), settle, dt);
    S.sy = damp(S.sy, lerp(a.sy, b.sy, f), settle, dt);

    camera.position.copy(S.dir).normalize().multiplyScalar(S.dist).add(S.target);
    camera.position.x += S.px * 0.35;
    camera.position.y -= S.py * 0.25;
    camera.lookAt(S.target);
    camera.setViewOffset(
      size.width, size.height, -S.sx * size.width, -S.sy * size.height, size.width, size.height
    );
    if (scene.fog) {
      scene.fog.near = S.dist + 3;
      scene.fog.far = S.dist + 13;
    }

    key.current.position.set(S.target.x - 5, S.target.y + 9, S.target.z + 7);
    key.current.target.position.copy(S.target);
    key.current.target.updateMatrixWorld();
    floor.current.visible = S.assemble > 0.02;
    floor.current.material.opacity = smoothstep(S.assemble, 0.35, 1);
  });

  return (
    <>
      <Environment key={theme} resolution={256} frames={1}>
        <color attach="background" args={[theme === 'dark' ? '#0b0d10' : '#aeb6bd']} />
        <Lightformer form="rect" intensity={theme === 'dark' ? 5 : 3.4} position={[0, 7, 3]} rotation={[Math.PI / 2, 0, 0]} scale={[11, 5, 1]} />
        <Lightformer form="rect" intensity={theme === 'dark' ? 3.2 : 2} position={[-8, 2, 4]} rotation={[0, Math.PI / 2.4, 0]} scale={[5, 9, 1]} />
        <Lightformer form="rect" intensity={theme === 'dark' ? 2.4 : 1.4} color="#ffc9b0" position={[8, 1, 1]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 8, 1]} />
        <Lightformer form="rect" intensity={1.6} position={[0, 1, -9]} scale={[14, 2, 1]} />
      </Environment>
      <directionalLight
        ref={key}
        intensity={theme === 'dark' ? 1.9 : 2.1}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
        shadow-camera-far={34}
      />

      {DEVICES.map((id) => {
        const Model = MODELS[id];
        return (
          <group
            key={id}
            ref={(el) => {
              if (el) groups.current[id] = el;
            }}
          >
            <group position={[0, -SPEC[id].center, 0]}>
              <Model />
            </group>
          </group>
        );
      })}

      <mesh ref={floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow visible={false}>
        <circleGeometry args={[13, 64]} />
        <meshStandardMaterial
          color={PALETTES[theme].desk}
          alphaMap={alpha}
          transparent
          depthWrite={false}
          roughness={0.7}
          key={theme}
        />
      </mesh>
    </>
  );
}
