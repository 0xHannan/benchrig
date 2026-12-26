/**
 * Soft mesh gradient: a few wide pools of warm colour drifting slowly into one
 * another, with broad folds of light across them like draped silk. Tones stay
 * close together so text reads anywhere on it. A fine dot grid is draped over
 * the folds: it bends with them, swelling on crests and fading in the shade.
 */
export default `
precision highp float;
uniform vec2 res; uniform float t; uniform vec2 ptr; uniform float scroll; uniform float dark;
uniform float px; uniform float side;

float pool(vec2 p, vec2 c, float r) { vec2 d = p - c; return exp(-dot(d, d) / (r * r)); }

/** Light on a fold: rises gently to a crest, then turns under more quickly. */
float fold(float x) { float s = 0.5 + 0.5 * sin(x + 0.75 * sin(x)); return s * s - 0.4; }

void main() {
  vec2 uv = gl_FragCoord.xy / res;
  float aspect = res.x / res.y;
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float w = max(aspect, 1.0) * 0.5;

  vec2 uvp = p;

  // A slow bend keeps the pools from reading as circles.
  p += 0.13 * vec2(sin(p.y * 2.3 + t * 0.11), cos(p.x * 1.9 - t * 0.09));
  p += 0.07 * vec2(cos(p.y * 3.7 - t * 0.07), sin(p.x * 3.1 + t * 0.08));
  p.y += scroll * 0.12;

  vec2 a = vec2(w * 0.75 + 0.16 * sin(t * 0.10), 0.34 + 0.12 * cos(t * 0.08));
  vec2 b = vec2(-w * 0.8 + 0.18 * cos(t * 0.07), -0.36 + 0.12 * sin(t * 0.11));
  vec2 c = vec2(w * 0.25 + 0.24 * sin(t * 0.06 + 2.0), -0.46 + 0.1 * cos(t * 0.09));
  vec2 d = vec2(-w * 0.35 + 0.22 * cos(t * 0.08 + 1.0), 0.46 + 0.1 * sin(t * 0.07));
  vec2 e = ptr * vec2(aspect, 1.0) * 0.5;

  vec3 col;
  if (dark > 0.5) {
    col = vec3(0.076, 0.060, 0.055);
    col = mix(col, vec3(0.262, 0.216, 0.180), 0.80 * pool(p, a, 0.62));
    col = mix(col, vec3(0.168, 0.132, 0.114), 0.85 * pool(p, b, 0.66));
    col = mix(col, vec3(0.180, 0.100, 0.092), 0.40 * pool(p, c, 0.50));
    col = mix(col, vec3(0.050, 0.039, 0.036), 0.75 * pool(p, d, 0.55));
    col += vec3(0.040, 0.032, 0.026) * pool(p, e, 0.42);
  } else {
    col = vec3(0.965, 0.953, 0.894);
    col = mix(col, vec3(0.845, 0.765, 0.640), 0.85 * pool(p, a, 0.62));
    col = mix(col, vec3(0.900, 0.840, 0.735), 0.85 * pool(p, b, 0.66));
    col = mix(col, vec3(0.860, 0.745, 0.680), 0.50 * pool(p, c, 0.46));
    col = mix(col, vec3(0.992, 0.985, 0.955), 0.80 * pool(p, d, 0.58));
    col += vec3(0.030, 0.028, 0.024) * pool(p, e, 0.42);
  }

  // Folds run along the diagonal and bend as they drift.
  vec2 q = vec2(0.82 * p.x + 0.57 * p.y, -0.57 * p.x + 0.82 * p.y);
  float bend = 0.50 * sin(q.x * 1.5 + t * 0.10) + 0.22 * sin(q.x * 3.3 + q.y * 1.6 - t * 0.08 + 1.3);
  float silk = 0.65 * fold(q.y * 8.5 + bend * 3.4 + t * 0.12)
             + 0.35 * fold(q.y * 15.0 - bend * 4.6 + q.x * 1.8 - t * 0.09 + 2.0);
  // Folds gather in places and smooth out in others.
  silk *= 0.62 + 0.38 * sin(q.x * 2.1 + q.y * 1.3 + t * 0.06 + 0.8);
  // On cream there is no headroom above, so the folds are mostly shade.
  col += dark > 0.5 ? silk * vec3(0.130, 0.107, 0.088) : (silk - 0.18) * vec3(0.105, 0.130, 0.165);

  // Dots, laid out in CSS pixels and pushed around by the height of the cloth.
  vec2 cell = gl_FragCoord.xy * px / 17.0 + silk * vec2(-1.5, 2.2);
  float off = length(fract(cell) - 0.5) * 17.0;
  float crest = smoothstep(-0.22, 0.42, silk);
  float glow = pool(uvp, e, 0.30);
  float radius = mix(0.55, 1.45, crest) + 0.45 * glow;
  float dots = 1.0 - smoothstep(radius - 0.55, radius + 0.55, off);
  // Quieter on the side that carries the text; side < -1.5 means everywhere.
  float copy = side < -1.5 ? 1.0 : smoothstep(-0.12, 0.12, (uv.x - 0.5) * side);
  dots *= (0.12 + 0.88 * crest + 0.35 * glow) * mix(1.0, 0.45, copy);
  col = mix(col, dark > 0.5 ? vec3(0.90, 0.80, 0.66) : vec3(0.48, 0.34, 0.24), dots * (dark > 0.5 ? 0.32 : 0.52));

  // Dither, so the long ramps do not band.
  float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(col + (n - 0.5) / 128.0, 1.0);
}`;
