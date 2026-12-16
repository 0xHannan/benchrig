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

// Compute
const REFERENCE_SINGLE_UPS = 7000.0;
const GEEKBENCH_FACTOR = 1.5;

export function cpuSingleScore(singleUps) {
  return (singleUps / REFERENCE_SINGLE_UPS) * 1000.0;
}

export function cpuMultiScore(multiUps) {
  return (multiUps / REFERENCE_SINGLE_UPS) * 1000.0;
}

export function cpuEstGeekbench(score) {
  return score * GEEKBENCH_FACTOR;
}

const GPU_DIVISOR = 1.25e6;

export function gpuScore(avgFps, width, height, complexity) {
  const workPerSec = width * height * Math.max(1, complexity) * avgFps;
  const mpx = (width * height) / 1_000_000.0;
  const calib =
    mpx < 1.5 ? 1.287 :
    mpx < 3.0 ? 1.003 :
    mpx < 6.0 ? 0.940 :
    0.901;
  return (workPerSec / GPU_DIVISOR) * calib;
}

export function memoryScore(writeGBs, readGBs, peakMb) {
  const bandwidth = (writeGBs + readGBs) / 2.0;
  return bandwidth * 1000.0 + peakMb;
}
