/**
 * Network diagnostics:
 *  - Built-in NestJS /api/network/* by default + Cloudflare edge + custom/Cloudflare Worker/LibreSpeed servers
 *  - Multi-stream download/upload with warm-up + steady-state measurement
 *  - Idle + loaded latency (bufferbloat), jitter, packet loss
 *  - Connection info aggregated from GeoJS + ipinfo + Cloudflare + browser APIs
 */

const CF = {
  down: 'https://speed.cloudflare.com/__down',
  up: 'https://speed.cloudflare.com/__up',
};

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
let SERVERS = [];

/**
 * Fill a TypedArray with cryptographically random incompressible bytes,
 * respecting crypto.getRandomValues' 65,536-byte per-call quota.
 */
export function fillRandomBytes(target) {
  const MAX_CHUNK = 65_536;
  const view =
    target instanceof Uint8Array
      ? target
      : new Uint8Array(target.buffer, target.byteOffset, target.byteLength);
  for (let offset = 0; offset < view.length; offset += MAX_CHUNK) {
    const end = Math.min(offset + MAX_CHUNK, view.length);
    crypto.getRandomValues(view.subarray(offset, end));
  }
  return view;
}

function createRandomPayload(byteLength) {
  const buf = new Uint8Array(byteLength);
  return fillRandomBytes(buf);
}

function normalizeUrl(url) {
  if (!url) return '';
  if (url.startsWith('/')) return url;
  if (url.startsWith('//')) return 'https:' + url;
  return url;
}

function join(base, path) {
  const b = normalizeUrl(base).replace(/\/+$/, '');
  return `${b}/${(path || '').replace(/^\/+/, '')}`;
}

async function getJson(url, opts, ms = 6000) {
  const a = new AbortController();
  const t = setTimeout(() => a.abort(), ms);
  try {
    const r = await fetch(url, { ...(opts || {}), signal: a.signal, cache: 'no-store' });
    clearTimeout(t);
    return r.ok ? await r.json() : null;
  } catch {
    clearTimeout(t);
    return null;
  }
}

function parseBrowser(ua) {
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/firefox\//i.test(ua)) return 'Firefox';
  if (/chrome\//i.test(ua)) return 'Chrome';
  if (/safari\//i.test(ua)) return 'Safari';
  return 'Unknown';
}

function parseOs(ua) {
  if (/windows nt 10/i.test(ua)) return 'Windows 10/11';
  if (/windows/i.test(ua)) return 'Windows';
  if (/android/i.test(ua)) return 'Android';
  if (/iphone|ipad/i.test(ua)) return 'iOS';
  if (/mac os x/i.test(ua)) return 'macOS';
  if (/linux/i.test(ua)) return 'Linux';
  return 'Unknown';
}

export async function getNetworkInfo() {
  const [geo, ipinfo, meta] = await Promise.all([
    getJson('https://get.geojs.io/v1/ip/geo.json'),
    getJson('https://ipinfo.io/json', { headers: { Accept: 'application/json' } }),
    getJson('https://speed.cloudflare.com/meta'),
  ]);

  let asn = 0;
  let isp = '';
  if (geo?.asn) {
    asn = parseInt(geo.asn, 10) || 0;
    isp = geo.organization_name || '';
  }
  if (!asn && ipinfo?.org) {
    const m = /^AS(\d+)\s+(.*)$/.exec(ipinfo.org);
    if (m) {
      asn = parseInt(m[1], 10);
      isp = m[2];
    } else {
      isp = ipinfo.org;
    }
  }

  const lat = parseFloat(geo?.latitude ?? (ipinfo?.loc || '0,0').split(',')[0]) || 0;
  const lon = parseFloat(geo?.longitude ?? (ipinfo?.loc || '0,0').split(',')[1]) || 0;
  const tz = geo?.timezone || ipinfo?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || '';

  let utcOffset = '';
  let localTime = '';
  try {
    if (tz) {
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        timeZoneName: 'shortOffset',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date());
      localTime = `${parts.find((p) => p.type === 'hour')?.value}:${parts.find((p) => p.type === 'minute')?.value}`;
      utcOffset = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    }
  } catch {
    // ignore
  }

  const ua = navigator.userAgent || '';
  const c = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};

  const dnsTiming = await measureDnsTiming();

  return {
    query: geo?.ip || ipinfo?.ip || meta?.clientIp || 'Unavailable',
    hostname: ipinfo?.hostname || '',
    isp,
    org: geo?.organization || ipinfo?.org || isp,
    asn,
    city: geo?.city || ipinfo?.city || '',
    regionName: geo?.region || ipinfo?.region || '',
    country: geo?.country || ipinfo?.country || '',
    countryCode: geo?.country_code || ipinfo?.country || '',
    continent: geo?.continent_code || '',
    postal: ipinfo?.postal || '',
    timezone: tz,
    utcOffset,
    localTime,
    lat,
    lon,
    accuracyKm: geo?.accuracy ? parseInt(geo.accuracy, 10) : 0,
    colo: typeof meta?.colo === 'object' && meta?.colo !== null
      ? (meta.colo.iata || meta.colo.city || '')
      : (meta?.colo || ''),
    httpProtocol: typeof meta?.httpProtocol === 'string' ? meta.httpProtocol : '',
    dohCloudflare: dnsTiming.dohReachable,
    dnsTiming,
    connType: c.effectiveType || '',
    downlink: c.downlink || 0,
    rtt: c.rtt || 0,
    saveData: !!c.saveData,
    browser: parseBrowser(ua),
    os: parseOs(ua),
    languages: (navigator.languages || []).join(', '),
    cores: navigator.hardwareConcurrency || 0,
    memory: navigator.deviceMemory || 0,
    touchPoints: navigator.maxTouchPoints || 0,
    online: navigator.onLine,
    cookiesEnabled: navigator.cookieEnabled,
    screen: `${window.screen.width} x ${window.screen.height} @${window.devicePixelRatio}x`,
    precise: false,
  };
}

/**
 * Measure DNS resolution timing using DoH RTT plus PerformanceResourceTiming
 * domainLookupEnd - domainLookupStart (0 when cached or cross-origin without TAO).
 */
export async function measureDnsTiming() {
  const probeUrl = `https://cloudflare-dns.com/dns-query?name=probe-${Math.random().toString(36).slice(2, 8)}.example.com&type=A`;
  const a = new AbortController();
  const t = setTimeout(() => a.abort(), 4000);
  const t0 = performance.now();
  let dohReachable = false;
  let dohRttMs = null;

  try {
    const r = await fetch(probeUrl, {
      headers: { Accept: 'application/dns-json' },
      cache: 'no-store',
      signal: a.signal,
    });
    clearTimeout(t);
    dohRttMs = Math.round((performance.now() - t0) * 10) / 10;
    dohReachable = r.ok;
  } catch {
    clearTimeout(t);
  }

  let resourceLookupMs = null;
  let resourceEntriesCount = 0;
  try {
    const entries = performance.getEntriesByType('resource') || [];
    const lookups = entries
      .map((e) => e.domainLookupEnd - e.domainLookupStart)
      .filter((v) => Number.isFinite(v) && v > 0);
    resourceEntriesCount = entries.length;
    if (lookups.length > 0) {
      resourceLookupMs =
        Math.round((lookups.reduce((acc, v) => acc + v, 0) / lookups.length) * 10) / 10;
    } else if (entries.length > 0) {
      resourceLookupMs = 0;
    }
  } catch {
    // ignore
  }

  return {
    dohReachable,
    dohRttMs,
    resourceLookupMs,
    resourceEntriesCount,
  };
}

const VPN_KEYWORDS = [
  'vpn',
  'proxy',
  'mullvad',
  'nord',
  'proton',
  'expressvpn',
  'surfshark',
  'cyberghost',
  'windscribe',
  'wireguard',
  'private internet access',
  'cloudflare warp',
  'digitalocean',
  'linode',
  'vultr',
  'hetzner',
  'ovh',
  'choopa',
  'contabo',
  'amazon',
  'aws',
  'google cloud',
  'microsoft azure',
  'oracle cloud',
];

/**
 * Heuristic VPN / proxy indicator comparing browser Intl timezone/locale
 * against IP-based geo metadata and checking ISP/Org keywords.
 */
export function evaluateVpnHeuristic(networkInfo) {
  const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  const ipTz = networkInfo?.timezone || '';
  const tzMismatch = Boolean(browserTz && ipTz && browserTz !== ipTz);

  const orgText = `${networkInfo?.isp || ''} ${networkInfo?.org || ''} ${networkInfo?.hostname || ''}`.toLowerCase();
  const matchedKeywords = VPN_KEYWORDS.filter((kw) => orgText.includes(kw));

  const lang = (navigator.language || '').toLowerCase();
  const langRegion = lang.includes('-') ? lang.split('-')[1].toUpperCase() : '';
  const ipCountry = (networkInfo?.countryCode || '').toUpperCase();
  const localeMismatch = Boolean(
    langRegion && ipCountry && langRegion !== ipCountry && tzMismatch
  );

  const signals = [];
  if (tzMismatch) {
    signals.push(`Timezone mismatch: browser "${browserTz}" vs IP "${ipTz}"`);
  }
  if (matchedKeywords.length > 0) {
    signals.push(`ISP/org matches VPN or hosting keyword: ${matchedKeywords.slice(0, 3).join(', ')}`);
  }
  if (localeMismatch) {
    signals.push(`Locale region (${langRegion}) differs from IP country (${ipCountry})`);
  }

  let riskLevel = 'low';
  if (tzMismatch && matchedKeywords.length > 0) riskLevel = 'elevated';
  else if (tzMismatch || matchedKeywords.length > 0) riskLevel = 'moderate';

  return {
    riskLevel,
    browserTz,
    ipTz,
    tzMismatch,
    matchedKeywords,
    localeMismatch,
    signals,
  };
}

/**
 * Optional WebRTC ICE candidate check (2s gather timeout) to detect
 * relay/TURN usage or mDNS-masked host candidates.
 */
export async function checkWebRtcIceCandidates() {
  if (typeof RTCPeerConnection === 'undefined') {
    return { supported: false, error: 'WebRTC is not supported in this browser.' };
  }
  return new Promise((resolve) => {
    let settled = false;
    const candidates = [];
    let pc;
    const finish = () => {
      if (settled) return;
      settled = true;
      try {
        pc?.close();
      } catch {
        // ignore
      }
      const mdnsCount = candidates.filter((c) => /\.local\b/i.test(c.candidate)).length;
      const hostCount = candidates.filter((c) => c.type === 'host').length;
      const srflxIps = [...new Set(candidates.filter((c) => c.type === 'srflx' && c.address).map((c) => c.address))];
      const relayCount = candidates.filter((c) => c.type === 'relay').length;
      resolve({
        supported: true,
        totalCandidates: candidates.length,
        hostCount,
        mdnsCount,
        relayCount,
        srflxIps,
      });
    };

    try {
      pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
      });
      pc.createDataChannel('bench');
      pc.onicecandidate = (e) => {
        if (!e.candidate) {
          finish();
          return;
        }
        const raw = e.candidate.candidate || '';
        const typeMatch = /\btyp\s+(\w+)/.exec(raw);
        const addrMatch = /(?:candidate:\S+\s+\d+\s+\S+\s+\d+\s+)(\S+)/.exec(raw);
        candidates.push({
          candidate: raw,
          type: e.candidate.type || (typeMatch ? typeMatch[1] : 'unknown'),
          address: e.candidate.address || (addrMatch ? addrMatch[1] : ''),
        });
      };
      pc.createOffer()
        .then((offer) => pc.setLocalDescription(offer))
        .catch(() => finish());
      setTimeout(finish, 2200);
    } catch {
      finish();
    }
  });
}

/**
 * Ping all configured servers once and pick the lowest-RTT reachable endpoint.
 */
export async function findNearestServer(servers = SERVERS) {
  const results = await Promise.all(
    servers.map(async (s) => {
      const url = pingUrl(s);
      const sep = url.includes('?') ? '&' : '?';
      const a = new AbortController();
      const t = setTimeout(() => a.abort(), 3500);
      const t0 = performance.now();
      try {
        const r = await fetch(`${url}${sep}r=${Math.random()}`, {
          cache: 'no-store',
          signal: a.signal,
        });
        clearTimeout(t);
        if (!r.ok) return { key: s.key, name: s.name, rttMs: null };
        return { key: s.key, name: s.name, rttMs: performance.now() - t0 };
      } catch {
        clearTimeout(t);
        return { key: s.key, name: s.name, rttMs: null };
      }
    })
  );

  const reachableList = results.filter((r) => r.rttMs !== null).sort((a, b) => a.rttMs - b.rttMs);
  return {
    best: reachableList[0] || null,
    results,
  };
}

export async function getPreciseLocation() {
  const pos = await new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 0,
    })
  );
  const { latitude, longitude } = pos.coords;
  let city = '';
  let region = '';
  let country = '';
  const d = await getJson(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`
  );
  if (d) {
    city = d.city || d.locality || '';
    region = d.principalSubdivision || '';
    country = d.countryName || '';
  }
  return { lat: latitude, lon: longitude, city, regionName: region, country };
}

function normalizeServer(s, fallbackKey) {
  const base = normalizeUrl(s.url);
  const type = s.type === 'worker' || s.type === 'api' ? s.type : 'ls';
  const isWorkerOrApi = type === 'worker' || type === 'api';
  return {
    key: s.key || fallbackKey,
    name: s.name || 'Server',
    location: s.location || '',
    type,
    dl: isWorkerOrApi ? join(base, 'down') : join(base, s.dlURL || 'backend/garbage.php'),
    ul: isWorkerOrApi ? join(base, 'up') : join(base, s.ulURL || 'backend/empty.php'),
    ping: isWorkerOrApi ? join(base, 'ping') : join(base, s.pingURL || 'backend/empty.php'),
    lat: s.lat || 0,
    lng: s.lng || 0,
  };
}

export async function getServers() {
  const apiPrefix = API_BASE ? `${API_BASE}/api/network` : '/api/network';
  const defaultApiServer = {
    key: 'benchrig-api',
    name: 'BenchRig API (Built-in)',
    location: 'Local / NestJS Backend',
    type: 'api',
    dl: `${apiPrefix}/down`,
    ul: `${apiPrefix}/up`,
    ping: `${apiPrefix}/ping`,
    lat: 37.7749,
    lng: -122.4194,
  };

  const list = [defaultApiServer];

  const cfg = await getJson('/network-servers.json');
  if (Array.isArray(cfg)) {
    let i = 0;
    for (const s of cfg) {
      if (s?.url) {
        const norm = normalizeServer(s, 'cfg' + i++);
        if (!list.some((existing) => existing.key === norm.key)) {
          list.push(norm);
        }
      }
    }
  }

  list.push({
    key: 'cf',
    name: 'Cloudflare Edge',
    location: 'Auto - nearest edge',
    type: 'cf',
    lat: 0,
    lng: 0,
  });

  SERVERS = list;
  return SERVERS;
}

export function addCustomServer(key, name, baseUrl, kind = 'worker') {
  const s = normalizeServer({ url: baseUrl, name, location: 'Custom', type: kind }, key);
  s.key = key;
  SERVERS.push(s);
  return s;
}

function findServer(id) {
  return SERVERS.find((s) => s.key === id) || SERVERS[0] || { key: 'cf', type: 'cf' };
}

function downUrl(s) {
  if (s.type === 'cf') return `${CF.down}?bytes=100000000&r=${Math.random()}`;
  if (s.type === 'worker' || s.type === 'api') return `${s.dl}?bytes=20000000&r=${Math.random()}`;
  return `${s.dl}?ckSize=100&r=${Math.random()}`;
}

function upUrl(s) {
  return s.type === 'cf' ? CF.up : s.ul;
}

function pingUrl(s) {
  return s.type === 'cf' ? `${CF.down}?bytes=0` : s.ping;
}

export async function measureLatency(serverId, count = 20) {
  const s = findServer(serverId);
  const url = pingUrl(s);
  const sep = url.includes('?') ? '&' : '?';
  const results = [];
  try {
    await fetch(`${url}${sep}r=${Math.random()}`, { cache: 'no-store' });
  } catch {
    // warm-up
  }
  for (let i = 0; i < count; i++) {
    const t = performance.now();
    try {
      const r = await fetch(`${url}${sep}r=${Math.random()}`, { cache: 'no-store' });
      if (r.ok) results.push(performance.now() - t);
    } catch {
      // dropped
    }
    await new Promise((r) => setTimeout(r, 60));
  }
  return results;
}

export async function measureDownload(serverId, durationMs, onLiveMbps) {
  const s = findServer(serverId);
  const start = performance.now();
  const warmupMs = 1500;
  const deadline = start + durationMs;
  const controller = new AbortController();
  const streamCount = 6;
  let totalBytes = 0;
  let warmupBytes = 0;
  let warmupEnd = 0;

  const worker = async () => {
    while (performance.now() < deadline && !controller.signal.aborted) {
      try {
        const res = await fetch(downUrl(s), { cache: 'no-store', signal: controller.signal });
        if (!res.body) break;
        const reader = res.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          totalBytes += value.length;
          if (performance.now() >= deadline) {
            controller.abort();
            break;
          }
        }
      } catch {
        break;
      }
    }
  };

  const median = (arr) => {
    if (!arr.length) return 0;
    const s2 = [...arr].sort((a, b) => a - b);
    return s2[Math.floor(s2.length / 2)];
  };

  const timedPing = async (url, opts) => {
    const a = new AbortController();
    const id = setTimeout(() => a.abort(), 3000);
    const t0 = performance.now();
    try {
      await fetch(url, { ...(opts || {}), cache: 'no-store', signal: a.signal });
      clearTimeout(id);
      return performance.now() - t0;
    } catch {
      clearTimeout(id);
      const dt = performance.now() - t0;
      return dt >= 2800 ? dt : -1;
    }
  };

  const pUrl = pingUrl(s);
  const pSep = pUrl.includes('?') ? '&' : '?';
  const srvPing = () => timedPing(`${pUrl}${pSep}r=${Math.random()}`);

  // Measure idle and loaded ping against the SAME target endpoint so bufferbloat
  // is never skewed by mixing BenchRig API RTT with Cloudflare DoH RTT.
  const idleSrvArr = [];
  for (let i = 0; i < 5; i++) {
    const v = await srvPing();
    if (v >= 0) idleSrvArr.push(v);
  }
  const idleSrv = median(idleSrvArr);

  const loadedSrv = [];
  let pinging = true;
  const pingLoop = (async () => {
    await new Promise((r) => setTimeout(r, warmupMs));
    while (performance.now() < deadline && pinging) {
      const v = await srvPing();
      if (v >= 0) loadedSrv.push(v);
      await new Promise((r) => setTimeout(r, 300));
    }
  })();

  const samples = [{ t: start, b: 0 }];
  const timer = setInterval(() => {
    const now = performance.now();
    if (warmupEnd === 0 && now - start >= warmupMs) {
      warmupEnd = now;
      warmupBytes = totalBytes;
    }
    samples.push({ t: now, b: totalBytes });
    while (samples.length > 2 && now - samples[0].t > 900) samples.shift();
    const f = samples[0];
    const l = samples[samples.length - 1];
    const dt = (l.t - f.t) / 1000;
    const db = l.b - f.b;
    onLiveMbps?.(dt > 0 ? (db * 8) / (dt * 1e6) : 0);
  }, 100);

  const workers = Array.from({ length: streamCount }, worker);
  const stop = setTimeout(() => controller.abort(), durationMs + 1000);
  await Promise.allSettled(workers);
  const measEnd = Math.min(performance.now(), deadline);
  const measEndBytes = totalBytes;
  pinging = false;
  await pingLoop.catch(() => {});
  clearInterval(timer);
  clearTimeout(stop);

  const measBytes = warmupEnd ? measEndBytes - warmupBytes : measEndBytes;
  const measSec = warmupEnd ? (measEnd - warmupEnd) / 1000 : (measEnd - start) / 1000;
  const mbps = measSec > 0 ? (measBytes * 8) / (measSec * 1e6) : 0;
  const loadedPingMs = loadedSrv.length ? median(loadedSrv) : 0;
  const bloatMs = loadedPingMs > 0 && idleSrv > 0 ? Math.max(0, loadedPingMs - idleSrv) : 0;
  return { mbps, bloatMs, idlePingMs: idleSrv, loadedPingMs };
}

export async function measureUpload(serverId, durationMs, onLiveMbps) {
  const s = findServer(serverId);
  const start = performance.now();
  const warmupMs = 1200;
  const deadline = start + durationMs;
  const controller = new AbortController();
  const streamCount = 4;
  // Incompressible random payloads ramped 256 KB -> 1 MB -> 4 MB
  const payload256k = createRandomPayload(256 * 1024);
  const payload1m = createRandomPayload(1024 * 1024);
  const payload4m = createRandomPayload(4 * 1024 * 1024);
  const url = upUrl(s);
  let totalBytes = 0;
  let warmupBytes = 0;
  let warmupEnd = 0;

  const pickPayload = (elapsedMs) => {
    if (elapsedMs < 1500) return payload256k;
    if (elapsedMs < 3500) return payload1m;
    return payload4m;
  };

  const postWithProgress = (payload) =>
    new Promise((resolve) => {
      if (controller.signal.aborted || performance.now() >= deadline) {
        resolve(false);
        return;
      }
      const xhr = new XMLHttpRequest();
      let lastLoaded = 0;
      let settled = false;

      const onAbort = () => {
        try {
          xhr.abort();
        } catch {
          // ignore
        }
      };

      const finish = (ok) => {
        if (settled) return;
        settled = true;
        controller.signal.removeEventListener('abort', onAbort);
        resolve(ok);
      };

      xhr.open('POST', url, true);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');

      xhr.upload.onprogress = (e) => {
        const loaded = Math.min(payload.length, e.loaded || 0);
        if (loaded > lastLoaded) {
          totalBytes += loaded - lastLoaded;
          lastLoaded = loaded;
        }
        if (performance.now() >= deadline) {
          onAbort();
        }
      };

      xhr.onload = () => {
        if (payload.length > lastLoaded) {
          totalBytes += payload.length - lastLoaded;
          lastLoaded = payload.length;
        }
        finish(xhr.status >= 200 && xhr.status < 300);
      };

      xhr.onerror = () => finish(false);
      xhr.onabort = () => finish(false);
      xhr.ontimeout = () => finish(false);

      controller.signal.addEventListener('abort', onAbort, { once: true });

      try {
        xhr.send(payload);
      } catch {
        finish(false);
      }
    });

  const worker = async () => {
    while (performance.now() < deadline && !controller.signal.aborted) {
      const payload = pickPayload(performance.now() - start);
      const ok = await postWithProgress(payload);
      if (!ok) break;
    }
  };

  const samples = [{ t: start, b: 0 }];
  const timer = setInterval(() => {
    const now = performance.now();
    if (warmupEnd === 0 && now - start >= warmupMs) {
      warmupEnd = now;
      warmupBytes = totalBytes;
    }
    samples.push({ t: now, b: totalBytes });
    while (samples.length > 2 && now - samples[0].t > 900) samples.shift();
    const f = samples[0];
    const l = samples[samples.length - 1];
    const dt = (l.t - f.t) / 1000;
    const db = l.b - f.b;
    onLiveMbps?.(dt > 0 ? (db * 8) / (dt * 1e6) : 0);
  }, 100);

  const workers = Array.from({ length: streamCount }, worker);
  const stop = setTimeout(() => controller.abort(), durationMs + 1000);
  await Promise.allSettled(workers);
  const measEnd = Math.min(performance.now(), deadline);
  clearInterval(timer);
  clearTimeout(stop);

  const measBytes = warmupEnd ? totalBytes - warmupBytes : totalBytes;
  const measSec = warmupEnd ? (measEnd - warmupEnd) / 1000 : (measEnd - start) / 1000;
  return measSec > 0 ? (measBytes * 8) / (measSec * 1e6) : 0;
}
