import React, { useEffect, useRef } from 'react';
import { Check, X } from 'lucide-react';
import { singleKeysOff, useHotkeys } from '../hooks.js';
import { cueCorrect } from '../feedback.js';

// Shared multiple-choice answers for every quiz in the app.
// options: [{ label, correct }] · picked: index | null · onPick(index)
// Keys 1–9 choose an answer; Enter / Space / → go to the next question.
// locked: answers wait (e.g. until the sound has played).
export default function Options({ options, picked, onPick, onNext, layout = 'auto', showResult = true, hotkeys = true, locked = false }) {
  const answered = picked !== null && picked !== undefined;
  // Optional soft tone for a right answer (off unless turned on in Settings).
  const choose = (i) => {
    if (answered || locked) return;
    if (showResult && options[i]?.correct) cueCorrect();
    onPick(i);
  };
  const map = {};
  options.slice(0, 9).forEach((_, i) => { map[String(i + 1)] = () => choose(i); });
  if (onNext) {
    const go = () => { if (answered) onNext(); };
    map.Enter = go; map[' '] = go; map.ArrowRight = go;
    if (answered) map.PageDown = go; // foot pedals send PageDown; bound only once answered so it still scrolls
  }
  useHotkeys(map, hotkeys);
  // Grid layouts have narrow answer boxes: the result is a corner badge (tick or
  // cross) with the words for screen readers, so the box keeps its size.
  const badge = layout === 'notes' || layout === 'compact';
  const tag = (kind, Icon, text) => (
    <span className={`opt-tag ${kind}${badge ? ' opt-badge' : ''}`}>
      <Icon className="opt-icon" aria-hidden="true" />{badge ? <span className="visually-hidden">{text}</span> : text}
    </span>
  );
  return (
    <div className={`options options-${layout}`} role="group" aria-label="Answers">
      {options.map((o, i) => {
        let state = '';
        if (answered && showResult) state = o.correct ? 'correct' : i === picked ? 'wrong' : 'dim';
        return (
          <button
            key={i}
            className={`option ${state}`}
            disabled={answered || locked}
            aria-keyshortcuts={i < 9 && !singleKeysOff() ? String(i + 1) : undefined}
            onClick={() => choose(i)}
          >
            {i < 9 ? <kbd className="opt-key" aria-hidden="true">{i + 1}</kbd> : <span className="opt-key opt-key-blank" aria-hidden="true" />}
            <span className="opt-label">{o.label}</span>
            {/* Words, not only colour: the learner's choice stays named. */}
            {state === 'correct' && tag('good', Check, i === picked ? 'Your answer · correct' : 'Correct answer')}
            {state === 'wrong' && tag('bad', X, 'Your answer')}
          </button>
        );
      })}
    </div>
  );
}

// Next button that takes focus once an answer is shown (Enter continues).
// It also scrolls into view: the explanation above it often pushes it below
// the bottom bar, and scrolling means taking a hand off the guitar.
export function NextButton({ onClick, children = 'Next', autoFocus = true }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!autoFocus || !el) return;
    el.focus({ preventScroll: true });
    // A fixed Next button is already visible. Reveal the explanation behind
    // it instead, including on drills where feedback and Next are siblings.
    const feedback = el.closest('.explain') || el.closest('.quiz-card')?.querySelector('.explain');
    if (feedback && getComputedStyle(el).position === 'fixed') {
      const limit = el.getBoundingClientRect().top - 12;
      const { top, bottom, height } = feedback.getBoundingClientRect();
      if (top < 0 || bottom > limit) {
        window.scrollBy(0, top < 0 || height > limit - 12 ? top - 12 : bottom - limit);
      }
    } else {
      el.scrollIntoView?.({ block: 'nearest' });
    }
  }, [autoFocus]);
  return (
    <button ref={ref} className="btn primary next-btn" onClick={onClick}>
      {children} <span className="kbd-hint" aria-hidden="true">↵</span>
    </button>
  );
}
