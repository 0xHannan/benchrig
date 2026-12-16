import AuthAside from '../components/auth/AuthAside';
import RegisterPanel from '../components/auth/RegisterPanel';

export default function RegisterPage() {
  return (
    <div className="auth-shell">
      <AuthAside />
      <div className="auth-panel">
        <RegisterPanel />
      </div>
    </div>
  );
}
