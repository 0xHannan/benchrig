export default function AuthAside() {
  return (
    <aside className="auth-brand">
      <div className="auth-orb" />
      <div className="auth-brand-inner">
        <div className="auth-logo">
          <span className="svg-icon ico-logo auth-logo-mark" aria-hidden="true" />
          Bench<span>Rig</span>
        </div>
        <h2>Benchmark every part of your rig.</h2>
        <p>
          Network, mouse, keyboard, audio, monitor, and compute diagnostics, right in your browser
          with no installs.
        </p>
        <ul className="auth-points">
          <li>Run pro-grade hardware &amp; network tests</li>
          <li>Save and share diagnostic reports</li>
          <li>Ask the community &amp; our support team</li>
        </ul>
      </div>
    </aside>
  );
}
