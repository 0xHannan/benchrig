import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as THREE from 'three';
import { ARROW_ROWS, KEYBOARD_ROWS } from '../../engines/keyboardLayout';
import { live } from '../director';
import { ACCENT, mats, palette } from '../materials';

const PITCH = 0.3;
const GAP = 0.034;
const COLS = 12;
const ACCENT_KEYS = new Set(['Escape', 'Enter']);

const ARROW_X = 2.52;
const NONE = new Set();

/** Flattens the shared ANSI layout into positioned keys. */
function buildKeys(arrows) {
  const span = 15;
  const keys = [];
  KEYBOARD_ROWS.forEach((row, r) => {
    const units = row.reduce((s, k) => s + k.width, 0);
    const unit = (span * PITCH) / units;
    let x = (-span * PITCH) / 2;
    row.forEach((k) => {
      const w = k.width * unit;
      keys.push({
        ...k,
        x: x + w / 2,
        z: (r - 2.5) * PITCH + (r === 0 ? -0.06 : 0),
        w: w - GAP,
        mod: k.width > 1.05 || r === 0,
      });
      x += w;
    });
  });
  if (arrows) {
    ARROW_ROWS.forEach((row, r) =>
      row.forEach((k, i) =>
        keys.push({
          ...k,
          x: ARROW_X + (row.length === 1 ? 1 : i) * PITCH,
          z: (r + 1.5) * PITCH,
          w: PITCH - GAP,
          mod: true,
        })
      )
    );
  }
  return keys;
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
 * @param {boolean} [props.arrows] adds the arrow cluster and dial (full test layout)
 * @param {{current: {down: Set<string>, tested: Set<string>}}} [props.input]
 *   key state to display; defaults to the live global keyboard
 */
export default function Keyboard({ arrows = false, input }) {
  const caps = useRef();
  const legends = useRef();
  const keys = useMemo(() => buildKeys(arrows), [arrows]);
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
      o.scale.set(k.w, 1, 1);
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

  const caseW = arrows ? 5.84 : 4.78;
  const caseX = arrows ? 0.53 : 0;

  return (
    <group position={[-caseX, 0, 0]}>
      <RoundedBox args={[caseW, 0.26, 2.12]} radius={0.09} smoothness={4} material={mats.shell} position={[caseX, 0.1, -0.02]} castShadow receiveShadow />
      <mesh material={mats.body} position={[caseX, 0.222, -0.02]}>
        <boxGeometry args={[caseW - 0.2, 0.02, 1.93]} />
      </mesh>
      <instancedMesh ref={caps} args={[capGeo, mats.key, keys.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={legends} args={[legendGeo, legendMat, keys.length]} frustumCulled={false} />
      <mesh material={mats.accent} position={[2.08, 0.1, -1.09]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.16, 20]} />
      </mesh>
      {arrows ? (
        <group position={[ARROW_X + PITCH, 0.3, -0.52]}>
          <mesh material={mats.metal} castShadow>
            <cylinderGeometry args={[0.27, 0.29, 0.2, 56]} />
          </mesh>
          <mesh material={mats.accent} position={[0, 0.102, -0.17]}>
            <boxGeometry args={[0.03, 0.012, 0.12]} />
          </mesh>
        </group>
      ) : null}
    </group>
  );
}
