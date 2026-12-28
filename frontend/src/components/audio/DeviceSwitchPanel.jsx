import { useState, useEffect, useCallback } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import CapabilityBadge from '../shared/CapabilityBadge';
import {
  enumerateAudioDevices,
  setAudioOutputDevice,
  playQuickBeep,
  startMicCapture,
  stopMicCapture,
} from '../../hardware/audio';
import './AudioExtras.css';

export default function DeviceSwitchPanel() {
  const { audio, setAudioState } = useDiagnostics();
  const [inputs, setInputs] = useState([]);
  const [outputs, setOutputs] = useState([]);
  const [canSetSinkId, setCanSetSinkId] = useState(false);
  const [selectedInput, setSelectedInput] = useState(audio?.inputDeviceId || '');
  const [selectedOutput, setSelectedOutput] = useState(audio?.outputDeviceId || '');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDevices = useCallback(async () => {
    setError('');
    const res = await enumerateAudioDevices();
    setInputs(res.inputs);
    setOutputs(res.outputs);
    setCanSetSinkId(res.canSetSinkId);
    if (res.error) setError(res.error);
    setAudioState({
      devicesCount: { inputs: res.inputs.length, outputs: res.outputs.length },
      canSetSinkId: res.canSetSinkId,
    });
  }, [setAudioState]);

  useEffect(() => {
    loadDevices();
    const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : null;
    if (md && typeof md.addEventListener === 'function') {
      md.addEventListener('devicechange', loadDevices);
      return () => md.removeEventListener('devicechange', loadDevices);
    }
    return undefined;
  }, [loadDevices]);

  const requestLabels = async () => {
    setBusy(true);
    setError('');
    const ok = await startMicCapture(selectedInput);
    stopMicCapture();
    if (!ok) {
      setError('Microphone permission was denied — device names remain masked.');
    } else {
      setStatus('Permission granted. Device labels refreshed.');
    }
    await loadDevices();
    setBusy(false);
  };

  const handleInputChange = (deviceId) => {
    setSelectedInput(deviceId);
    const match = inputs.find((i) => i.deviceId === deviceId);
    setAudioState({
      inputDeviceId: deviceId,
      inputDeviceLabel: match?.label || 'System default',
    });
    setStatus(`Selected microphone: ${match?.label || 'System default'}`);
  };

  const handleOutputChange = async (deviceId) => {
    setSelectedOutput(deviceId);
    setError('');
    const match = outputs.find((o) => o.deviceId === deviceId);
    const res = await setAudioOutputDevice(deviceId);
    setAudioState({
      outputDeviceId: deviceId,
      outputDeviceLabel: match?.label || 'System default',
    });
    if (res.ok) {
      setStatus(`Output switched to "${match?.label || 'Default'}" via ${res.method}.`);
    } else {
      setError(res.error);
    }
  };

  const testTone = async () => {
    setBusy(true);
    setStatus('Playing test tone on selected output…');
    await playQuickBeep(587, 450);
    setBusy(false);
    setStatus('Test tone complete.');
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Device Switching</h3>
        <div className="test-toolbar">
          <button type="button" className="btn btn-ghost" onClick={requestLabels} disabled={busy}>
            Unlock labels
          </button>
          <button type="button" className="btn btn-ghost" onClick={loadDevices} disabled={busy}>
            Refresh
          </button>
        </div>
      </div>

      <div className="audio-badge-row">
        <CapabilityBadge
          kind="permission"
          label="enumerateDevices()"
          title="Browsers hide human-readable device labels until microphone permission is granted."
        />
        <CapabilityBadge
          kind="chromium"
          label="Speaker setSinkId()"
          title="Routing Web Audio output to a specific speaker device requires Chromium."
        />
      </div>

      <p className="muted">
        Select which microphone and speaker output to use during diagnostics. If device names look
        generic, click <b>Unlock labels</b> to grant temporary mic access.
      </p>

      <div className="audio-switch-grid">
        <div className="audio-switch-box">
          <label className="audio-switch-label" htmlFor="audio-input-select">
            Microphone (Input) — {inputs.length} found
          </label>
          <select
            id="audio-input-select"
            className="select"
            style={{ width: '100%' }}
            value={selectedInput}
            onChange={(e) => handleInputChange(e.target.value)}
          >
            <option value="">System default microphone</option>
            {inputs.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="audio-switch-box">
          <label className="audio-switch-label" htmlFor="audio-output-select">
            Speaker (Output) — {outputs.length} found
          </label>
          <select
            id="audio-output-select"
            className="select"
            style={{ width: '100%' }}
            value={selectedOutput}
            onChange={(e) => handleOutputChange(e.target.value)}
            disabled={!canSetSinkId || outputs.length === 0}
          >
            <option value="">System default output</option>
            {outputs.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label}
              </option>
            ))}
          </select>
          {!canSetSinkId && (
            <p className="muted" style={{ fontSize: '0.8rem', marginTop: '0.4rem' }}>
              Output switching (<code>setSinkId</code>) is not supported in this browser.
            </p>
          )}
        </div>
      </div>

      <div className="test-toolbar" style={{ marginTop: '1rem' }}>
        <button type="button" className="btn btn-primary" onClick={testTone} disabled={busy}>
          Play output test tone
        </button>
      </div>

      {status && (
        <p className="muted" style={{ marginTop: '0.65rem', fontSize: '0.84rem' }}>
          {status}
        </p>
      )}
      {error && (
        <p className="validation-message" style={{ marginTop: '0.65rem' }}>
          {error}
        </p>
      )}
    </div>
  );
}
