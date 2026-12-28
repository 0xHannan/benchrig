/**
 * CPU / GPU / Memory benchmarking via Web Workers, WebGPU compute shader
 * (with clean fallback to WebGL2 volumetric ray-marcher), progressive
 * typed-array allocation, and sustained-load thermal throttling detection.
 */

export function detectHardware() {
  const out = {
    threads: navigator.hardwareConcurrency || 0,
    deviceMemoryGb: navigator.deviceMemory || 0,
    userAgent: navigator.userAgent || '',
    gpuVendor: '',
    gpuRenderer: '',
    webgl2: false,
    webgpu: !!navigator.gpu,
    jsHeapLimitMb: 0,
  };
  try {
    const c = document.createElement('canvas');
    out.webgl2 = !!c.getContext('webgl2');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        out.gpuVendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '';
        out.gpuRenderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '';
      }
      if (!out.gpuRenderer) out.gpuRenderer = gl.getParameter(gl.RENDERER) || '';
    }
  } catch {
    // ignore
  }
  try {
    if (performance.memory) {
      out.jsHeapLimitMb = Math.round(performance.memory.jsHeapSizeLimit / 1048576);
    }
  } catch {
    // Chrome only
  }
  return out;
}

function cpuWorkerSource() {
  return `
    self.onmessage = (e) => {
      if (e.data && e.data.type !== 'start') return;
      const tStart = performance.now();
      const end = tStart + e.data.durationMs;
      const sampleWindowMs = e.data.sampleWindowMs || 1000;
      let units = 0, acc = 0;
      let windowUnits = 0, windowStart = tStart;
      const samples = [];
      const N = 4096, arr = new Float64Array(N);
      let x = 123456789 | 0;
      while (performance.now() < end) {
        for (let i = 0; i < 8000; i++) { x ^= x << 13; x ^= x >> 17; x ^= x << 5; acc += (x >>> 0) % 1009; }
        for (let i = 0; i < 4000; i++) { acc += Math.sqrt(i * 1.0001) + Math.sin(i * 0.001) * Math.cos(i * 0.002); }
        for (let i = 0; i < N; i++) { arr[i] = arr[i] * 1.0000001 + (acc % 7); }
        units++;
        windowUnits++;
        const now = performance.now();
        if (now - windowStart >= sampleWindowMs) {
          samples.push(windowUnits / ((now - windowStart) / 1000));
          windowUnits = 0;
          windowStart = now;
        }
      }
      const elapsedMs = Math.max(1, performance.now() - tStart);
      self.postMessage({ type: 'done', units, acc, samples, elapsedMs });
    };
    self.postMessage({ type: 'ready' });
  `;
}

async function createBarrierWorkerPool(blobUrl, count) {
  const workers = [];
  const readyPromises = [];
  for (let i = 0; i < count; i++) {
    const w = new Worker(blobUrl);
    workers.push(w);
    readyPromises.push(
      new Promise((res, rej) => {
        w.onmessage = (ev) => {
          if (ev.data?.type === 'ready') res();
        };
        w.onerror = (err) => rej(err);
      })
    );
  }
  await Promise.all(readyPromises);
  return workers;
}

function runPoolBurst(workers, durationMs, sampleWindowMs) {
  const promises = workers.map(
    (w) =>
      new Promise((res, rej) => {
        w.onmessage = (ev) => {
          if (ev.data?.type === 'done') res(ev.data);
        };
        w.onerror = (err) => rej(err);
      })
  );
  // Broadcast start after every worker is ready (barrier sync)
  for (const w of workers) {
    w.postMessage({ type: 'start', durationMs, sampleWindowMs });
  }
  return Promise.all(promises);
}

export async function runCpuBenchmark(threads, durationMs, onProgress) {
  const blobUrl = URL.createObjectURL(new Blob([cpuWorkerSource()], { type: 'application/javascript' }));
  const totalMs = durationMs * 2;
  const globalStart = performance.now();
  const timer = setInterval(() => {
    onProgress?.(Math.min(100, ((performance.now() - globalStart) / totalMs) * 100));
  }, 150);

  async function runPass(n) {
    const workers = await createBarrierWorkerPool(blobUrl, n);
    let results = [];
    try {
      const sampleWindowMs = Math.max(500, Math.floor(durationMs / 5));
      results = await runPoolBurst(workers, durationMs, sampleWindowMs);
    } finally {
      workers.forEach((w) => w.terminate());
    }

    // Use pure in-worker compute timing (excludes Worker spawn overhead)
    const ups = results.reduce(
      (sum, r) => sum + r.units / Math.max(0.001, (r.elapsedMs || durationMs) / 1000),
      0
    );

    // Aggregate per-window samples across workers
    const maxLen = Math.max(0, ...results.map((r) => r.samples?.length || 0));
    const samples = [];
    for (let i = 0; i < maxLen; i++) {
      let sum = 0;
      let count = 0;
      for (const r of results) {
        if (r.samples && i < r.samples.length) {
          sum += r.samples[i];
          count++;
        }
      }
      if (count > 0) samples.push(sum);
    }

    return { ups, samples };
  }

  try {
    const single = await runPass(1);
    const multi = await runPass(Math.max(1, threads));
    onProgress?.(100);
    return {
      singleUps: single.ups,
      multiUps: multi.ups,
      singleSamples: single.samples,
      multiSamples: multi.samples,
      threads: Math.max(1, threads),
      durationMs: totalMs,
    };
  } finally {
    clearInterval(timer);
    URL.revokeObjectURL(blobUrl);
  }
}

/**
 * Repeated short multi-core CPU bursts using a single persistent Worker pool
 * (no spawn/terminate gaps between bursts) to detect sustained-load throughput decay.
 */
export async function runThermalStabilityTest(
  threads,
  intervals = 8,
  intervalMs = 1500,
  onProgress,
  onSample
) {
  const safeThreads = Math.max(1, threads || navigator.hardwareConcurrency || 4);
  const blobUrl = URL.createObjectURL(new Blob([cpuWorkerSource()], { type: 'application/javascript' }));
  const samples = [];
  let workers = [];

  try {
    workers = await createBarrierWorkerPool(blobUrl, safeThreads);
    for (let idx = 0; idx < intervals; idx++) {
      const results = await runPoolBurst(workers, intervalMs, intervalMs + 100);
      const ups = results.reduce(
        (sum, r) => sum + r.units / Math.max(0.001, (r.elapsedMs || intervalMs) / 1000),
        0
      );
      const sample = {
        index: idx + 1,
        elapsedSec: Number((((idx + 1) * intervalMs) / 1000).toFixed(1)),
        ups,
      };
      samples.push(sample);
      onSample?.(sample, [...samples]);
      onProgress?.(Math.min(100, ((idx + 1) / intervals) * 100));
    }
  } finally {
    workers.forEach((w) => w.terminate());
    URL.revokeObjectURL(blobUrl);
  }

  return { samples, threads: safeThreads, intervals, intervalMs };
}

/* -------------------------------------------------------------------------- */
/* WebGPU Compute Shader Benchmark (primary path)                             */
/* -------------------------------------------------------------------------- */

const WGSL_COMPUTE = /* wgsl */ `
struct Params {
  width: u32,
  height: u32,
  steps: u32,
  timeBits: f32,
};

@group(0) @binding(0) var<uniform> params: Params;
@group(0) @binding(1) var<storage, read_write> outBuf: array<f32>;

fn hash3(p: vec3<f32>) -> f32 {
  var q = fract(p * 0.3183099 + vec3<f32>(0.71, 0.113, 0.419));
  q *= 17.0;
  return fract(q.x * q.y * q.z * (q.x + q.y + q.z));
}

fn noise3(x: vec3<f32>) -> f32 {
  let i = floor(x);
  var f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hash3(i + vec3<f32>(0.0, 0.0, 0.0)), hash3(i + vec3<f32>(1.0, 0.0, 0.0)), f.x),
      mix(hash3(i + vec3<f32>(0.0, 1.0, 0.0)), hash3(i + vec3<f32>(1.0, 1.0, 0.0)), f.x),
      f.y
    ),
    mix(
      mix(hash3(i + vec3<f32>(0.0, 0.0, 1.0)), hash3(i + vec3<f32>(1.0, 0.0, 1.0)), f.x),
      mix(hash3(i + vec3<f32>(0.0, 1.0, 1.0)), hash3(i + vec3<f32>(1.0, 1.0, 1.0)), f.x),
      f.y
    ),
    f.z
  );
}

fn fbm3(p_in: vec3<f32>) -> f32 {
  var p = p_in;
  var v = 0.0;
  var a = 0.5;
  for (var i = 0; i < 5; i = i + 1) {
    v += a * noise3(p);
    p = p * 2.03 + vec3<f32>(1.7, 9.2, -3.1);
    a *= 0.5;
  }
  return v;
}

@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>) {
  let idx = gid.x;
  let total = params.width * params.height;
  if (idx >= total) {
    return;
  }
  let x = f32(idx % params.width);
  let y = f32(idx / params.width);
  let invH = 1.0 / max(1.0, f32(params.height));
  let uv = vec2<f32>((x - 0.5 * f32(params.width)) * invH, (y - 0.5 * f32(params.height)) * invH);

  let ro = vec3<f32>(0.0, 0.0, -3.2);
  let rd = normalize(vec3<f32>(uv, 1.4));
  let stepLen = 6.0 / max(1.0, f32(params.steps));
  var t = 0.4;
  var acc = 0.0;
  for (var i: u32 = 0u; i < params.steps; i = i + 1u) {
    let pos = ro + rd * t;
    let d = fbm3(pos * 1.3 + vec3<f32>(0.0, params.timeBits * 0.15, 0.0));
    acc += smoothstep(0.45, 0.95, d) * 0.35;
    t += stepLen;
  }
  outBuf[idx] = acc;
}
`;

export async function runWebGpuComputeBenchmark(width, height, complexity, durationMs, onProgress) {
  if (!navigator.gpu) {
    return { supported: false, reason: 'WebGPU API not available in this browser.' };
  }

  let adapter = null;
  let device = null;
  try {
    adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      return { supported: false, reason: 'No compatible WebGPU adapter found.' };
    }
    device = await adapter.requestDevice();
  } catch (err) {
    return { supported: false, reason: err?.message || 'WebGPU device creation failed.' };
  }

  try {
    const pixelCount = width * height;
    const maxBufferSize = device.limits?.maxStorageBufferBindingSize || 128 * 1024 * 1024;
    // Scale internal dispatch safely if 4K float storage exceeds device limit
    const neededBytes = pixelCount * 4;
    const workScale = neededBytes > maxBufferSize ? Math.sqrt(maxBufferSize / neededBytes) : 1;
    const dispW = Math.max(64, Math.floor(width * workScale));
    const dispH = Math.max(64, Math.floor(height * workScale));
    const totalInvocations = dispW * dispH;
    const storageBytes = totalInvocations * 4;

    const module = device.createShaderModule({ code: WGSL_COMPUTE });
    const pipeline = device.createComputePipeline({
      layout: 'auto',
      compute: { module, entryPoint: 'main' },
    });

    const uniformBuf = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
    const storageBuf = device.createBuffer({
      size: storageBytes,
      usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
    });
    const readbackBuf = device.createBuffer({
      size: 16,
      usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
    });

    const bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: uniformBuf } },
        { binding: 1, resource: { buffer: storageBuf } },
      ],
    });

    const workgroups = Math.ceil(totalInvocations / 64);
    const paramData = new ArrayBuffer(16);
    const u32View = new Uint32Array(paramData);
    const f32View = new Float32Array(paramData);
    u32View[0] = dispW;
    u32View[1] = dispH;
    u32View[2] = complexity;

    const start = performance.now();
    const warmupMs = 600;
    const deadline = start + durationMs;
    let frames = 0;
    let measuredFrames = 0;
    let measureStart = 0;
    let t = 0;
    const fpsSamples = [];
    let intervalStart = 0;
    let intervalFrames = 0;

    while (performance.now() < deadline) {
      t += 0.016;
      f32View[3] = t;
      device.queue.writeBuffer(uniformBuf, 0, paramData);

      const encoder = device.createCommandEncoder();
      const pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.dispatchWorkgroups(workgroups);
      pass.end();
      encoder.copyBufferToBuffer(storageBuf, 0, readbackBuf, 0, 16);
      device.queue.submit([encoder.finish()]);

      await readbackBuf.mapAsync(GPUMapMode.READ);
      readbackBuf.unmap();

      const now = performance.now();
      frames += 1;
      if (measureStart === 0 && now - start >= warmupMs) {
        measureStart = now;
        intervalStart = now;
        measuredFrames = 0;
        intervalFrames = 0;
      } else if (measureStart > 0) {
        measuredFrames += 1;
        intervalFrames += 1;
        if (now - intervalStart >= 750) {
          fpsSamples.push(intervalFrames / ((now - intervalStart) / 1000));
          intervalStart = now;
          intervalFrames = 0;
        }
      }
      onProgress?.(Math.min(100, ((now - start) / durationMs) * 100));
    }

    const measSec =
      measureStart > 0
        ? (performance.now() - measureStart) / 1000
        : (performance.now() - start) / 1000;
    // Report actual achieved resolution, workgroups, and unscaled FPS honestly
    const avgFps = measSec > 0 ? measuredFrames / measSec : 0;
    const clamped = dispW !== width || dispH !== height;

    uniformBuf.destroy();
    storageBuf.destroy();
    readbackBuf.destroy();
    device.destroy();

    return {
      avgFps,
      frames,
      width: dispW,
      height: dispH,
      requestedWidth: width,
      requestedHeight: height,
      workgroups,
      clamped,
      complexity,
      supported: true,
      engine: 'WebGPU',
      samples: fpsSamples,
    };
  } catch (err) {
    try {
      device?.destroy();
    } catch {
      // ignore
    }
    return { supported: false, reason: err?.message || 'WebGPU compute shader failed.' };
  }
}

/* -------------------------------------------------------------------------- */
/* WebGL2 Volumetric Ray-March Fallback                                       */
/* -------------------------------------------------------------------------- */

const VERT = `#version 300 es
precision highp float;
const vec2 verts[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
void main(){ gl_Position = vec4(verts[gl_VertexID], 0.0, 1.0); }`;

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes; uniform float uTime; uniform int uComplexity;

float hash(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x){
  vec3 i = floor(x); vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                 mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                 mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++){ v += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, -3.1); a *= 0.5; }
  return v;
}
void main(){
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(0.0, 0.0, -3.2);
  vec3 rd = normalize(vec3(uv, 1.4));
  float ang = uTime * 0.2;
  float ca = cos(ang), sa = sin(ang);
  mat2 rot = mat2(ca, -sa, sa, ca);
  ro.xz *= rot; rd.xz *= rot;

  int steps = uComplexity;
  float stepLen = 6.0 / float(steps);
  vec4 acc = vec4(0.0);
  float t = 0.4;
  for (int i = 0; i < 1024; i++){
    if (i >= steps) break;
    vec3 pos = ro + rd * t;
    float d = fbm(pos * 1.3 + vec3(0.0, uTime * 0.15, 0.0));
    d = smoothstep(0.45, 0.95, d);
    if (d > 0.001){
      float lt = clamp(d * 1.4, 0.0, 1.0);
      vec3 col = mix(vec3(0.15, 0.2, 0.45), vec3(1.0, 0.85, 0.6), lt);
      float alpha = d * 0.35;
      acc.rgb += (1.0 - acc.a) * col * alpha;
      acc.a += (1.0 - acc.a) * alpha;
    }
    t += stepLen;
  }
  vec3 bg = mix(vec3(0.015, 0.02, 0.05), vec3(0.2, 0.12, 0.25), clamp(uv.y + 0.5, 0.0, 1.0));
  outColor = vec4(acc.rgb + (1.0 - acc.a) * bg, 1.0);
}`;

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(s) || 'shader compile failed');
  }
  return s;
}

export async function runGpuBenchmark(
  canvasOrId,
  width,
  height,
  complexity,
  durationMs,
  onProgress,
  { preferWebGpu = true, onEngine } = {}
) {
  let fallbackReason = null;

  if (preferWebGpu && navigator.gpu) {
    onEngine?.('WebGPU');
    const webgpuResult = await runWebGpuComputeBenchmark(
      width,
      height,
      complexity,
      durationMs,
      onProgress
    );
    if (webgpuResult.supported) {
      return { ...webgpuResult, fallbackReason: null };
    }
    fallbackReason = webgpuResult.reason || 'WebGPU unavailable';
  }

  onEngine?.('WebGL2');
  const canvas =
    typeof canvasOrId === 'string' ? document.getElementById(canvasOrId) : canvasOrId;
  const fail = {
    avgFps: 0,
    frames: 0,
    width,
    height,
    complexity,
    supported: false,
    engine: 'WebGL2',
    samples: [],
    fallbackReason,
  };
  if (!canvas) return fail;
  const gl = canvas.getContext('webgl2');
  if (!gl) return fail;
  canvas.width = width;
  canvas.height = height;

  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compileShader(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compileShader(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return fail;
  } catch {
    return fail;
  }

  gl.useProgram(prog);
  const uRes = gl.getUniformLocation(prog, 'uRes');
  const uTime = gl.getUniformLocation(prog, 'uTime');
  const uComplexity = gl.getUniformLocation(prog, 'uComplexity');
  gl.viewport(0, 0, width, height);
  gl.uniform2f(uRes, width, height);
  gl.uniform1i(uComplexity, complexity);

  const start = performance.now();
  const warmupMs = 700;
  const deadline = start + durationMs;
  let frames = 0;
  let measuredFrames = 0;
  let measureStart = 0;
  let intervalStart = 0;
  let intervalFrames = 0;
  const fpsSamples = [];
  let t = 0;
  const pixel = new Uint8Array(4);

  while (performance.now() < deadline) {
    const chunkEnd = Math.min(deadline, performance.now() + 16);
    do {
      t += 0.016;
      gl.uniform1f(uTime, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const now = performance.now();
      frames += 1;
      if (measureStart === 0 && now - start >= warmupMs) {
        measureStart = now;
        intervalStart = now;
        measuredFrames = 0;
        intervalFrames = 0;
      } else if (measureStart > 0) {
        measuredFrames += 1;
        intervalFrames += 1;
        if (now - intervalStart >= 750) {
          fpsSamples.push(intervalFrames / ((now - intervalStart) / 1000));
          intervalStart = now;
          intervalFrames = 0;
        }
      }
    } while (performance.now() < chunkEnd);
    onProgress?.(Math.min(100, ((performance.now() - start) / durationMs) * 100));
    await new Promise((r) => setTimeout(r, 0));
  }

  // Single GPU pipeline flush/sync at the end of the measurement window
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);

  const measSec =
    measureStart > 0
      ? (performance.now() - measureStart) / 1000
      : (performance.now() - start) / 1000;
  const avgFps = measSec > 0 ? measuredFrames / measSec : 0;
  return {
    avgFps,
    frames,
    width,
    height,
    complexity,
    supported: true,
    engine: 'WebGL2',
    samples: fpsSamples,
    fallbackReason,
  };
}

function measureBandwidth() {
  // Allocate 128 MB to exceed typical CPU L3 caches; fall back to 64 MB on low-RAM mobile
  const MB_128_ELEMS = 16 * 1024 * 1024;
  const MB_64_ELEMS = 8 * 1024 * 1024;
  const STRIDE = 8; // 8 * 8 bytes = 64-byte cache line stride
  let a;
  let bufferMb = 128;
  try {
    a = new Float64Array(MB_128_ELEMS);
  } catch (err) {
    if (err instanceof RangeError) {
      bufferMb = 64;
      a = new Float64Array(MB_64_ELEMS);
    } else {
      throw err;
    }
  }

  const n = a.length;
  const bytes = n * 8; // Each strided access pulls/writes back a full 64-byte cache line
  const passes = 5;
  const writeSamples = [];
  const readSamples = [];
  let checksum = 0;

  for (let p = 0; p < passes; p++) {
    let t = performance.now();
    for (let i = 0; i < n; i += STRIDE) a[i] = i * 1.0001 + p;
    const wt = Math.max(0.01, performance.now() - t);
    writeSamples.push(bytes / (wt / 1000) / 1e9);

    t = performance.now();
    let s = 0;
    for (let i = 0; i < n; i += STRIDE) s += a[i];
    const rt = Math.max(0.01, performance.now() - t);
    readSamples.push(bytes / (rt / 1000) / 1e9);
    checksum += s;
  }

  const avg = (arr) => arr.reduce((x, y) => x + y, 0) / arr.length;
  return {
    write: avg(writeSamples),
    read: avg(readSamples),
    writeSamples,
    readSamples,
    bufferMb,
    strideBytes: STRIDE * 8,
    checksum,
  };
}

export async function runMemoryTest(targetMb, onProgress) {
  const chunkMb = 32;
  const chunkBytes = chunkMb * 1048576;
  const chunks = [];
  let allocated = 0;
  let oom = false;
  try {
    while (allocated < targetMb) {
      const buf = new Uint8Array(chunkBytes);
      for (let i = 0; i < buf.length; i += 4096) buf[i] = i & 0xff;
      chunks.push(buf);
      allocated += chunkMb;
      onProgress?.(Math.min(100, (allocated / targetMb) * 100));
      if (allocated % 128 === 0) {
        await new Promise((r) => setTimeout(r, 0));
      }
    }
  } catch {
    oom = true;
  }

  const bw = measureBandwidth();
  chunks.length = 0;
  let heapLimitMb = 0;
  try {
    if (performance.memory) {
      heapLimitMb = Math.round(performance.memory.jsHeapSizeLimit / 1048576);
    }
  } catch {
    // ignore
  }

  return {
    peakMb: allocated,
    oom,
    writeGBs: bw.write,
    readGBs: bw.read,
    writeSamples: bw.writeSamples,
    readSamples: bw.readSamples,
    bufferMb: bw.bufferMb,
    strideBytes: bw.strideBytes,
    heapLimitMb,
  };
}
