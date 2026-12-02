import React, { useState, useRef, useEffect } from 'react';
import { Play, ChevronRight, Volume2 } from 'lucide-react';
import { loadStats, recordResult } from './stats.js';
import Options, { NextButton } from './components/Options.jsx';
import { useHotkeys } from './hooks.js';

// gen() must return: { prompt: node, options: [{key, label}], correct: key,
//                      explain: node, play?: () => void, autoPlay?: bool }
// gen is called again when `deps` change (e.g. solfège names toggled) so the
// visible question never shows stale spellings.
// deps: values the question depends on (note names, scope). When they change
// the question is replaced in the same render, so the page never shows a
// question from the old scope. An answered question is kept (its explanation
// stays readable) unless resetAnswered is set, e.g. when the scope changes.
export function useQuiz(drillId, gen, deps = [], { resetAnswered = false } = {}) {
  const [q, setQ] = useState(() => gen());
  const [picked, setPicked] = useState(null);
  const [stats, setStats] = useState(() => loadStats()[drillId] || { correct: 0, total: 0, streak: 0, best: 0 });
  const playbackTimer = useRef(null);
  const depKey = deps.map(String).join('\u0001');
  const [seenKey, setSeenKey] = useState(depKey);
  if (depKey !== seenKey) {
    setSeenKey(depKey);
    if (picked === null || resetAnswered) { setQ(gen()); setPicked(null); }
  }
  useEffect(() => () => clearTimeout(playbackTimer.current), []);
  const answered = picked !== null;

  const pick = (key) => {
    if (answered) return;
    setPicked(key);
    setStats(recordResult(drillId, key === q.correct));
  };
  const next = () => {
    const nq = gen();
    setPicked(null);
    setQ(nq);
    clearTimeout(playbackTimer.current);
    if (nq.autoPlay && nq.play) playbackTimer.current = setTimeout(() => nq.play(), 200);
  };
  return { q, picked, answered, pick, next, stats };
}

export function QuizCard({ quiz, layout = 'auto', children }) {
  const { q, picked, answered, pick, next, stats } = quiz;
  const acc = stats.total ? Math.round((100 * stats.correct) / stats.total) : null;
  const pickedIdx = answered ? q.options.findIndex((o) => o.key === picked) : null;
  useHotkeys({ r: () => q.play?.() }, !!q.play);

  return (
    <div className="card quiz-card">
      <div className="quiz-head">
        <div className="quiz-prompt">{q.prompt}</div>
        {q.play && (
          <button className="btn" onClick={q.play} title="Play (R)">
            {q.autoPlay ? <Volume2 /> : <Play />} {q.autoPlay ? 'Replay' : 'Play'} <kbd className="kbd-hint">R</kbd>
          </button>
        )}
      </div>
      {children}
      <Options
        options={q.options.map((o) => ({ label: o.label, correct: o.key === q.correct }))}
        picked={pickedIdx}
        onPick={(i) => pick(q.options[i].key)}
        onNext={next}
        layout={layout}
      />
      {answered && (
        <div className={`explain ${picked === q.correct ? 'good' : 'bad'}`} role="status">
          <b>{picked === q.correct ? 'Correct.' : 'Not quite.'}</b> {q.explain}
        </div>
      )}
      <div className="quiz-foot">
        {answered && <NextButton onClick={next}>Next <ChevronRight /></NextButton>}
        <div className="statline">
          {stats.streak > 1 && <span className="chip accent">streak {stats.streak}</span>}
          {stats.best > 1 && <span className="chip amber">best {stats.best}</span>}
          {acc !== null && <span className="chip">{acc}% · {stats.total} answered</span>}
        </div>
      </div>
    </div>
  );
}
