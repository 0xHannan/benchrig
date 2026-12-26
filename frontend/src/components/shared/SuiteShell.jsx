import { useRef } from 'react';
import { motion } from 'motion/react';
import './SuiteShell.css';

const EASE = [0.16, 1, 0.3, 1];

/**
 * Frame shared by every diagnostic page: title beside the 3D device, the list
 * of tests, and the selected test. `compact` is for tests that bring their own
 * 3D device: it shortens the header and hides the one behind it.
 */
export default function SuiteShell({ title, lede, label, tests, active, onSelect, compact, children }) {
  const list = useRef(null);

  const onKeyDown = (e) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const i = tests.findIndex((t) => t.id === active);
    const next = (i + step + tests.length) % tests.length;
    onSelect(tests[next].id);
    list.current.querySelectorAll('[role="tab"]')[next].focus();
  };

  return (
    <>
      <div className={`page-intro ${compact ? 'is-compact' : ''}`}>
        <h1>{title}</h1>
        <p>{lede}</p>
      </div>
      {tests ? (
        <div className="suite">
          <div ref={list} className="suite-tests" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
            {tests.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`test-tab-${t.id}`}
                aria-selected={t.id === active}
                aria-controls="test-panel"
                tabIndex={t.id === active ? 0 : -1}
                className={`suite-test ${t.id === active ? 'on' : ''}`}
                onClick={() => onSelect(t.id)}
              >
                {t.id === active ? (
                  <motion.span layoutId="suite-marker" className="suite-marker" transition={{ duration: 0.5, ease: EASE }} />
                ) : null}
                <span>{t.name}</span>
              </button>
            ))}
          </div>
          <motion.div
            key={active}
            id="test-panel"
            role="tabpanel"
            aria-labelledby={`test-tab-${active}`}
            className="suite-panel"
            initial={{ opacity: 0, rotateY: 7, x: 36 }}
            animate={{ opacity: 1, rotateY: 0, x: 0 }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            {children}
          </motion.div>
        </div>
      ) : (
        children
      )}
    </>
  );
}
