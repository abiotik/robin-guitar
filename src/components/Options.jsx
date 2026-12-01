import React, { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import { useHotkeys } from '../hooks.js';

// Shared multiple-choice answers for every quiz in the app.
// options: [{ label, correct }] · picked: index | null · onPick(index)
// Keys 1–9 choose an answer; Enter / Space / → go to the next question.
export default function Options({ options, picked, onPick, onNext, layout = 'auto', showResult = true, hotkeys = true }) {
  const answered = picked !== null && picked !== undefined;
  const map = {};
  options.slice(0, 9).forEach((_, i) => { map[String(i + 1)] = () => { if (!answered) onPick(i); }; });
  if (onNext) {
    const go = () => { if (answered) onNext(); };
    map.Enter = go; map[' '] = go; map.ArrowRight = go;
  }
  useHotkeys(map, hotkeys);
  return (
    <div className={`options options-${layout}`} role="group" aria-label="Answers">
      {options.map((o, i) => {
        let state = '';
        if (answered && showResult) state = o.correct ? 'correct' : i === picked ? 'wrong' : 'dim';
        return (
          <button
            key={i}
            className={`option ${state}`}
            disabled={answered}
            aria-keyshortcuts={i < 9 ? String(i + 1) : undefined}
            onClick={() => onPick(i)}
          >
            {i < 9 && <kbd className="opt-key" aria-hidden="true">{i + 1}</kbd>}
            <span className="opt-label">{o.label}</span>
            {state === 'correct' && <Check className="opt-icon" aria-label="correct answer" />}
            {state === 'wrong' && <X className="opt-icon" aria-label="your answer" />}
          </button>
        );
      })}
    </div>
  );
}

// Next button that takes focus once an answer is shown (Enter continues).
export function NextButton({ onClick, children = 'Next', autoFocus = true }) {
  const ref = useRef(null);
  useEffect(() => { if (autoFocus) ref.current?.focus({ preventScroll: true }); }, [autoFocus]);
  return (
    <button ref={ref} className="btn primary" onClick={onClick}>
      {children} <span className="kbd-hint" aria-hidden="true">↵</span>
    </button>
  );
}
