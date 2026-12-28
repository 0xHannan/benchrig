import { useState } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import {
  calculateRunningJitter,
  calculatePacketLoss,
} from '../../engines/networkEngines';
import {
  measureLatency,
  measureDownload,
  measureUpload,
  addCustomServer,
} from '../../hardware/network';
import SpeedGauge from './SpeedGauge';
import CapabilityBadge from '../shared/CapabilityBadge';
import './SpeedTestPanel.css';

function fmt(v) {
  return !v || v <= 0 ? '0.0' : v.toFixed(1);
}

function dash(s) {
  return s && s.trim() ? s : 'N/A';
}

export default function SpeedTestPanel() {
  const { network, setNetworkState } = useDiagnostics();
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customKind, setCustomKind] = useState('worker');

  const selectedServerObj =
    network.servers.find((s) => s.key === network.selectedServer) ||
    network.servers[0] || { key: 'benchrig-api', name: 'BenchRig API Server' };

  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customUrl.trim()) return;
    const key = 'custom-' + Date.now();
    const srv = addCustomServer(
      key,
      customName.trim() || 'Custom Worker',
      customUrl.trim(),
      customKind
    );
    setNetworkState((prev) => ({
      servers: [...prev.servers, srv],
      selectedServer: srv.key,
    }));
    setCustomName('');
    setCustomUrl('');
    setShowCustom(false);
  };

  const run = async () => {
    const serverId = selectedServerObj.key;
    const serverLabel = selectedServerObj.name;
    setNetworkState({
      isRunning: true,
      phase: 'latency',
      liveMbps: 0,
      downloadMbps: 0,
      uploadMbps: 0,
      pingMs: 0,
      avgPingMs: 0,
      maxPingMs: 0,
      jitterMs: 0,
      loadedPingMs: 0,
      bufferbloat: 0,
      latencyHistory: [],
    });

    try {
      const sentCount = 15;
      const pings = await measureLatency(serverId, sentCount);
      const avgPing = pings.length ? pings.reduce((a, b) => a + b, 0) / pings.length : 0;
      const minPing = pings.length ? Math.min(...pings) : 0;
      const maxPing = pings.length ? Math.max(...pings) : 0;
      const jitter = calculateRunningJitter(pings);
      const loss = calculatePacketLoss(sentCount, pings.length);
      const history = pings.map((p, idx) => ({ sample: idx + 1, pingMs: p }));

      setNetworkState({
        pingMs: minPing || avgPing,
        avgPingMs: avgPing,
        maxPingMs: maxPing,
        jitterMs: jitter,
        latencyHistory: history,
        stabilityResult: { packetLossPercent: loss, avgPingMs: avgPing, jitterMs: jitter },
        phase: 'download',
      });

      const dl = await measureDownload(serverId, 7000, (live) => {
        setNetworkState({ liveMbps: live });
      });

      setNetworkState({
        downloadMbps: dl.mbps,
        bufferbloat: dl.bloatMs,
        loadedPingMs: dl.loadedPingMs > 0 ? dl.loadedPingMs : (dl.idlePingMs || avgPing || minPing) + dl.bloatMs,
        liveMbps: 0,
        phase: 'upload',
      });

      const ulMbps = await measureUpload(serverId, 6000, (live) => {
        setNetworkState({ liveMbps: live });
      });

      setNetworkState({
        uploadMbps: ulMbps,
        liveMbps: 0,
        phase: 'done',
        isRunning: false,
        latestSpeedTest: {
          downloadMbps: dl.mbps,
          uploadMbps: ulMbps,
          pingMs: minPing || avgPing,
          jitterMs: jitter,
          serverLabel,
        },
      });
    } catch {
      setNetworkState({ isRunning: false, phase: 'idle', liveMbps: 0 });
    }
  };

  let gaugeValue = network.downloadMbps;
  if (network.phase === 'download') {
    gaugeValue = network.isRunning ? network.liveMbps : network.downloadMbps;
  } else if (network.phase === 'upload') {
    gaugeValue = network.isRunning ? network.liveMbps : network.uploadMbps;
  } else if (network.phase === 'latency') {
    gaugeValue = 0;
  }

  const maxCandidate = Math.max(gaugeValue, network.downloadMbps, network.uploadMbps);
  const gaugeMax =
    maxCandidate <= 10
      ? 10
      : maxCandidate <= 50
        ? 50
        : maxCandidate <= 100
          ? 100
          : maxCandidate <= 250
            ? 250
            : maxCandidate <= 500
              ? 500
              : 1000;

  const phaseCaption =
    network.phase === 'latency'
      ? 'Pinging'
      : network.phase === 'download'
        ? 'Download'
        : network.phase === 'upload'
          ? 'Upload'
          : network.phase === 'done'
            ? 'Result'
            : 'Ready';

  const activeMetric = (phase) => (network.phase === phase && network.isRunning ? 'on' : '');
  const info = network.networkInfo;

  return (
    <div className="card speedtest">
      <div className="st-serverbar">
        <div className="st-serverbar-left">
          <span className="st-srv-icon">◇</span>
          <div className="st-srv-text">
            <span className="st-srv-name">Test server · {selectedServerObj.name}</span>
            <span className="st-srv-desc">
              By default, tests run against the built-in <b>BenchRig NestJS API</b> (<code>/api/network/*</code>), or you can switch to Cloudflare Edge or add a custom Cloudflare Worker / LibreSpeed endpoint.
            </span>
          </div>
        </div>
        <div className="st-srv-controls">
          <select
            className="select"
            aria-label="Test server"
            value={network.selectedServer || selectedServerObj.key}
            onChange={(e) => setNetworkState({ selectedServer: e.target.value })}
            disabled={network.isRunning}
          >
            {network.servers.map((s) => (
              <option key={s.key} value={s.key}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowCustom((v) => !v)}
            disabled={network.isRunning}
          >
            + Custom
          </button>
        </div>
      </div>

      {showCustom && (
        <form className="st-custom-row" onSubmit={handleAddCustom}>
          <input
            className="input"
            style={{ flex: '1 1 160px' }}
            placeholder="Server name (e.g. My CF Worker)"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
          />
          <input
            className="input"
            style={{ flex: '2 1 260px' }}
            placeholder="https://speed-worker.example.workers.dev"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            required
          />
          <select
            className="select"
            aria-label="Custom server type"
            value={customKind}
            onChange={(e) => setCustomKind(e.target.value)}
          >
            <option value="worker">Cloudflare Worker</option>
            <option value="ls">LibreSpeed</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Add
          </button>
        </form>
      )}

      <div className="st-stage">
        <SpeedGauge value={gaugeValue} max={gaugeMax} unit="Mbps" caption={phaseCaption} />
        <button
          type="button"
          className={`go-btn ${network.isRunning ? 'busy' : ''}`}
          disabled={network.isRunning}
          onClick={run}
        >
          {network.isRunning ? '…' : network.phase === 'done' ? 'AGAIN' : 'GO'}
        </button>
      </div>

      <div className="st-metrics">
        <div className={`st-metric ${activeMetric('download')}`}>
          <span className="st-ico">▼</span>
          <div>
            <span className="st-label">Download</span>
            <span className="st-num">
              {fmt(network.downloadMbps)}
              <small>Mbps</small>
            </span>
          </div>
        </div>
        <div className={`st-metric ${activeMetric('upload')}`}>
          <span className="st-ico">▲</span>
          <div>
            <span className="st-label">Upload</span>
            <span className="st-num">
              {fmt(network.uploadMbps)}
              <small>Mbps</small>
            </span>
          </div>
        </div>
        <div className={`st-metric ${activeMetric('latency')}`}>
          <span className="st-ico">⟳</span>
          <div>
            <span className="st-label">Ping</span>
            <span className="st-num">
              {fmt(network.pingMs)}
              <small>ms</small>
            </span>
          </div>
        </div>
        <div className="st-metric">
          <span className="st-ico">≈</span>
          <div>
            <span className="st-label">Jitter</span>
            <span className="st-num">
              {fmt(network.jitterMs)}
              <small>ms</small>
            </span>
          </div>
        </div>
      </div>

      <div className="st-foot">
        {info ? (
          <>
            <div className="st-conn">
              <span className="st-conn-label">Provider</span>
              <span className="st-conn-val">{dash(info.isp)}</span>
            </div>
            <div className="st-conn">
              <span className="st-conn-label">Public IP</span>
              <span className="st-conn-val mono">{dash(info.query)}</span>
            </div>
            <div className="st-conn">
              <span className="st-conn-label">Server</span>
              <span className="st-conn-val">{selectedServerObj.name}</span>
            </div>
            {network.stabilityResult && (
              <div className="st-conn">
                <span className="st-conn-label" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                  HTTP Probe Failure Rate
                  <CapabilityBadge
                    kind="heuristic"
                    label="Heuristic"
                    title="TCP/HTTP probes cannot observe raw UDP or ICMP packet loss."
                  />
                </span>
                <span className="st-conn-val mono">
                  {network.stabilityResult.packetLossPercent.toFixed(0)}%
                </span>
              </div>
            )}
          </>
        ) : (
          <span className="muted">Detecting connection…</span>
        )}
      </div>
    </div>
  );
}
