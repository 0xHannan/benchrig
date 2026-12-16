import { useState, useCallback, useEffect } from 'react';

export function useTheme() {
  const getInitial = () => {
    if (typeof window !== 'undefined' && window.BenchRigTheme) {
      return window.BenchRigTheme.get();
    }
    return document.documentElement.getAttribute('data-theme') || 'light';
  };

  const [theme, setThemeState] = useState(getInitial);

  useEffect(() => {
    setThemeState(getInitial());
  }, []);

  const setTheme = useCallback((next) => {
    const resolved = next === 'dark' ? 'dark' : 'light';
    if (window.BenchRigTheme) {
      window.BenchRigTheme.set(resolved);
    } else {
      document.documentElement.setAttribute('data-theme', resolved);
      try {
        localStorage.setItem('benchrig-theme', resolved);
      } catch {
        /* ignore */
      }
    }
    setThemeState(resolved);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setTheme]);

  return {
    theme,
    isDark: theme === 'dark',
    setTheme,
    toggleTheme,
  };
}
