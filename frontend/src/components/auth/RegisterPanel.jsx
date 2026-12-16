import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPanel() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = displayName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError('Display name must be at least 2 characters.');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);
    try {
      await register(trimmedName, trimmedEmail, password);
      navigate('/');
    } catch (err) {
      setError(err?.message || 'Registration failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="auth-card card" onSubmit={handleSubmit} noValidate>
      <h2>Create your account</h2>
      <p className="muted">Join the BenchRig community.</p>

      <label htmlFor="reg-name">Display name</label>
      <input
        id="reg-name"
        className="input"
        type="text"
        autoComplete="name"
        value={displayName}
        onChange={(e) => setDisplayName(e.target.value)}
        placeholder="Your name"
        required
      />

      <label htmlFor="reg-email">Email</label>
      <input
        id="reg-email"
        className="input"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        required
      />

      <label htmlFor="reg-password">Password</label>
      <input
        id="reg-password"
        className="input"
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="At least 6 characters"
        required
      />

      {error ? (
        <p className="validation-message" role="alert">
          {error}
        </p>
      ) : null}

      <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
        {busy ? 'Creating...' : 'Create account'}
      </button>

      <p className="auth-foot">
        Already registered? <Link to="/login">Sign in</Link>
      </p>
    </form>
  );
}
