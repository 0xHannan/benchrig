import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import CapabilityBadge from '../shared/CapabilityBadge';
import {
  getDeviceApiSupport,
  requestUsbDevice,
  requestSerialPort,
  sendSerialPing,
  requestMidiAccess,
  formatMidiMessage,
} from '../../hardware/devices';
import './peripherals.css';

export default function UsbSerialMidiPanel() {
  const { setPeripheralsState } = useDiagnostics();
  const [support] = useState(() => getDeviceApiSupport());

  const [usbDevice, setUsbDevice] = useState(null);
  const [usbError, setUsbError] = useState('');

  const [serialInfo, setSerialInfo] = useState(null);
  const [serialStatus, setSerialStatus] = useState('');
  const [serialError, setSerialError] = useState('');
  const serialPortRef = useRef(null);

  const [midiInputs, setMidiInputs] = useState([]);
  const [midiOutputs, setMidiOutputs] = useState([]);
  const [midiLog, setMidiLog] = useState([]);
  const [midiError, setMidiError] = useState('');
  const [midiConnected, setMidiConnected] = useState(false);
  const midiAccessRef = useRef(null);

  useEffect(() => {
    return () => {
      if (midiAccessRef.current) {
        midiAccessRef.current.inputs.forEach((input) => {
          input.onmidimessage = null;
        });
      }
    };
  }, []);

  const handleUsb = async () => {
    setUsbError('');
    const res = await requestUsbDevice();
    if (!res.ok) {
      setUsbError(res.error);
      return;
    }
    setUsbDevice(res.device);
    setPeripheralsState?.({
      devices: {
        usb: res.device,
        serialConnected: Boolean(serialPortRef.current),
        midiInputs: midiInputs.length,
        midiOutputs: midiOutputs.length,
      },
    });
  };

  const handleSerialConnect = async () => {
    setSerialError('');
    setSerialStatus('');
    const res = await requestSerialPort();
    if (!res.ok) {
      setSerialError(res.error);
      return;
    }
    serialPortRef.current = res.port;
    setSerialInfo(res.info);
    setSerialStatus('Serial port authorized. Click "Send PING" to test write/read.');
    setPeripheralsState?.({
      devices: {
        usb: usbDevice,
        serialConnected: true,
        serialInfo: res.info,
        midiInputs: midiInputs.length,
        midiOutputs: midiOutputs.length,
      },
    });
  };

  const handleSerialPing = async () => {
    setSerialError('');
    setSerialStatus('Sending PING…');
    const res = await sendSerialPing(serialPortRef.current);
    if (!res.ok) {
      setSerialStatus('');
      setSerialError(res.error);
      return;
    }
    setSerialStatus(
      `Sent ${res.bytesWritten} bytes.` +
        (res.response ? ` Response: "${res.response}"` : ' No loopback response received within 800 ms.')
    );
  };

  const handleMidi = async () => {
    setMidiError('');
    const res = await requestMidiAccess();
    if (!res.ok) {
      setMidiError(res.error);
      return;
    }
    midiAccessRef.current = res.access;
    setMidiInputs(res.inputs);
    setMidiOutputs(res.outputs);
    setMidiConnected(true);

    res.inputs.forEach((entry) => {
      entry.ref.onmidimessage = (evt) => {
        const parsed = formatMidiMessage(evt.data);
        if (!parsed) return;
        setMidiLog((prev) => [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            source: entry.name,
            time: new Date().toLocaleTimeString(),
            ...parsed,
          },
          ...prev.slice(0, 24),
        ]);
      };
    });

    setPeripheralsState?.({
      devices: {
        usb: usbDevice,
        serialConnected: Boolean(serialPortRef.current),
        midiInputs: res.inputs.length,
        midiOutputs: res.outputs.length,
      },
    });
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>USB / Serial / MIDI</h3>
      </div>
      <div className="periph-badge-row">
        <CapabilityBadge
          kind="chromium"
          label="Chromium APIs"
          title="WebUSB and Web Serial require Chrome, Edge, or another Chromium-based browser."
        />
        <CapabilityBadge
          kind="permission"
          label="User Prompt Required"
          title="The browser only reveals devices you explicitly select in a permission dialog."
        />
      </div>

      <div className="dev-section-grid">
        {/* WebUSB */}
        <div className="dev-box">
          <div className="dev-box-head">
            <div>
              <strong>WebUSB Identify</strong>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Inspect vendor ID, product ID, manufacturer, and USB version of a selected device.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleUsb}
              disabled={!support.webUsb}
            >
              Select USB device
            </button>
          </div>
          {!support.webUsb && (
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              WebUSB is unavailable in this browser. Open BenchRig in Chrome or Edge over HTTPS/localhost.
            </p>
          )}
          {usbError && <p className="validation-message">{usbError}</p>}
          {usbDevice && (
            <div className="dev-kv-list">
              <div className="dev-kv">
                <div className="dev-kv-label">Product</div>
                <div className="dev-kv-value">{usbDevice.productName}</div>
              </div>
              <div className="dev-kv">
                <div className="dev-kv-label">Manufacturer</div>
                <div className="dev-kv-value">{usbDevice.manufacturerName}</div>
              </div>
              <div className="dev-kv">
                <div className="dev-kv-label">VID / PID</div>
                <div className="dev-kv-value">
                  {usbDevice.vendorId} / {usbDevice.productId}
                </div>
              </div>
              <div className="dev-kv">
                <div className="dev-kv-label">USB Version</div>
                <div className="dev-kv-value">{usbDevice.usbVersion}</div>
              </div>
            </div>
          )}
        </div>

        {/* Web Serial */}
        <div className="dev-box">
          <div className="dev-box-head">
            <div>
              <strong>Web Serial Port Test</strong>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Authorize a COM/TTY serial port, read VID/PID info, and send a 9600-baud ping.
              </div>
            </div>
            <div className="test-toolbar">
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSerialConnect}
                disabled={!support.webSerial}
              >
                Connect port
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleSerialPing}
                disabled={!serialInfo}
              >
                Send PING
              </button>
            </div>
          </div>
          {!support.webSerial && (
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              Web Serial is unavailable in this browser. Use a Chromium-based browser over HTTPS/localhost.
            </p>
          )}
          {serialError && <p className="validation-message">{serialError}</p>}
          {serialInfo && (
            <div className="dev-kv-list">
              <div className="dev-kv">
                <div className="dev-kv-label">USB Vendor ID</div>
                <div className="dev-kv-value">{serialInfo.usbVendorId}</div>
              </div>
              <div className="dev-kv">
                <div className="dev-kv-label">USB Product ID</div>
                <div className="dev-kv-value">{serialInfo.usbProductId}</div>
              </div>
            </div>
          )}
          {serialStatus && (
            <p className="muted" style={{ fontSize: '0.82rem', marginTop: '0.5rem' }}>
              {serialStatus}
            </p>
          )}
        </div>

        {/* Web MIDI */}
        <div className="dev-box">
          <div className="dev-box-head">
            <div>
              <strong>Web MIDI Monitor</strong>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                Enumerate MIDI inputs/outputs and stream live Note/CC events.
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleMidi}
              disabled={!support.webMidi}
            >
              {midiConnected ? 'Refresh MIDI' : 'Enable MIDI'}
            </button>
          </div>
          {!support.webMidi && (
            <p className="muted" style={{ fontSize: '0.84rem' }}>
              Web MIDI is unavailable in this browser. Try Chrome, Edge, or Firefox with MIDI support.
            </p>
          )}
          {midiError && <p className="validation-message">{midiError}</p>}
          {midiConnected && (
            <>
              <div className="dev-kv-list">
                <div className="dev-kv">
                  <div className="dev-kv-label">Inputs ({midiInputs.length})</div>
                  <div className="dev-kv-value">
                    {midiInputs.length > 0 ? midiInputs.map((i) => i.name).join(', ') : 'None'}
                  </div>
                </div>
                <div className="dev-kv">
                  <div className="dev-kv-label">Outputs ({midiOutputs.length})</div>
                  <div className="dev-kv-value">
                    {midiOutputs.length > 0 ? midiOutputs.map((o) => o.name).join(', ') : 'None'}
                  </div>
                </div>
              </div>

              <div className="midi-log">
                {midiLog.length === 0 ? (
                  <div className="muted">Waiting for MIDI input messages…</div>
                ) : (
                  midiLog.map((m) => (
                    <div key={m.id} className="midi-log-row">
                      <span>
                        {m.type}
                        {m.channel ? ` Ch${m.channel}` : ''}
                        {m.data1 !== null ? ` [${m.data1}${m.data2 !== null ? `, ${m.data2}` : ''}]` : ''}
                      </span>
                      <span className="muted">
                        {m.raw} · {m.time}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="periph-note">
        <strong>Bluetooth note:</strong> Browsers do not allow enumerating already-paired OS
        Bluetooth devices or reading raw signal strength (RSSI) for privacy and platform security
        reasons.
      </div>
    </div>
  );
}
