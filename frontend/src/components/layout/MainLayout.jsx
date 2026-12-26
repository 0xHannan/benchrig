import { useLayoutEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { MotionConfig, motion } from 'motion/react';
import MeshGradient from '../../scene/mesh/MeshGradient';
import SceneLayer from '../../scene/SceneLayer';
import { useTheme } from '../../hooks/useTheme';
import { useTilt } from '../../hooks/useTilt';
import SiteNav from './SiteNav';
import FooterBar from './FooterBar';
import './layout.css';

export default function MainLayout() {
  const { pathname } = useLocation();
  const { theme, isDark, toggleTheme } = useTheme();
  useTilt();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <MotionConfig reducedMotion="user">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app-shell">
        <MeshGradient theme={theme} />
        <SceneLayer theme={theme} />
        <SiteNav isDark={isDark} onToggleTheme={toggleTheme} />
        <motion.main
          id="main"
          key={pathname}
          className={pathname === '/' ? 'home' : 'app-content'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.45 }}
        >
          <Outlet />
        </motion.main>
        <FooterBar />
      </div>
    </MotionConfig>
  );
}
