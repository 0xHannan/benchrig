// Audio
export function calculateEchoLatency(roundTripMs, correlationPeak) {
  return {
    roundTripMs,
    confidence: Math.max(0, Math.min(1, correlationPeak)),
  };
}

// Monitor
export function calculateRefreshRate(measuredHz, expectedHz) {
  return {
    measuredHz,
    expectedHz,
    deltaHz: measuredHz - expectedHz,
  };
}

export function fromFrameDeltas(frameDeltasMs) {
  if (!frameDeltasMs || frameDeltasMs.length === 0) return 0;
  const avg = frameDeltasMs.reduce((a, b) => a + b, 0) / frameDeltasMs.length;
  return avg <= 0 ? 0 : 1000.0 / avg;
}

// Statistics / Confidence helper
export function computeStats(samples) {
  const clean = (Array.isArray(samples) ? samples : []).filter(
    (v) => typeof v === 'number' && Number.isFinite(v)
  );
  if (clean.length === 0) {
    return {
      count: 0,
      mean: 0,
      median: 0,
      stddev: 0,
      cvPercent: 0,
      min: 0,
      max: 0,
      confidenceLabel: 'N/A',
    };
  }
  const sorted = [...clean].sort((a, b) => a - b);
  const count = sorted.length;
  const mean = sorted.reduce((a, b) => a + b, 0) / count;
  const mid = Math.floor(count / 2);
  const median = count % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  const variance = sorted.reduce((s, v) => s + (v - mean) * (v - mean), 0) / count;
  const stddev = Math.sqrt(variance);
  const cvPercent = Math.abs(mean) > 1e-9 ? (stddev / Math.abs(mean)) * 100 : 0;
  const min = sorted[0];
  const max = sorted[count - 1];

  let confidenceLabel = 'Low';
  if (count < 2) confidenceLabel = 'Single run';
  else if (cvPercent < 5) confidenceLabel = 'High';
  else if (cvPercent < 12) confidenceLabel = 'Moderate';

  return { count, mean, median, stddev, cvPercent, min, max, confidenceLabel };
}

// Compute — Honest relative BenchRig Index (no fabricated third-party conversion factors)
const REFERENCE_SINGLE_UPS = 7000.0;

export function cpuSingleScore(singleUps) {
  return (singleUps / REFERENCE_SINGLE_UPS) * 1000.0;
}

export function cpuMultiScore(multiUps) {
  return (multiUps / REFERENCE_SINGLE_UPS) * 1000.0;
}

const GPU_DIVISOR_WEBGL2 = 1.25e6;
const GPU_DIVISOR_WEBGPU = 1.25e6;

export function gpuScore(avgFps, width, height, complexity = 1, engine = 'webgl2') {
  const safeEngine = String(engine || 'webgl2').toLowerCase() === 'webgpu' ? 'webgpu' : 'webgl2';
  const workPerSec = width * height * Math.max(1, complexity) * Math.max(0, avgFps);
  const mpx = (width * height) / 1_000_000.0;
  const calib =
    mpx < 1.5 ? 1.287 :
    mpx < 3.0 ? 1.003 :
    mpx < 6.0 ? 0.940 :
    0.901;
  const divisor = safeEngine === 'webgpu' ? GPU_DIVISOR_WEBGPU : GPU_DIVISOR_WEBGL2;
  return (workPerSec / divisor) * calib;
}

export function memoryScore(writeGBs, readGBs) {
  const safeWrite = Math.max(0, Number(writeGBs) || 0);
  const safeRead = Math.max(0, Number(readGBs) || 0);
  return Math.round(((safeWrite + safeRead) / 2.0) * 100);
}
