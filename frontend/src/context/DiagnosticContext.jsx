import { createContext, useContext, useState, useCallback, useMemo } from 'react';

const DiagnosticContext = createContext(null);

const initialNetwork = {
  networkInfo: null,
  latestSpeedTest: null,
  stabilityResult: null,
  latencyHistory: [],
  servers: [],
  selectedServer: null,
  phase: 'idle',
  isRunning: false,
  liveMbps: 0,
  downloadMbps: 0,
  uploadMbps: 0,
  pingMs: 0,
  avgPingMs: 0,
  maxPingMs: 0,
  jitterMs: 0,
  bufferbloat: 0,
};

const initialMouse = {
  click: null,
  polling: null,
  dpi: null,
  accuracy: null,
  buttonStates: { left: false, right: false, middle: false, back: false, forward: false },
  liveCps: 0,
  isRunning: false,
};

const initialKeyboard = {
  pressedKeys: [],
  chatter: [],
  typing: null,
  rollover: null,
  isRunning: false,
};

const initialAudio = {
  channel: 'stereo',
  micState: null,
  echo: null,
  micLevelDb: -60,
  isPlaying: false,
};

const initialMonitor = {
  refreshRate: null,
  testMode: 'none',
  currentColor: '#000000',
  isFullscreen: false,
};

const initialCompute = {
  hardware: null,
  cpu: null,
  gpu: null,
  memory: null,
  progressPercent: 0,
  phase: '',
  isRunning: false,
  cpuName: '',
  gpuName: '',
};

const initialPeripherals = {
  gamepad: null,
  touch: null,
  touchpad: null,
  midi: null,
  usb: null,
  serial: null,
  bluetooth: null,
};

const initialStorage = {
  quota: null,
  opfs: null,
  indexedDb: null,
  webcrypto: null,
};

const initialSensors = {
  battery: null,
  motion: null,
  orientation: null,
  screen: null,
  camera: null,
};

const initialSystem = {
  os: null,
  browser: null,
  hardware: null,
  codecs: null,
  permissions: null,
  network: null,
  clipboard: null,
};

export function DiagnosticProvider({ children }) {
  const [network, setNetwork] = useState(initialNetwork);
  const [mouse, setMouse] = useState(initialMouse);
  const [keyboard, setKeyboard] = useState(initialKeyboard);
  const [audio, setAudio] = useState(initialAudio);
  const [monitor, setMonitor] = useState(initialMonitor);
  const [compute, setCompute] = useState(initialCompute);
  const [peripherals, setPeripherals] = useState(initialPeripherals);
  const [storage, setStorage] = useState(initialStorage);
  const [sensors, setSensors] = useState(initialSensors);
  const [system, setSystem] = useState(initialSystem);

  const applyUpdate = (setter, updater) =>
    setter((prev) => ({
      ...prev,
      ...(typeof updater === 'function' ? updater(prev) : updater),
    }));

  const setNetworkState = useCallback((u) => applyUpdate(setNetwork, u), []);
  const setMouseState = useCallback((u) => applyUpdate(setMouse, u), []);
  const setKeyboardState = useCallback((u) => applyUpdate(setKeyboard, u), []);
  const setAudioState = useCallback((u) => applyUpdate(setAudio, u), []);
  const setMonitorState = useCallback((u) => applyUpdate(setMonitor, u), []);
  const setComputeState = useCallback((u) => applyUpdate(setCompute, u), []);
  const setPeripheralsState = useCallback((u) => applyUpdate(setPeripherals, u), []);
  const setStorageState = useCallback((u) => applyUpdate(setStorage, u), []);
  const setSensorsState = useCallback((u) => applyUpdate(setSensors, u), []);
  const setSystemState = useCallback((u) => applyUpdate(setSystem, u), []);

  const resetNetwork = useCallback(() => {
    setNetwork((prev) => ({
      ...initialNetwork,
      networkInfo: prev.networkInfo,
      servers: prev.servers,
      selectedServer: prev.selectedServer,
    }));
  }, []);

  const resetAll = useCallback(() => {
    setNetwork(initialNetwork);
    setMouse(initialMouse);
    setKeyboard(initialKeyboard);
    setAudio(initialAudio);
    setMonitor(initialMonitor);
    setCompute(initialCompute);
    setPeripherals(initialPeripherals);
    setStorage(initialStorage);
    setSensors(initialSensors);
    setSystem(initialSystem);
  }, []);

  const completedSuites = useMemo(() => {
    let count = 0;
    if (network.latestSpeedTest) count++;
    if (mouse.click || mouse.polling || mouse.dpi || mouse.accuracy) count++;
    if (keyboard.typing || keyboard.rollover || keyboard.chatter?.length > 0) count++;
    if (audio.echo || audio.micState) count++;
    if (monitor.refreshRate) count++;
    if (compute.cpu || compute.gpu || compute.memory) count++;
    if (Object.values(peripherals).some(Boolean)) count++;
    if (Object.values(storage).some(Boolean)) count++;
    if (Object.values(sensors).some(Boolean)) count++;
    if (Object.values(system).some(Boolean)) count++;
    return count;
  }, [network, mouse, keyboard, audio, monitor, compute, peripherals, storage, sensors, system]);

  const value = useMemo(
    () => ({
      network,
      mouse,
      keyboard,
      audio,
      monitor,
      compute,
      peripherals,
      storage,
      sensors,
      system,
      completedSuites,
      setNetworkState,
      setMouseState,
      setKeyboardState,
      setAudioState,
      setMonitorState,
      setComputeState,
      setPeripheralsState,
      setStorageState,
      setSensorsState,
      setSystemState,
      resetNetwork,
      resetAll,
    }),
    [
      network,
      mouse,
      keyboard,
      audio,
      monitor,
      compute,
      peripherals,
      storage,
      sensors,
      system,
      completedSuites,
      setNetworkState,
      setMouseState,
      setKeyboardState,
      setAudioState,
      setMonitorState,
      setComputeState,
      setPeripheralsState,
      setStorageState,
      setSensorsState,
      setSystemState,
      resetNetwork,
      resetAll,
    ],
  );

  return <DiagnosticContext.Provider value={value}>{children}</DiagnosticContext.Provider>;
}

export function useDiagnostics() {
  const ctx = useContext(DiagnosticContext);
  if (!ctx) {
    throw new Error('useDiagnostics must be used within a DiagnosticProvider');
  }
  return ctx;
}
