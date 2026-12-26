let supported;

/** Probes once for WebGL 2, then remembers the answer. */
export function hasWebGL() {
  if (supported === undefined) {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      supported = Boolean(gl);
    } catch {
      supported = false;
    }
  }
  return supported;
}
