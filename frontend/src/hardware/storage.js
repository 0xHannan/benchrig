/**
 * Browser storage diagnostics:
 *  - OPFS (Origin Private File System) via inline Web Worker + FileSystemSyncAccessHandle
 *  - IndexedDB fallback when OPFS SyncAccessHandle is unavailable
 *  - Storage quota, usage, and persistence checks
 *
 * NOTE: Measures sandboxed browser storage affected by OS page cache and
 * browser journaling — NOT raw NVMe/SSD hardware throughput.
 */

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return 'N/A';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** exp).toFixed(exp === 0 ? 0 : 2)} ${units[exp]}`;
}

export async function getStorageEstimate() {
  const result = {
    supported: Boolean(navigator.storage && typeof navigator.storage.estimate === 'function'),
    quota: null,
    usage: null,
    percentUsed: null,
    persistedSupported: Boolean(navigator.storage && typeof navigator.storage.persisted === 'function'),
    persisted: false,
    usageDetails: null,
  };

  if (result.supported) {
    try {
      const est = await navigator.storage.estimate();
      result.quota = typeof est.quota === 'number' ? est.quota : null;
      result.usage = typeof est.usage === 'number' ? est.usage : null;
      result.usageDetails = est.usageDetails || null;
      if (result.quota && result.usage != null) {
        result.percentUsed = Math.min(100, (result.usage / result.quota) * 100);
      }
    } catch {
      // ignore
    }
  }

  if (result.persistedSupported) {
    try {
      result.persisted = await navigator.storage.persisted();
    } catch {
      // ignore
    }
  }

  return result;
}

export async function requestPersistentStorage() {
  if (!navigator.storage || typeof navigator.storage.persist !== 'function') {
    return { supported: false, persisted: false };
  }
  try {
    const persisted = await navigator.storage.persist();
    return { supported: true, persisted };
  } catch {
    return { supported: true, persisted: false };
  }
}

export function detectStorageBackend() {
  const hasOpfs = Boolean(
    typeof navigator !== 'undefined' &&
      navigator.storage &&
      typeof navigator.storage.getDirectory === 'function'
  );
  const hasWorker = typeof Worker !== 'undefined' && typeof Blob !== 'undefined';
  const hasIdb = typeof indexedDB !== 'undefined';
  return {
    hasOpfs,
    hasWorker,
    hasIdb,
    preferred: hasOpfs && hasWorker ? 'opfs-worker' : hasIdb ? 'indexeddb' : 'none',
  };
}

const OPFS_WORKER_CODE = `
self.onmessage = async (event) => {
  const { sizeMb = 32, randomOps = 512 } = event.data || {};
  const fileName = 'benchrig-storage-bench-' + Date.now() + '.bin';
  let root;
  let handle;
  let access;
  try {
    if (!navigator.storage || typeof navigator.storage.getDirectory !== 'function') {
      self.postMessage({ type: 'error', reason: 'OPFS_UNAVAILABLE' });
      return;
    }
    root = await navigator.storage.getDirectory();
    handle = await root.getFileHandle(fileName, { create: true });
    if (typeof handle.createSyncAccessHandle !== 'function') {
      await root.removeEntry(fileName).catch(() => {});
      self.postMessage({ type: 'error', reason: 'SYNC_HANDLE_UNAVAILABLE' });
      return;
    }
    access = await handle.createSyncAccessHandle();
    const totalBytes = Math.max(4, sizeMb) * 1024 * 1024;
    const seqChunkSize = 1024 * 1024; // 1 MB
    const seqBuf = new Uint8Array(seqChunkSize);
    for (let i = 0; i < seqBuf.length; i += 65536) {
      crypto.getRandomValues(seqBuf.subarray(i, Math.min(i + 65536, seqBuf.length)));
    }

    // Sequential Write (report buffered vs flushed)
    self.postMessage({ type: 'progress', phase: 'Sequential Write (OPFS)', percent: 10 });
    const swStart = performance.now();
    for (let off = 0; off < totalBytes; off += seqChunkSize) {
      access.write(seqBuf, { at: off });
    }
    const swBufferedSec = Math.max(0.001, (performance.now() - swStart) / 1000);
    access.flush();
    const swSec = Math.max(0.001, (performance.now() - swStart) / 1000);
    const seqWriteBufferedMBs = (totalBytes / (1024 * 1024)) / swBufferedSec;
    const seqWriteMBs = (totalBytes / (1024 * 1024)) / swSec;

    // Sequential Read
    self.postMessage({ type: 'progress', phase: 'Sequential Read (OPFS)', percent: 40 });
    const readBuf = new Uint8Array(seqChunkSize);
    const srStart = performance.now();
    for (let off = 0; off < totalBytes; off += seqChunkSize) {
      access.read(readBuf, { at: off });
    }
    const srSec = Math.max(0.001, (performance.now() - srStart) / 1000);
    const seqReadMBs = (totalBytes / (1024 * 1024)) / srSec;

    // Random 4KB Write (flush every batch of 16 ops; report buffered vs flushed)
    self.postMessage({ type: 'progress', phase: 'Random 4 KB Write (OPFS, batched flush)', percent: 65 });
    const block4k = 4096;
    const flushBatchSize = 16;
    const maxBlockIdx = Math.max(1, Math.floor(totalBytes / block4k));
    const randWriteBuf = new Uint8Array(block4k);
    crypto.getRandomValues(randWriteBuf);
    let flushCount = 0;
    let flushMs = 0;
    const rwStart = performance.now();
    for (let i = 0; i < randomOps; i++) {
      const idx = Math.floor(Math.random() * maxBlockIdx);
      access.write(randWriteBuf, { at: idx * block4k });
      if ((i + 1) % flushBatchSize === 0) {
        const f0 = performance.now();
        access.flush();
        flushMs += performance.now() - f0;
        flushCount += 1;
      }
    }
    if (randomOps % flushBatchSize !== 0) {
      const f0 = performance.now();
      access.flush();
      flushMs += performance.now() - f0;
      flushCount += 1;
    }
    const rwTotalMs = Math.max(1, performance.now() - rwStart);
    const rwSec = rwTotalMs / 1000;
    const rwBufferedSec = Math.max(0.001, (rwTotalMs - flushMs) / 1000);
    const randWriteIops = randomOps / rwSec;
    const randWriteMBs = ((randomOps * block4k) / (1024 * 1024)) / rwSec;
    const randWriteBufferedIops = randomOps / rwBufferedSec;
    const randWriteBufferedMBs = ((randomOps * block4k) / (1024 * 1024)) / rwBufferedSec;

    // Random 4KB Read
    self.postMessage({ type: 'progress', phase: 'Random 4 KB Read (OPFS)', percent: 85 });
    const randReadBuf = new Uint8Array(block4k);
    const rrStart = performance.now();
    for (let i = 0; i < randomOps; i++) {
      const idx = Math.floor(Math.random() * maxBlockIdx);
      access.read(randReadBuf, { at: idx * block4k });
    }
    const rrSec = Math.max(0.001, (performance.now() - rrStart) / 1000);
    const randReadIops = randomOps / rrSec;
    const randReadMBs = ((randomOps * block4k) / (1024 * 1024)) / rrSec;

    access.close();
    access = null;
    await root.removeEntry(fileName).catch(() => {});

    self.postMessage({
      type: 'done',
      result: {
        backend: 'OPFS (SyncAccessHandle Worker)',
        sizeMb: Math.max(4, sizeMb),
        randomOps,
        flushMode: 'batched (flush every 16 ops)',
        flushBatchSize,
        flushCount,
        seqWriteMBs: Number(seqWriteMBs.toFixed(1)),
        seqWriteBufferedMBs: Number(seqWriteBufferedMBs.toFixed(1)),
        seqReadMBs: Number(seqReadMBs.toFixed(1)),
        randWriteIops: Math.round(randWriteIops),
        randWriteMBs: Number(randWriteMBs.toFixed(2)),
        randWriteBufferedIops: Math.round(randWriteBufferedIops),
        randWriteBufferedMBs: Number(randWriteBufferedMBs.toFixed(2)),
        randReadIops: Math.round(randReadIops),
        randReadMBs: Number(randReadMBs.toFixed(2)),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    try { access?.close(); } catch {}
    try { if (root) await root.removeEntry(fileName); } catch {}
    self.postMessage({ type: 'error', reason: err?.message || 'OPFS_ERROR' });
  }
};
`;

function runOpfsWorker({ sizeMb, randomOps, onProgress, signal }) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([OPFS_WORKER_CODE], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    const worker = new Worker(url);

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(url);
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          cleanup();
          reject(new Error('ABORTED'));
        },
        { once: true }
      );
    }

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'progress') {
        onProgress?.({ phase: msg.phase, percent: msg.percent });
      } else if (msg.type === 'done') {
        cleanup();
        resolve(msg.result);
      } else if (msg.type === 'error') {
        cleanup();
        reject(new Error(msg.reason || 'OPFS_ERROR'));
      }
    };

    worker.onerror = (err) => {
      cleanup();
      reject(new Error(err?.message || 'WORKER_ERROR'));
    };

    worker.postMessage({ sizeMb, randomOps });
  });
}

function openTempIdb(dbName) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('blocks')) {
        db.createObjectStore('blocks');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IDB_OPEN_ERROR'));
  });
}

function waitTxComplete(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IDB_TX_ERROR'));
    tx.onabort = () => reject(tx.error || new Error('IDB_TX_ABORTED'));
  });
}

async function runIndexedDbBenchmark({ sizeMb = 16, randomOps = 128, onProgress, signal }) {
  const dbName = `benchrig_storage_bench_${Date.now()}`;
  const db = await openTempIdb(dbName);
  const effectiveMb = Math.min(sizeMb, 32);
  const chunkSize = 1024 * 1024;
  const chunk = new Uint8Array(chunkSize);
  for (let i = 0; i < chunk.length; i += 65536) {
    crypto.getRandomValues(chunk.subarray(i, Math.min(i + 65536, chunk.length)));
  }

  try {
    // Sequential Write (batched in one transaction to avoid per-op commit overhead)
    onProgress?.({ phase: 'Sequential Write (IndexedDB fallback, batched tx)', percent: 15 });
    if (signal?.aborted) throw new Error('ABORTED');
    const swStart = performance.now();
    {
      const tx = db.transaction('blocks', 'readwrite');
      const store = tx.objectStore('blocks');
      for (let i = 0; i < effectiveMb; i++) {
        store.put(chunk, `seq-${i}`);
      }
      await waitTxComplete(tx);
    }
    const swSec = Math.max(0.001, (performance.now() - swStart) / 1000);
    const seqWriteMBs = effectiveMb / swSec;

    // Sequential Read (batched in one transaction)
    onProgress?.({ phase: 'Sequential Read (IndexedDB fallback, batched tx)', percent: 45 });
    if (signal?.aborted) throw new Error('ABORTED');
    const srStart = performance.now();
    {
      const tx = db.transaction('blocks', 'readonly');
      const store = tx.objectStore('blocks');
      const reqs = [];
      for (let i = 0; i < effectiveMb; i++) {
        reqs.push(store.get(`seq-${i}`));
      }
      await waitTxComplete(tx);
      if (reqs.length !== effectiveMb) throw new Error('IDB_READ_MISMATCH');
    }
    const srSec = Math.max(0.001, (performance.now() - srStart) / 1000);
    const seqReadMBs = effectiveMb / srSec;

    // Random 4KB Write (batched 16 ops per transaction)
    onProgress?.({ phase: 'Random 4 KB Write (IndexedDB fallback, batched tx)', percent: 70 });
    const block4k = new Uint8Array(4096);
    crypto.getRandomValues(block4k);
    const rwOps = Math.min(randomOps, 256);
    const flushBatchSize = 16;
    let flushCount = 0;
    const rwStart = performance.now();
    for (let offset = 0; offset < rwOps; offset += flushBatchSize) {
      if (signal?.aborted) throw new Error('ABORTED');
      const end = Math.min(rwOps, offset + flushBatchSize);
      const tx = db.transaction('blocks', 'readwrite');
      const store = tx.objectStore('blocks');
      for (let i = offset; i < end; i++) {
        store.put(block4k, `r4k-${i}`);
      }
      await waitTxComplete(tx);
      flushCount += 1;
    }
    const rwSec = Math.max(0.001, (performance.now() - rwStart) / 1000);
    const randWriteIops = rwOps / rwSec;
    const randWriteMBs = ((rwOps * 4096) / (1024 * 1024)) / rwSec;

    // Random 4KB Read (batched 16 ops per transaction)
    onProgress?.({ phase: 'Random 4 KB Read (IndexedDB fallback, batched tx)', percent: 90 });
    const rrStart = performance.now();
    for (let offset = 0; offset < rwOps; offset += flushBatchSize) {
      if (signal?.aborted) throw new Error('ABORTED');
      const end = Math.min(rwOps, offset + flushBatchSize);
      const tx = db.transaction('blocks', 'readonly');
      const store = tx.objectStore('blocks');
      for (let i = offset; i < end; i++) {
        store.get(`r4k-${Math.floor(Math.random() * rwOps)}`);
      }
      await waitTxComplete(tx);
    }
    const rrSec = Math.max(0.001, (performance.now() - rrStart) / 1000);
    const randReadIops = rwOps / rrSec;
    const randReadMBs = ((rwOps * 4096) / (1024 * 1024)) / rrSec;

    return {
      backend: 'IndexedDB (fallback, batched transactions)',
      sizeMb: effectiveMb,
      randomOps: rwOps,
      flushMode: 'tx-batched (commit every 16 random ops)',
      flushBatchSize,
      flushCount,
      seqWriteMBs: Number(seqWriteMBs.toFixed(1)),
      seqReadMBs: Number(seqReadMBs.toFixed(1)),
      randWriteIops: Math.round(randWriteIops),
      randWriteMBs: Number(randWriteMBs.toFixed(2)),
      randReadIops: Math.round(randReadIops),
      randReadMBs: Number(randReadMBs.toFixed(2)),
      timestamp: new Date().toISOString(),
    };
  } finally {
    db.close();
    indexedDB.deleteDatabase(dbName);
  }
}

export async function runStorageBenchmark({ sizeMb = 32, randomOps = 512, onProgress, signal } = {}) {
  const caps = detectStorageBackend();
  if (caps.preferred === 'opfs-worker') {
    try {
      return await runOpfsWorker({ sizeMb, randomOps, onProgress, signal });
    } catch (err) {
      if (err?.message === 'ABORTED') throw err;
      if (caps.hasIdb) {
        return runIndexedDbBenchmark({ sizeMb, randomOps, onProgress, signal });
      }
      throw err;
    }
  }
  if (caps.hasIdb) {
    return runIndexedDbBenchmark({ sizeMb, randomOps, onProgress, signal });
  }
  throw new Error('Neither OPFS nor IndexedDB is available in this browser.');
}
