import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { KEYBOARD_LAYOUTS } from '../../engines/keyboardLayout';
import { live } from '../director';
import { ACCENT, mats, palette } from '../materials';

const PITCH = 0.3;
const GAP = 0.034;
const COLS = 12;
const ACCENT_KEYS = new Set(['Escape', 'Enter']);

const NONE = new Set();

/** Converts a layout from key units to positions on the model. */
function buildKeys(layout) {
  return layout.keys.map((k) => ({
    ...k,
    x: (k.x + k.w / 2 - layout.width / 2) * PITCH,
    z: (k.y + k.h / 2 - layout.height / 2) * PITCH,
    w: k.w * PITCH - GAP,
    d: (k.h * PITCH - GAP) / (PITCH - GAP),
    mod: k.label.length > 1 && k.code !== 'Space',
  }));
}

function legendAtlas(keys) {
  const cell = 128;
  const rows = Math.ceil(keys.length / COLS);
  const c = document.createElement('canvas');
  c.width = COLS * cell;
  c.height = rows * cell;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  keys.forEach((k, i) => {
    if (k.code === 'Space') return;
    ctx.font = `600 ${k.label.length > 2 ? 42 : 64}px Archivo, system-ui, sans-serif`;
    ctx.fillText(k.label, ((i % COLS) + 0.5) * cell, (Math.floor(i / COLS) + 0.5) * cell);
  });
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  return { texture: t, rows };
}

/**
 * @param {object} props
 * @param {'60'|'tkl'|'full'|'compact'} [props.size]
 * @param {{current: {down: Set<string>, tested: Set<string>}}} [props.input]
 *   key state to display; defaults to the live global keyboard
 */
export default function Keyboard({ size = 'compact', input }) {
  const layout = KEYBOARD_LAYOUTS[size];
  const caps = useRef();
  const legends = useRef();
  const keys = useMemo(() => buildKeys(layout), [layout]);
  const press = useMemo(() => new Float32Array(keys.length), [keys]);
  const capGeo = useMemo(() => new RoundedBoxGeometry(1, 0.17, PITCH - GAP, 3, 0.035), []);
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), a: new THREE.Color(), b: new THREE.Color() }), []);

  const legendMat = useMemo(() => {
    const { texture, rows } = legendAtlas(keys);
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        map: { value: texture },
        ink: { value: new THREE.Color() },
        grid: { value: new THREE.Vector2(COLS, rows) },
      },
      vertexShader: `
        attribute float cell; uniform vec2 grid; varying vec2 vUv;
        void main() {
          vec2 c = vec2(mod(cell, grid.x), floor(cell / grid.x));
          vUv = vec2((c.x + uv.x) / grid.x, 1.0 - (c.y + 1.0 - uv.y) / grid.y);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: `
        uniform sampler2D map; uniform vec3 ink; varying vec2 vUv;
        void main() {
          float a = texture2D(map, vUv).a;
          if (a < 0.04) discard;
          gl_FragColor = vec4(ink, a);
          #include <colorspace_fragment>
        }`,
    });
  }, [keys]);

  const legendGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.2, 0.2).rotateX(-Math.PI / 2);
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(Float32Array.from(keys, (_, i) => i), 1));
    return g;
  }, [keys]);

  useEffect(
    () => () => {
      legendMat.uniforms.map.value.dispose();
      legendMat.dispose();
      legendGeo.dispose();
      capGeo.dispose();
    },
    [legendMat, legendGeo, capGeo]
  );

  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05);
    const { o, a, b } = tmp;
    b.set(ACCENT);
    const held = input ? input.current.down : live.keys;
    const tested = input ? input.current.tested : NONE;
    keys.forEach((k, i) => {
      const down = held.has(k.code);
      press[i] = THREE.MathUtils.damp(press[i], down ? 1 : 0, down ? 48 : 13, d);
      const y = 0.3 - press[i] * 0.085;
      o.position.set(k.x, y, k.z);
      o.scale.set(k.w, 1, k.d);
      o.updateMatrix();
      caps.current.setMatrixAt(i, o.matrix);
      o.position.y = y + 0.0865;
      o.scale.set(1, 1, 1);
      o.updateMatrix();
      legends.current.setMatrixAt(i, o.matrix);
      // Under test, colour only ever means "pressed" or "verified".
      a.set(!input && ACCENT_KEYS.has(k.code) ? ACCENT : k.mod ? palette.keyMod : palette.key);
      caps.current.setColorAt(i, a.lerp(b, Math.max(press[i], tested.has(k.code) ? 0.6 : 0)));
    });
    caps.current.instanceMatrix.needsUpdate = true;
    caps.current.instanceColor.needsUpdate = true;
    legends.current.instanceMatrix.needsUpdate = true;
    legendMat.uniforms.ink.value.set(palette.legend);
  });

  const caseW = layout.width * PITCH + 0.28;
  const caseD = layout.height * PITCH + 0.32;

  return (
    <group>
      <RoundedBox args={[caseW, 0.26, caseD]} radius={0.09} smoothness={4} material={mats.shell} position={[0, 0.1, 0]} castShadow receiveShadow />
      <mesh material={mats.body} position={[0, 0.222, 0]}>
        <boxGeometry args={[caseW - 0.2, 0.02, caseD - 0.19]} />
      </mesh>
      <instancedMesh ref={caps} args={[capGeo, mats.key, keys.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={legends} args={[legendGeo, legendMat, keys.length]} frustumCulled={false} />
      <mesh material={mats.accent} position={[caseW / 2 - 0.3, 0.1, -caseD / 2 - 0.03]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.16, 20]} />
      </mesh>
    </group>
  );
}
