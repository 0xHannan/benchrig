/** The six diagnostic suites, in the order the rig is presented. */
export const SUITES = [
  {
    id: 'network', name: 'Network', route: '/network', cta: 'Test your network',
    title: 'Know what your line really delivers.',
    copy: 'Download, upload, ping, jitter and bufferbloat, measured against the BenchRig server, Cloudflare or an endpoint of your own.',
  },
  {
    id: 'mouse', name: 'Mouse', route: '/mouse', cta: 'Test your mouse',
    title: 'Every click, accounted for.',
    copy: 'Eleven tests for click speed, polling rate, DPI, accuracy and failing switches. Try it now: the buttons on this one follow yours.',
  },
  {
    id: 'keyboard', name: 'Keyboard', route: '/keyboard', cta: 'Test your keyboard',
    title: 'Press a key. Watch it land.',
    copy: 'Find dead keys, chatter, ghosting and rollover limits, then see how fast you type. Go on, press something.',
  },
  {
    id: 'audio', name: 'Audio', route: '/audio', cta: 'Test your audio',
    title: 'Hear exactly where it goes wrong.',
    copy: 'Check stereo and surround routing, channel balance, microphone input and round-trip latency.',
  },
  {
    id: 'monitor', name: 'Monitor', route: '/monitor', cta: 'Test your monitor',
    title: 'Look closer at every pixel.',
    copy: 'Fullscreen patterns for dead pixels, banding, bleed, gamma and ghosting, plus your true refresh rate.',
  },
  {
    id: 'compute', name: 'Compute', route: '/compute', cta: 'Run a benchmark',
    title: 'Put the silicon to work.',
    copy: 'Multi-threaded CPU, ray-marched GPU and memory benchmarks, scored against reference hardware.',
  },
];

const num = (v, digits = 0) => (Number.isFinite(v) ? v.toFixed(digits) : null);

/** Headline result for a suite from this session, or null when untested. */
export function latestResult(id, d) {
  switch (id) {
    case 'network':
      return d.network.latestSpeedTest ? `${num(d.network.latestSpeedTest.downloadMbps, 1)} Mbps down` : null;
    case 'mouse':
      if (d.mouse.click) return `${num(d.mouse.click.cps, 1)} clicks per second`;
      return d.mouse.polling || d.mouse.dpi || d.mouse.accuracy ? 'Tested' : null;
    case 'keyboard':
      return d.keyboard.typing || d.keyboard.rollover || d.keyboard.chatter?.length ? 'Tested' : null;
    case 'audio':
      return d.audio.echo || d.audio.micState ? 'Tested' : null;
    case 'monitor':
      return d.monitor.refreshRate ? 'Refresh rate measured' : null;
    case 'compute':
      return d.compute.cpu || d.compute.gpu || d.compute.memory ? 'Benchmarked' : null;
    default:
      return null;
  }
}
