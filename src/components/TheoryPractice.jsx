import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Route, Volume2 } from 'lucide-react';
import { COURSES, INITIAL, THEORY_KEY, generate, lessonById, lessonId, loadTheory, makeDrill, makeRng, placementJourney, placementResult } from '../theoryCourses.js';
import { journeyUnlocked, placeInJourney } from '../journey.js';
import { localDay, readData, writeData } from '../storage.js';
import { playChord, playMelodic, stopAll } from '../audio.js';
import { startBasics } from '../start.js';

export default function TheoryPractice({ onNavigate }) {
  const [plan, setPlan] = useState(() => loadTheory(readData(THEORY_KEY, INITIAL)));
  const [picked, setPicked] = useState(null);
  const [soundError, setSoundError] = useState(false);
  const [result, setResult] = useState(null);
  const heading = useRef(null);
  const { answers, course, lesson, queue, finished } = plan;
  const { question, recommended } = placementResult(answers);
  const current = COURSES[course];
  const unit = current?.lessons[lesson];
  const drill = queue[0];
  const nextIndex = current?.lessons.findIndex((l) => !finished.includes(l.id));
  const save = (patch) => {
    const updated = { ...plan, ...patch };
    setPlan(updated);
    writeData(THEORY_KEY, updated);
    setPicked(null);
    setSoundError(false);
  };
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    return stopAll;
  }, [question, course, lesson, drill?.prompt]);
  const chooseCourse = (i) => { setResult(null); save({ course: i, lesson: null, queue: [] }); };
  const takeRecommended = () => { placeInJourney(placementJourney(recommended)); chooseCourse(recommended); };
  const startLesson = (i) => { setResult(null); save({ lesson: i, queue: [] }); };
  const startDrill = () => {
    const id = lessonId(course, lesson);
    // A first attempt uses today's questions; a repeat gets a fresh set.
    const seed = finished.includes(id) ? `${localDay()}|repeat|${Date.now()}` : localDay();
    const fresh = makeDrill(id, finished, seed);
    setResult({ right: 0, total: fresh.length });
    save({ queue: fresh, size: fresh.length });
  };
  const nextDrill = () => {
    const correct = picked === drill.answer;
    const remaining = queue.slice(1);
    // A missed question comes back as a similar one with different notes.
    if (!correct) remaining.push({ ...generate(drill.lesson, makeRng(String(Math.random()))), retry: true });
    if (correct && !drill.retry) setResult((r) => r && { ...r, right: r.right + 1 });
    if (remaining.length) return save({ queue: remaining });
    const done = [...new Set([...finished, lessonId(course, lesson)])];
    if (current.lessons.every((l) => done.includes(l.id))) placeInJourney([current.journey]);
    setResult((r) => r && { ...r, finished: true });
    save({ lesson: null, queue: [], size: 0, finished: done });
  };
  async function listen() {
    stopAll();
    const ok = unit.chord ? await playChord(unit.notes) : await playMelodic(unit.notes, 0.45, 0.42);
    setSoundError(!ok);
  }
  const openJourney = (target) => {
    localStorage.setItem('gl-track', target.track);
    localStorage.setItem('gl-journey-focus', target.level);
    onNavigate('journey');
  };
  const evidence = COURSES.slice(0, -1).flatMap((c) => c.placement).slice(0, answers.length);
  const target = current?.journey;
  const targetOpen = target && journeyUnlocked(target);
  return <div className="theory-path">
    <h1 ref={heading} tabIndex={-1}>{question ? 'Find your theory starting point' : current ? unit?.title || current.title : 'Your recommended course'}</h1>
    {question ? <>
      <p className="sub">Robin will suggest a course based on your answers. If a question is unfamiliar, choose “I’m not sure yet”.</p>
      <section className="card daily-hero">
        <span className="eyebrow">Question {answers.length + 1} · {COURSES[Math.floor(answers.length / 2)].title}</span>
        <h2>{question.prompt}</h2>
        <div className="answer-stack">{question.choices.map((c, i) =>
          <button className="btn" key={c} onClick={() => save({ answers: [...answers, i] })}>{c}</button>)}
          <button className="btn ghost" onClick={() => save({ answers: [...answers, null] })}>I’m not sure yet</button>
        </div>
        {answers.length > 0 && <button className="btn ghost" onClick={() => save({ answers: answers.slice(0, -1) })}>Previous question</button>}
      </section>
    </> : !current ? <>
      <section className="card daily-hero"><span className="eyebrow">Suggested starting point</span>
        <h2>{COURSES[recommended].title}</h2>
        <p>{recommended === 0 ? 'Start here to get comfortable with note names and how pitches move.' :
          recommended === COURSES.length - 1 ? 'You recognised note names, intervals, triads and a jazz progression. Try applying them to the notes that move between chords.' :
          'You answered the questions on ' + COURSES[recommended - 1].topic + ' correctly. The next concept to practise is ' + COURSES[recommended].topic + '.'}</p>
        <p>First lesson · {COURSES[recommended].lessons[0].title} · {COURSES[recommended].lessons.length} lessons in this course</p>
        <p className="muted small-text">Choosing it also opens <b>{COURSES[recommended].journey.name}</b> in the Journey, so your chord and scale practice starts at the same level.</p>
        {COURSES[recommended + 1] && <p className="muted small-text">After this course · {COURSES[recommended + 1].title}</p>}
        <button className="btn primary" onClick={takeRecommended}>Choose this course <ArrowRight /></button>
        {recommended === 0 && <p><button className="btn ghost" onClick={startBasics}>Never played the guitar? Start with Guitar basics</button></p>}
      </section>
      <details className="card course-outline"><summary>What your answers showed</summary>
        {evidence.map((q, i) => <p key={q.prompt}><b>{answers[i] === q.answer ? 'Recognised' : 'Worth practising'} · {q.prompt}</b><br />{q.explanation}</p>)}
      </details>
    </> : unit ? <section className="card theory-lesson">
      <span className="eyebrow">{current.title} · Lesson {lesson + 1} of {current.lessons.length}</span>
      {!drill ? <><p>{unit.teach}</p><div className="lesson-example"><b>{unit.example}</b>
        {unit.notes && <button className="btn" onClick={listen}><Volume2 /> Hear the example</button>}
        {soundError && <p role="status">Audio is unavailable. You can follow the written example above.</p>}
      </div><button className="btn primary" onClick={startDrill}>Try the daily drill <ArrowRight /></button></> :
        <><p className="muted small-text drill-count">{drill.review ? `Review · ${lessonById(drill.lesson).title}` : drill.retry ? 'A similar question' : 'Daily drill'} · {queue.length} {queue.length === 1 ? 'question' : 'questions'} left</p>
          <h2>{drill.prompt}</h2><div className="answer-stack">{drill.choices.map((c, i) =>
            <button className={'btn' + (picked !== null && i === drill.answer ? ' correct' : picked === i ? ' wrong' : '')} key={c} disabled={picked !== null} onClick={() => setPicked(i)}>{c}</button>)}</div>
          {picked !== null && <div className="warm-up" role="status"><b>{picked === drill.answer ? 'Correct' : 'Let’s work it out'}</b><p>{drill.explanation}</p>
            <button className="btn primary" onClick={nextDrill}>{picked !== drill.answer ? 'Practise it again' : queue.length === 1 ? 'Finish daily drill' : 'Next question'}</button></div>}
        </>}
      <button className="btn ghost" onClick={() => chooseCourse(course)}>Course overview</button>
    </section> : <>
      <details className="card course-intro" open={!current.lessons.some((l) => finished.includes(l.id))}>
        <summary>Why {current.title.toLowerCase()} matters</summary><p>{current.intro}</p>
      </details>
      {result?.finished && <p className="card drill-result" role="status"><b>Daily drill complete.</b> You answered {result.right} of {result.total} correctly on the first try. Come back tomorrow for new questions.</p>}
      <section className="card daily-hero">
        <span className="eyebrow">{nextIndex < 0 ? 'Course complete' : 'Your daily theory lesson'}</span>
        <h2>{nextIndex < 0 ? `You’ve finished all ${current.lessons.length} lessons` : current.lessons[nextIndex].title}</h2>
        <p>{nextIndex < 0 ? 'Repeat any lesson for a fresh drill, or move on to the next topic.' : current.goal + ' Read a worked example, then answer a short drill. The questions change every day.'}</p>
        {nextIndex >= 0 ? <button className="btn primary" onClick={() => startLesson(nextIndex)}>Start daily lesson <ArrowRight /></button>
          : course < COURSES.length - 1 ? <button className="btn primary" onClick={() => chooseCourse(course + 1)}>Next course · {COURSES[course + 1].title} <ArrowRight /></button>
          : <button className="btn primary" onClick={() => onNavigate('251')}>Practise progressions in more keys <ArrowRight /></button>}
        <ol className="theory-lessons">{current.lessons.map((l, i) => <li key={l.id}>{l.title} {finished.includes(l.id) &&
          <button className="btn ghost" aria-label={'Repeat ' + l.title} onClick={() => startLesson(i)}>Repeat</button>}</li>)}</ol>
      </section>
      <section className="card journey-link">
        <span className="eyebrow"><Route aria-hidden="true" /> Practise in the Journey</span>
        {targetOpen ? <>
          <p>Drill <b>{target.name}</b> in the Journey to turn this course into quick recall.</p>
          <button className="btn" onClick={() => openJourney(target)}>Practise {target.name} in the Journey <ArrowRight /></button>
        </> : <p className="muted">Finish this course to open <b>{target.name}</b> in the Journey.</p>}
      </section>
    </>}
    {!question && !unit && <>
      <details className="card course-outline"><summary>Explore all theory courses</summary><ol>
        <li><b>Guitar basics</b><small>Hold the guitar, play your first notes and strum Em and Am · 10 lessons</small>
          <button className="btn" onClick={startBasics}>Open Guitar basics</button></li>
        {COURSES.map((c, i) => <li key={c.title}><b>{c.title}</b><small>{c.goal} · {c.lessons.length} lessons</small>
        <button className="btn" onClick={() => chooseCourse(i)}>Open {c.title}</button></li>)}</ol></details>
      <div className="row"><button className="btn ghost" onClick={() => { setResult(null); save({ ...INITIAL, finished }); }}>Retake placement</button></div>
    </>}
  </div>;
}
