import React, { useContext, useEffect, useRef, useState } from 'react';
import { Play, Square, Route, LayoutGrid, BarChart3, Check, GraduationCap, Music2, Flame } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { LEVELS, CHORD_PATH, loadJourney, levelState, nextPathStep, makeQuestion, recordAnswer } from '../journey.js';
import { localDay, readData, writeData } from '../storage.js';
import { dchord, dn, majorScale, noteForDegree } from '../theory.js';
import { playProgression, stopAll } from '../audio.js';
import { getToday, getStreak, fmt } from '../practice.js';
import PlayOnGuitar from '../components/PlayOnGuitar.jsx';
import Options, { NextButton } from '../components/Options.jsx';
import { useDataVersion, useTransportRunning } from '../hooks.js';

import TheoryPractice from '../components/TheoryPractice.jsx';
import BasicsCourse from '../components/BasicsCourse.jsx';
import { basicsActive, leaveBasics, startCourse } from '../start.js';
import { useSettings } from '../settings.js';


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

// Today holds two daily routines. The switch stays visible so neither one
// is hidden behind a link.
export default function Today({ onNavigate }) {
  const { settings, update } = useSettings();
  const chords = settings.practiceTrack === 'jazz-tools';
  useDataVersion(); // re-read when Guitar basics hands over to the theory courses
  const basics = !chords && basicsActive();
  return <>
    <div className="seg today-switch" role="group" aria-label="Today’s practice">
      <button className={chords ? '' : 'active'} aria-pressed={!chords} onClick={() => update({ practiceTrack: 'basics' })}><GraduationCap aria-hidden="true" /> Theory course</button>
      <button className={chords ? 'active' : ''} aria-pressed={chords} onClick={() => update({ practiceTrack: 'jazz-tools' })}><Music2 aria-hidden="true" /> Chord practice</button>
    </div>
    {chords ? <JazzPractice onNavigate={onNavigate} />
      : basics ? <BasicsCourse onContinue={() => startCourse(0)} onLeave={leaveBasics} />
        : <TheoryPractice onNavigate={onNavigate} />}
  </>;
}

function JazzPractice({ onNavigate }) {
  const solfege = useContext(SolfegeContext);
  const [session, setSession] = useState(() => { const d = readData(KEY, {}); return d.day === localDay() && d.stage ? d : null; });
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
  const firstTime = !session && Object.keys(loadJourney().levels).length === 0;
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
      setSession({ ...session, mistakes: remaining, stage: remaining.length ? 'retry' : 'play', index: 0, picked: null, question: remaining[0] || session.question });
      return;
    }
    const last = session.index === (session.stage === 'review' ? REVIEW_N - 1 : LEARN_N - 1);
    const stage = last ? (session.stage === 'review' ? 'learn' : (session.mistakes || []).length ? 'retry' : 'play') : session.stage;
    const index = last ? 0 : session.index + 1;
    const level = LEVELS.find((l) => l.id === (stage === 'review' ? session.reviewId : session.lessonId));
    setSession({ ...session, stage, index, picked: null, question: stage === 'retry' ? session.mistakes[0] : stage === 'play' ? q : makeDailyQuestion(level, solfege) });
  };
  const stop = () => { stopAll(); setBacking(null); };
  const playBacking = async (kind) => {
    stopAll(); setError('');
    const key = q.sym === 'm7' || q.sym === 'm' ? noteForDegree(q.root, 'b7') : q.sym === '7' ? noteForDegree(q.root, '4') : q.root;
    const bars = kind === 'cadence'
      ? [[{ root: noteForDegree(key, '2'), sym: 'm7' }], [{ root: noteForDegree(key, '5'), sym: '7' }], [{ root: key, sym: 'maj7' }], [{ root: key, sym: 'maj7' }]]
      : Array.from({ length: 4 }, () => [{ root: q.root, sym: q.sym }]);
    try {
      const ok = await playProgression(bars, 80, { loop: true, drums: true, bass: true, countIn: 1 });
      if (ok && alive.current) setBacking(kind);
    } catch { if (alive.current) setError('Could not start playback. Try again.'); }
  };
  const complete = () => { stop(); setSession({ ...session, stage: 'done' }); };
  const today = getToday();
  const streak = getStreak();
  const explanationFor = (s) => (s.question.explanations?.[s.picked]) || s.question.explanation;

  return (
    <div>
      <h1>Your practice</h1>
      <p className="sub">Your daily chord session: a review, a short lesson, then play it on the guitar.</p>

      {!session && (
        <section className="card daily-hero">
          <span className="eyebrow">{firstTime ? 'Start here · about 8 minutes' : 'Your next session · about 8 minutes'}</span>
          <h2>{lesson.name}</h2>
          <p>{lesson.blurb}</p>
          <ul className="hero-steps">
            <li><b>{REVIEW_N}</b> review questions</li>
            <li><b>{LEARN_N}</b> questions on {lesson.name.toLowerCase()}</li>
            <li><b>1</b> chord to play with a backing track</li>
          </ul>
          <button className="btn primary big" onClick={start}><Play /> {firstTime ? 'Start learning' : 'Start today’s practice'}</button>
          <div className="hero-stats">
            <span>{fmt(today.seconds)} of {today.goalMin} min today</span>
            {streak > 0 && <span><Flame aria-hidden="true" style={{ width: 13, height: 13, verticalAlign: '-2px' }} /> {streak}-day streak</span>}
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
              {session.stage === 'retry' ? `Practice your mistakes · ${(session.mistakes || []).length} left` : <>{session.stage === 'review' ? (isReviewOfLesson ? `Warm-up · ${lesson.name}` : 'Review') : `Learn · ${lesson.name}`}{' '}· question {session.index + 1} of {session.stage === 'review' ? REVIEW_N : LEARN_N}</>}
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
                <b>{q.options[session.picked].correct ? 'Correct.' : 'Not quite — here is what happened:'}</b>
                <ul>{explanationFor(session).map((line, i) => <li key={i}>{line}</li>)}</ul>
                <NextButton onClick={next}>{session.stage === 'learn' && session.index === LEARN_N - 1 ? (session.mistakes || []).length ? 'Review your mistakes' : 'Put it on the guitar' : 'Continue'}</NextButton>
              </div>
            )}
          </section>
        )}

        {session.stage === 'play' && <>
          <PlayOnGuitar key={q.root + q.sym} root={q.root} sym={q.sym} onPlayed={() => setSession((s) => ({ ...s, played: true }))} />
          <section className="card">
            <h2 className="h-inline">Play along at 80 bpm</h2>
            <p>Start with {dchord(q.root, q.sym, solfege)}: play it once per bar, then four steady strums per bar. Then try it inside a ii–V–I.</p>
            <div className="row">
              <button className={`btn ${backing === 'loop' ? 'primary' : ''}`} onClick={() => playBacking('loop')}><Play /> Loop this chord</button>
              <button className={`btn ${backing === 'cadence' ? 'primary' : ''}`} onClick={() => playBacking('cadence')}><Play /> Loop a ii–V–I</button>
              {playing && <button className="btn" onClick={stop}><Square /> Stop</button>}
            </div>
            {playing && backing && <p className="muted small-text" role="status">Backing track playing after a one-bar count-in.</p>}
            {error && <p className="banner warn" role="alert">{error}</p>}
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn primary" disabled={!session.played} onClick={complete}>Finish session</button>
              {!session.played && <span className="muted small-text">Press “I played it” above when you have played the chord.</span>}
            </div>
          </section>
        </>}

        {session.stage === 'done' && (
          <section className="card daily-hero">
            <span className="eyebrow">Session complete ✓</span>
            <h2>Nice work.</h2>
            <p>{session.correct} of {REVIEW_N + LEARN_N} answers correct, and you put {dchord(q.root, q.sym, solfege)} on the guitar.</p>
            <div className="row">
              <button className="btn primary" onClick={() => onNavigate('journey')}><Route /> Continue the Journey</button>
              <button className="btn" onClick={start}>Another session</button>
            </div>
          </section>
        )}
        {session.stage !== 'done' && <button className="btn ghost" onClick={() => { stop(); setSession(null); try { localStorage.removeItem(KEY); } catch { /* ignore */ } }}>End session</button>}
      </>}

      <h2 className="explore-title">Explore at your own pace</h2>
      <div className="quick-links">
        <button className="link-card" onClick={() => onNavigate('journey')}><Route /><b>Journey</b><small>The full learning path</small></button>
        <button className="link-card" onClick={() => onNavigate('boxes')}><LayoutGrid /><b>Boxes & grips</b><small>Scales and chord shapes on the neck</small></button>
        <button className="link-card" onClick={() => onNavigate('progress')}><BarChart3 /><b>Progress</b><small>Streaks, history and backups</small></button>
      </div>
    </div>
  );
}
