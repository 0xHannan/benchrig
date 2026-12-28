/**
 * Benchmark presets + approximate relative BenchRig Index reference entries.
 * Reference numbers are rough relative tiers for orientation, not certified
 * third-party benchmark results. GPU references apply to the WebGL2 ray-march path.
 */

export const CPU_PRESETS = [
  { name: 'Quick', durationMsPerPass: 5000, desc: '5s per pass — fast estimate' },
  { name: 'Standard', durationMsPerPass: 10000, desc: '10s per pass — balanced' },
  { name: 'Extended', durationMsPerPass: 20000, desc: '20s per pass — steady-state' },
  { name: 'Stress', durationMsPerPass: 30000, desc: '30s per pass — sustained load' },
];

export const GPU_PRESETS = [
  { name: 'Mobile · 540p', width: 960, height: 540, complexity: 48, durationMs: 6000, desc: 'Lightweight mobile / iGPU volumetric load' },
  { name: '720p · Light', width: 1280, height: 720, complexity: 64, durationMs: 8000, desc: 'Entry volumetric ray-march at 720p' },
  { name: '1080p · Medium', width: 1920, height: 1080, complexity: 96, durationMs: 10000, desc: 'Standard 1080p volumetric load' },
  { name: '1440p · Heavy', width: 2560, height: 1440, complexity: 128, durationMs: 12000, desc: 'Demanding 1440p volumetric load' },
  { name: '4K · Extreme', width: 3840, height: 2160, complexity: 160, durationMs: 12000, desc: 'Maximum-stress 4K volumetric load' },
];

export const MEMORY_PRESETS = [
  { name: '512 MB', targetMb: 512, desc: 'Quick allocation + bandwidth' },
  { name: '1 GB', targetMb: 1024, desc: 'Standard' },
  { name: '2 GB', targetMb: 2048, desc: 'Heavy' },
  { name: '4 GB', targetMb: 4096, desc: 'Overload (may hit the tab heap limit)' },
];

export const REFERENCE_CPUS = [
  { name: 'Intel Core i5-8250U', single: 700, multi: 2200 },
  { name: 'Apple M1', single: 2300, multi: 8300 },
  { name: 'AMD Ryzen 5 5600X', single: 1500, multi: 9000 },
  { name: 'Intel Core i7-12700K', single: 2000, multi: 14000 },
  { name: 'Apple M2 Pro', single: 2600, multi: 14000 },
  { name: 'AMD Ryzen 9 7950X', single: 2900, multi: 36000 },
  { name: 'Intel Core i9-14900K', single: 3100, multi: 22000 },
];

export const REFERENCE_GPUS = [
  { name: 'Intel UHD 620', score: 350 },
  { name: 'AMD RX 470 / 570', score: 2700 },
  { name: 'NVIDIA GTX 1650', score: 2950 },
  { name: 'NVIDIA RTX 3060', score: 6600 },
  { name: 'AMD RX 6700 XT', score: 8000 },
  { name: 'NVIDIA RTX 4070', score: 10500 },
  { name: 'NVIDIA RTX 4090', score: 15500 },
];

export const CPU_SUGGESTIONS = [
  'Intel Core i3-12100', 'Intel Core i5-12400F', 'Intel Core i5-13600K', 'Intel Core i7-12700K',
  'Intel Core i7-13700K', 'Intel Core i9-13900K', 'Intel Core i9-14900K',
  'AMD Ryzen 3 4100', 'AMD Ryzen 5 5600X', 'AMD Ryzen 5 7600X', 'AMD Ryzen 7 5800X3D',
  'AMD Ryzen 7 7800X3D', 'AMD Ryzen 9 7950X', 'Apple M1', 'Apple M2', 'Apple M3 Pro',
];

export const GPU_SUGGESTIONS = [
  'Intel UHD Graphics 620', 'Intel Iris Xe', 'NVIDIA GTX 1650', 'NVIDIA GTX 1660 Super',
  'NVIDIA RTX 3060', 'NVIDIA RTX 3070', 'NVIDIA RTX 4060', 'NVIDIA RTX 4070', 'NVIDIA RTX 4080',
  'NVIDIA RTX 4090', 'AMD RX 6600', 'AMD RX 6700 XT', 'AMD RX 7800 XT', 'AMD RX 7900 XTX',
];
