import * as THREE from 'three';

/** Espresso devices on cream, and cream devices on umber. */
export const PALETTES = {
  light: {
    shell: '#3a2a25', shellDark: '#211613', body: '#17100e', metal: '#cdb893', trim: '#7a1c27',
    glow: '#e8a85c', fog: '#ece5d2', desk: '#d9ccb0',
  },
  dark: {
    shell: '#f3ecd9', shellDark: '#c9b592', body: '#1c1412', metal: '#d3bd95', trim: '#7a1c27',
    glow: '#ffc98a', fog: '#1a1412', desk: '#312721',
  },
};

/** Keycaps read the same in both themes, so test colours never change meaning. */
export const KEYS = {
  cap: '#f6f3e4', mod: '#e2d6bd', pressed: '#5c121b', verified: '#c79560', legend: '#2c1e18', legendPressed: '#f6f3e4',
};

const std = (roughness, metalness) => new THREE.MeshStandardMaterial({ roughness, metalness });

/** One shared set of materials keeps shader programs and theme changes cheap. */
export const mats = {
  shell: new THREE.MeshPhysicalMaterial({
    roughness: 0.32, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.14,
  }),
  shellDark: std(0.5, 0.15),
  body: std(0.42, 0.3),
  metal: std(0.22, 0.95),
  rubber: std(0.95, 0),
  key: std(0.55, 0.02),
  lid: new THREE.MeshStandardMaterial({ color: '#d8c9ab', roughness: 0.42, metalness: 0.6 }),
  gold: new THREE.MeshStandardMaterial({ color: '#d0a252', roughness: 0.35, metalness: 0.6, emissive: '#7a5418', emissiveIntensity: 0.35 }),
  /** Coloured details such as side buttons, dials and rings. */
  accent: std(0.45, 0.1),
  glow: new THREE.MeshStandardMaterial({ emissiveIntensity: 1.6, roughness: 0.4, toneMapped: false }),
};
mats.rubber.color.set('#15100e');

export let palette = PALETTES.light;

export function applyPalette(theme) {
  palette = PALETTES[theme] || PALETTES.light;
  mats.shell.color.set(palette.shell);
  mats.shellDark.color.set(palette.shellDark);
  mats.body.color.set(palette.body);
  mats.metal.color.set(palette.metal);
  mats.accent.color.set(palette.trim);
  mats.glow.color.set(palette.glow);
  mats.glow.emissive.set(palette.glow);
  return palette;
}
applyPalette('light');
