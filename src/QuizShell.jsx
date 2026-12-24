import React, { useState, useRef, useEffect } from 'react';
import { Play, ChevronRight, Volume2 } from 'lucide-react';
import { loadStats, recordResult } from './stats.js';
import Options, { NextButton } from './components/Options.jsx';
import { useFocusOnChange, useHotkeys } from './hooks.js';
import { stopAll } from './audio.js';
import StatLine from './components/StatLine.jsx';

// gen() must return: { prompt: node, options: [{key, label}], correct: key,
//                      explain: node, play?: () => Promise<bool>, autoPlay?: bool,
//                      listen?: bool (the answer is in the sound: answers wait
//                      until it starts playing), hear?: (key) => void (plays an
//                      answer on the same root), previews?: [{ key, label }] }
// gen is called again when `deps` change (e.g. solfège names toggled) so the
// visible question never shows stale spellings.
// deps: values the question depends on (note names, scope). When they change
// the question is replaced in the same render, so the page never shows a
// question from the old scope. An answered question is kept (its explanation
// stays readable) unless resetAnswered is set, e.g. when the scope changes.
// A listening question takes answers as soon as its sound starts, so a
// learner who already knows it can answer while it still plays.
export function useQuiz(drillId, gen, deps = [], { resetAnswered = false, active = true } = {}) {
  const [q, setQ] = useState(() => gen());
  const [picked, setPicked] = useState(null);
  const [heard, setHeard] = useState(false); // the sound of this question has started
  const [stats, setStats] = useState(() => loadStats()[drillId] || { correct: 0, total: 0, streak: 0, best: 0 });
  const timers = useRef([]);
  const request = useRef(0);
  const qRef = useRef(q); qRef.current = q;
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  const depKey = deps.map(String).join('\u0001');
  const [seenKey, setSeenKey] = useState(depKey);
  if (depKey !== seenKey) {
    setSeenKey(depKey);
    if (picked === null || resetAnswered) { setQ(gen()); setPicked(null); setHeard(false); }
  }
  useEffect(() => () => { clear(); request.current++; }, [active, depKey]);
  const answered = picked !== null;

  // An interrupted or failed first play must never unlock a listening quiz.
  const play = async (question = qRef.current) => {
    if (!question.play) return;
    if (qRef.current !== question) return;
    const attempt = ++request.current;
    clear(); stopAll();
    const ok = await question.play();
    if (qRef.current !== question || attempt !== request.current) return;
    if (ok !== false) setHeard(true);
  };
  const pick = (key) => {
    if (answered || (q.listen && !heard)) return;
    setPicked(key);
    setStats(recordResult(drillId, key === q.correct));
    q.credit?.(key === q.correct); // the matching drill track's progress, if any
  };
  const next = () => {
    const nq = gen();
    clear(); stopAll();
    setPicked(null); setHeard(false);
    setQ(nq); qRef.current = nq;
    if (nq.autoPlay && nq.play) timers.current.push(setTimeout(() => play(nq), 200));
  };
  // Another answer's sound, stopping whatever plays.
  const hear = (key) => { clear(); stopAll(); q.hear?.(key); };
  return { q, picked, answered, heard: heard || !q.listen, pick, next, play: () => play(), hear, stats };
}

export function QuizCard({ quiz, layout = 'auto', children }) {
  const { q, picked, answered, heard, pick, next, play, hear, stats } = quiz;
  const pickedIdx = answered ? q.options.findIndex((o) => o.key === picked) : null;
  useHotkeys({ r: () => play() }, !!q.play);
  const labelOf = (key) => q.options.find((o) => o.key === key)?.label;
  const wrong = answered && picked !== q.correct;
  const promptRef = useFocusOnChange(q);

  return (
    <div className="card quiz-card">
      <div className="quiz-head">
        <div className="quiz-prompt" ref={promptRef}>{q.prompt}</div>
        {q.play && (
          q.listen && heard
            ? <button className="btn" onClick={play} title="Replay (R)"><Volume2 /> Replay <kbd className="kbd-hint">R</kbd></button>
            : <button className={`btn${q.listen ? ' primary' : ''}`} onClick={play} title="Play (R)"><Play /> Play <kbd className="kbd-hint">R</kbd></button>
        )}
      </div>
      {q.listen && !heard && <p className="muted small-text quiz-wait" role="status">Play the sound first, then choose an answer.</p>}
      {children}
      <Options
        options={q.options.map((o) => ({ label: o.label, correct: o.key === q.correct }))}
        picked={pickedIdx}
        onPick={(i) => pick(q.options[i].key)}
        onNext={next}
        layout={layout}
        locked={!heard}
      />
      {!answered && q.previews?.length > 0 && heard && (
        <div className="row quiz-previews">
          <span className="muted small-text">New to you:</span>
          {q.previews.map((p) => <button key={p.key} className="btn small" onClick={() => hear(p.key)}><Volume2 aria-hidden="true" /> Hear {p.label.toLowerCase()}</button>)}
        </div>
      )}
      {answered && (
        <div className={`explain ${picked === q.correct ? 'good' : 'bad'}`} role="status">
          <b>{picked === q.correct ? 'Correct.' : 'Not quite.'}</b> {q.explain}
          {wrong && q.hear && (
            <div className="row quiz-compare">
              <button className="btn small" onClick={() => hear(picked)}><Volume2 aria-hidden="true" /> Hear yours<span className="visually-hidden">: {labelOf(picked)}</span></button>
              <button className="btn small" onClick={() => hear(q.correct)}><Volume2 aria-hidden="true" /> Hear correct answer<span className="visually-hidden">: {labelOf(q.correct)}</span></button>
            </div>
          )}
        </div>
      )}
      <div className="quiz-foot">
        {answered && <NextButton onClick={next}>Next <ChevronRight /></NextButton>}
        <StatLine stats={stats} />
      </div>
    </div>
  );
}
