import { useEffect, useRef, useState, useCallback } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { listVideoInputDevices, startVideoFpsMonitor } from '../../hardware/sensors';
import CapabilityBadge from '../shared/CapabilityBadge';
import './sensors.css';

export default function CameraPanel() {
  const { setSensorsState } = useDiagnostics();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const stopFpsRef = useRef(null);

  const [devices, setDevices] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [fps, setFps] = useState(null);
  const [fpsMethod, setFpsMethod] = useState('');
  const [settings, setSettings] = useState(null);
  const [capabilities, setCapabilities] = useState(null);

  const stopCamera = useCallback(() => {
    stopFpsRef.current?.();
    stopFpsRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setRunning(false);
    setFps(null);
  }, []);

  useEffect(() => {
    listVideoInputDevices().then(setDevices);
    return () => stopCamera();
  }, [stopCamera]);

  const startCamera = async (deviceId) => {
    setError('');
    stopCamera();

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      setError('Camera API (getUserMedia) is not available in this browser/context.');
      return;
    }

    try {
      const videoConstraint = deviceId ? { deviceId: { exact: deviceId } } : { facingMode: 'user' };
      const stream = await navigator.mediaDevices.getUserMedia({ video: videoConstraint, audio: false });
      streamRef.current = stream;

      const track = stream.getVideoTracks()[0];
      const trackSettings = track?.getSettings?.() || {};
      const trackCaps = track?.getCapabilities?.() || null;
      setSettings(trackSettings);
      setCapabilities(trackCaps);
      setRunning(true);

      const refreshed = await listVideoInputDevices();
      setDevices(refreshed);
      if (!deviceId && trackSettings.deviceId) {
        setSelectedId(trackSettings.deviceId);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
        stopFpsRef.current = startVideoFpsMonitor(videoRef.current, (val, method) => {
          setFps(val);
          setFpsMethod(method);
          setSensorsState({
            camera: {
              label: track?.label || 'Camera',
              width: trackSettings.width,
              height: trackSettings.height,
              reportedFps: trackSettings.frameRate,
              measuredFps: val,
            },
          });
        });
      }
    } catch (err) {
      setError(err?.message || 'Unable to access camera.');
    }
  };

  return (
    <div className="card">
      <div className="panel-head" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <h3>Camera &amp; Webcam</h3>
        <CapabilityBadge
          kind="permission"
          label="Permission Required"
          title="Requires camera access via getUserMedia; all video stays strictly local in your browser."
        />
      </div>

      <div className="sns-controls">
        {devices.length > 0 && (
          <select
            className="select"
            aria-label="Select camera device"
            value={selectedId}
            onChange={(e) => {
              const id = e.target.value;
              setSelectedId(id);
              if (running) startCamera(id);
            }}
          >
            {devices.map((d, idx) => (
              <option key={d.deviceId || idx} value={d.deviceId}>
                {d.label || `Camera ${idx + 1}`}
              </option>
            ))}
          </select>
        )}

        {!running ? (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => startCamera(selectedId || undefined)}
          >
            Start Camera
          </button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={stopCamera}>
            Stop Camera
          </button>
        )}
      </div>

      {error && (
        <p style={{ color: 'var(--bad)', fontSize: '0.84rem', marginTop: '0.6rem' }} aria-live="polite">
          {error}
        </p>
      )}

      <video
        ref={videoRef}
        className="sns-camera-preview"
        playsInline
        muted
        style={{ display: running ? 'block' : 'none' }}
      />

      {running && (
        <div className="sns-grid">
          <div className="sns-stat">
            <span className="sns-label">Measured FPS</span>
            <span className="sns-val">{fps != null ? fps.toFixed(1) : '—'}</span>
            <span className="sns-sub">{fpsMethod || 'Measuring…'}</span>
          </div>
          <div className="sns-stat">
            <span className="sns-label">Resolution</span>
            <span className="sns-val">
              {settings?.width && settings?.height ? `${settings.width}×${settings.height}` : 'N/A'}
            </span>
            <span className="sns-sub">
              Reported: {settings?.frameRate ? `${Math.round(settings.frameRate)} fps` : 'N/A'}
            </span>
          </div>
          <div className="sns-stat">
            <span className="sns-label">Facing / Mode</span>
            <span className="sns-val" style={{ fontSize: '1rem' }}>
              {settings?.facingMode || 'desktop'}
            </span>
            <span className="sns-sub">{settings?.aspectRatio ? `AR ${settings.aspectRatio.toFixed(2)}` : ''}</span>
          </div>
        </div>
      )}

      {running && capabilities && (
        <div style={{ marginTop: '0.85rem' }}>
          <div className="sns-label">Track Capabilities</div>
          <div className="sns-cap-grid">
            {capabilities.width && (
              <div className="sns-cap-item">
                <span className="muted">Width range</span>
                <span className="mono">{capabilities.width.min}–{capabilities.width.max} px</span>
              </div>
            )}
            {capabilities.height && (
              <div className="sns-cap-item">
                <span className="muted">Height range</span>
                <span className="mono">{capabilities.height.min}–{capabilities.height.max} px</span>
              </div>
            )}
            {capabilities.frameRate && (
              <div className="sns-cap-item">
                <span className="muted">Frame rate range</span>
                <span className="mono">{capabilities.frameRate.min}–{capabilities.frameRate.max} fps</span>
              </div>
            )}
            {Array.isArray(capabilities.facingMode) && capabilities.facingMode.length > 0 && (
              <div className="sns-cap-item">
                <span className="muted">Facing modes</span>
                <span className="mono">{capabilities.facingMode.join(', ')}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
