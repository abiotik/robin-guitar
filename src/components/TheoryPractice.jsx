import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import { COURSES, INITIAL, THEORY_KEY, lessonId, placementResult, validTheory } from '../theoryCourses.js';
import { readData, writeData } from '../storage.js';
import { playChord, playMelodic, stopAll } from '../audio.js';

export default function TheoryPractice({ onJazz, onNavigate }) {
  const [plan, setPlan] = useState(() => {
    const saved = readData(THEORY_KEY, INITIAL);
    return validTheory(saved) ? saved : INITIAL;
  });
  const [picked, setPicked] = useState(null);
  const [soundError, setSoundError] = useState(false);
  const heading = useRef(null);
  const { answers, course, lesson, queue, finished } = plan;
  const { question, recommended } = placementResult(answers);
  const current = COURSES[course];
  const unit = current?.lessons[lesson];
  const drill = unit?.drills[queue[0]];
  const nextIndex = current?.lessons.findIndex((_, i) => !finished.includes(lessonId(course, i)));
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
  }, [question, course, lesson, drill]);
  const chooseCourse = (i) => save({ course: i, lesson: null, queue: [] });
  const startLesson = (i) => save({ lesson: i, queue: [] });
  const nextDrill = () => {
    const remaining = queue.slice(1);
    if (picked !== drill.answer) remaining.push(queue[0]);
    if (remaining.length) save({ queue: remaining });
    else save({ lesson: null, queue: [], finished: [...new Set([...finished, lessonId(course, lesson)])] });
  };
  async function listen() {
    stopAll();
    const ok = unit.chord ? await playChord(unit.notes) : await playMelodic(unit.notes, 0.45, 0.42);
    setSoundError(!ok);
  }
  const evidence = COURSES.slice(0, -1).flatMap(c => c.placement).slice(0, answers.length);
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
        <p>First lesson · {COURSES[recommended].lessons[0].title}</p>
        {COURSES[recommended + 1] && <p className="muted small-text">After this course · {COURSES[recommended + 1].title}</p>}
        <button className="btn primary" onClick={() => chooseCourse(recommended)}>Choose this course <ArrowRight /></button>
      </section>
      <details className="card course-outline"><summary>What your answers showed</summary>
        {evidence.map((q, i) => <p key={q.prompt}><b>{answers[i] === q.answer ? 'Recognised' : 'Worth practising'} · {q.prompt}</b><br/>{q.explanation}</p>)}
      </details>
    </> : unit ? <section className="card theory-lesson">
      <span className="eyebrow">{current.title} · Lesson {lesson + 1} of {current.lessons.length}</span>
      {!drill ? <><p>{unit.teach}</p><div className="lesson-example"><b>{unit.example}</b>
        {unit.notes && <button className="btn" onClick={listen}><Volume2 /> Hear the example</button>}
        {soundError && <p role="status">Audio is unavailable. You can follow the written example above.</p>}
      </div><button className="btn primary" onClick={() => save({ queue: [0, 1] })}>Try the daily drill <ArrowRight /></button></> :
        <><h2>{drill.prompt}</h2><div className="answer-stack">{drill.choices.map((c, i) =>
          <button className="btn" key={c} disabled={picked !== null} onClick={() => setPicked(i)}>{c}</button>)}</div>
          {picked !== null && <div className="warm-up" role="status"><b>{picked === drill.answer ? 'Correct' : 'Let’s work it out'}</b><p>{drill.explanation}</p>
            <button className="btn primary" onClick={nextDrill}>{picked !== drill.answer ? 'Practise it again' : queue.length === 1 ? 'Finish daily drill' : 'Next question'}</button></div>}
        </>}
      <button className="btn ghost" onClick={() => chooseCourse(course)}>Course overview</button>
    </section> : <section className="card daily-hero">
      <span className="eyebrow">{nextIndex < 0 ? 'Course complete' : 'Your daily theory lesson'}</span>
      <h2>{nextIndex < 0 ? 'You’ve finished both lessons' : current.lessons[nextIndex].title}</h2>
      <p>{nextIndex < 0 ? 'Repeat a drill below or move on to the next topic.' : current.goal + ' Read a worked example, then answer two questions.'}</p>
      {nextIndex >= 0 ? <button className="btn primary" onClick={() => startLesson(nextIndex)}>Start daily lesson <ArrowRight /></button>
        : course < COURSES.length - 1 ? <button className="btn primary" onClick={() => chooseCourse(course + 1)}>Next course · {COURSES[course + 1].title} <ArrowRight /></button>
        : <button className="btn primary" onClick={() => onNavigate('251')}>Practise progressions in more keys <ArrowRight /></button>}
      <ol className="theory-lessons">{current.lessons.map((l, i) => <li key={l.title}>{l.title} {finished.includes(lessonId(course, i)) &&
        <button className="btn ghost" aria-label={'Repeat ' + l.title} onClick={() => startLesson(i)}>Repeat</button>}</li>)}</ol>
    </section>}
    {!question && !unit && <>
      <details className="card course-outline"><summary>Explore all theory courses</summary><ol>{COURSES.map((c, i) => <li key={c.title}><b>{c.title}</b><small>{c.goal}</small>
        <button className="btn" onClick={() => chooseCourse(i)}>Open {c.title}</button></li>)}</ol></details>
      <div className="row"><button className="btn ghost" onClick={() => save({ ...INITIAL, finished })}>Retake placement</button>
        <button className="btn ghost" onClick={onJazz}>Open jazz practice tools</button></div>
    </>}
  </div>;
}
