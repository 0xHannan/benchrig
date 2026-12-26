import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { useDiagnostics } from '../context/DiagnosticContext';
import { SUITES, latestResult } from '../engines/suites';
import { director, setSceneShift } from '../scene/director';
import './HomePage.css';

const EASE = [0.16, 1, 0.3, 1];
const reveal = {
  initial: { opacity: 0, y: 46 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { amount: 0.5 },
  transition: { duration: 0.9, ease: EASE },
};

/** Maps scroll position to the 3D journey: 0 = hero, 1..6 = devices, 7 = desk. */
function useJourney(rootRef) {
  const [stop, setStop] = useState(0);

  useEffect(() => {
    const update = () => {
      const stops = [...rootRef.current.querySelectorAll('[data-stop]')];
      const tops = stops.map((el) => el.offsetTop);
      const last = stops[stops.length - 1];
      const y = window.scrollY;
      let i = 0;
      while (i < tops.length - 1 && y >= tops[i + 1]) i += 1;
      const next = tops[i + 1];
      const p = next === undefined ? i : i + (y - tops[i]) / (next - tops[i]);
      director.progress = p;
      setSceneShift(Math.max(0, y + window.innerHeight - last.offsetTop - last.offsetHeight));
      setStop(Math.round(p));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      setSceneShift(0);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [rootRef]);

  return stop;
}

export default function HomePage() {
  const root = useRef(null);
  const stop = useJourney(root);
  const diagnostics = useDiagnostics();
  const { completedSuites } = diagnostics;

  const goTo = (i) => {
    const el = root.current.querySelectorAll('[data-stop]')[i];
    window.scrollTo({ top: el.offsetTop, behavior: director.reducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <div ref={root}>
      <nav className={`stops ${stop > 0 && stop < 7 ? 'show' : ''}`} aria-label="Devices">
        {SUITES.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={stop === i + 1 ? 'on' : ''}
            aria-current={stop === i + 1 ? 'step' : undefined}
            onClick={() => goTo(i + 1)}
          >
            <span>{s.name}</span>
          </button>
        ))}
      </nav>

      <section className="hero" data-stop>
        <motion.h1
          initial={{ opacity: 0, y: 70, rotateX: -40 }}
          animate={{ opacity: 1, y: 0, rotateX: 0 }}
          transition={{ duration: 1.2, ease: EASE, delay: 0.1 }}
        >
          Benchmark every part of your rig.
        </motion.h1>
        <motion.div
          className="hero-foot"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: EASE, delay: 0.35 }}
        >
          <p>Six hardware test suites that run right in your browser. No installs, no drivers.</p>
          <div className="hero-cta">
            <Link className="btn btn-primary btn-lg" to="/network">
              Start testing
            </Link>
            <button type="button" className="btn btn-ghost btn-lg" onClick={() => goTo(1)}>
              Tour the rig
            </button>
          </div>
        </motion.div>
      </section>

      {SUITES.map((s, i) => {
        const result = latestResult(s.id, diagnostics);
        return (
          <section key={s.id} className={`stop ${i % 2 ? 'right' : 'left'}`} data-stop aria-labelledby={`stop-${s.id}`}>
            <motion.div className="stop-copy" {...reveal}>
              <h2 id={`stop-${s.id}`}>{s.title}</h2>
              <p>{s.copy}</p>
              <div className="stop-go">
                <Link className="btn btn-primary btn-lg" to={s.route}>
                  {s.cta}
                </Link>
                {result ? <span className="stop-result">Last result: {result}</span> : null}
              </div>
            </motion.div>
          </section>
        );
      })}

      <section className="assembled" data-stop>
        <motion.div className="assembled-copy" {...reveal} viewport={{ amount: 0.3 }}>
          <div className="assembled-head">
            <h2>{completedSuites === 6 ? 'Your rig is fully tested.' : 'Bring it all together.'}</h2>
            <p>
              {completedSuites === 0
                ? 'Run any test and its result lands here, ready to export as one report.'
                : `${completedSuites} of 6 suites tested this session.`}
            </p>
            <Link className="btn btn-primary" to="/report">
              Compile report
            </Link>
          </div>
          <div className="rig-rows">
            {SUITES.map((s) => {
              const result = latestResult(s.id, diagnostics);
              return (
                <Link key={s.id} to={s.route} className={`rig-row ${result ? 'done' : ''}`}>
                  <b>{s.name}</b>
                  <span>{result || 'Not tested yet'}</span>
                </Link>
              );
            })}
          </div>
        </motion.div>
      </section>

      <section className="beyond">
        <h2>Found a problem? You’re not on your own.</h2>
        <div className="beyond-links">
          <Link to="/solutions">
            <b>Look it up</b>
            <span>Step-by-step guides for hardware, peripheral and network faults.</span>
          </Link>
          <Link to="/forum">
            <b>Ask the forum</b>
            <span>Share your results and compare notes with other builders.</span>
          </Link>
          <Link to="/support">
            <b>Open a ticket</b>
            <span>Send the details to the support team and track the reply.</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
