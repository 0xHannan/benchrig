import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { useAuth } from '../../context/AuthContext';
import { ADMIN_LINKS, MORE_LINKS, TEST_LINKS } from './links';
import './layout.css';

const EASE = [0.16, 1, 0.3, 1];

function initials(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts.slice(0, 2).map((p) => p[0].toUpperCase()).join('');
}

export default function SiteNav({ isDark, onToggleTheme }) {
  const { user, isLoggedIn, isAdmin, logout } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(null); // null | 'more' | 'mobile'
  const [scrolled, setScrolled] = useState(false);
  const navRef = useRef(null);
  const burgerRef = useRef(null);
  const mobileMenuRef = useRef(null);
  const prevMenuRef = useRef(null);

  useEffect(() => setMenu(null), [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (menu === 'mobile') {
      const firstFocusable = mobileMenuRef.current?.querySelector('a, button');
      firstFocusable?.focus();
    } else if (prevMenuRef.current === 'mobile') {
      burgerRef.current?.focus();
    }
    prevMenuRef.current = menu;
  }, [menu]);

  useEffect(() => {
    if (!menu) return undefined;
    const onKey = (e) => e.key === 'Escape' && setMenu(null);
    const onDown = (e) => !navRef.current?.contains(e.target) && setMenu(null);
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    document.body.style.overflow = menu === 'mobile' ? 'hidden' : '';
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
      document.body.style.overflow = '';
    };
  }, [menu]);

  const signOut = async () => {
    setMenu(null);
    await logout();
    navigate('/');
  };

  const moreActive = MORE_LINKS.concat(ADMIN_LINKS).some((l) => pathname.startsWith(l.to));

  return (
    <header ref={navRef} className={`site-nav ${scrolled || menu === 'mobile' ? 'is-solid' : ''}`}>
      <Link className="brand" to="/" aria-label="BenchRig home">
        <span className="svg-icon ico-logo" aria-hidden="true" />
        BenchRig
      </Link>

      <nav className="nav-tests" aria-label="Diagnostics">
        {TEST_LINKS.map((l) => (
          <NavLink key={l.to} to={l.to} className="nav-link">
            {({ isActive }) => (
              <>
                {isActive ? (
                  <motion.span layoutId="nav-pill" className="nav-pill" transition={{ duration: 0.6, ease: EASE }} />
                ) : null}
                <span>{l.label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          className={`nav-link nav-more ${moreActive ? 'active' : ''}`}
          aria-expanded={menu === 'more'}
          aria-controls="more-menu"
          onClick={() => setMenu(menu === 'more' ? null : 'more')}
        >
          <span>More</span>
          <span className="nav-caret" aria-hidden="true" />
        </button>
      </nav>

      <div className="nav-actions">
        <button
          type="button"
          className="nav-icon"
          aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
          onClick={onToggleTheme}
        >
          <span key={isDark} className={`svg-icon ${isDark ? 'ico-sun' : 'ico-moon'}`} aria-hidden="true" />
        </button>
        {isLoggedIn ? (
          <>
            <Link className="avatar" to="/account" title="Account settings" aria-label={`Account settings for ${user?.displayName}`}>
              {initials(user?.displayName)}
            </Link>
            <button type="button" className="btn btn-ghost btn-sm nav-wide" onClick={signOut}>
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link className="nav-link nav-wide" to="/login">
              Sign in
            </Link>
            <Link className="btn btn-primary btn-sm nav-wide" to="/register">
              Register
            </Link>
          </>
        )}
        <button
          ref={burgerRef}
          type="button"
          className={`nav-burger ${menu === 'mobile' ? 'open' : ''}`}
          aria-label={menu === 'mobile' ? 'Close menu' : 'Open menu'}
          aria-expanded={menu === 'mobile'}
          aria-controls="mobile-menu"
          onClick={() => setMenu(menu === 'mobile' ? null : 'mobile')}
        >
          <span />
          <span />
        </button>
      </div>

      <AnimatePresence>
        {menu === 'more' ? (
          <motion.div
            id="more-menu"
            className="more-menu"
            style={{ transformPerspective: 1000 }}
            initial={{ opacity: 0, rotateX: -18, y: -10 }}
            animate={{ opacity: 1, rotateX: 0, y: 0 }}
            exit={{ opacity: 0, rotateX: -10, y: -6, transition: { duration: 0.15 } }}
            transition={{ duration: 0.45, ease: EASE }}
          >
            {MORE_LINKS.map((l) => (
              <NavLink key={l.to} to={l.to} className="more-link" onClick={() => setMenu(null)}>
                <b>{l.label}</b>
                <span>{l.hint}</span>
              </NavLink>
            ))}
            {isAdmin ? (
              <div className="more-admin">
                {ADMIN_LINKS.map((l) => (
                  <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setMenu(null)}>
                    {l.label}
                  </NavLink>
                ))}
              </div>
            ) : null}
          </motion.div>
        ) : null}

        {menu === 'mobile' ? (
          <motion.nav
            id="mobile-menu"
            ref={mobileMenuRef}
            className="mobile-menu"
            aria-label="Main"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            <div className="mm-tests">
              {TEST_LINKS.map((l, i) => (
                <motion.div
                  key={l.to}
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.03 * i, duration: 0.5, ease: EASE }}
                >
                  <NavLink to={l.to} onClick={() => setMenu(null)}>
                    {l.label}
                  </NavLink>
                </motion.div>
              ))}
            </div>
            <div className="mm-more">
              {MORE_LINKS.concat(isAdmin ? ADMIN_LINKS : []).map((l) => (
                <NavLink key={l.to} to={l.to} end={l.end} onClick={() => setMenu(null)}>
                  {l.label}
                </NavLink>
              ))}
            </div>
            <div className="mm-auth">
              {isLoggedIn ? (
                <button type="button" className="btn" onClick={signOut}>
                  Sign out
                </button>
              ) : (
                <>
                  <Link className="btn" to="/login" onClick={() => setMenu(null)}>
                    Sign in
                  </Link>
                  <Link className="btn btn-primary" to="/register" onClick={() => setMenu(null)}>
                    Register
                  </Link>
                </>
              )}
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
    </header>
  );
}
