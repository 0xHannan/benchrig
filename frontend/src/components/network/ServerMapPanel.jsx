import { useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { initMap, plotUserLocation, plotServers, destroyMap } from '../../hardware/leaflet';
import './ServerMapPanel.css';

export default function ServerMapPanel() {
  const { network } = useDiagnostics();
  const mapRef = useRef(null);
  const info = network.networkInfo;

  useEffect(() => {
    if (!mapRef.current) return;
    const hasLoc = info && (info.lat !== 0 || info.lon !== 0);
    const ok = initMap(
      mapRef.current,
      hasLoc ? info.lat : 20,
      hasLoc ? info.lon : 0,
      hasLoc ? (info.precise ? 11 : 6) : 2
    );
    if (ok) {
      if (network.servers?.length) plotServers(network.servers);
      if (hasLoc) plotUserLocation(info.lat, info.lon);
    }
    return () => {
      destroyMap();
    };
  }, [info, network.servers]);

  const hasLoc = info && (info.lat !== 0 || info.lon !== 0);

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Your Location</h3>
      </div>
      <div ref={mapRef} className="server-map" />
      {hasLoc && (
        <p className="muted" style={{ marginTop: '.7rem' }}>
          {info.city ? `${info.city}, ` : ''}
          {info.country} · {info.lat.toFixed(4)}, {info.lon.toFixed(4)}{' '}
          {info.precise ? '(precise)' : '(approx.)'}
        </p>
      )}
    </div>
  );
}
