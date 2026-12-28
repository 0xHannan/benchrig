/**
 * Chromium-gated hardware device bridges: WebUSB, Web Serial, and Web MIDI.
 */

export function getDeviceApiSupport() {
  const nav = typeof navigator !== 'undefined' ? navigator : {};
  return {
    webUsb: Boolean(nav.usb && typeof nav.usb.requestDevice === 'function'),
    webSerial: Boolean(nav.serial && typeof nav.serial.requestPort === 'function'),
    webMidi: Boolean(typeof nav.requestMIDIAccess === 'function'),
  };
}

function toHexId(val) {
  if (typeof val !== 'number') return 'N/A';
  return `0x${val.toString(16).toUpperCase().padStart(4, '0')}`;
}

export async function requestUsbDevice() {
  if (!getDeviceApiSupport().webUsb) {
    return { ok: false, error: 'WebUSB is not supported in this browser (requires Chromium).' };
  }
  try {
    const device = await navigator.usb.requestDevice({ filters: [] });
    return {
      ok: true,
      device: {
        productName: device.productName || 'Unknown USB Device',
        manufacturerName: device.manufacturerName || 'Unknown Manufacturer',
        vendorId: toHexId(device.vendorId),
        productId: toHexId(device.productId),
        serialNumber: device.serialNumber || 'Not exposed',
        deviceClass: device.deviceClass,
        usbVersion: `${device.usbVersionMajor}.${device.usbVersionMinor}.${device.usbVersionSubminor}`,
      },
    };
  } catch (err) {
    if (err?.name === 'NotFoundError') {
      return { ok: false, error: 'No USB device selected.' };
    }
    return { ok: false, error: err?.message || 'USB device request failed.' };
  }
}

export async function requestSerialPort() {
  if (!getDeviceApiSupport().webSerial) {
    return { ok: false, error: 'Web Serial is not supported in this browser (requires Chromium).' };
  }
  try {
    const port = await navigator.serial.requestPort();
    const info = port.getInfo ? port.getInfo() : {};
    return {
      ok: true,
      port,
      info: {
        usbVendorId: info.usbVendorId !== undefined ? toHexId(info.usbVendorId) : 'N/A',
        usbProductId: info.usbProductId !== undefined ? toHexId(info.usbProductId) : 'N/A',
      },
    };
  } catch (err) {
    if (err?.name === 'NotFoundError') {
      return { ok: false, error: 'No serial port selected.' };
    }
    return { ok: false, error: err?.message || 'Serial port request failed.' };
  }
}

export async function sendSerialPing(port, payload = 'PING\r\n', baudRate = 9600) {
  if (!port) return { ok: false, error: 'Connect a serial port first.' };
  let openedHere = false;
  let writer = null;
  let reader = null;
  try {
    if (!port.readable || !port.writable) {
      await port.open({ baudRate });
      openedHere = true;
    }
    const encoder = new TextEncoder();
    const bytes = encoder.encode(payload);
    writer = port.writable.getWriter();
    await writer.write(bytes);
    writer.releaseLock();
    writer = null;

    let response = '';
    if (port.readable) {
      reader = port.readable.getReader();
      const decoder = new TextDecoder();
      const overallStart = performance.now();
      const MAX_WAIT_MS = 1500;
      const IDLE_TIMEOUT_MS = 300;
      let receivedAny = false;

      while (true) {
        const elapsed = performance.now() - overallStart;
        const remainingMax = MAX_WAIT_MS - elapsed;
        if (remainingMax <= 0) break;

        const waitMs = receivedAny ? Math.min(IDLE_TIMEOUT_MS, remainingMax) : remainingMax;
        let timeoutId;
        const timeoutPromise = new Promise((resolve) => {
          timeoutId = setTimeout(() => resolve({ timeout: true }), waitMs);
        });

        const readRes = await Promise.race([reader.read(), timeoutPromise]);
        clearTimeout(timeoutId);

        if (!readRes || readRes.timeout || readRes.done) break;
        if (readRes.value && readRes.value.byteLength > 0) {
          receivedAny = true;
          response += decoder.decode(readRes.value, { stream: true });
          if (response.includes('\n')) break;
        }
      }
      response += decoder.decode();
      await reader.cancel().catch(() => {});
      reader.releaseLock();
      reader = null;
    }

    if (openedHere) {
      await port.close().catch(() => {});
    }
    return {
      ok: true,
      bytesWritten: bytes.byteLength,
      response: response.trim(),
    };
  } catch (err) {
    try {
      if (writer) writer.releaseLock();
    } catch {
      // ignore
    }
    try {
      if (reader) reader.releaseLock();
    } catch {
      // ignore
    }
    if (openedHere) {
      await port.close().catch(() => {});
    }
    return { ok: false, error: err?.message || 'Serial ping failed.' };
  }
}

export async function requestMidiAccess() {
  if (!getDeviceApiSupport().webMidi) {
    return { ok: false, error: 'Web MIDI is not supported in this browser.' };
  }
  try {
    const access = await navigator.requestMIDIAccess({ sysex: false });
    const inputs = [];
    const outputs = [];
    access.inputs.forEach((input) => {
      inputs.push({
        id: input.id,
        name: input.name || 'MIDI Input',
        manufacturer: input.manufacturer || 'Unknown',
        state: input.state,
        ref: input,
      });
    });
    access.outputs.forEach((output) => {
      outputs.push({
        id: output.id,
        name: output.name || 'MIDI Output',
        manufacturer: output.manufacturer || 'Unknown',
        state: output.state,
        ref: output,
      });
    });
    return { ok: true, access, inputs, outputs };
  } catch (err) {
    return { ok: false, error: err?.message || 'MIDI permission denied or unavailable.' };
  }
}

const MIDI_TYPE_NAMES = {
  0x80: 'Note Off',
  0x90: 'Note On',
  0xa0: 'Poly Pressure',
  0xb0: 'Control Change',
  0xc0: 'Program Change',
  0xd0: 'Channel Pressure',
  0xe0: 'Pitch Bend',
  0xf0: 'System',
};

export function formatMidiMessage(data) {
  if (!data || data.length === 0) return null;
  const status = data[0];
  const high = status & 0xf0;
  const channel = (status & 0x0f) + 1;
  const data1 = data.length > 1 ? data[1] : null;
  const data2 = data.length > 2 ? data[2] : null;
  const type = MIDI_TYPE_NAMES[high] || `0x${status.toString(16).toUpperCase()}`;
  const raw = Array.from(data)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
  return { status, type, channel: high === 0xf0 ? null : channel, data1, data2, raw };
}
