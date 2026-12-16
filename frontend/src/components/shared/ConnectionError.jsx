import './shared.css';

export default function ConnectionError({ message, onRetry }) {
  return (
    <div className="conn-error card" role="alert">
      <div className="ce-icon" aria-hidden="true">⚠</div>
      <div>
        <h3>Couldn&apos;t reach the server</h3>
        <p className="muted">
          {message || "The BenchRig API server isn't responding."}
        </p>
        <p className="muted ce-hint">
          Make sure the backend API is running and reachable, or check your network connection.
        </p>
        {onRetry ? (
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Try again
          </button>
        ) : null}
      </div>
    </div>
  );
}
