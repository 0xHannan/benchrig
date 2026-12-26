import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import { live } from '../director';
import { ACCENT, mats } from '../materials';

/** Screen content: a live scope trace, or the pattern of the selected monitor test. */
const fragment = `
  uniform float t; uniform float mode; uniform vec3 accent; varying vec2 vUv;
  float line(float d, float w) { return smoothstep(w, w * 0.25, abs(d)); }
  vec3 scope(vec2 uv) {
    vec2 p = uv * vec2(16.0, 9.0);
    vec2 g = 1.0 - clamp((0.5 - abs(fract(p) - 0.5)) / (fwidth(p) * 1.2), 0.0, 1.0);
    vec3 c = vec3(0.012, 0.016, 0.022) + 0.02 * max(g.x, g.y);
    for (int i = 0; i < 5; i++) {
      float f = float(i);
      float env = exp(-pow((uv.x - 0.5) * 2.1, 2.0));
      float y = 0.5 + env * (0.24 - 0.035 * f) * sin(uv.x * (9.0 + f * 1.7) + t * (1.1 + f * 0.18) + f)
                    * cos(uv.x * 3.0 - t * 0.6);
      vec3 col = mix(accent, vec3(1.0, 0.86, 0.72), f * 0.17);
      c += col * line(uv.y - y, 0.007) * (1.0 - f * 0.13);
      c += col * 0.05 / (1.0 + 260.0 * abs(uv.y - y));
    }
    return c;
  }
  vec3 primary(float k) {
    return k < 1.0 ? vec3(1.0, 0.0, 0.0) : k < 2.0 ? vec3(0.0, 0.8, 0.1) : k < 3.0 ? vec3(0.0, 0.1, 1.0) : vec3(0.95);
  }
  void main() {
    vec2 uv = vUv; vec3 c;
    if (mode < 0.5) c = scope(uv);
    else if (mode < 1.5) c = primary(mod(floor(t * 0.7), 4.0));
    else if (mode < 2.5) c = vec3(0.32) * (1.0 - 0.12 * step(0.985, max(fract(uv.x * 3.0), fract(uv.y * 3.0))));
    else if (mode < 3.5) c = uv.y > 0.5 ? vec3(uv.x) : 0.5 + 0.5 * cos(6.283 * (uv.x + vec3(0.0, 0.67, 0.33)));
    else if (mode < 4.5) c = vec3(floor(uv.x * 12.0) / 11.0);
    else if (mode < 5.5) c = vec3(mod(floor(uv.x * 48.0) + floor(uv.y * 27.0), 2.0));
    else if (mode < 6.5) c = vec3(0.004) + 0.05 * pow(max(abs(uv.x - 0.5), abs(uv.y - 0.5)) * 2.0, 14.0);
    else {
      float row = floor(uv.y * 3.0);
      float x = fract(uv.x - t * (0.16 + 0.1 * row));
      c = mix(vec3(0.03), accent, step(x, 0.12) * step(0.22, fract(uv.y * 3.0)) * step(fract(uv.y * 3.0), 0.78));
      c += accent * 0.3 * smoothstep(0.75, 1.0, x) * step(0.22, fract(uv.y * 3.0)) * step(fract(uv.y * 3.0), 0.78);
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export default function Monitor() {
  const screen = useMemo(
    () =>
      new THREE.ShaderMaterial({
        toneMapped: false,
        uniforms: { t: { value: 0 }, mode: { value: 0 }, accent: { value: new THREE.Color(ACCENT) } },
        vertexShader:
          'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: fragment,
      }),
    []
  );

  useFrame((_, dt) => {
    screen.uniforms.t.value += Math.min(dt, 0.05);
    screen.uniforms.mode.value = live.screenPattern;
  });

  return (
    <group>
      <group position={[0, 2.05, 0]}>
        <RoundedBox args={[5, 2.92, 0.16]} radius={0.07} smoothness={4} material={mats.body} castShadow receiveShadow />
        <mesh material={screen} position={[0, 0.02, 0.0815]}>
          <planeGeometry args={[4.84, 2.72]} />
        </mesh>
        <RoundedBox args={[3.1, 1.7, 0.2]} radius={0.09} smoothness={4} material={mats.shell} position={[0, 0, -0.15]} castShadow />
        <mesh material={mats.accent} position={[0, 0, -0.28]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.34, 0.025, 12, 48]} />
        </mesh>
      </group>
      <mesh material={mats.metal} position={[0, 0.95, -0.36]} rotation={[-0.14, 0, 0]} castShadow>
        <cylinderGeometry args={[0.09, 0.12, 1.9, 28]} />
      </mesh>
      <RoundedBox args={[1.9, 0.07, 1.15]} radius={0.033} smoothness={3} material={mats.metal} position={[0, 0.035, -0.18]} castShadow receiveShadow />
    </group>
  );
}
