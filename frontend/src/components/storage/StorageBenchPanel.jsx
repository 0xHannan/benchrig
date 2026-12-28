import { useState, useRef } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { detectStorageBackend, runStorageBenchmark } from '../../hardware/storage';
import CapabilityBadge from '../shared/CapabilityBadge';
import './storage.css';

export default function StorageBenchPanel() {
  const { storage, setStorageState } = useDiagnostics();
  const [sizeMb, setSizeMb] = useState(32);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ phase: '', percent: 0 });
  const [error, setError] = useState('');
  const abortRef = useRef(null);

  const caps = detectStorageBackend();
  const bench = storage?.benchmark || null;

  const handleRun = async () => {
    setError('');
    setRunning(true);
    setProgress({ phase: 'Preparing benchmark…', percent: 4 });
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await runStorageBenchmark({
        sizeMb,
        randomOps: sizeMb >= 64 ? 1024 : 512,
        onProgress: setProgress,
        signal: controller.signal,
      });
      setStorageState({ benchmark: result });
      setProgress({ phase: 'Complete', percent: 100 });
    } catch (err) {
      if (err?.message !== 'ABORTED') {
        setError(err?.message || 'Storage benchmark failed.');
      }
      setProgress({ phase: '', percent: 0 });
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Browser Storage Throughput</h3>
        <CapabilityBadge
          kind="sandboxed"
          label="Sandboxed"
          title="Runs inside browser OPFS / IndexedDB sandbox, not raw NVMe/block storage."
        />
      </div>

      <p className="muted" style={{ fontSize: '0.88rem', lineHeight: 1.5 }}>
        Measures sequential read/write (MB/s) and random 4 KB I/O patterns using{' '}
        <b>{caps.preferred === 'opfs-worker' ? 'OPFS SyncAccessHandle in a Web Worker' : caps.preferred === 'indexeddb' ? 'IndexedDB fallback' : 'unsupported storage'}</b>.
        Temporary files are deleted immediately after each run.
      </p>

      <div className="st-controls">
        <label className="muted" htmlFor="storage-size-select" style={{ fontSize: '0.82rem' }}>
          Dataset size
        </label>
        <select
          id="storage-size-select"
          className="select"
          value={sizeMb}
          onChange={(e) => setSizeMb(Number(e.target.value))}
          disabled={running}
        >
          <option value={16}>16 MB (Quick)</option>
          <option value={32}>32 MB (Standard)</option>
          <option value={64}>64 MB (Extended)</option>
        </select>

        {!running ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleRun}
            disabled={caps.preferred === 'none'}
          >
            {bench ? 'Run Again' : 'Run Storage Benchmark'}
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={handleStop}>
            Cancel
          </button>
        )}
      </div>

      {running && (
        <div className="st-progress" aria-live="polite">
          <span className="muted" style={{ fontSize: '0.8rem' }}>
            {progress.phase} ({progress.percent}%)
          </span>
          <div className="st-progress-track">
            <div className="st-progress-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}

      {error && (
        <p style={{ color: 'var(--bad)', fontSize: '0.84rem', marginTop: '0.75rem' }} aria-live="polite">
          {error}
        </p>
      )}

      {bench && (
        <>
          <div className="st-grid">
            <div className="st-stat">
              <span className="st-stat-label">Seq Write (Flushed)</span>
              <span className="st-stat-val">{bench.seqWriteMBs}</span>
              <span className="st-stat-sub">
                MB/s{bench.seqWriteBufferedMBs != null ? ` (buffered: ${bench.seqWriteBufferedMBs} MB/s)` : ''}
              </span>
            </div>
            <div className="st-stat">
              <span className="st-stat-label">Seq Read</span>
              <span className="st-stat-val">{bench.seqReadMBs}</span>
              <span className="st-stat-sub">MB/s</span>
            </div>
            <div className="st-stat">
              <span className="st-stat-label">Random 4K Write (Flushed)</span>
              <span className="st-stat-val">{bench.randWriteIops.toLocaleString()}</span>
              <span className="st-stat-sub">
                IOPS ({bench.randWriteMBs} MB/s)
                {bench.randWriteBufferedIops != null
                  ? ` · buffered: ${bench.randWriteBufferedIops.toLocaleString()} IOPS`
                  : ''}
              </span>
            </div>
            <div className="st-stat">
              <span className="st-stat-label">Random 4K Read</span>
              <span className="st-stat-val">{bench.randReadIops.toLocaleString()}</span>
              <span className="st-stat-sub">IOPS ({bench.randReadMBs} MB/s)</span>
            </div>
          </div>
          <p className="muted" style={{ fontSize: '0.78rem', marginTop: '0.65rem' }}>
            Backend: <b>{bench.backend}</b> · Dataset: {bench.sizeMb} MB · {bench.randomOps} random 4 KB ops
            {bench.flushMode ? ` · Flush: ${bench.flushMode} (${bench.flushCount} flushes)` : ''}.
          </p>
        </>
      )}

      <div className="st-note">
        <b>Browser Sandbox Limitation:</b> Results reflect browser storage API overhead, journaling,
        and the OS page cache. They cannot bypass caching (<code>O_DIRECT</code>) and should{' '}
        <b>not</b> be compared directly to raw NVMe/SSD benchmarks like CrystalDiskMark or fio.
      </div>
    </div>
  );
}
