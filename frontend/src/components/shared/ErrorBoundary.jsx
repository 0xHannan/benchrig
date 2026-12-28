import { Component } from 'react';
import { Link } from 'react-router-dom';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    // Surface in console for debugging without crashing the entire shell
    console.error('BenchRig UI ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="page"
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: '50vh',
            textAlign: 'center',
            gap: '1rem',
            padding: '2rem',
          }}
          role="alert"
        >
          <span className="eyebrow">Something went wrong</span>
          <h1 style={{ fontFamily: 'var(--display)', margin: 0 }}>
            This view ran into an unexpected error.
          </h1>
          <p className="muted" style={{ maxWidth: 480, margin: 0 }}>
            {this.state.error?.message || 'An unexpected rendering error occurred.'}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button type="button" className="btn btn-primary" onClick={this.handleReset}>
              Try again
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => window.location.reload()}>
              Reload page
            </button>
            <Link to="/" className="btn btn-ghost" onClick={this.handleReset}>
              Go home
            </Link>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
