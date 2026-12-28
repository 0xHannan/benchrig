/**
 * System & Software diagnostics helpers:
 *  - Browser fingerprint / surface SHA-256 hash (Canvas + WebGL + Audio + Navigator + Screen)
 *  - Font rendering check via Canvas width probing + optional window.queryLocalFonts()
 *  - Clock drift & timezone sanity check against GET /api/network/time (RTT/2 compensated)
 *  - Clipboard & permissions status query
 *  - Extension interference heuristic (bait DOM element + native function integrity)
 */

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function sha256Hex(text) {
  if (!crypto?.subtle?.digest) {
    // Simple non-crypto fallback if subtle is unavailable (e.g. insecure HTTP non-localhost)
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `fnv32-${(h >>> 0).toString(16).padStart(8, '0')}`;
  }
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function getCanvasSurface() {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 60;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'unavailable';
    ctx.textBaseline = 'top';
    ctx.font = '14px "Arial", sans-serif';
    ctx.fillStyle = '#f60';
    ctx.fillRect(100, 2, 70, 22);
    ctx.fillStyle = '#069';
    ctx.fillText('BenchRig FP 123456 ?!', 4, 10);
    ctx.fillStyle = 'rgba(102, 204, 0, 0.7)';
    ctx.fillText('BenchRig FP 123456 ?!', 6, 12);
    ctx.beginPath();
    ctx.arc(220, 30, 18, 0, Math.PI * 2);
    ctx.strokeStyle = '#4d0c12';
    ctx.stroke();
    return canvas.toDataURL();
  } catch {
    return 'unavailable';
  }
}

function getWebglSurface() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, summary: 'unavailable' };
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR);
    const renderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    const version = gl.getParameter(gl.VERSION);
    const exts = gl.getSupportedExtensions() || [];
    return {
      supported: true,
      vendor: String(vendor || ''),
      renderer: String(renderer || ''),
      version: String(version || ''),
      extensionsCount: exts.length,
      summary: `${vendor}|${renderer}|${version}|${exts.length}`,
    };
  } catch {
    return { supported: false, summary: 'unavailable' };
  }
}

async function getAudioSurface() {
  try {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) return 'unavailable';
    const ctx = new OfflineCtx(1, 4410, 44100);
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(10000, ctx.currentTime);
    const comp = ctx.createDynamicsCompressor();
    osc.connect(comp);
    comp.connect(ctx.destination);
    osc.start(0);
    const buffer = await ctx.startRendering();
    const channel = buffer.getChannelData(0);
    let sum = 0;
    for (let i = 500; i < Math.min(channel.length, 2500); i++) {
      sum += Math.abs(channel[i]);
    }
    return sum.toFixed(6);
  } catch {
    return 'unavailable';
  }
}

export async function collectBrowserFingerprint() {
  const canvasRaw = getCanvasSurface();
  const webgl = getWebglSurface();
  const audioRaw = await getAudioSurface();

  const navigatorSurface = {
    userAgent: navigator.userAgent,
    platform: navigator.platform || 'unknown',
    language: navigator.language,
    languages: (navigator.languages || []).join(', '),
    hardwareConcurrency: navigator.hardwareConcurrency || null,
    deviceMemory: navigator.deviceMemory || null,
    maxTouchPoints: navigator.maxTouchPoints || 0,
    cookieEnabled: Boolean(navigator.cookieEnabled),
  };

  const screenSurface = {
    width: window.screen.width,
    height: window.screen.height,
    availWidth: window.screen.availWidth,
    availHeight: window.screen.availHeight,
    colorDepth: window.screen.colorDepth,
    devicePixelRatio: window.devicePixelRatio || 1,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '',
  };

  const [canvasHash, webglHash, audioHash, combinedHash] = await Promise.all([
    sha256Hex(canvasRaw),
    sha256Hex(webgl.summary),
    sha256Hex(audioRaw),
    sha256Hex(
      JSON.stringify({
        canvas: canvasRaw,
        webgl: webgl.summary,
        audio: audioRaw,
        navigator: navigatorSurface,
        screen: screenSurface,
      })
    ),
  ]);

  return {
    hash: combinedHash,
    components: {
      canvas: canvasHash.slice(0, 16),
      webgl: webglHash.slice(0, 16),
      audio: audioHash.slice(0, 16),
      audioChecksum: audioRaw,
    },
    webgl,
    navigator: navigatorSurface,
    screen: screenSurface,
    generatedAt: new Date().toISOString(),
  };
}

export const DEFAULT_FONT_PROBES = [
  'Arial',
  'Helvetica Neue',
  'Segoe UI',
  'Roboto',
  'Inter',
  'Onest',
  'Newsreader',
  'Georgia',
  'Times New Roman',
  'Courier New',
  'Consolas',
  'JetBrains Mono',
  'Cascadia Code',
  'SF Pro Display',
  'Menlo',
  'Verdana',
  'Trebuchet MS',
  'Comic Sans MS',
  'Impact',
  'Tahoma',
];

export function probeFonts(fontList = DEFAULT_FONT_PROBES) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];
  const sample = 'mmmmmmmmmmlli10OQ@';
  const baseFamilies = ['monospace', 'sans-serif', 'serif'];
  const baselines = {};
  for (const base of baseFamilies) {
    ctx.font = `72px ${base}`;
    baselines[base] = ctx.measureText(sample).width;
  }

  return fontList.map((font) => {
    let detected = false;
    for (const base of baseFamilies) {
      ctx.font = `72px "${font}", ${base}`;
      const width = ctx.measureText(sample).width;
      if (Math.abs(width - baselines[base]) > 0.5) {
        detected = true;
        break;
      }
    }
    return { font, detected };
  });
}

export async function queryLocalFonts() {
  if (typeof window.queryLocalFonts !== 'function') {
    return { supported: false, families: [] };
  }
  const fonts = await window.queryLocalFonts();
  const families = [...new Set(fonts.map((f) => f.family).filter(Boolean))].sort();
  return { supported: true, count: fonts.length, families };
}

export async function checkClockDrift() {
  const timeUrl = API_BASE ? `${API_BASE}/api/network/time` : '/api/network/time';
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown';
  const utcOffsetMin = -new Date().getTimezoneOffset();

  const t0 = performance.now();
  const clientStartMs = Date.now();
  let serverTimeMs = null;
  let source = '';
  let rttMs = 0;
  let error = '';

  try {
    const res = await fetch(`${timeUrl}?r=${Math.random()}`, { cache: 'no-store' });
    rttMs = performance.now() - t0;
    const clientEndMs = Date.now();

    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = await res.json();
        const candidate =
          data.serverTimeMs ??
          data.nowMs ??
          data.timestamp ??
          data.now ??
          data.time ??
          data.iso ??
          data.serverTime;
        if (typeof candidate === 'number') {
          serverTimeMs = candidate;
          source = '/api/network/time (JSON)';
        } else if (typeof candidate === 'string') {
          const parsed = Date.parse(candidate);
          if (Number.isFinite(parsed)) {
            serverTimeMs = parsed;
            source = '/api/network/time (ISO)';
          }
        }
      }
      if (serverTimeMs == null) {
        const dateHeader = res.headers.get('date');
        if (dateHeader) {
          const parsed = Date.parse(dateHeader);
          if (Number.isFinite(parsed)) {
            serverTimeMs = parsed;
            source = 'HTTP Date header';
          }
        }
      }
    } else {
      const dateHeader = res.headers.get('date');
      if (dateHeader) {
        const parsed = Date.parse(dateHeader);
        if (Number.isFinite(parsed)) {
          serverTimeMs = parsed;
          source = 'HTTP Date header';
        }
      }
      if (serverTimeMs == null) {
        error = `Server returned HTTP ${res.status} without a readable timestamp.`;
      }
    }

    if (serverTimeMs != null) {
      // RTT/2 compensated client midpoint
      const clientMidMs = (clientStartMs + clientEndMs) / 2;
      const driftMs = Math.round(clientMidMs - serverTimeMs);
      const isLowResolution = source === 'HTTP Date header';
      return {
        ok: true,
        driftMs,
        rttMs: Math.round(rttMs * 10) / 10,
        serverTimeMs,
        clientTimeMs: Math.round(clientMidMs),
        source,
        isLowResolution,
        resolutionMs: isLowResolution ? 1000 : 1,
        timezone,
        utcOffsetMin,
        error: '',
      };
    }
  } catch (err) {
    error = err?.message || 'Unable to reach /api/network/time.';
  }

  return {
    ok: false,
    driftMs: null,
    rttMs: Math.round(rttMs * 10) / 10,
    serverTimeMs: null,
    clientTimeMs: Date.now(),
    source: '',
    timezone,
    utcOffsetMin,
    error,
  };
}

const PERMISSION_NAMES = [
  'camera',
  'microphone',
  'geolocation',
  'notifications',
  'clipboard-read',
  'clipboard-write',
  'persistent-storage',
  'midi',
];

export async function queryPermissionStatuses() {
  if (!navigator.permissions || typeof navigator.permissions.query !== 'function') {
    return { supported: false, items: [] };
  }
  const items = await Promise.all(
    PERMISSION_NAMES.map(async (name) => {
      try {
        const status = await navigator.permissions.query({ name });
        return { name, state: status.state };
      } catch {
        return { name, state: 'unsupported' };
      }
    })
  );
  return { supported: true, items };
}

export function runExtensionHeuristic() {
  const findings = [];

  // 1. Ad/content blocker DOM bait check (independent of native API wrappers)
  let baitBlocked = false;
  let baitFinding = '';
  try {
    const bait = document.createElement('div');
    bait.className = 'adsbox ad-banner pub_300x250';
    bait.setAttribute('aria-hidden', 'true');
    bait.style.cssText =
      'position:absolute;left:-9999px;top:-9999px;width:1px;height:1px;pointer-events:none;';
    document.body.appendChild(bait);
    const style = window.getComputedStyle(bait);
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      bait.offsetHeight === 0 ||
      bait.offsetParent === null
    ) {
      baitBlocked = true;
      baitFinding =
        'Bait ad-style DOM element was hidden or collapsed (typical of ad/content blockers).';
      findings.push(baitFinding);
    }
    document.body.removeChild(bait);
  } catch {
    // ignore
  }

  // 2. Native function wrapper check (separate from ad-blocker bait so polyfills
  //    or dev tools do not trigger false ad-blocker positives)
  const checks = [
    { name: 'window.fetch', fn: window.fetch },
    { name: 'XMLHttpRequest.prototype.open', fn: XMLHttpRequest?.prototype?.open },
    { name: 'Canvas.prototype.toDataURL', fn: HTMLCanvasElement?.prototype?.toDataURL },
  ];
  const patchedApis = [];
  for (const c of checks) {
    try {
      if (typeof c.fn === 'function') {
        const src = Function.prototype.toString.call(c.fn);
        if (!/\[native code\]/.test(src)) {
          patchedApis.push(c.name);
        }
      }
    } catch {
      // ignore
    }
  }
  const wrapperFinding =
    patchedApis.length > 0
      ? `Non-native wrapper detected on: ${patchedApis.join(', ')} (may be a privacy shield, polyfill, or dev tool).`
      : '';
  if (wrapperFinding) {
    findings.push(wrapperFinding);
  }

  return {
    adBlockerBait: {
      blocked: baitBlocked,
      finding: baitFinding,
    },
    nativeWrapperCheck: {
      detected: patchedApis.length > 0,
      patchedApis,
      finding: wrapperFinding,
    },
    baitBlocked,
    patchedApis,
    interferenceDetected: baitBlocked || patchedApis.length > 0,
    findings,
    checkedAt: new Date().toISOString(),
  };
}

export function detectWebCapabilities() {
  const hasWindow = typeof window !== 'undefined';
  const hasNav = typeof navigator !== 'undefined';

  let hasWebgl2 = false;
  try {
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      hasWebgl2 = Boolean(c.getContext('webgl2'));
    }
  } catch {
    hasWebgl2 = false;
  }

  const items = [
    {
      id: 'webgpu',
      name: 'WebGPU',
      category: 'Graphics',
      supported: hasNav && 'gpu' in navigator && Boolean(navigator.gpu),
      detail: hasNav && 'gpu' in navigator ? 'navigator.gpu present' : 'Unavailable',
      note: 'Requires Chromium 113+ / Safari 26+ or flag.',
    },
    {
      id: 'webgl2',
      name: 'WebGL2',
      category: 'Graphics',
      supported: hasWebgl2,
      detail: hasWebgl2 ? 'webgl2 context available' : 'Unavailable',
      note: 'Hardware-accelerated 3D rendering.',
    },
    {
      id: 'webaudio',
      name: 'Web Audio',
      category: 'Audio',
      supported: hasWindow && Boolean(window.AudioContext || window.webkitAudioContext),
      detail:
        hasWindow && (window.AudioContext || window.webkitAudioContext)
          ? 'AudioContext available'
          : 'Unavailable',
      note: 'Tone generation, FFT analysis, mic capture.',
    },
    {
      id: 'gamepad',
      name: 'Gamepad API',
      category: 'Input',
      supported: hasNav && typeof navigator.getGamepads === 'function',
      detail: hasNav && typeof navigator.getGamepads === 'function' ? 'Supported' : 'Unavailable',
      note: 'Controller buttons, axes, and rumble.',
    },
    {
      id: 'webusb',
      name: 'WebUSB',
      category: 'Hardware I/O',
      supported: hasNav && 'usb' in navigator && Boolean(navigator.usb),
      detail: hasNav && 'usb' in navigator ? 'navigator.usb present' : 'Chromium-only / unavailable',
      note: 'Direct USB device access (HTTPS + gesture).',
    },
    {
      id: 'webserial',
      name: 'WebSerial',
      category: 'Hardware I/O',
      supported: hasNav && 'serial' in navigator && Boolean(navigator.serial),
      detail: hasNav && 'serial' in navigator ? 'navigator.serial present' : 'Chromium-only / unavailable',
      note: 'Serial/UART port communication.',
    },
    {
      id: 'webmidi',
      name: 'WebMIDI',
      category: 'Hardware I/O',
      supported: hasNav && typeof navigator.requestMIDIAccess === 'function',
      detail:
        hasNav && typeof navigator.requestMIDIAccess === 'function'
          ? 'Permission-gated'
          : 'Unavailable',
      note: 'MIDI controllers and synthesizers.',
    },
    {
      id: 'opfs',
      name: 'OPFS (Storage)',
      category: 'Storage',
      supported:
        hasNav && Boolean(navigator.storage && typeof navigator.storage.getDirectory === 'function'),
      detail:
        hasNav && navigator.storage && typeof navigator.storage.getDirectory === 'function'
          ? 'Origin Private File System'
          : 'Unavailable',
      note: 'Sandboxed high-speed file I/O in workers.',
    },
    {
      id: 'battery',
      name: 'Battery Status',
      category: 'Power',
      supported: hasNav && typeof navigator.getBattery === 'function',
      detail: hasNav && typeof navigator.getBattery === 'function' ? 'Supported' : 'Chromium-only / unavailable',
      note: 'Removed in Firefox/Safari for privacy.',
    },
    {
      id: 'devicemotion',
      name: 'DeviceMotion',
      category: 'Sensors',
      supported: hasWindow && 'DeviceMotionEvent' in window,
      detail: hasWindow && 'DeviceMotionEvent' in window ? 'API present' : 'Unavailable',
      note: 'Accelerometer/gyroscope (mobile devices).',
    },
    {
      id: 'clipboard',
      name: 'Async Clipboard',
      category: 'System',
      supported: hasNav && Boolean(navigator.clipboard),
      detail: hasNav && navigator.clipboard ? 'navigator.clipboard present' : 'Unavailable',
      note: 'Requires HTTPS or localhost.',
    },
    {
      id: 'multiscreen',
      name: 'Multi-Screen Mgmt',
      category: 'Display',
      supported: hasWindow && typeof window.getScreenDetails === 'function',
      detail:
        hasWindow && typeof window.getScreenDetails === 'function'
          ? 'Permission-gated'
          : 'Chromium-only / unavailable',
      note: 'window.getScreenDetails() enumeration.',
    },
    {
      id: 'mediadevices',
      name: 'MediaDevices',
      category: 'Media',
      supported:
        hasNav && Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'),
      detail:
        hasNav && navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function'
          ? 'getUserMedia available'
          : 'Unavailable',
      note: 'Webcam & microphone capture (permission-gated).',
    },
    {
      id: 'webrtc',
      name: 'WebRTC',
      category: 'Network',
      supported: hasWindow && typeof window.RTCPeerConnection === 'function',
      detail: hasWindow && typeof window.RTCPeerConnection === 'function' ? 'Supported' : 'Unavailable',
      note: 'Peer connections and ICE candidate checks.',
    },
  ];

  const supportedCount = items.filter((item) => item.supported).length;
  return {
    items,
    supportedCount,
    totalCount: items.length,
    secureContext: hasWindow ? Boolean(window.isSecureContext) : false,
    checkedAt: new Date().toISOString(),
  };
}
