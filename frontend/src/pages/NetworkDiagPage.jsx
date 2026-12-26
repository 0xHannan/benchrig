import { useEffect } from 'react';
import SuiteShell from '../components/shared/SuiteShell';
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
      <SuiteShell
        title="Network"
        lede="Download, upload, ping and jitter against the BenchRig server or Cloudflare’s edge."
      />

      <SpeedTestPanel />

      <div className="page-grid network-details">
        <NetworkInfoPanel />
        <LatencyPanel />
        <ServerMapPanel />
      </div>
    </>
  );
}
