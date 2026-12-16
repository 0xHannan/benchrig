import { useEffect } from 'react';
import { useDiagnostics } from '../context/DiagnosticContext';
import { getNetworkInfo, getServers } from '../hardware/network';
import SpeedTestPanel from '../components/network/SpeedTestPanel';
import NetworkInfoPanel from '../components/network/NetworkInfoPanel';
import LatencyPanel from '../components/network/LatencyPanel';
import ServerMapPanel from '../components/network/ServerMapPanel';

export default function NetworkDiagPage() {
  const { setNetworkState } = useDiagnostics();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [info, servers] = await Promise.all([getNetworkInfo(), getServers()]);
      if (cancelled) return;
      setNetworkState((prev) => ({
        ...prev,
        networkInfo: info,
        servers,
        selectedServer: prev.selectedServer || servers[0]?.key || 'benchrig-api',
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, [setNetworkState]);

  return (
    <>
      <div className="page-intro">
        <h1>Network Diagnostics</h1>
        <p>
          Real download, upload, ping, and jitter measured against the built-in BenchRig API server or Cloudflare&apos;s global edge network. Press GO to run a full test.
        </p>
      </div>

      <SpeedTestPanel />

      <div style={{ height: '1.2rem' }} />

      <div className="page-grid">
        <NetworkInfoPanel />
        <LatencyPanel />
        <ServerMapPanel />
      </div>
    </>
  );
}
