import { useDiagnostics } from '../../context/DiagnosticContext';
import { CPU_SUGGESTIONS, GPU_SUGGESTIONS } from '../../engines/computePresets';
import LoadingSpinner from '../shared/LoadingSpinner';

function dash(s) {
  return s && s.trim() ? s : 'Hidden by browser';
}

export default function HardwarePanel() {
  const { compute, setComputeState } = useDiagnostics();
  const hw = compute.hardware;

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Detected Hardware</h3>
      </div>

      {hw ? (
        <>
          <dl className="kvs">
            <dt>GPU</dt>
            <dd>{dash(hw.gpuRenderer)}</dd>
            {hw.gpuVendor && (
              <>
                <dt>GPU vendor</dt>
                <dd>{hw.gpuVendor}</dd>
              </>
            )}
            <dt>CPU threads</dt>
            <dd>{hw.threads > 0 ? String(hw.threads) : 'N/A'}</dd>
            <dt>Device memory</dt>
            <dd>{hw.deviceMemoryGb > 0 ? `${hw.deviceMemoryGb} GB (approx.)` : 'N/A'}</dd>
            <dt>Tab heap limit</dt>
            <dd>{hw.jsHeapLimitMb > 0 ? `${(hw.jsHeapLimitMb / 1024).toFixed(1)} GB` : 'N/A'}</dd>
            <dt>WebGL2</dt>
            <dd>{hw.webgl2 ? 'Supported' : 'Not available'}</dd>
            <dt>WebGPU</dt>
            <dd>{hw.webgpu ? 'Supported' : 'Not available'}</dd>
          </dl>
          <p className="muted hw-note">
            Browsers don&apos;t expose the CPU model (privacy). The GPU is auto-detected when the driver allows it. Set your exact models below so comparisons are labelled correctly.
          </p>
        </>
      ) : (
        <LoadingSpinner text="Detecting hardware…" />
      )}

      <div className="grid grid-2" style={{ marginTop: '1rem' }}>
        <div>
          <label htmlFor="hw-cpu-name">Your CPU</label>
          <input
            id="hw-cpu-name"
            className="input"
            list="cpu-list"
            placeholder="e.g. AMD Ryzen 7 7800X3D"
            value={compute.cpuName}
            onChange={(e) => setComputeState({ cpuName: e.target.value })}
          />
          <datalist id="cpu-list">
            {CPU_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="hw-gpu-name">Your GPU</label>
          <input
            id="hw-gpu-name"
            className="input"
            list="gpu-list"
            placeholder="e.g. NVIDIA RTX 4070"
            value={compute.gpuName}
            onChange={(e) => setComputeState({ gpuName: e.target.value })}
          />
          <datalist id="gpu-list">
            {GPU_SUGGESTIONS.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </div>
      </div>
    </div>
  );
}
