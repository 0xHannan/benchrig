import { useCallback, useSyncExternalStore } from 'react';

const root = document.documentElement;
const read = () => (root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');

/** The theme lives on <html>, so every component using this hook stays in sync. */
function subscribe(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function useTheme() {
  const theme = useSyncExternalStore(subscribe, read);

  const setTheme = useCallback((next) => {
    const resolved = next === 'dark' ? 'dark' : 'light';
    if (window.BenchRigTheme) {
      window.BenchRigTheme.set(resolved);
      return;
    }
    root.setAttribute('data-theme', resolved);
    try {
      localStorage.setItem('benchrig-theme', resolved);
    } catch {
      /* private mode */
    }
  }, []);

  const toggleTheme = useCallback(() => setTheme(read() === 'dark' ? 'light' : 'dark'), [setTheme]);

  return { theme, isDark: theme === 'dark', setTheme, toggleTheme };
}
