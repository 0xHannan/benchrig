import { useEffect, useRef } from 'react';
import { DEVICES, director, isMeasuring } from '../director';
import fragment from './gradient.frag';

/** Sharp enough for the dots, capped so large displays stay cheap. */
const MAX_DPR = 1.5;
const MAX_PIXELS = 2600000;
const FRAME_MS = 1000 / 40;
const UNIFORMS = ['res', 't', 'ptr', 'scroll', 'dark', 'px', 'side'];

function createProgram(gl) {
  const compile = (type, src) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0.0, 1.0); }'));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

/** Where the copy sits: -1 left, 1 right, -2 across the whole width. */
function copySide() {
  if (window.innerWidth < 820 || director.mode === 'hidden') return -2;
  if (director.mode === 'auth') return 1;
  if (director.mode !== 'journey') return -1;
  const stop = Math.round(director.progress);
  if (stop > DEVICES.length) return -2;
  return stop === 0 || stop % 2 ? -1 : 1;
}

export default function MeshGradient({ theme }) {
  const canvas = useRef(null);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const el = canvas.current;
    const gl = el.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
    const program = gl && createProgram(gl);
    if (!program) return undefined; // The CSS gradient behind it stays visible.

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const attr = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr, 2, gl.FLOAT, false, 0, 0);
    const u = Object.fromEntries(UNIFORMS.map((n) => [n, gl.getUniformLocation(program, n)]));

    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const k = Math.min(window.devicePixelRatio || 1, MAX_DPR, Math.sqrt(MAX_PIXELS / (w * h)));
      el.width = Math.max(1, Math.round(w * k));
      el.height = Math.max(1, Math.round(h * k));
      gl.viewport(0, 0, el.width, el.height);
    };
    resize();
    window.addEventListener('resize', resize);

    const s = { t: 20 + Math.random() * 200, x: 0, y: 0, scroll: 0, side: copySide(), last: 0 };
    let raf = 0;
    let drawnStill = '';

    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const elapsed = now - s.last;
      if (elapsed < FRAME_MS || isMeasuring()) return;
      s.last = now;

      const dt = Math.min(elapsed / 1000, 0.1);
      const dark = themeRef.current === 'dark' ? 1 : 0;

      if (director.reducedMotion) {
        // One still frame per theme and size.
        const side = copySide();
        const id = `${dark}|${side}|${el.width}x${el.height}`;
        if (id === drawnStill) return;
        drawnStill = id;
        Object.assign(s, { x: 0, y: 0, scroll: 0, side });
      } else {
        const k = 1 - Math.exp(-3 * dt);
        s.t += dt;
        s.x += (director.pointer.x - s.x) * k;
        s.y += (-director.pointer.y - s.y) * k;
        s.side += (copySide() - s.side) * k;
        s.scroll += (window.scrollY / window.innerHeight - s.scroll) * k;
      }
      gl.uniform2f(u.res, el.width, el.height);
      gl.uniform1f(u.t, s.t);
      gl.uniform2f(u.ptr, s.x, s.y);
      gl.uniform1f(u.scroll, s.scroll);
      gl.uniform1f(u.dark, dark);
      gl.uniform1f(u.px, window.innerWidth / el.width);
      gl.uniform1f(u.side, s.side);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      el.classList.add('is-ready');
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div className="studio" aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
