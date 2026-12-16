import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function LoginPanel() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    setBusy(true);
    try {
      await login(trimmedEmail, password);
      navigate('/');
    } catch (err) {
      setError(
        err?.status === 401
          ? 'Invalid email or password.'
          : err?.message || 'Sign-in failed. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="auth-card card" onSubmit={handleSubmit} noValidate>
      <h2>Welcome back</h2>
      <p className="muted">Sign in to submit tickets, post in the forum, and save reports.</p>

      <label htmlFor="login-email">Email</label>
      <input
        id="login-email"
        className="input"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        required
      />

      <label htmlFor="login-password">Password</label>
      <input
        id="login-password"
        className="input"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="••••••••"
        required
      />

      {error ? (
        <p className="validation-message" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? 'Signing in...' : 'Sign in'}
      </button>

      <p className="auth-foot">
        No account? <Link to="/register">Create one</Link>
      </p>
    </form>
  );
}
