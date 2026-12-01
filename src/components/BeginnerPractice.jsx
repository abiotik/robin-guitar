import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import { COURSE_KEY, LESSONS, OPEN, START, validCourse } from '../foundations.js';
import { localDay, readData, writeData } from '../storage.js';
import { playChord, playMelodic, stopAll } from '../audio.js';
import FretDiagram from './FretDiagram.jsx';

function OpenStrings() {
  const [heard, setHeard] = useState('');
  const pluck = async (midi, label) => {
    stopAll();
    const ok = await playMelodic([midi], 0.1, 1.6);
    setHeard(ok ? label + ' string. Try the same string on your guitar.' : 'Sound could not start. Try plucking this string on your guitar.');
  };
  return <div className="lesson-example"><b>Tap a string to hear it</b>
    <div className="open-strings">{OPEN.map((m, i) => {
      const label = ['Thickest', 'Second thickest', 'Third thickest', 'Third thinnest', 'Second thinnest', 'Thinnest'][i];
      return <button key={m} className="open-string" aria-label={'Hear the ' + label.toLowerCase() + ' string'} onClick={() => pluck(m, label)}>
        <span>{label}</span><i aria-hidden="true" style={{ height: 6 - i }} /></button>;
    })}</div><small role="status">{heard || 'Try the thickest string, then the thinnest. Which sounds lower?'}</small>
  </div>;
}

function Example({ lesson }) {
  const [error, setError] = useState(false);
  const hear = async (shape) => {
    stopAll();
    const notes = shape?.flatMap((fret, i) => fret < 0 ? [] : [OPEN[i] + fret]);
    const ok = lesson.chord || lesson.shapes ? await playChord(notes) : await playMelodic(lesson.notes, 0.8, 0.7);
    setError(!ok);
  };
  const shapes = lesson.shapes || [lesson.shape];
  if (lesson === LESSONS[0]) return <OpenStrings />;
  return <div className="lesson-example">
    {lesson.pattern && <ol className="play-pattern" aria-label="Playing order">{lesson.pattern.map((n, i) => <li key={i}>{n}</li>)}</ol>}
    {shapes.map((shape, i) => <div key={i}>
      {shape && <FretDiagram to={3} compact dots={shape.flatMap((fret, string) => fret < 0 ? [] : [{ string, fret, label: String(fret) }])}
        mutedStrings={shape.flatMap((f, n) => f < 0 ? [n] : [])} />}
      <button className="btn" onClick={() => hear(shape)}><Volume2 aria-hidden="true" />{lesson.shapes ? 'Hear ' + ['Em', 'Am'][i] : 'Hear the example'}</button>
    </div>)}
    {shapes[0] && <small>Read from the thickest string at the bottom. A number shows which fret to press. 0 means open. × means skip.</small>}
    {error && <p role="status">Sound could not start. You can still follow the written steps.</p>}
  </div>;
}

export default function BeginnerPractice({ onJazz }) {
  const [state, setState] = useState(() => {
    const saved = readData(COURSE_KEY, START);
    return validCourse(saved) ? saved : START;
  });
  const [feedback, setFeedback] = useState('');
  const [paused, setPaused] = useState(false);
  const heading = useRef(null);
  const mounted = useRef(false);
  const { completed, index, stage, review, struggled } = state;
  const lesson = LESSONS[index];
  const next = LESSONS[completed];
  const finishedToday = state.lastDay === localDay();
  const home = paused || stage === 'home' || (stage === 'done' && !finishedToday);
  const active = !home && stage !== 'done';
  useEffect(() => {
    if (mounted.current) heading.current?.focus();
    mounted.current = true;
    return stopAll;
  }, [index, stage, paused]);
  const save = (patch) => {
    const updated = { ...state, ...patch };
    setState(updated);
    writeData(COURSE_KEY, updated);
  };
  const go = (patch) => { setPaused(false); setFeedback(''); save(patch); };
  const begin = (n) => go({ index: n, stage: 'learn', struggled: false });
  const finish = () => go({ stage: 'done', completed: Math.max(completed, index + 1), lastDay: localDay(),
    review: struggled ? index : null });
  const warmUp = review ?? Math.max(0, index - 1);
  const overview = <details className="card course-outline">
    <summary>Your learning path · {completed} of {LESSONS.length} complete</summary>
    <ol>{LESSONS.map((l, n) => <li key={l.title}><div><b>{l.title}</b><small>{l.goal}</small></div>
      {n < completed && <button className="btn" aria-label={'Repeat ' + l.title} onClick={() => begin(n)}>Repeat</button>}
      {n === completed && <span className="chip">Up next</span>}
    </li>)}</ol>
  </details>;

  return <div className="beginner">
    <h1 ref={heading} tabIndex={-1}>{active ? lesson.title : home && !paused && !completed ? 'Welcome to Robin Guitar' : 'Your practice'}</h1>
    {paused && <section className="card daily-hero"><span className="eyebrow">Lesson {index + 1} · In progress</span>
      <h2>{lesson.title}</h2><p>{lesson.goal}</p><button className="btn primary" onClick={() => setPaused(false)}>Resume my lesson</button>
    </section>}
    {home && !paused && <>
      <p className="sub">{completed ? 'Pick up where you left off. A few minutes and your guitar are all you need.' : 'Pick up your guitar. We’ll start with one string and work up to playing a short piece with two chords.'}</p>
      <section className="card daily-hero">
        <span className="eyebrow">{next ? 'Lesson ' + (completed + 1) + ' of ' + LESSONS.length + ' · About 5 minutes' : 'Beginner path complete'}</span>
        <h2>{next?.title || 'Ready for chord practice'}</h2>
        <p>{next?.goal || 'Take the three notes you learned in C major into your first jazz chord lesson.'}</p>
        <button className="btn primary big" onClick={next ? () => begin(completed) : onJazz}>{!completed ? 'Start my first lesson' : next ? 'Start my daily drill' : 'Start jazz practice'} <ArrowRight /></button>
      </section>
    </>}
    {active && <section className="card beginner-step">
      <span className="eyebrow">Lesson {index + 1} · Step {['learn', 'check', 'drill'].indexOf(stage) + 1} of 3</span>
      {stage === 'learn' && <>
        {(index > 0 || review !== null) && <div className="warm-up"><b>{review !== null ? 'Revisit a tricky spot' : 'Warm up'}</b><p>{LESSONS[warmUp].review}</p></div>}
        <h2>Try this with me</h2><p>{lesson.teach}</p>
        <Example lesson={lesson} /><button className="btn primary" onClick={() => go({ stage: 'check' })}>Try the quick check <ArrowRight /></button>
      </>}
      {stage === 'check' && <>
        <h2>{lesson.question}</h2>
        <div className="answer-stack">{lesson.choices.map((c, i) => <button className="btn" key={c} disabled={feedback === 'correct'}
          onClick={() => { if (i === lesson.answer) setFeedback('correct'); else { setFeedback('again'); save({ struggled: true }); } }}>{c}</button>)}</div>
        {feedback && <p role="status">{feedback === 'correct' ? 'That’s it. Now put it into practice.' : lesson.hint + ' Try the question again.'}</p>}
        {feedback === 'correct' && <button className="btn primary" onClick={() => go({ stage: 'drill' })}>Start the playing drill <ArrowRight /></button>}
        <button className="btn ghost" onClick={() => go({ stage: 'learn' })}>Show the lesson again</button>
      </>}
      {stage === 'drill' && <>
        <h2>Your daily drill</h2><p>{lesson.drill}</p><Example lesson={lesson} />
        <div className="row"><button className="btn primary" onClick={finish}>I played it comfortably</button>
        <button className="btn" onClick={() => { setFeedback('simpler'); save({ struggled: true }); }}>Help me slow it down</button></div>
        {feedback === 'simpler' && <div className="warm-up" role="status"><b>Try a smaller step</b><p>{lesson.easier} Then try the full drill again.</p></div>}
      </>}
    </section>}
    {!home && stage === 'done' && <section className="card daily-hero">
      <span className="eyebrow">Daily drill complete</span><h2>{lesson.title}</h2>
      <p>{next ? 'Next lesson: ' + next.title + '. ' + next.goal : 'You’ve finished the beginner path. Jazz practice starts with major triads like the C chord you just learned.'}</p>
      <p>{next ? 'You can stop here for today or keep playing.' : 'You can also repeat any lesson below.'}</p>
      <div className="row"><button className="btn primary" onClick={next ? () => begin(completed) : onJazz}>{next ? 'Try the next lesson' : 'Start jazz practice'} <ArrowRight /></button>
        <button className="btn" onClick={() => begin(index)}>Repeat this drill</button></div>
    </section>}
    {active && <button className="btn ghost" onClick={() => setPaused(true)}>Back to learning path</button>}
    {!active && <>{overview}{next && <button className="btn ghost" onClick={onJazz}>I know the basics · Go to jazz practice</button>}</>}
  </div>;
}
