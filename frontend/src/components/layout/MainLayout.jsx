import { useState, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import FooterBar from './FooterBar';
import './layout.css';

export default function MainLayout() {
  const [navOpen, setNavOpen] = useState(false);

  const toggleNav = useCallback(() => setNavOpen((prev) => !prev), []);
  const closeNav = useCallback(() => setNavOpen(false), []);

  return (
    <div className={`app-shell ${navOpen ? 'nav-open' : ''}`}>
      <Sidebar open={navOpen} onNavigate={closeNav} />
      <div className="nav-backdrop" onClick={closeNav} aria-hidden="true" />
      <div className="app-main">
        <Topbar onMenu={toggleNav} />
        <main className="app-content">
          <Outlet />
          <FooterBar />
        </main>
      </div>
    </div>
  );
}
