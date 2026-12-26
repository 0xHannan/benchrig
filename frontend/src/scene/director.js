/**
 * Shared, non-reactive state between the DOM and the WebGL scene.
 *
 * Input events and scroll positions change many times per second, so they are
 * written here and read inside the render loop instead of going through React.
 */
export const DEVICES = ['network', 'mouse', 'keyboard', 'audio', 'monitor', 'compute'];

export const director = {
  /** 'journey' (home scroll), 'focus' (one device), 'cluster', 'auth' or 'desk'. */
  mode: 'journey',
  focus: null,
  /** Home scroll position: 0 = hero, 1..6 = devices, 7 = assembled desk. */
  progress: 0,
  pointer: { x: 0, y: 0 },
  reducedMotion: false,
};

/** Live hardware input, mirrored by the 3D devices. */
export const live = {
  keys: new Set(),
  buttons: { left: false, right: false, middle: false },
  wheel: 0,
  audioLevel: 0,
  throughput: 0,
  networkBusy: false,
  screenPattern: 0,
  /** Which part the Compute page presents: 'gpu', 'cpu' or 'ram'. */
  computePart: 'gpu',
};

const pauseReasons = new Set();
const listeners = new Set();

const emit = () => listeners.forEach((fn) => fn());

/**
 * Stops the 3D scene while a benchmark or refresh-rate measurement runs, so
 * rendering never competes with the thing being measured.
 */
export function setScenePaused(reason, paused) {
  const had = pauseReasons.has(reason);
  if (paused === had) return;
  if (paused) pauseReasons.add(reason);
  else pauseReasons.delete(reason);
  emit();
}

export const isScenePaused = () => pauseReasons.size > 0;

let layer = null;
export const setSceneElement = (el) => {
  layer = el;
};

/** Slides the pinned scene up, so it leaves with the section it belongs to. */
export const setSceneShift = (px) => {
  if (layer) layer.style.transform = px ? `translateY(${-px}px)` : '';
};

/** True while a benchmark or display measurement needs the GPU to itself. */
export const isMeasuring = () => pauseReasons.has('benchmark') || pauseReasons.has('monitor');

export function subscribeScene(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const PAGE_SHOTS = [
  [/^\/$/, 'journey', null],
  [/^\/network/, 'focus', 'network'],
  [/^\/mouse/, 'focus', 'mouse'],
  [/^\/keyboard/, 'focus', 'keyboard'],
  [/^\/audio/, 'focus', 'audio'],
  [/^\/monitor/, 'focus', 'monitor'],
  [/^\/compute/, 'focus', 'compute'],
  [/^\/forum\/./, 'hidden', null],
  [/^\/(report|admin|account)/, 'desk', null],
  [/^\/(login|register)/, 'auth', null],
  [/^\/support/, 'focus', 'audio'],
  [/^\/solutions/, 'focus', 'keyboard'],
];

export function shotForPath(path) {
  const hit = PAGE_SHOTS.find(([re]) => re.test(path));
  return hit ? { mode: hit[1], focus: hit[2] } : { mode: 'cluster', focus: null };
}
