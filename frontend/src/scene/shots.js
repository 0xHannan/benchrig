import * as THREE from 'three';
import { DEVICES } from './director';

export const FOV = 30;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
export const NAV_H = 72;

/**
 * Per-device framing.
 * size:   approximate width/height when presented, used to fit any viewport
 * center: local height of the visual centre
 * float / desk: position, rotation and scale in the exploded and assembled rig
 */
export const SPEC = {
  network: {
    size: [3.6, 3], center: 0.75,
    float: [[3.85, -0.3, -1.1], [0.42, -0.5, -0.08], 0.68],
    desk: [[4.1, 0, -1.5], [0, -0.45, 0], 0.72],
    view: [0.42, -0.5, 0.02], dir: [0.12, 0.1, 1],
  },
  mouse: {
    size: [2, 2.1], center: 0.32,
    float: [[3.2, -2.15, 1.5], [0.95, -0.55, 0.2], 0.92],
    desk: [[2.45, 0, 1.55], [0, -0.12, 0], 0.62],
    view: [0.92, 0.55, -0.1], dir: [-0.1, 0.05, 1],
  },
  keyboard: {
    size: [5, 2.7], center: 0.2,
    float: [[0.05, -2.2, 1.3], [0.82, 0.22, -0.1], 0.84],
    desk: [[-0.35, 0, 1.55], [0.04, 0, 0], 0.78],
    view: [0.92, -0.34, 0.12], dir: [0, 0.12, 1],
  },
  audio: {
    size: [3.3, 2.7], center: 1.02,
    float: [[-1.95, 2.45, -0.2], [0.18, 0.55, 0.2], 0.92],
    desk: [[-4, 0, 0.5], [0, 0.6, 0], 0.72],
    view: [0.14, -0.62, 0.06], dir: [-0.12, 0, 1],
  },
  monitor: {
    size: [5.4, 3.9], center: 1.8,
    float: [[0.35, 0.5, -1.7], [0.04, -0.34, 0.03], 0.92],
    desk: [[0, 0, -1.3], [0, 0, 0], 0.98],
    view: [0.05, -0.45, 0.015], dir: [0.06, 0.03, 1],
  },
  compute: {
    size: [5, 2.3], center: 0.88,
    float: [[3.2, 2.35, 0.1], [0.14, -0.55, 0.16], 0.62],
    desk: [[-3.75, 0, -1.7], [0, 0.42, 0], 0.62],
    view: [0.08, -0.52, 0.07], dir: [0.1, 0.02, 1],
  },
};

const vec = (a) => new THREE.Vector3(...a);
const quat = (a) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...a));

export const stageHeight = (h, mobile) => (mobile ? 210 : THREE.MathUtils.clamp(h * 0.44, 290, 440));

function fit(size, viewport, fw, fh) {
  const aspect = viewport.width / viewport.height;
  return Math.max(size[0] / (2 * TAN * aspect * fw), size[1] / (2 * TAN * fh));
}

const floating = () =>
  Object.fromEntries(
    DEVICES.map((id) => {
      const [p, r, s] = SPEC[id].float;
      return [id, { pos: vec(p), quat: quat(r), scale: s }];
    })
  );

function overview(viewport, frame) {
  return {
    target: new THREE.Vector3(1.05, 0.1, 0),
    dir: vec([0, 0.04, 1]).normalize(),
    dist: fit([8.9, 6.7], viewport, frame.fw, frame.fh),
    sx: frame.sx,
    sy: frame.sy,
    assemble: 0,
    devices: floating(),
  };
}

function desk(viewport, frame) {
  return {
    target: new THREE.Vector3(0, 1.35, 0),
    dir: vec([-0.32, 0.4, 1]).normalize(),
    dist: fit([10.4, 5.2], viewport, frame.fw, frame.fh),
    sx: frame.sx,
    sy: frame.sy,
    assemble: 1,
    devices: Object.fromEntries(
      DEVICES.map((id) => {
        const [p, r, s] = SPEC[id].desk;
        const pos = vec(p);
        pos.y += SPEC[id].center * s;
        return [id, { pos, quat: quat(r), scale: s }];
      })
    ),
  };
}

function focus(id, viewport, frame) {
  const spec = SPEC[id];
  const devices = floating();
  const p = devices[id].pos.clone();
  DEVICES.forEach((other) => {
    if (other === id) return;
    // Push the rest of the rig out and back so it reads as depth, not clutter.
    const o = devices[other].pos;
    o.sub(p).multiplyScalar(2.5).add(p);
    o.z -= 7;
    // Keep the side that carries the copy clear.
    const inCopy = frame.sx ? (o.x - p.x) * Math.sign(frame.sx) < 0.6 : o.y < p.y;
    if (inCopy || frame.solo) devices[other].scale = 0.001;
  });
  devices[id] = { pos: p, quat: quat(spec.view), scale: 1 };
  return {
    target: p.clone(),
    dir: vec(spec.dir).normalize(),
    dist: fit(spec.size, viewport, frame.fw, frame.fh),
    sx: frame.sx,
    sy: frame.sy,
    assemble: 0,
    devices,
  };
}

/** Builds every camera shot for the current viewport. */
export function buildShots(viewport) {
  const mobile = viewport.width < 820;
  const h = viewport.height;
  const stage = stageHeight(h, mobile);
  // Page headers show one device only: panels sit right below it.
  const header = mobile
    ? { fw: 0.74, fh: (stage * 0.92) / h, sx: 0, sy: (NAV_H + stage / 2) / h - 0.5 }
    : { fw: 0.36, fh: (stage * 0.86) / h, sx: 0.24, sy: (NAV_H + stage / 2) / h - 0.5 };
  const top = { fw: 0.86, fh: 0.42, sx: 0, sy: -0.2 };

  const journey = [
    overview(viewport, mobile ? { ...top, fw: 1, fh: 0.5, sy: -0.17 } : { fw: 0.6, fh: 0.86, sx: 0.225, sy: 0.03 }),
    ...DEVICES.map((id, i) =>
      focus(id, viewport, mobile ? top : { fw: 0.42, fh: 0.62, sx: i % 2 ? -0.23 : 0.2, sy: 0.02 })
    ),
    desk(viewport, mobile ? { ...top, fw: 1, fh: 0.34, sy: -0.24 } : { fw: 0.72, fh: 0.5, sx: 0, sy: -0.16 }),
  ];

  return {
    journey,
    focus: Object.fromEntries(DEVICES.map((id) => [id, focus(id, viewport, { ...header, solo: true })])),
    cluster: overview(viewport, { ...header, fw: mobile ? 0.8 : 0.44, fh: header.fh * 1.12 }),
    desk: desk(viewport, { ...header, fw: mobile ? 0.95 : 0.5, fh: header.fh * 0.95 }),
    auth: overview(viewport, mobile ? { ...header } : { fw: 0.5, fh: 0.6, sx: -0.2, sy: -0.09 }),
  };
}
