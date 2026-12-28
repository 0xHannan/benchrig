/**
 * Web Audio API + MediaDevices bridge for audio diagnostics.
 */

let ctx = null;
let active = [];
let activeTimer = 0;
let micStream = null;
let analyser = null;
let loopbackSrc = null;
let balancePanner = null;
let selectedOutputId = '';

function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function isIOSDevice() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1)
  );
}

export function getSelectedOutputId() {
  return selectedOutputId;
}

export async function enumerateAudioDevices() {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return { inputs: [], outputs: [], canSetSinkId: false, error: 'MediaDevices API unavailable.' };
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const inputs = devices
      .filter((d) => d.kind === 'audioinput')
      .map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || `Microphone ${i + 1}`,
        groupId: d.groupId,
      }));
    const outputs = devices
      .filter((d) => d.kind === 'audiooutput')
      .map((d, i) => ({
        deviceId: d.deviceId,
        label: d.label || `Speaker / Output ${i + 1}`,
        groupId: d.groupId,
      }));
    const audioCtxProto = window.AudioContext?.prototype || window.webkitAudioContext?.prototype;
    const canSetSinkId = Boolean(
      (audioCtxProto && typeof audioCtxProto.setSinkId === 'function') ||
        (typeof HTMLMediaElement !== 'undefined' &&
          typeof HTMLMediaElement.prototype.setSinkId === 'function')
    );
    return { inputs, outputs, canSetSinkId, error: '' };
  } catch (err) {
    return {
      inputs: [],
      outputs: [],
      canSetSinkId: false,
      error: err?.message || 'Could not enumerate audio devices.',
    };
  }
}

export async function setAudioOutputDevice(deviceId, mediaElement = null) {
  selectedOutputId = deviceId || '';
  let appliedCtx = false;
  let appliedEl = false;
  try {
    const c = getCtx();
    if (typeof c.setSinkId === 'function') {
      await c.setSinkId(selectedOutputId);
      appliedCtx = true;
    }
  } catch (err) {
    if (!mediaElement) {
      return {
        ok: false,
        method: 'none',
        error: err?.message || 'Output device switching failed on AudioContext.',
      };
    }
  }
  if (mediaElement && typeof mediaElement.setSinkId === 'function') {
    try {
      await mediaElement.setSinkId(selectedOutputId);
      appliedEl = true;
    } catch (err) {
      if (!appliedCtx) {
        return {
          ok: false,
          method: 'none',
          error: err?.message || 'Output device switching failed.',
        };
      }
    }
  }
  if (appliedCtx || appliedEl) {
    return {
      ok: true,
      method: appliedCtx ? 'AudioContext.setSinkId' : 'HTMLMediaElement.setSinkId',
      error: '',
    };
  }
  return {
    ok: false,
    method: 'unsupported',
    error: 'setSinkId is not supported in this browser (Chromium-only feature).',
  };
}

export function playQuickBeep(freq = 660, durationMs = 450) {
  stopPlayback();
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const now = c.currentTime;
  const dur = Math.max(0.1, durationMs / 1000);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.24, now + 0.03);
  gain.gain.setValueAtTime(0.24, Math.max(now + 0.04, now + dur - 0.05));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
  active = [osc, gain];
  return new Promise((resolve) => {
    setTimeout(() => {
      if (active[0] === osc) active = [];
      resolve(true);
    }, durationMs + 30);
  });
}

export function getMaxChannels() {
  try {
    return getCtx().destination.maxChannelCount || 2;
  } catch {
    return 2;
  }
}

export function stopPlayback() {
  if (activeTimer) {
    clearInterval(activeTimer);
    activeTimer = 0;
  }
  for (const n of active) {
    try {
      if (n.stop) n.stop();
    } catch {
      // already stopped
    }
    try {
      n.disconnect();
    } catch {
      // noop
    }
  }
  active = [];
  balancePanner = null;
}

export function startBalanceTone(freq = 440) {
  stopPlayback();
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  const panner = c.createStereoPanner();
  osc.frequency.value = freq;
  gain.gain.value = 0.16;
  osc.connect(gain).connect(panner).connect(c.destination);
  osc.start();
  balancePanner = panner;
  active = [osc, gain, panner];
}

export function setPan(value) {
  if (balancePanner) {
    balancePanner.pan.value = Math.max(-1, Math.min(1, value));
  }
}

export function playChannelTone(channelIndex, totalChannels, freq = 440) {
  stopPlayback();
  const c = getCtx();
  const n = Math.max(2, Math.min(totalChannels, c.destination.maxChannelCount || 2));
  try {
    c.destination.channelCount = n;
    c.destination.channelCountMode = 'explicit';
    c.destination.channelInterpretation = 'discrete';
  } catch {
    // device may not allow
  }

  const merger = c.createChannelMerger(n);
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.value = 0.0001;
  osc.connect(gain);
  gain.connect(merger, 0, Math.min(channelIndex, n - 1));
  merger.connect(c.destination);
  osc.start();
  gain.gain.exponentialRampToValueAtTime(0.2, c.currentTime + 0.04);
  active = [osc, gain, merger];
}

export function playPannedTone(pan, freq = 440) {
  stopPlayback();
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  const panner = c.createStereoPanner();
  panner.pan.value = Math.max(-1, Math.min(1, pan));
  osc.frequency.value = freq;
  gain.gain.value = 0.18;
  osc.connect(gain).connect(panner).connect(c.destination);
  osc.start();
  active = [osc, gain, panner];
}

export function startSpatialSweep() {
  stopPlayback();
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  const panner = c.createPanner();
  panner.panningModel = 'HRTF';
  panner.distanceModel = 'inverse';
  osc.type = 'triangle';
  osc.frequency.value = 320;
  gain.gain.value = 0.22;
  osc.connect(gain).connect(panner).connect(c.destination);
  osc.start();
  const start = performance.now();
  activeTimer = setInterval(() => {
    const a = ((performance.now() - start) / 1000) * 1.6;
    if (panner.positionX) {
      panner.positionX.value = Math.cos(a) * 4;
      panner.positionZ.value = Math.sin(a) * 4;
      panner.positionY.value = 0;
    } else {
      panner.setPosition(Math.cos(a) * 4, 0, Math.sin(a) * 4);
    }
  }, 40);
  active = [osc, gain, panner];
}

export async function startMicCapture(deviceId = '') {
  try {
    stopMicCapture();
    const audioConstraints = {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    };
    if (deviceId) {
      audioConstraints.deviceId = { exact: deviceId };
    }
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: audioConstraints,
    });
    const c = getCtx();
    const src = c.createMediaStreamSource(micStream);
    analyser = c.createAnalyser();
    analyser.fftSize = 1024;
    src.connect(analyser);
    analyser._src = src;
    return true;
  } catch {
    return false;
  }
}

export function stopMicCapture() {
  stopLoopback();
  if (micStream) {
    micStream.getTracks().forEach((t) => t.stop());
    micStream = null;
  }
  analyser = null;
}

export function startLoopback() {
  if (!analyser || !analyser._src) return;
  stopLoopback();
  loopbackSrc = analyser._src;
  try {
    loopbackSrc.connect(getCtx().destination);
  } catch {
    // noop
  }
}

export function stopLoopback() {
  if (loopbackSrc) {
    try {
      loopbackSrc.disconnect(getCtx().destination);
    } catch {
      // noop
    }
    loopbackSrc = null;
  }
}

export function getMicLevelDb() {
  if (!analyser) return -96;
  const data = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(data);
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    const v = data[i];
    sum += v * v;
  }
  const rms = Math.sqrt(sum / data.length);
  if (rms <= 0) return -96;
  return Math.max(-96, Math.min(0, 20 * Math.log10(rms)));
}

export function getMicWaveform() {
  if (!analyser) return [];
  const data = new Uint8Array(analyser.fftSize);
  analyser.getByteTimeDomainData(data);
  const points = 72;
  const step = Math.max(1, Math.floor(data.length / points));
  const out = [];
  for (let i = 0; i < points; i++) {
    out.push(data[i * step]);
  }
  return out;
}

function generateLogChirp(sampleRate, f0 = 800, f1 = 4000, durationSec = 0.04) {
  const length = Math.max(1, Math.round(sampleRate * durationSec));
  const chirp = new Float32Array(length);
  const beta = Math.log(f1 / f0) / durationSec;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const phase = (2 * Math.PI * f0 * (Math.exp(beta * t) - 1)) / beta;
    const hann = 0.5 * (1 - Math.cos((2 * Math.PI * i) / Math.max(1, length - 1)));
    chirp[i] = Math.sin(phase) * hann;
  }
  return chirp;
}

export async function measureEchoLatency() {
  const c = getCtx();
  if (!micStream || !analyser || !analyser._src) {
    return {
      latencyMs: null,
      confidence: 0,
      snrDb: 0,
      error: 'Microphone capture is not active.',
    };
  }

  const sampleRate = c.sampleRate;
  const chirpDurationSec = 0.04;
  const refChirp = generateLogChirp(sampleRate, 800, 4000, chirpDurationSec);
  const refLen = refChirp.length;
  let refEnergy = 0;
  for (let i = 0; i < refLen; i++) {
    refEnergy += refChirp[i] * refChirp[i];
  }

  const noiseFloorMs = 100;
  const minLagMs = 5;
  const maxLagMs = 500;
  const noiseFloorSamples = Math.round((noiseFloorMs / 1000) * sampleRate);
  const postChirpSamples = Math.round(((maxLagMs + 60) / 1000) * sampleRate) + refLen;
  const totalSamplesNeeded = noiseFloorSamples + postChirpSamples;
  const captured = new Float32Array(totalSamplesNeeded);

  const processor = c.createScriptProcessor(1024, 1, 1);
  const silentGain = c.createGain();
  silentGain.gain.value = 0;

  let writeIdx = 0;
  let chirpStarted = false;
  let chirpStartSample = 0;
  let finished = false;
  let chirpSrc = null;
  let chirpGain = null;

  const cleanup = () => {
    try {
      processor.onaudioprocess = null;
      analyser._src?.disconnect(processor);
    } catch {
      // noop
    }
    try {
      processor.disconnect();
    } catch {
      // noop
    }
    try {
      silentGain.disconnect();
    } catch {
      // noop
    }
    try {
      if (chirpSrc) chirpSrc.stop();
    } catch {
      // noop
    }
    try {
      chirpSrc?.disconnect();
      chirpGain?.disconnect();
    } catch {
      // noop
    }
  };

  try {
    await new Promise((resolve) => {
      const safetyTimer = setTimeout(() => {
        if (!finished) {
          finished = true;
          resolve();
        }
      }, 2000);

      processor.onaudioprocess = (ev) => {
        if (finished) return;
        const input = ev.inputBuffer.getChannelData(0);
        const remaining = totalSamplesNeeded - writeIdx;
        const toCopy = Math.min(input.length, remaining);
        if (toCopy > 0) {
          captured.set(input.subarray(0, toCopy), writeIdx);
          writeIdx += toCopy;
        }

        if (!chirpStarted && writeIdx >= noiseFloorSamples) {
          chirpStarted = true;
          chirpStartSample = writeIdx;
          const buf = c.createBuffer(1, refLen, sampleRate);
          buf.copyToChannel(refChirp, 0);
          chirpSrc = c.createBufferSource();
          chirpSrc.buffer = buf;
          chirpGain = c.createGain();
          chirpGain.gain.value = 0.7;
          chirpSrc.connect(chirpGain).connect(c.destination);
          chirpSrc.start();
        }

        if (writeIdx >= totalSamplesNeeded) {
          finished = true;
          clearTimeout(safetyTimer);
          resolve();
        }
      };

      analyser._src.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(c.destination);
    });
  } finally {
    cleanup();
  }

  if (!chirpStarted || writeIdx < chirpStartSample + Math.round((minLagMs / 1000) * sampleRate) + refLen) {
    return {
      latencyMs: null,
      confidence: 0,
      snrDb: 0,
      error: 'Insufficient audio captured for echo correlation.',
    };
  }

  // Ambient noise floor RMS
  let noiseSumSq = 0;
  const noiseCount = Math.min(noiseFloorSamples, writeIdx);
  for (let i = 0; i < noiseCount; i++) {
    noiseSumSq += captured[i] * captured[i];
  }
  const noiseRms = Math.sqrt(noiseSumSq / Math.max(1, noiseCount));

  // Normalized cross-correlation across lags 5 ms .. 500 ms
  const minLag = Math.round((minLagMs / 1000) * sampleRate);
  const availablePost = writeIdx - chirpStartSample - refLen;
  const maxLag = Math.min(Math.round((maxLagMs / 1000) * sampleRate), availablePost);

  if (maxLag <= minLag || refEnergy <= 0) {
    return {
      latencyMs: null,
      confidence: 0,
      snrDb: 0,
      error: 'Captured window too short for echo correlation.',
    };
  }

  const lagCount = maxLag - minLag + 1;
  const corrValues = new Float32Array(lagCount);
  let bestLag = minLag;
  let bestPeak = 0;
  let bestWinRms = 0;

  for (let idx = 0; idx < lagCount; idx++) {
    const lag = minLag + idx;
    const base = chirpStartSample + lag;
    let dot = 0;
    let winEnergy = 0;
    for (let j = 0; j < refLen; j++) {
      const s = captured[base + j];
      dot += s * refChirp[j];
      winEnergy += s * s;
    }
    const denom = Math.sqrt(refEnergy * winEnergy);
    const ncc = denom > 1e-12 ? Math.abs(dot / denom) : 0;
    corrValues[idx] = ncc;
    if (ncc > bestPeak) {
      bestPeak = ncc;
      bestLag = lag;
      bestWinRms = Math.sqrt(winEnergy / refLen);
    }
  }

  // Compute sidelobe RMS excluding +/- 4 ms main lobe around bestPeak
  const guardSamples = Math.round(sampleRate * 0.004);
  const bestIdx = bestLag - minLag;
  let sidelobeSumSq = 0;
  let sidelobeCount = 0;
  for (let idx = 0; idx < lagCount; idx++) {
    if (Math.abs(idx - bestIdx) <= guardSamples) continue;
    const v = corrValues[idx];
    sidelobeSumSq += v * v;
    sidelobeCount++;
  }
  const sidelobeRms =
    sidelobeCount > 0 ? Math.sqrt(sidelobeSumSq / sidelobeCount) : 1e-6;
  const snrDb =
    bestPeak > 0 ? 20 * Math.log10(bestPeak / Math.max(1e-6, sidelobeRms)) : 0;
  const energyRatioDb =
    bestWinRms > 0 ? 20 * Math.log10(bestWinRms / Math.max(1e-7, noiseRms)) : -96;

  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const peakScore = clamp01((bestPeak - 0.12) / 0.48);
  const snrScore = clamp01((snrDb - 6) / 14);
  const energyGate = clamp01((energyRatioDb - 3) / 9);
  const confidence = energyGate * (0.55 * peakScore + 0.45 * snrScore);

  if (bestPeak < 0.18 || snrDb < 8 || energyRatioDb < 3 || confidence < 0.15) {
    return {
      latencyMs: null,
      confidence: 0,
      snrDb: Number.isFinite(snrDb) ? Number(snrDb.toFixed(1)) : 0,
      error: 'No clear echo peak detected above the ambient noise floor.',
    };
  }

  return {
    latencyMs: (bestLag / sampleRate) * 1000,
    confidence: Number(confidence.toFixed(3)),
    snrDb: Number(snrDb.toFixed(1)),
    error: null,
  };
}

export function getSystemLatency() {
  const c = getCtx();
  return ((c.baseLatency || 0) + (c.outputLatency || 0)) * 1000;
}
