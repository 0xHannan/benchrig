import AuthAside from '../components/auth/AuthAside';
import LoginPanel from '../components/auth/LoginPanel';

export default function LoginPage() {
  return (
    <div className="auth-shell">
      <AuthAside />
      <div className="auth-panel">
        <LoginPanel />
      </div>
    </div>
  );
}
