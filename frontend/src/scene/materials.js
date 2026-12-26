import * as THREE from 'three';

export const PALETTES = {
  light: {
    shell: '#eef0f1', shellDark: '#c3c9ce', body: '#2b3138', metal: '#aab2b9',
    key: '#fafbfb', keyMod: '#cfd5d9', legend: '#1a1f24', fog: '#d5dade', desk: '#c6ccd1',
  },
  dark: {
    shell: '#49525c', shellDark: '#2c333a', body: '#14181c', metal: '#8d98a3',
    key: '#3d464f', keyMod: '#272e35', legend: '#eef2f5', fog: '#14171b', desk: '#1d2227',
  },
};

export const ACCENT = '#ff5a1f';

const std = (roughness, metalness) => new THREE.MeshStandardMaterial({ roughness, metalness });

/** One shared set of materials keeps shader programs and theme changes cheap. */
export const mats = {
  shell: new THREE.MeshPhysicalMaterial({
    roughness: 0.38, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.3,
  }),
  shellDark: std(0.5, 0.15),
  body: std(0.42, 0.3),
  metal: std(0.22, 0.95),
  rubber: std(0.95, 0),
  key: std(0.55, 0.02),
  lid: new THREE.MeshStandardMaterial({ color: '#c6cdd3', roughness: 0.42, metalness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: '#c99a4a', roughness: 0.3, metalness: 0.9 }),
  accent: new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.45 }),
  glow: new THREE.MeshStandardMaterial({
    color: ACCENT, emissive: ACCENT, emissiveIntensity: 2.2, roughness: 0.4, toneMapped: false,
  }),
};
mats.rubber.color.set('#101316');

export let palette = PALETTES.light;

export function applyPalette(theme) {
  palette = PALETTES[theme] || PALETTES.light;
  mats.shell.color.set(palette.shell);
  mats.shellDark.color.set(palette.shellDark);
  mats.body.color.set(palette.body);
  mats.metal.color.set(palette.metal);
  return palette;
}
applyPalette('light');
