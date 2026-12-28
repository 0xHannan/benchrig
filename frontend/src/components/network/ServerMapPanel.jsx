import { useRef, useEffect, useState, useMemo } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { findNearestServer } from '../../hardware/network';
import './ServerMapPanel.css';

export default function ServerMapPanel() {
  const { network, setNetworkState } = useDiagnostics();
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  const [probing, setProbing] = useState(false);
  const [probeMsg, setProbeMsg] = useState('');

  const info = network.networkInfo;
  const servers = useMemo(() => network.servers || [], [network.servers]);
  const selectedKey = network.selectedServer;

  // Create Leaflet map once when mounted
  useEffect(() => {
    if (!mapElRef.current || typeof window.L === 'undefined') return;
    const L = window.L;
    const map = L.map(mapElRef.current, { attributionControl: false }).setView([20, 0], 2);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 18,
    }).addTo(map);
    const layer = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = layer;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Re-plot clickable server markers and user location when data changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer || typeof window.L === 'undefined') return;
    const L = window.L;
    layer.clearLayers();

    const validServers = servers.filter((s) => s.lat !== 0 || s.lng !== 0);
    validServers.forEach((s) => {
      const isSelected = s.key === selectedKey;
      const color =
        s.pingMs == null
          ? '#948979'
          : s.pingMs < 50
            ? '#6fbf73'
            : s.pingMs < 100
              ? '#e0b341'
              : '#d9655b';

      const marker = L.circleMarker([s.lat, s.lng], {
        radius: isSelected ? 10 : 7,
        fillColor: color,
        color: isSelected ? '#f6f3e4' : '#DFD0B8',
        weight: isSelected ? 3 : 1.5,
        fillOpacity: 0.95,
      });

      const rttText = s.pingMs != null ? `${s.pingMs.toFixed(1)} ms` : 'Not pinged';
      marker.bindPopup(
        `<b>${s.name}</b><br/>${s.location ? `${s.location}<br/>` : ''}RTT: ${rttText}${
          isSelected ? '<br/><em>Active server</em>' : '<br/><em>Click to select</em>'
        }`
      );
      marker.on('click', () => {
        if (!network.isRunning) {
          setNetworkState({ selectedServer: s.key });
        }
      });
      layer.addLayer(marker);
    });

    const hasLoc = info && (info.lat !== 0 || info.lon !== 0);
    if (hasLoc) {
      L.circleMarker([info.lat, info.lon], {
        radius: 9,
        fillColor: '#6fa8c7',
        color: '#fff',
        weight: 2,
        fillOpacity: 1,
      })
        .bindPopup('<b>Your Location</b>')
        .addTo(layer);
    }

    if (validServers.length > 0 && hasLoc) {
      const pts = [
        [info.lat, info.lon],
        ...validServers.map((s) => [s.lat, s.lng]),
      ];
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 6 });
    } else if (validServers.length > 0) {
      map.fitBounds(
        L.latLngBounds(validServers.map((s) => [s.lat, s.lng])),
        { padding: [36, 36], maxZoom: 6 }
      );
    } else if (hasLoc) {
      map.setView([info.lat, info.lon], info.precise ? 11 : 6);
    }
  }, [info, servers, selectedKey, network.isRunning, setNetworkState]);

  const handleAutoSelect = async () => {
    if (!servers.length || probing || network.isRunning) return;
    setProbing(true);
    setProbeMsg('Pinging configured servers…');
    try {
      const { best, results } = await findNearestServer(servers);
      const rttMap = new Map(results.map((r) => [r.key, r.rttMs]));
      setNetworkState((prev) => ({
        servers: prev.servers.map((s) => ({
          ...s,
          pingMs: rttMap.has(s.key) ? rttMap.get(s.key) : s.pingMs,
        })),
        selectedServer: best ? best.key : prev.selectedServer,
      }));
      if (best) {
        setProbeMsg(`Selected ${best.name} (${best.rttMs.toFixed(1)} ms)`);
      } else {
        setProbeMsg('No servers responded to ping.');
      }
    } catch {
      setProbeMsg('Auto-select failed.');
    } finally {
      setProbing(false);
    }
  };

  const hasLoc = info && (info.lat !== 0 || info.lon !== 0);

  return (
    <div className="card">
      <div className="panel-head server-map-head">
        <h3>Servers &amp; Location</h3>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={handleAutoSelect}
          disabled={probing || network.isRunning || !servers.length}
        >
          {probing ? 'Selecting…' : 'Auto-Select Nearest Server'}
        </button>
      </div>

      <div ref={mapElRef} className="server-map" />

      {probeMsg && (
        <p className="muted server-map-msg" aria-live="polite">
          {probeMsg}
        </p>
      )}

      {servers.length > 0 && (
        <ul className="server-rtt-list">
          {servers.map((s) => {
            const active = s.key === selectedKey;
            return (
              <li key={s.key}>
                <button
                  type="button"
                  className={`server-rtt-btn ${active ? 'is-active' : ''}`}
                  onClick={() => !network.isRunning && setNetworkState({ selectedServer: s.key })}
                  disabled={network.isRunning}
                >
                  <span className="server-rtt-name">{s.name}</span>
                  <span className="mono server-rtt-val">
                    {s.pingMs != null ? `${s.pingMs.toFixed(1)} ms` : '—'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasLoc && (
        <p className="muted" style={{ marginTop: '.6rem', fontSize: '.82rem' }}>
          {info.city ? `${info.city}, ` : ''}
          {info.country} · {info.lat.toFixed(4)}, {info.lon.toFixed(4)}{' '}
          {info.precise ? '(precise)' : '(approx.)'}
        </p>
      )}
    </div>
  );
}
