import { useState, useMemo } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { evaluateVpnHeuristic, checkWebRtcIceCandidates } from '../../hardware/network';
import CapabilityBadge from '../shared/CapabilityBadge';
import LoadingSpinner from '../shared/LoadingSpinner';
import './NetworkInfoPanel.css';

function dash(s) {
  return s && String(s).trim() ? s : 'N/A';
}

export default function NetworkInfoPanel() {
  const { network } = useDiagnostics();
  const info = network.networkInfo;
  const [iceResult, setIceResult] = useState(null);
  const [checkingIce, setCheckingIce] = useState(false);

  const vpn = useMemo(() => (info ? evaluateVpnHeuristic(info) : null), [info]);

  const handleIceCheck = async () => {
    setCheckingIce(true);
    const res = await checkWebRtcIceCandidates();
    setIceResult(res);
    setCheckingIce(false);
  };

  const dns = info?.dnsTiming;

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Network Details</h3>
      </div>

      {info ? (
        <>
          <div className="nd-group">Identity</div>
          <dl className="kvs">
            <dt>IP Address</dt>
            <dd>{dash(info.query)}</dd>
            {info.hostname && (
              <>
                <dt>Hostname</dt>
                <dd>{info.hostname}</dd>
              </>
            )}
            <dt>ISP</dt>
            <dd>{dash(info.isp)}</dd>
            <dt>Organization</dt>
            <dd>{dash(info.org)}</dd>
            {info.asn > 0 && (
              <>
                <dt>ASN</dt>
                <dd>AS{info.asn}</dd>
              </>
            )}
          </dl>

          <div className="nd-group">Connection</div>
          <dl className="kvs">
            <dt>Type</dt>
            <dd>{dash((info.connType || '').toUpperCase())}</dd>
            <dt>Est. downlink</dt>
            <dd>{info.downlink > 0 ? `${info.downlink} Mbps` : 'N/A'}</dd>
            <dt>Est. RTT</dt>
            <dd>{info.rtt > 0 ? `${info.rtt} ms` : 'N/A'}</dd>
            <dt>HTTP protocol</dt>
            <dd>{dash(info.httpProtocol)}</dd>
            <dt>DNS over HTTPS</dt>
            <dd>{info.dohCloudflare ? 'Cloudflare reachable' : 'N/A'}</dd>
            <dt>Data saver</dt>
            <dd>{info.saveData ? 'On' : 'Off'}</dd>
            {info.colo && (
              <>
                <dt>Cloudflare edge</dt>
                <dd>{info.colo}</dd>
              </>
            )}
          </dl>

          <div className="nd-group">
            DNS Resolution Timing
            <CapabilityBadge
              kind="heuristic"
              label="Browser-measured"
              title="Combines a DoH probe RTT with PerformanceResourceTiming domainLookupEnd - domainLookupStart."
            />
          </div>
          <dl className="kvs">
            <dt>DoH probe RTT</dt>
            <dd className="mono">
              {dns?.dohRttMs != null ? `${dns.dohRttMs.toFixed(1)} ms` : 'N/A'}
            </dd>
            <dt>Resource lookup</dt>
            <dd className="mono">
              {dns?.resourceLookupMs != null
                ? dns.resourceLookupMs > 0
                  ? `${dns.resourceLookupMs.toFixed(1)} ms avg`
                  : '0.0 ms (cached / TAO)'
                : 'N/A'}
            </dd>
          </dl>
          <p className="muted nd-note">
            Browser Resource Timing returns 0 ms when DNS is cached or cross-origin lacks{' '}
            <code>Timing-Allow-Origin</code>.
          </p>

          {vpn && (
            <>
              <div className="nd-group">
                VPN / Proxy Heuristic
                <CapabilityBadge
                  kind="heuristic"
                  label="Heuristic"
                  title="Infers potential VPN/proxy use from timezone/locale mismatches, ISP/org keywords, and optional WebRTC ICE candidates."
                />
              </div>
              <dl className="kvs">
                <dt>Risk indicator</dt>
                <dd>
                  <span
                    className={`badge ${
                      vpn.riskLevel === 'low'
                        ? 'badge-ok'
                        : vpn.riskLevel === 'elevated'
                          ? 'badge-bad'
                          : 'badge-warn'
                    }`}
                  >
                    {vpn.riskLevel}
                  </span>
                </dd>
                <dt>Browser timezone</dt>
                <dd>{dash(vpn.browserTz)}</dd>
                <dt>IP timezone</dt>
                <dd>
                  {dash(vpn.ipTz)}
                  {vpn.tzMismatch ? ' (mismatch)' : ''}
                </dd>
              </dl>
              {vpn.signals.length > 0 ? (
                <ul className="nd-signals">
                  {vpn.signals.map((sig) => (
                    <li key={sig}>{sig}</li>
                  ))}
                </ul>
              ) : (
                <p className="muted nd-note">
                  No timezone, locale, or hosting-keyword mismatch detected.
                </p>
              )}

              <div className="nd-ice-row">
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleIceCheck}
                  disabled={checkingIce}
                >
                  {checkingIce ? 'Probing WebRTC…' : 'Check WebRTC ICE candidates'}
                </button>
              </div>
              {iceResult && (
                <div className="nd-ice-result muted">
                  {!iceResult.supported ? (
                    iceResult.error
                  ) : (
                    <>
                      Found <b>{iceResult.totalCandidates}</b> candidates ({iceResult.hostCount} host,{' '}
                      {iceResult.mdnsCount} mDNS-masked, {iceResult.relayCount} relay).
                      {iceResult.srflxIps.length > 0 && (
                        <> Public srflx: <code className="mono">{iceResult.srflxIps.join(', ')}</code></>
                      )}
                    </>
                  )}
                </div>
              )}
            </>
          )}

          <div className="nd-group">
            Location{' '}
            <span className={`badge ${info.precise ? 'badge-ok' : ''}`}>
              {info.precise ? 'precise' : 'IP-based'}
            </span>
          </div>
          <dl className="kvs">
            <dt>City</dt>
            <dd>{dash(info.city)}</dd>
            <dt>Region</dt>
            <dd>{dash(info.regionName)}</dd>
            <dt>Country</dt>
            <dd>
              {dash(info.country)}
              {info.countryCode ? ` (${info.countryCode})` : ''}
            </dd>
            {info.continent && (
              <>
                <dt>Continent</dt>
                <dd>{info.continent}</dd>
              </>
            )}
            {info.postal && (
              <>
                <dt>Postal</dt>
                <dd>{info.postal}</dd>
              </>
            )}
            <dt>Coordinates</dt>
            <dd>
              {info.lat !== 0 || info.lon !== 0
                ? `${info.lat.toFixed(4)}, ${info.lon.toFixed(4)}`
                : 'N/A'}
            </dd>
            {info.accuracyKm > 0 && !info.precise && (
              <>
                <dt>Accuracy</dt>
                <dd>± {info.accuracyKm} km</dd>
              </>
            )}
            <dt>Timezone</dt>
            <dd>
              {dash(info.timezone)}
              {info.utcOffset ? ` (${info.utcOffset})` : ''}
            </dd>
            {info.localTime && (
              <>
                <dt>Local time</dt>
                <dd>{info.localTime}</dd>
              </>
            )}
          </dl>

          <div className="nd-group">Device &amp; Browser</div>
          <dl className="kvs">
            <dt>Browser</dt>
            <dd>{dash(info.browser)}</dd>
            <dt>Operating system</dt>
            <dd>{dash(info.os)}</dd>
            <dt>Languages</dt>
            <dd>{dash(info.languages)}</dd>
            {info.cores > 0 && (
              <>
                <dt>CPU threads</dt>
                <dd>{info.cores}</dd>
              </>
            )}
            {info.memory > 0 && (
              <>
                <dt>Device memory</dt>
                <dd>{info.memory} GB</dd>
              </>
            )}
            <dt>Screen</dt>
            <dd>{dash(info.screen)}</dd>
            <dt>Touch points</dt>
            <dd>{info.touchPoints}</dd>
            <dt>Cookies</dt>
            <dd>{info.cookiesEnabled ? 'Enabled' : 'Disabled'}</dd>
            <dt>Status</dt>
            <dd>{info.online ? 'Online' : 'Offline'}</dd>
          </dl>
        </>
      ) : (
        <LoadingSpinner text="Detecting your connection…" />
      )}
    </div>
  );
}
