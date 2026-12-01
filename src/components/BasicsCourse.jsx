import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Volume2 } from 'lucide-react';
import { COURSE_KEY, LESSONS, loadBasics, shapeMidis } from '../foundations.js';
import { readData, writeData } from '../storage.js';
import { playChord, playMelodic, stopAll } from '../audio.js';
import { useHotkeys } from '../hooks.js';
import { useKeepAwake } from '../keepAwake.js';
import FretDiagram from './FretDiagram.jsx';
import Options, { NextButton } from './Options.jsx';

const STRINGS = ['low E', 'A', 'D', 'G', 'B', 'high E'];
const FINGER = { 1: 'index', 2: 'middle', 3: 'ring', 4: 'little' };

// A chord or note shape, with finger numbers in the dots.
function Shape({ shape, fingers, name }) {
  const dots = shape.flatMap((f, s) => (f < 0 ? [] : [{ string: s, fret: f, label: f > 0 && fingers?.[s] ? String(fingers[s]) : '' }]));
  const muted = shape.flatMap((f, s) => (f < 0 ? [s] : []));
  const parts = shape.flatMap((f, s) => (f < 0 ? [] : [f === 0 ? `${STRINGS[s]} string open`
    : `${FINGER[fingers?.[s]] ? `${FINGER[fingers[s]]} finger on ` : ''}${STRINGS[s]} string fret ${f}`]));
  const label = `${name ? `${name}: ` : ''}${parts.join('; ')}${muted.length ? `; ${muted.map((s) => STRINGS[s]).join(', ')} not played` : ''}.`;
  return <FretDiagram dots={dots} from={0} to={4} fretWidth={72} mutedStrings={muted} label={label} />;
}

function HearButton({ lesson, shape, name }) {
  const [failed, setFailed] = useState(false);
  const hear = async () => {
    stopAll();
    const ok = shape ? await playChord(shapeMidis(shape))
      : lesson.chord ? await playChord(shapeMidis(lesson.shape))
        : await playMelodic(lesson.notes || shapeMidis(lesson.shape), 0.6, 0.5);
    setFailed(!ok);
  };
  return <>
    <button className="btn" onClick={hear}><Volume2 aria-hidden="true" /> {name ? `Hear ${name}` : 'Hear it'}</button>
    {failed && <p className="muted" role="status">Sound is unavailable right now. The card still works without it.</p>}
  </>;
}

// Explain only the marks this diagram uses.
function Legend({ shapes }) {
  const all = shapes.flat();
  const parts = [
    all.some((f) => f > 0) && 'Numbers show which finger to use: 1 index, 2 middle, 3 ring.',
    all.some((f) => f === 0) && 'A circle by the nut means play that string open.',
    all.some((f) => f < 0) && '✕ means skip that string.',
  ].filter(Boolean);
  return <p className="muted basics-legend">{parts.join(' ')}</p>;
}

function Visuals({ lesson, show = [] }) {
  if (!show.length) return null;
  return <div className="basics-visual">
    {show.includes('pattern') && <ol className="basics-pattern" aria-label="Pattern">
      {lesson.pattern.map((p, i) => <li key={i}>{p}</li>)}
    </ol>}
    {show.includes('shape') && <Shape shape={lesson.shape} fingers={lesson.fingers} />}
    {show.includes('shapes') && lesson.shapes.map((s) => <div key={s.name} className="basics-shape">
      <b>{s.name}</b><Shape shape={s.shape} fingers={s.fingers} name={s.name} /><div><HearButton lesson={lesson} shape={s.shape} name={s.name} /></div>
    </div>)}
    {(show.includes('shape') || show.includes('shapes')) && <Legend shapes={lesson.shapes ? lesson.shapes.map((x) => x.shape) : [lesson.shape]} />}
    {show.includes('listen') && <div><HearButton lesson={lesson} /></div>}
  </div>;
}

// Guitar basics: a lesson list, then one lesson as a run of small cards.
export default function BasicsCourse({ onContinue, onLeave }) {
  const [state, setState] = useState(() => loadBasics(readData(COURSE_KEY, null)));
  const [picked, setPicked] = useState(null);
  const heading = useRef(null);
  const { completed, index, stage, card } = state;
  const lesson = LESSONS[index];
  const inLesson = stage !== 'home';
  useKeepAwake(inLesson); // the player reads these cards with the guitar in their hands

  const save = (patch) => {
    const next = { ...state, ...patch };
    setState(next);
    writeData(COURSE_KEY, next);
    setPicked(null);
  };
  useEffect(() => () => stopAll(), []);
  useEffect(() => { stopAll(); }, [index, stage, card]);
  // A new screen (not a new card) moves focus to its heading for screen readers.
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0); }, [stage, index]);

  const open = (i) => save({ index: i, stage: 'learn', card: 0 });
  const next = () => (card < lesson.cards.length - 1 ? save({ card: card + 1 }) : save({ stage: 'check' }));
  const back = () => (stage === 'check' ? save({ stage: 'learn', card: lesson.cards.length - 1 })
    : stage === 'drill' ? save({ stage: 'check' })
      : card > 0 ? save({ card: card - 1 }) : save({ stage: 'home', card: 0 }));
  const finish = () => save({ stage: 'done', completed: Math.max(completed, index + 1) });
  const home = () => save({ stage: 'home', card: 0, index: Math.min(completed, LESSONS.length - 1) });

  useHotkeys({ ArrowRight: next, PageDown: next, ' ': next, Enter: next, ArrowLeft: back, PageUp: back }, stage === 'learn');
  useHotkeys({ ArrowLeft: back, PageUp: back }, stage === 'check' && picked === null);

  if (!inLesson) {
    const allDone = completed >= LESSONS.length;
    const nextLesson = LESSONS[Math.min(completed, LESSONS.length - 1)];
    return <div className="theory-path basics">
      <h1 ref={heading} tabIndex={-1}>Guitar basics</h1>
      <p className="sub">Ten short lessons for your first days with a guitar. Each one is a few cards with one idea each, a quick check, then you try it.</p>
      <section className="card daily-hero">
        {allDone ? <>
          <h2>You’ve finished Guitar basics</h2>
          <p>You can play open strings, fret a note, strum Em and Am, and build a major triad. Next, learn the note names behind those chords.</p>
          <button className="btn primary basics-main" onClick={onContinue}>Continue to Notes and pitch <ArrowRight aria-hidden="true" /></button>
        </> : <>
          <p className="basics-step">Lesson {completed + 1} of {LESSONS.length}</p>
          <h2>{nextLesson.title}</h2>
          <p>{nextLesson.goal}</p>
          <button className="btn primary basics-main" onClick={() => open(completed)}>{completed ? 'Start next lesson' : 'Start the first lesson'} <ArrowRight aria-hidden="true" /></button>
        </>}
      </section>
      <section className="card">
        <h2 className="h-inline">All lessons</h2>
        <ol className="basics-list">{LESSONS.map((l, i) => <li key={l.id} className={i < completed ? 'done' : i === completed ? 'current' : ''}>
          <span>{i < completed && <Check aria-label="Done" />}{l.title}</span>
          {i < completed && <button className="btn" onClick={() => open(i)} aria-label={`Repeat ${l.title}`}>Repeat</button>}
        </li>)}</ol>
      </section>
      <button className="btn ghost basics-leave" onClick={onLeave}>Go to the theory courses</button>
    </div>;
  }

  const cardsN = lesson.cards.length;
  const step = stage === 'learn' ? card + 1 : stage === 'check' ? cardsN + 1 : cardsN + 2;
  const total = cardsN + 2;
  const right = picked !== null && picked === lesson.answer;
  const showBack = stage !== 'done' && !(stage === 'check' && picked !== null);
  const showNav = showBack || stage !== 'check';
  return <div className="theory-path basics in-lesson">
    <h1 ref={heading} tabIndex={-1}>{lesson.title}</h1>
    <p className="basics-step">Lesson {index + 1} of {LESSONS.length}{stage !== 'done' && <> · Step {step} of {total}</>}</p>
    {stage !== 'done' && <div className="basics-dots" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => <span key={i} className={i < step - 1 ? 'done' : i === step - 1 ? 'now' : ''} />)}
    </div>}

    <section className="card basics-card">
      {stage === 'learn' && <>
        <div aria-live="polite"><p className="basics-text">{lesson.cards[card].text}</p></div>
        <Visuals lesson={lesson} show={lesson.cards[card].show} />
      </>}

      {stage === 'check' && <>
        <p className="basics-step">Quick check</p>
        <h2 className="basics-question">{lesson.question}</h2>
        <Options options={lesson.choices.map((label, i) => ({ label, correct: i === lesson.answer }))} picked={picked}
          onPick={setPicked} onNext={() => save({ stage: 'drill' })} layout="wide" />
        {picked !== null && <div className={`explain ${right ? 'good' : 'bad'}`} role="status">
          <b>{right ? 'That’s right.' : 'Not quite.'}</b> {right ? '' : lesson.hint}
          <div><NextButton onClick={() => save({ stage: 'drill' })}>Try it on the guitar</NextButton></div>
        </div>}
      </>}

      {stage === 'drill' && <>
        <p className="basics-step">Your turn</p>
        <h2 className="basics-question">Try it on your guitar</h2>
        <p className="basics-text">{lesson.drill}</p>
        <Visuals lesson={lesson} show={lesson.shapes ? ['shapes'] : [lesson.shape && 'shape', lesson.pattern && 'pattern', 'listen'].filter(Boolean)} />
        <details className="basics-easier"><summary>Too hard? Start smaller</summary><p>{lesson.easier}</p></details>
      </>}

      {stage === 'done' && <>
        <p className="basics-step"><Check aria-hidden="true" /> Lesson complete</p>
        <h2 className="basics-question">{index + 1 < LESSONS.length ? `Next: ${LESSONS[index + 1].title}` : 'That was the last lesson'}</h2>
        <p className="basics-text">{index + 1 < LESSONS.length ? LESSONS[index + 1].goal : 'You’ve finished Guitar basics. Next come the note names behind the chords you played.'}</p>
      </>}

      {showNav && <div className="basics-nav">
        {showBack &&
          <button className="btn ghost" onClick={back}><ArrowLeft aria-hidden="true" /> {stage === 'learn' && card === 0 ? 'All lessons' : 'Back'}</button>}
        {stage === 'learn' && <button className="btn primary basics-main" onClick={next}>Next <ArrowRight aria-hidden="true" /></button>}
        {stage === 'drill' && <button className="btn primary basics-main" onClick={finish}><Check aria-hidden="true" /> I played it</button>}
        {stage === 'done' && <>
          <button className="btn ghost" onClick={home}>All lessons</button>
          {index + 1 < LESSONS.length
            ? <button className="btn primary basics-main" onClick={() => open(index + 1)}>Start next lesson <ArrowRight aria-hidden="true" /></button>
            : <button className="btn primary basics-main" onClick={onContinue}>Continue to Notes and pitch <ArrowRight aria-hidden="true" /></button>}
        </>}
      </div>}
    </section>
  </div>;
}
