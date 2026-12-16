import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../hooks/useTheme';
import './layout.css';

function titleForPath(path) {
  const clean = path.replace(/\/+$/, '') || '/';
  const map = {
    '/': 'Dashboard',
    '/network': 'Network Diagnostics',
    '/mouse': 'Mouse Diagnostics',
    '/keyboard': 'Keyboard Diagnostics',
    '/audio': 'Audio Diagnostics',
    '/monitor': 'Monitor Diagnostics',
    '/compute': 'Compute Benchmarks',
    '/report': 'Diagnostic Report',
    '/forum': 'Community Forum',
    '/solutions': 'Knowledge Base',
    '/support': 'Support',
    '/donate': 'Donate',
    '/login': 'Sign In',
    '/register': 'Create Account',
    '/account': 'Account Settings',
  };
  if (map[clean]) return map[clean];
  if (clean.startsWith('/admin/audit-logs')) return 'Audit Trail';
  if (clean.startsWith('/admin/tickets')) return 'Admin Tickets';
  if (clean.startsWith('/admin/solutions')) return 'Admin Articles';
  if (clean.startsWith('/admin')) return 'Admin';
  if (clean.startsWith('/forum/')) return 'Forum Post';
  return 'BenchRig';
}

function getInitials(displayName) {
  if (!displayName || !displayName.trim()) return '?';
  const parts = displayName.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return parts[0][0].toUpperCase();
}

export default function Topbar({ onMenu }) {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const pageTitle = titleForPath(location.pathname);

  const handleSignOut = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="topbar">
      <button
        type="button"
        className="tb-menu"
        title="Menu"
        aria-label="Open navigation menu"
        onClick={onMenu}
      >
        <span />
        <span />
        <span />
      </button>

      <div className="tb-title">
        <h2>{pageTitle}</h2>
        <span className="muted tb-sub">Hardware &amp; Network Diagnostic Suite</span>
      </div>

      <div className="tb-actions">
        <button
          type="button"
          className="btn btn-ghost tb-iconbtn tb-theme"
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={toggleTheme}
        >
          <span className={`svg-icon ${isDark ? 'ico-sun' : 'ico-moon'}`} aria-hidden="true" />
        </button>

        {isLoggedIn ? (
          <>
            <button
              type="button"
              className="user-chip"
              title="Account settings"
              onClick={() => navigate('/account')}
            >
              <span className="avatar">{getInitials(user?.displayName)}</span>
              <span className="user-meta">
                <span className="user-name">{user?.displayName}</span>
                <span className={`user-role ${isAdmin ? 'admin' : ''}`}>
                  {isAdmin ? 'Admin' : 'Account'}
                </span>
              </span>
            </button>
            <button type="button" className="btn btn-ghost tb-signout" onClick={handleSignOut}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              className="btn btn-ghost tb-iconbtn"
              title="Sign in"
              aria-label="Sign in"
              onClick={() => navigate('/login')}
            >
              <span className="svg-icon ico-signin" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/register')}
            >
              Register
            </button>
          </>
        )}
      </div>
    </header>
  );
}
