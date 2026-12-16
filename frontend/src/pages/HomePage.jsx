import { Link } from 'react-router-dom';
import './HomePage.css';

const TILES = [
  {
    name: 'Network',
    desc: 'Speed, latency, jitter, packet loss & stress.',
    route: '/network',
    icon: 'ico-network',
  },
  {
    name: 'Mouse',
    desc: 'CPS, polling rate, DPI, accuracy & jitter.',
    route: '/mouse',
    icon: 'ico-mouse',
  },
  {
    name: 'Keyboard',
    desc: 'Key registration, chatter, rollover & typing.',
    route: '/keyboard',
    icon: 'ico-keyboard',
  },
  {
    name: 'Audio',
    desc: 'Channel routing, balance, mic loopback & echo.',
    route: '/audio',
    icon: 'ico-audio',
  },
  {
    name: 'Monitor',
    desc: 'Dead pixels, gradients, ghosting & refresh.',
    route: '/monitor',
    icon: 'ico-monitor',
  },
  {
    name: 'Compute',
    desc: 'CPU & GPU benchmark with live scoring.',
    route: '/compute',
    icon: 'ico-compute',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="hero glass fade-in">
        <div className="hero-copy">
          <span className="badge">Client-side diagnostics</span>
          <h1>Benchmark every part of your rig.</h1>
          <p>
            Run network, mouse, keyboard, audio, monitor, and compute diagnostics right in your
            browser. No installs, no drivers. Compile the results into a shareable report.
          </p>
          <div className="hero-cta">
            <Link className="btn btn-primary" to="/network">
              Start a diagnostic
            </Link>
            <Link className="btn btn-ghost" to="/report">
              View report
            </Link>
          </div>
        </div>
        <div className="hero-orb" aria-hidden="true" />
      </section>

      <h2 className="section-title">Diagnostic suites</h2>
      <div className="grid grid-auto">
        {TILES.map((t) => (
          <Link key={t.route} className="tile fade-in" to={t.route}>
            <span className={`tile-icon svg-icon ${t.icon}`} aria-hidden="true" />
            <span className="tile-name">{t.name}</span>
            <span className="tile-desc">{t.desc}</span>
            <span className="tile-go">Open →</span>
          </Link>
        ))}
      </div>
    </>
  );
}
