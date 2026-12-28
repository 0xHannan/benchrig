import { useState, useRef, useEffect } from 'react';
import { useDiagnostics } from '../../context/DiagnosticContext';
import { calculateWpm } from '../../engines/keyboardEngines';
import MetricCard from '../shared/MetricCard';
import './TypingTestPanel.css';

const SENTENCES = [
  'The quick brown fox jumps over the lazy dog while the morning sun climbs slowly.',
  'A reliable keyboard registers every press the instant it happens, with no missed strokes.',
  'Good typists rest their fingers on the home row and let each word flow naturally.',
  'Practice a little every day and your speed will climb without you even noticing it.',
  'Clean mechanical switches feel crisp, and they never chatter or fire twice on their own.',
  'Accuracy matters far more than raw speed when you are still learning to type well.',
  'A steady, even rhythm beats short bursts, so relax your hands and breathe between words.',
  'Most people read faster than they type, but that gap closes with patient daily practice.',
  'Low latency, smooth scrolling, and a quiet click make any desk feel genuinely premium.',
  'Try to watch the screen instead of your hands as your confidence slowly grows.',
  'Small consistent gains add up, turning a clumsy beginner into a calm and fluent typist.',
  'When the words appear in front of you, trust your fingers and keep moving forward.',
  'A bright room, a clear monitor, and a tidy desk help you focus on the task ahead.',
  'Warm up with a few slow lines first, then settle into a comfortable, repeatable pace.',
  'The best results come from good posture, light keystrokes, and an unhurried state of mind.',
  'Every expert was once a beginner who simply refused to quit after the first mistake.',
];

function generatePassage() {
  const order = [...SENTENCES].sort(() => Math.random() - 0.5);
  const parts = [];
  let words = 0;
  for (const s of order) {
    parts.push(s);
    words += s.split(' ').length;
    if (words >= 55) break;
  }
  return parts.join(' ');
}

function compareWords(targetStr, typedStr) {
  const expectedWords = targetStr.trim().length > 0 ? targetStr.trim().split(/\s+/) : [];
  const hasTrailingSpace = typedStr.endsWith(' ');
  const typedTrimmed = typedStr.trim();
  const typedWords = typedTrimmed.length > 0 ? typedTrimmed.split(/\s+/) : [];

  let correctChars = 0;
  let totalChars = 0;
  let errorCount = 0;

  for (let i = 0; i < typedWords.length; i++) {
    const tw = typedWords[i];
    const ew = expectedWords[i] || '';
    const minLen = Math.min(tw.length, ew.length);
    const maxLen = Math.max(tw.length, ew.length);
    const isCurrentWord = i === typedWords.length - 1 && !hasTrailingSpace;

    for (let j = 0; j < minLen; j++) {
      if (tw[j] === ew[j]) correctChars++;
      else errorCount++;
    }
    if (isCurrentWord) {
      if (tw.length > ew.length) errorCount += tw.length - ew.length;
    } else {
      errorCount += maxLen - minLen;
    }
    totalChars += tw.length;

    if (i < typedWords.length - 1 || hasTrailingSpace) {
      if (i < expectedWords.length - 1) correctChars++;
      totalChars++;
    }
  }

  return {
    correctChars,
    totalChars,
    errorCount,
    expectedWords,
    typedWords,
    hasTrailingSpace,
  };
}

export default function TypingTestPanel() {
  const { setKeyboardState } = useDiagnostics();
  const [target, setTarget] = useState(() => generatePassage());
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState(false);
  const [remaining, setRemaining] = useState(60);
  const [wpm, setWpm] = useState(0);
  const [rawWpm, setRawWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(0);
  const [errors, setErrors] = useState(0);

  const startedRef = useRef(false);
  const startRef = useRef(0);
  const typedRef = useRef('');
  const targetRef = useRef(target);
  targetRef.current = target;
  const doneRef = useRef(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const recompute = (val) => {
    const { correctChars, totalChars, errorCount } = compareWords(targetRef.current, val);
    setErrors(errorCount);
    const elapsed = startedRef.current
      ? Math.max(0.001, Math.min(60, (performance.now() - startRef.current) / 1000))
      : 0.001;
    const minutes = elapsed / 60;
    setWpm(correctChars / 5 / minutes);
    setRawWpm(totalChars / 5 / minutes);
    setAccuracy(totalChars > 0 ? (correctChars * 100) / totalChars : 0);
  };

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setDone(true);
    const { correctChars, totalChars, errorCount } = compareWords(
      targetRef.current,
      typedRef.current
    );
    setErrors(errorCount);
    const dur = Math.min(60, Math.max(1, (performance.now() - startRef.current) / 1000));
    const res = calculateWpm(correctChars, totalChars, dur);
    setWpm(res.wpm);
    setRawWpm(res.rawWpm);
    setAccuracy(res.accuracyPercent);
    setKeyboardState({ typing: res });
  };

  const onInput = (e) => {
    if (doneRef.current) return;
    const val = e.target.value;
    typedRef.current = val;
    setTyped(val);
    if (!startedRef.current) {
      startedRef.current = true;
      startRef.current = performance.now();
      timerRef.current = setInterval(() => {
        const rem = Math.max(0, 60 - (performance.now() - startRef.current) / 1000);
        setRemaining(Math.ceil(rem));
        recompute(typedRef.current);
        if (rem <= 0) finish();
      }, 200);
    }
    recompute(val);
    if (val.length >= target.length) finish();
  };

  const restart = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const nextTarget = generatePassage();
    setTarget(nextTarget);
    targetRef.current = nextTarget;
    typedRef.current = '';
    setTyped('');
    startedRef.current = false;
    doneRef.current = false;
    setDone(false);
    setRemaining(60);
    setWpm(0);
    setRawWpm(0);
    setAccuracy(0);
    setErrors(0);
  };

  return (
    <div className="card">
      <div className="panel-head">
        <h3>Typing Speed Test</h3>
        <div className="test-toolbar">
          <span className="badge">{remaining} s</span>
          <button type="button" className="btn btn-ghost" onClick={restart}>
            New text
          </button>
        </div>
      </div>
      <p className="muted">
        Type the passage below. The 60-second clock starts on your first keystroke.
      </p>

      <div className="typing-passage">
        {(() => {
          const { expectedWords, typedWords, hasTrailingSpace } = compareWords(target, typed);
          const activeWordIdx = hasTrailingSpace
            ? typedWords.length
            : Math.max(0, typedWords.length - 1);
          return expectedWords.map((word, wi) => {
            const tw = typedWords[wi];
            const isTyped = wi < typedWords.length;
            const isActive = wi === activeWordIdx && typed.length > 0;
            const isCursorStart = typed.length === 0 && wi === 0;
            return (
              <span key={wi}>
                {Array.from(word).map((ch, ci) => {
                  let cls = 'tc-pending';
                  if (isCursorStart && ci === 0) {
                    cls = 'tc-cursor';
                  } else if (isTyped && ci < tw.length) {
                    cls = tw[ci] === ch ? 'tc-correct' : 'tc-wrong';
                  } else if (isActive && tw && ci === tw.length) {
                    cls = 'tc-cursor';
                  } else if (isActive && !tw && ci === 0) {
                    cls = 'tc-cursor';
                  } else if (isTyped && !isActive && ci >= tw.length) {
                    cls = 'tc-wrong';
                  }
                  return (
                    <span key={ci} className={cls}>
                      {ch}
                    </span>
                  );
                })}
                {wi < expectedWords.length - 1 && (
                  <span
                    className={
                      isActive && tw && tw.length >= word.length ? 'tc-cursor' : 'tc-pending'
                    }
                  >
                    {' '}
                  </span>
                )}
              </span>
            );
          });
        })()}
      </div>

      <textarea
        className="textarea typing-input"
        aria-label="Typing speed test input"
        value={typed}
        onChange={onInput}
        disabled={done}
        placeholder="Start typing here…"
        spellCheck={false}
        autoComplete="off"
      />

      <div className="result-grid">
        <MetricCard label="WPM" value={wpm.toFixed(0)} />
        <MetricCard label="Raw WPM" value={rawWpm.toFixed(0)} />
        <MetricCard label="Accuracy" value={accuracy.toFixed(0)} unit="%" />
        <MetricCard label="Errors" value={String(errors)} />
      </div>
      {done && (
        <div className="badge badge-ok ttoast">
          Finished — {wpm.toFixed(0)} WPM at {accuracy.toFixed(0)}% accuracy
        </div>
      )}
    </div>
  );
}
