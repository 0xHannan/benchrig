import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import './layout.css';

export default function Sidebar({ open, onNavigate }) {
  const { isAdmin } = useAuth();

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Main navigation">
      <div className="brand">
        <span className="brand-mark svg-icon ico-logo" aria-hidden="true" />
        <span className="brand-text">
          Bench<span className="brand-accent">Rig</span>
        </span>
        <button
          type="button"
          className="brand-close"
          title="Close menu"
          aria-label="Close navigation menu"
          onClick={onNavigate}
        >
          ✕
        </button>
      </div>

      <nav className="nav" onClick={onNavigate}>
        <div className="nav-group">Overview</div>
        <NavLink className="nav-item" to="/" end>
          <span className="ni-icon svg-icon ico-dashboard" aria-hidden="true" /> Dashboard
        </NavLink>

        <div className="nav-group">Diagnostics</div>
        <NavLink className="nav-item" to="/network">
          <span className="ni-icon svg-icon ico-network" aria-hidden="true" /> Network
        </NavLink>
        <NavLink className="nav-item" to="/mouse">
          <span className="ni-icon svg-icon ico-mouse" aria-hidden="true" /> Mouse
        </NavLink>
        <NavLink className="nav-item" to="/keyboard">
          <span className="ni-icon svg-icon ico-keyboard" aria-hidden="true" /> Keyboard
        </NavLink>
        <NavLink className="nav-item" to="/audio">
          <span className="ni-icon svg-icon ico-audio" aria-hidden="true" /> Audio
        </NavLink>
        <NavLink className="nav-item" to="/monitor">
          <span className="ni-icon svg-icon ico-monitor" aria-hidden="true" /> Monitor
        </NavLink>
        <NavLink className="nav-item" to="/compute">
          <span className="ni-icon svg-icon ico-compute" aria-hidden="true" /> Compute
        </NavLink>

        <div className="nav-group">Workspace</div>
        <NavLink className="nav-item" to="/report">
          <span className="ni-icon svg-icon ico-report" aria-hidden="true" /> Report
        </NavLink>
        <NavLink className="nav-item" to="/forum">
          <span className="ni-icon svg-icon ico-forum" aria-hidden="true" /> Forum
        </NavLink>
        <NavLink className="nav-item" to="/solutions">
          <span className="ni-icon svg-icon ico-article" aria-hidden="true" /> Solutions
        </NavLink>
        <NavLink className="nav-item" to="/support">
          <span className="ni-icon svg-icon ico-support" aria-hidden="true" /> Support
        </NavLink>
        <NavLink className="nav-item" to="/donate">
          <span className="ni-icon" aria-hidden="true">♥</span> Donate
        </NavLink>

        {isAdmin ? (
          <>
            <div className="nav-group">Admin</div>
            <NavLink className="nav-item" to="/admin" end>
              <span className="ni-icon svg-icon ico-dashboard" aria-hidden="true" /> Dashboard
            </NavLink>
            <NavLink className="nav-item" to="/admin/tickets">
              <span className="ni-icon svg-icon ico-support" aria-hidden="true" /> Tickets
            </NavLink>
            <NavLink className="nav-item" to="/admin/solutions">
              <span className="ni-icon svg-icon ico-article" aria-hidden="true" /> Articles
            </NavLink>
            <NavLink className="nav-item" to="/admin/audit-logs">
              <span className="ni-icon svg-icon ico-report" aria-hidden="true" /> Audit Trail
            </NavLink>
          </>
        ) : null}
      </nav>
    </aside>
  );
}
