import React, { useContext, useEffect, useRef, useState } from 'react';
import { Play, Square, Route, Check, Flame } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { LEVELS, CHORD_PATH, loadJourney, levelState, nextPathStep, makeQuestion, recordAnswer } from '../journey.js';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import { localDay, readData, removeData, validDailySession, writeData } from '../storage.js';
import { cadenceFor, dchord, dn, majorScale } from '../theory.js';
import { playProgression, stopAll } from '../audio.js';
import { cueFinish } from '../feedback.js';
import { getStreak } from '../practice.js';
import PlayOnGuitar from '../components/PlayOnGuitar.jsx';
import Options, { NextButton } from '../components/Options.jsx';
import { useTransportRunning } from '../hooks.js';

import Learn from '../components/Learn.jsx';


const KEY = 'gl-daily-v1';
const REVIEW_N = 3;
const LEARN_N = 5;

export function chooseDailyLevel(j = loadJourney()) {
  return nextPathStep(j, CHORD_PATH, (l) => l.kind === 'level')
    || [...LEVELS].reverse().find((l) => levelState(j, l.id).done) || LEVELS[0];
}

// Questions are stored with plain-text explanations (one list per option) so
// a session can resume after a restart and still explain each wrong answer.
function makeDailyQuestion(level, solfege) {
  const q = makeQuestion(level, solfege);
  return {
    ...q,
    explanation: q.explain(null),
    explanations: q.options.map((o) => q.explain(o)),
    explain: undefined,
  };
}

function newSession(solfege) {
  const j = loadJourney(); const lesson = chooseDailyLevel(j);
  const reviews = LEVELS.filter((l) => l.id !== lesson.id && levelState(j, l.id).total > 0)
    .sort((a, b) => (levelState(j, a.id).dueAt || 0) - (levelState(j, b.id).dueAt || 0));
  const reviewId = reviews[0]?.id || lesson.id;
  return { day: localDay(), stage: 'review', index: 0, correct: 0, lessonId: lesson.id, reviewId, question: makeDailyQuestion(LEVELS.find((l) => l.id === reviewId), solfege), picked: null, played: false, mistakes: [] };
}

// The session's one target chord: chosen with the first question on the new
// chord type and kept to the end, so the Play step is the chord the session
// was about. Sessions saved before 4.2.7 fall back to the last question.
export const targetOf = (session) => session?.target || (session?.question && { root: session.question.root, sym: session.question.sym });

// Learn: the one learning home (theory course, placement and daily lesson).
export default function Today({ onNavigate }) {
  return <Learn onNavigate={onNavigate} />;
}

// Chord session: a practice tool (review, a chord type, then play it with a
// backing track). Lives under Practice so it never competes with Learn.
export function ChordSession({ onNavigate }) {
  return <JazzPractice onNavigate={onNavigate} />;
}

function JazzPractice({ onNavigate }) {
  const solfege = useContext(SolfegeContext);
  const [saved] = useState(() => readData(KEY, {}));
  const [broken, setBroken] = useState(() => saved.day === localDay() && !validDailySession(saved));
  const [session, setSession] = useState(() => !broken && saved.day === localDay() ? saved : null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endFailed, setEndFailed] = useState(false);
  const [error, setError] = useState('');
  const [backing, setBacking] = useState(null); // 'loop' | 'cadence' | null
  const playing = useTransportRunning();
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stopAll(); }; }, []);
  useEffect(() => { if (session) writeData(KEY, session); }, [session]);
  useEffect(() => { if (!playing) setBacking(null); }, [playing]);

  const start = () => { stopAll(); setSession(newSession(solfege)); };
  const lesson = LEVELS.find((l) => l.id === session?.lessonId) || chooseDailyLevel();
  const q = session?.question;
  const isReviewOfLesson = session && session.reviewId === session.lessonId;

  const pick = (index) => {
    if (session.picked !== null) return;
    const correct = q.options[index].correct;
    recordAnswer(q.levelId, correct);
    const mistakes = session.mistakes || [];
    setSession({ ...session, picked: index, correct: session.correct + (correct && session.stage !== 'retry' ? 1 : 0), mistakes: session.stage === 'retry' ? mistakes : correct ? mistakes : [...mistakes, q] });
  };
  const next = () => {
    if (session.stage === 'retry') {
      const mistakes = session.mistakes || [];
      const remaining = session.question.options[session.picked].correct ? mistakes.slice(1) : [...mistakes.slice(1), mistakes[0]];
      setSession({ ...session, mistakes: remaining, stage: remaining.length ? 'retry' : 'play', index: 0, picked: null, question: remaining[0] || session.question, target: targetOf(session) });
      return;
    }
    const last = session.index === (session.stage === 'review' ? REVIEW_N - 1 : LEARN_N - 1);
    const stage = last ? (session.stage === 'review' ? 'learn' : (session.mistakes || []).length ? 'retry' : 'play') : session.stage;
    const index = last ? 0 : session.index + 1;
    const level = LEVELS.find((l) => l.id === (stage === 'review' ? session.reviewId : session.lessonId));
    const question = stage === 'retry' ? session.mistakes[0] : stage === 'play' ? q : makeDailyQuestion(level, solfege);
    // The first question on the new chord type sets the chord played at the end.
    const target = session.target || (stage === 'learn' ? { root: question.root, sym: question.sym } : undefined);
    setSession({ ...session, stage, index, picked: null, question, ...(target ? { target } : {}) });
  };
  const stop = () => { stopAll(); setBacking(null); };
  const target = targetOf(session);
  const cadence = target ? cadenceFor(target) : null;
  const playBacking = async (kind) => {
    stopAll(); setError('');
    const bars = kind === 'cadence' && cadence ? cadence : Array.from({ length: 4 }, () => [{ root: target.root, sym: target.sym }]);
    try {
      const ok = await playProgression(bars, 80, { loop: true, drums: true, bass: true, countIn: 1 });
      if (ok && alive.current) setBacking(kind);
    } catch { if (alive.current) setError('Could not start playback. Try again.'); }
  };
  const complete = () => { stop(); setSession({ ...session, stage: 'done' }); cueFinish(); };
  const streak = getStreak();
  const explanationFor = (s) => (s.question.explanations?.[s.picked]) || s.question.explanation;

  return (
    <div>
      <h1>Chord session</h1>
      <p className="sub">Review, learn one chord type, then play it with a backing track.</p>

      {broken && <section className="card" role="alert">
        <h2>We couldn’t reopen today’s chord session</h2>
        <p>End this session to start a new one. Your scores and finished lessons will stay.</p>
        <button className="btn" onClick={() => setConfirmEnd(true)}>End this chord session</button>
      </section>}
      {confirmEnd && <ConfirmDialog title="End this chord session?" confirmLabel="End session"
        onCancel={() => setConfirmEnd(false)} onConfirm={() => {
          setConfirmEnd(false);
          if (!removeData(KEY)) { setEndFailed(true); return; }
          stop(); setEndFailed(false); setSession(null); setBroken(false);
        }}>
        <p>You’ll lose your place in this session. Your scores and finished lessons will stay.</p>
      </ConfirmDialog>}
      {endFailed && <p role="alert">Couldn’t end this session. Check that your browser allows storage and try again.</p>}
      {!session && !broken && (
        <section className="card daily-hero">
          <h2>{lesson.name}</h2>
          <p>{lesson.blurb}</p>
          <ul className="hero-steps">
            <li><b>{REVIEW_N}</b> review questions</li>
            <li><b>{LEARN_N}</b> questions on {lesson.name.toLowerCase()}</li>
            <li><b>1</b> chord to play with a backing track</li>
          </ul>
          <button className="btn primary big" onClick={start}><Play /> Start a chord session</button>
          <div className="hero-stats">
            <span>About 8 minutes</span>
            {streak > 0 && <span><Flame aria-hidden="true" className="inline-icon" /> {streak}-day streak</span>}
          </div>
        </section>
      )}

      {session && <>
        <ol className="session-steps" aria-label="Practice stages">
          {['review', 'learn', 'play'].map((stage, i) => {
            const order = ['review', 'learn', 'retry', 'play', 'done'];
            const done = order.indexOf(session.stage) > order.indexOf(stage);
            return (
              <li key={stage} className={`${session.stage === stage ? 'current' : ''} ${done ? 'done' : ''}`} aria-current={session.stage === stage ? 'step' : undefined}>
                {done ? <Check aria-hidden="true" /> : <span className="step-n">{i + 1}</span>} {['Review', 'Learn', 'Play'][i]}
              </li>
            );
          })}
        </ol>

        {['review', 'learn', 'retry'].includes(session.stage) && (
          <section className="card quiz-card">
            {session.stage !== 'retry' && <div className="quiz-progress" aria-hidden="true">
              {Array.from({ length: session.stage === 'review' ? REVIEW_N : LEARN_N }, (_, i) => <span key={i} className={i < session.index ? 'done' : i === session.index ? 'now' : ''} />)}
            </div>}
            <span className="eyebrow">
              {session.stage === 'retry' ? `Practise your mistakes · ${(session.mistakes || []).length} left` : <>{session.stage === 'review' ? (isReviewOfLesson ? `Warm-up · ${lesson.name}` : 'Review') : `Learn · ${lesson.name}`}{' '}· question {session.index + 1} of {session.stage === 'review' ? REVIEW_N : LEARN_N}</>}
            </span>
            <h2 className="quiz-prompt">{q.prompt}</h2>
            {q.levelId === 'maj' && <details className="scale-hint" key={session.stage + session.index + q.prompt}>
              <summary>Help me count the notes</summary>
              <p>Start with {dn(q.root, solfege)} as one. Choose notes one, three and five to make its major chord.</p>
              <ol>{majorScale(q.root).map((n) => <li key={n}>{dn(n, solfege)}</li>)}</ol>
            </details>}
            <Options options={q.options} picked={session.picked} onPick={pick} onNext={next} layout="wide" />
            {session.picked !== null && (
              <div className={`explain ${q.options[session.picked].correct ? 'good' : 'bad'}`} role="status">
                <b>{q.options[session.picked].correct ? 'Correct.' : 'Not quite. Here is what happened:'}</b>
                <ul>{explanationFor(session).map((line, i) => <li key={i}>{line}</li>)}</ul>
                <NextButton onClick={next}>{session.stage === 'learn' && session.index === LEARN_N - 1 ? (session.mistakes || []).length ? 'Review your mistakes' : 'Put it on the guitar' : 'Continue'}</NextButton>
              </div>
            )}
          </section>
        )}

        {session.stage === 'play' && <>
          <PlayOnGuitar key={target.root + target.sym} root={target.root} sym={target.sym} onPlayed={() => setSession((s) => ({ ...s, played: true }))} />
          <section className="card">
            <h2 className="h-inline">Play along at 80 bpm</h2>
            <p>Start with {dchord(target.root, target.sym, solfege)}: play it once per bar, then four steady strums per bar.{cadence ? ` Then try it inside a ii–V–I: ${cadence.slice(0, 3).map(([c]) => dchord(c.root, c.sym, solfege)).join(' – ')}.` : ''}</p>
            <div className="row">
              <button className={`btn ${backing === 'loop' ? 'primary' : ''}`} onClick={() => playBacking('loop')}><Play /> Loop this chord</button>
              {cadence && <button className={`btn ${backing === 'cadence' ? 'primary' : ''}`} onClick={() => playBacking('cadence')}><Play /> Loop a ii–V–I</button>}
              {playing && <button className="btn" onClick={stop}><Square /> Stop</button>}
            </div>
            {playing && backing && <p className="muted small-text" role="status">Backing track playing after a one-bar count-in.</p>}
            {error && <p className="banner warn" role="alert">{error}</p>}
            <div className="row" style={{ marginTop: 16 }}>
              <button className="btn primary" disabled={!session.played} onClick={complete}>Finish session</button>
              {!session.played && <span className="muted small-text">Press “I played it” above when you have played the chord.</span>}
            </div>
          </section>
        </>}

        {session.stage === 'done' && (
          <section className="card daily-hero">
            <h2><Check aria-hidden="true" className="inline-icon" /> Session complete</h2>
            <p>{session.correct} of {REVIEW_N + LEARN_N} answers correct, and you put {dchord(target.root, target.sym, solfege)} on the guitar.</p>
            <div className="row">
              <button className="btn primary" onClick={() => onNavigate('today')}><Route /> Back to Learn</button>
              <button className="btn" onClick={start}>Another session</button>
            </div>
          </section>
        )}
        {session.stage !== 'done' && <button className="btn ghost" onClick={() => setConfirmEnd(true)}>End session</button>}
      </>}

    </div>
  );
}
