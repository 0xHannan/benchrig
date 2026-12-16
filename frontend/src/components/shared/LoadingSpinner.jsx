import './shared.css';

export default function LoadingSpinner({ text, size = 22, inline = false }) {
  return (
    <div className={`spinner-wrap ${inline ? 'inline' : ''}`} role="status" aria-live="polite">
      <span className="spinner" style={{ width: `${size}px`, height: `${size}px` }} />
      {text ? <span className="spinner-text">{text}</span> : null}
    </div>
  );
}
