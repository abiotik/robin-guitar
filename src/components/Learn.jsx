import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, CircleDot, Circle, Dumbbell, Play, RotateCcw, Volume2 } from 'lucide-react';
import { COURSES, PLACEMENT, lessonById } from '../theoryCourses.js';
import { CHAPTERS, COURSE_INFO, LESSON_CHAPTER, LESSON_INFO, TOPICS, lessonSteps, noteLabels } from '../curriculum.js';
import {
  answerPlacement, chooseCourse, continueSession, courseAccuracy, currentQuestion, dismissSuggestion,
  endSession, finishPlacement, finishPlay, learnStep, lessonsKnown, lessonMastered, lessonScore, lessonsOf, loadProfile, morePractice, MORE_PRACTICE, needsWorkedExample, nextLessonId,
  nextPlacementIndex, pickAnswer, practiceFor, recap, recommendedCourse, restartPlacement, saveProfile, sessionStages, startPractice, startSession,
  playTargets, suggestion, topicResults, undoPlacement, willWarmUp,
} from '../learner.js';
import { useSettings } from '../settings.js';
import { solfegeText } from '../theory.js';
import PlayStep from './PlayStep.jsx';
import { recordLessonAnswer } from '../stats.js';
import { playChord, stopAll } from '../audio.js';
import { useDataVersion, useFocusOnChange, useHotkeys } from '../hooks.js';
import Options, { NextButton } from './Options.jsx';

const LESSON_MINUTES = 5;
// Lesson text is written with letter names; with Do Ré Mi on, nt() shows it in
// solfège. Only the display changes, so a saved lesson keeps working.
function useNt() {
  const { settings } = useSettings();
  return (text) => solfegeText(text, settings.solfege);
}

// Learn: the one learning home. Everything here reads and writes the same
// learner profile (learner.js), which Practice and Library also use.
export default function Learn({ onNavigate }) {
  const [p, setP] = useState(() => loadProfile());
  const [view, setView] = useState('home'); // home | courses | evidence
  // A lesson finished on an earlier visit opens on the course, not its summary.
  const [summaryOpen, setSummaryOpen] = useState(() => p.session?.stage !== 'done');
  const [paused, setPaused] = useState(false); // stepped out of a lesson in progress
  const version = useDataVersion();
  const first = useRef(true);
  // Restored backups and resets elsewhere reload the profile.
  useEffect(() => { if (first.current) { first.current = false; return; } setP(loadProfile()); }, [version]);
  useEffect(() => () => stopAll(), []);
  const save = (next) => { setP(next); saveProfile(next); };
  // The play step needs the setting on and a microphone the browser can use.
  const { settings } = useSettings();
  const play = settings.playStep !== false && micSupported();

  const go = {
    practice: () => {
      const target = practiceFor(p);
      try { if (target) { localStorage.setItem('gl-track', target.track); localStorage.setItem('gl-journey-focus', target.level); } } catch { /* ignore */ }
      onNavigate('journey');
    },
    chapter: (i) => { try { localStorage.setItem('gl-theory-chapter', String(i)); } catch { /* ignore */ } onNavigate('theory'); },
  };

  if (view === 'courses') return <CoursePicker p={p} onBack={() => setView('home')} onChoose={(i) => { save(chooseCourse(p, i)); setView('home'); }} />;
  if (view === 'evidence' && p.placement.done) return <Evidence p={p} onBack={() => setView('home')} onRetake={() => { save(restartPlacement(p)); setView('home'); }} />;

  // 1. Placement: until the learner has a starting point and a course.
  if (p.course === null && !p.placement.done) {
    return <Placement p={p} save={save} onChooseMyself={() => setView('courses')} />;
  }
  if (p.course === null) {
    return <Recommendation p={p} onStart={(i) => save(chooseCourse(p, i))} onOthers={() => setView('courses')}
      onRetake={() => save(restartPlacement(p))} />;
  }
  // 2. A session in progress resumes where it stopped.
  if (p.session && p.session.stage !== 'done' && !paused) return <Session p={p} save={save} onLibrary={go.chapter} onPause={() => setPaused(true)} />;
  // 3. A lesson just finished: what was learned and what comes next.
  if (p.session?.stage === 'done' && summaryOpen) {
    return <Completion p={p} onFinish={() => setSummaryOpen(false)} onMore={() => save(morePractice(p))}
      onContinue={(id) => { setSummaryOpen(true); save(startSession(endSession(p), id, { warmup: false, play })); }}
      onNextCourse={(i) => { setSummaryOpen(true); save(chooseCourse(endSession(p), i)); }} />;
  }
  // 4. The course path with today's next action.
  return <CourseHome p={p} play={play} save={(next) => { setPaused(false); save(next); }} go={go} onCourses={() => setView('courses')} onEvidence={() => setView('evidence')}
    onSummary={() => setSummaryOpen(true)} onResume={() => setPaused(false)} />;
}

// ─── placement ───────────────────────────────────────────────────────────
function Placement({ p, save, onChooseMyself }) {
  const nt = useNt();
  const heading = useRef(null);
  const idx = nextPlacementIndex(p.placement);
  const answered = p.placement.answers.length;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, [answered, p.placement.intro]);
  // The check is over (all asked, or two topics in a row were new).
  useEffect(() => { if (p.placement.intro && answered && idx === null) save(finishPlacement(p)); });

  if (!p.placement.intro) {
    return <div className="theory-path learn">
      <h1 ref={heading} tabIndex={-1}>Find your starting point</h1>
      <p className="sub">Robin teaches the music theory behind what you play: note names, intervals, scales, chords and harmony, one short lesson a day.</p>
      <section className="card learn-hero">
        <h2>How the check works</h2>
        <ul className="learn-list">
          <li>Up to 10 short questions, two for each of five topics: {TOPICS.join(', ').toLowerCase()}.</li>
          <li>Choose <b>I’m not sure yet</b> whenever a question is unfamiliar. It helps place you and never counts against you.</li>
          <li>The check stops early once it has found a good place to start.</li>
          <li>You get a starting suggestion with the reasons for it. You can pick another course or retake the check at any time.</li>
        </ul>
        <div className="learn-actions">
          <button className="btn primary learn-main" onClick={() => save({ ...p, placement: { ...p.placement, intro: true } })}>Start the check <ArrowRight aria-hidden="true" /></button>
          <button className="btn" onClick={onChooseMyself}>Choose a course myself</button>
        </div>
      </section>
    </div>;
  }
  if (idx === null) return null; // finishing (effect above)
  const q = PLACEMENT[idx];
  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>Find your starting point</h1>
    <p className="learn-step">Topic {q.course + 1} of {TOPICS.length} · {TOPICS[q.course]} · question {idx + 1} of up to {PLACEMENT.length}</p>
    <div className="learn-dots" aria-hidden="true">{TOPICS.map((t, i) => <span key={t} className={i < q.course ? 'done' : i === q.course ? 'now' : ''} />)}</div>
    <section className="card learn-card">
      <h2 className="learn-question">{nt(q.prompt)}</h2>
      <Options key={idx} options={q.choices.map((label) => ({ label: nt(label) }))} picked={null} showResult={false} layout="wide"
        onPick={(i) => save(answerPlacement(p, i))} />
      <div className="learn-actions">
        <button className="btn" onClick={() => save(answerPlacement(p, null))}>I’m not sure yet</button>
        {answered > 0 && <button className="btn ghost" onClick={() => save(undoPlacement(p))}><ArrowLeft aria-hidden="true" /> Previous question</button>}
      </div>
    </section>
  </div>;
}

const STATUS_TEXT = {
  known: 'Known', partly: 'Partly known', gap: 'To learn', unchecked: 'Not checked',
};
function topicLine(t) {
  if (t.self) return t.status === 'known' ? 'You said you already know this.' : 'You left this unticked, so it is still to learn.';
  if (t.status === 'unchecked') return 'Not asked: the check stopped after two topics in a row were new. Treated as still to learn.';
  const unsure = t.unsure ? ` You weren’t sure about ${t.unsure === 2 ? 'both' : 'one'}.` : '';
  return `${t.right} of ${t.asked} right.${unsure}`;
}
function TopicIcon({ status }) {
  if (status === 'known') return <Check className="topic-icon known" aria-hidden="true" />;
  if (status === 'partly') return <CircleDot className="topic-icon partly" aria-hidden="true" />;
  return <Circle className="topic-icon" aria-hidden="true" />;
}
function EvidenceList({ p, details = false }) {
  const nt = useNt();
  const all = topicResults(p.placement);
  // Topics the check never reached share one line instead of repeating it.
  const skipped = all.filter((t) => !t.self && t.status === 'unchecked');
  return <ul className="evidence">
    {all.filter((t) => !skipped.includes(t)).map((t) => <li key={t.course}>
      <TopicIcon status={t.status} />
      <div>
        <b>{TOPICS[t.course]}</b> <span className={`topic-status ${t.status}`}>{STATUS_TEXT[t.status]}</span>
        <p>{topicLine(t)}</p>
        {details && t.questions.length > 0 && <details className="evidence-q"><summary>See the questions</summary>
          {t.questions.map((q) => <p key={q.prompt}><b>{nt(q.prompt)}</b><br />
            Your answer: {q.chosen === null ? 'I’m not sure yet' : nt(q.choices[q.chosen])}{q.chosen === q.answer ? ' (right)' : ''}<br />
            {q.chosen !== q.answer && <>Correct answer: {nt(q.choices[q.answer])}. </>}{nt(q.explanation)}</p>)}
        </details>}
      </div>
    </li>)}
    {skipped.length > 0 && <li key="skipped">
      <TopicIcon status="unchecked" />
      <div>
        <b>{skipped.map((t) => TOPICS[t.course]).join(', ')}</b> <span className="topic-status unchecked">{STATUS_TEXT.unchecked}</span>
        <p>The check stopped after two new topics in a row, so {skipped.length === 1 ? 'this topic counts' : 'these topics count'} as still to learn.</p>
      </div>
    </li>}
  </ul>;
}
function suggestionReason(p, rec) {
  const t = topicResults(p.placement);
  if (t.every((x) => x.status === 'known')) return 'You answered every topic correctly, so the last course is the place to start. You can always step back.';
  if (rec === 0) return `${TOPICS[0]} is where everything else starts, and it is the first topic to work on.`;
  return `You showed ${TOPICS.slice(0, rec).join(' and ').toLowerCase()}. ${TOPICS[rec]} is the first topic still to learn.`;
}

function Recommendation({ p, onStart, onOthers, onRetake }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const rec = recommendedCourse(p.placement);
  const c = COURSES[rec];
  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>Your starting suggestion</h1>
    <p className="sub">This is a place to start, not a grade. Your lessons keep adjusting it as you go.</p>
    <section className="card learn-hero">
      <p className="learn-step">Course {rec + 1} of {COURSES.length}</p>
      <h2>{c.title}</h2>
      <p>{suggestionReason(p, rec)}</p>
      <p className="muted">First lesson: {c.lessons[0].title} · {c.lessons.length} lessons of about {LESSON_MINUTES} minutes.</p>
      <div className="learn-actions">
        <button className="btn primary learn-main" onClick={() => onStart(rec)}>Start {c.title} <ArrowRight aria-hidden="true" /></button>
        <button className="btn" onClick={onOthers}>Choose another course</button>
      </div>
    </section>
    <section className="card">
      <h2 className="h-inline">What your answers showed</h2>
      <EvidenceList p={p} details />
      <button className="btn ghost" onClick={onRetake}><RotateCcw aria-hidden="true" /> Retake the check</button>
    </section>
  </div>;
}

function Evidence({ p, onBack, onRetake }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>Your starting point</h1>
    <p className="sub">{startingPointLine(p)} Lessons keep refining this.</p>
    <section className="card"><EvidenceList p={p} details /></section>
    <div className="learn-actions">
      <button className="btn" onClick={onBack}><ArrowLeft aria-hidden="true" /> Back to Learn</button>
      <button className="btn ghost" onClick={onRetake}><RotateCcw aria-hidden="true" /> Retake the check</button>
    </div>
  </div>;
}

function CoursePicker({ p, onBack, onChoose }) {
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const rec = p.placement.done ? recommendedCourse(p.placement) : null;
  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>Choose a course</h1>
    <p className="sub">Each course builds on the one before. Your finished lessons are kept whichever course you pick.</p>
    <ol className="course-list">
      {COURSES.map((c, i) => {
        const done = lessonsOf(i).filter((id) => p.finished.includes(id)).length;
        return <li key={c.title} className="card">
          <div>
            <p className="learn-step">Course {i + 1}{i === p.course ? ' · current' : ''}{i === rec && i !== p.course ? ' · suggested for you' : ''}</p>
            <h2>{c.title}</h2>
            <p>{c.goal}</p>
            <p className="muted">{i === 0 ? 'No prerequisites: start here.' : `Builds on ${COURSES[i - 1].title}.`} {done ? `${done} of ${c.lessons.length} lessons done.` : `${c.lessons.length} lessons.`}</p>
          </div>
          <button className={`btn ${i === p.course ? '' : 'primary'}`} onClick={() => onChoose(i)}>{i === p.course ? 'Keep this course' : `Start ${c.title}`}</button>
        </li>;
      })}
    </ol>
    <button className="btn" onClick={onBack}><ArrowLeft aria-hidden="true" /> Back</button>
  </div>;
}

// "I'm new to music theory" (or nothing ticked) is not a choice of topics.
const isBeginner = (p) => p.placement.source === 'self' && p.placement.known.length === 0;
function startingPointLine(p) {
  if (isBeginner(p)) return 'You started at the beginning, as someone new to music theory.';
  const { placed } = lessonsKnown(p);
  const counted = placed ? ` ${placed} lesson${placed === 1 ? '' : 's'} on topics you already know count${placed === 1 ? 's' : ''} as known.` : '';
  if (p.placement.source === 'self') return `You chose the topics you know.${counted}`;
  return (p.placement.done ? 'Based on your placement check.' : 'You chose this course yourself.') + counted;
}

// ─── course home ────────────────────────────────────────────────────────
function CourseHome({ p, play, save, go, onCourses, onEvidence, onSummary, onResume }) {
  const nt = useNt();
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const c = COURSES[p.course];
  const info = COURSE_INFO[p.course];
  const nextId = nextLessonId(p);
  const next = nextId && lessonById(nextId);
  const doneToday = p.session?.stage === 'done';
  const inProgress = p.session && !doneToday ? lessonById(p.session.lessonId) : null;
  const tip = suggestion(p);
  const practice = practiceFor(p);
  const acc = courseAccuracy(p, p.course);
  const start = (id) => save(startSession(endSession(p), id, { warmup: !doneToday, play }));

  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>Learn</h1>
    <RecapLine p={p} />
    <section className="card learn-hero">
      <p className="learn-step">Course {p.course + 1} of {COURSES.length} · {c.title}</p>
      {inProgress ? <>
        <h2>Continue: {inProgress.title}</h2>
        <p>Your place is saved. Pick up where you stopped.</p>
        <div className="learn-actions">
          <button className="btn primary learn-main" onClick={onResume}><Play aria-hidden="true" /> Continue lesson</button>
        </div>
      </> : doneToday ? <>
        <h2>Today’s lesson is done</h2>
        <p>You finished <b>{lessonById(p.session.lessonId).title}</b>. {next ? 'Come back tomorrow for a warm-up and the next lesson, or keep going now.' : ''}</p>
        <div className="learn-actions">
          {next && <button className="btn primary learn-main" onClick={() => start(nextId)}>Continue learning: {next.title} <ArrowRight aria-hidden="true" /></button>}
          <button className="btn" onClick={onSummary}>See today’s summary</button>
        </div>
      </> : next ? <>
        <h2>Up next: {next.title}</h2>
        <p>{nt(LESSON_INFO[nextId].outcome)}</p>
        <p className="muted">About {LESSON_MINUTES} minutes: {willWarmUp(p, nextId) ? 'a warm-up review, a short lesson, then practice with new notes' : 'a short lesson, then practice with new notes'}{play && playTargets(nextId).length ? ', and a short check on your guitar.' : '.'}</p>
        <div className="learn-actions">
          <button className="btn primary learn-main" onClick={() => start(nextId)}><Play aria-hidden="true" /> Start today’s lesson</button>
        </div>
      </> : <>
        <h2>You finished {c.title}</h2>
        <p>{p.course < COURSES.length - 1 ? `Next comes ${COURSES[p.course + 1].title}: ${COURSES[p.course + 1].goal.toLowerCase()}` : 'That was the last course. Review any lesson, or practise in more keys.'}</p>
        <div className="learn-actions">
          {p.course < COURSES.length - 1 && <button className="btn primary learn-main" onClick={() => save(chooseCourse(p, p.course + 1))}>Start {COURSES[p.course + 1].title} <ArrowRight aria-hidden="true" /></button>}
        </div>
      </>}
    </section>

    {tip && <section className="card learn-tip" aria-labelledby="tip-title">
      <h2 id="tip-title" className="h-inline">{tip.kind === 'ahead' ? 'You’re ready for more' : 'A short review could help'}</h2>
      <p>{tip.kind === 'ahead'
        ? `You answered ${Math.round(acc.rate * 100)}% of ${c.title} questions right first time. You could move on to ${COURSES[tip.course].title}.`
        : `About half of the ${c.title} questions were missed. These lessons build on ${COURSES[tip.course].title}, so reviewing it first may make them easier.`}</p>
      <div className="learn-actions">
        <button className="btn primary" onClick={() => save(chooseCourse(p, tip.course))}>{tip.kind === 'ahead' ? `Move on to ${COURSES[tip.course].title}` : `Review ${COURSES[tip.course].title}`}</button>
        <button className="btn" onClick={() => save(dismissSuggestion(p, tip.key))}>Stay on {c.title}</button>
      </div>
    </section>}

    <section className="card">
      <h2 className="h-inline">{c.title}</h2>
      {/* The course text folds away, so the lessons come first on a small screen. */}
      <details className="course-about">
        <summary>About this course</summary>
        <p>{nt(c.intro)}</p>
        <h3 className="learn-sub">You’ll be able to</h3>
        <ul className="learn-list">{info.outcomes.map((o) => <li key={o}>{nt(o)}</li>)}</ul>
      </details>
      <h3 className="learn-sub">Lessons</h3>
      <ol className="lesson-rows">
        {c.lessons.map((l, i) => {
          const done = p.finished.includes(l.id);
          const current = l.id === nextId;
          return <li key={l.id} className={done ? 'done' : current ? 'current' : 'later'} aria-current={current ? 'step' : undefined}>
            {done ? <Check className="row-icon" aria-hidden="true" /> : current ? <CircleDot className="row-icon" aria-hidden="true" /> : <Circle className="row-icon" aria-hidden="true" />}
            <div>
              <span className="row-state">{done ? 'Done' : current ? 'Up next' : 'Later'}</span>
              <b>{i + 1}. {l.title}</b>
              <small>{nt(LESSON_INFO[l.id].outcome)}</small>
            </div>
            {done && !inProgress && <button className="btn" onClick={() => start(l.id)} aria-label={`Review ${l.title}`}>Review</button>}
          </li>;
        })}
      </ol>
    </section>

    <section className="card learn-links">
      <h2 className="h-inline">Practise and read more</h2>
      {practice && <p><button className="btn" onClick={go.practice}><Dumbbell aria-hidden="true" /> Practise {practice.name}</button></p>}
      {info.chapters.map((ch) => <p key={ch}><button className="btn ghost" onClick={() => go.chapter(ch)}><BookOpen aria-hidden="true" /> Read: {CHAPTERS[ch]}</button></p>)}
    </section>

    <section className="card">
      <h2 className="h-inline">Your starting point</h2>
      <p className="muted">{startingPointLine(p)}
        {acc.total ? ` In this course you’ve answered ${acc.right} of ${acc.total} questions right first time.` : ''}</p>
      <div className="learn-actions">
        {p.placement.done && !isBeginner(p) && <button className="btn" onClick={onEvidence}>See what your answers showed</button>}
        <button className="btn" onClick={onCourses}>Choose another course</button>
        <button className="btn ghost" onClick={() => save(restartPlacement(p))}><RotateCcw aria-hidden="true" /> Retake the check</button>
      </div>
    </section>
  </div>;
}

// "Yesterday: … Today: …" under the title: picking up where you left off.
// Warm, never counting missed days. No line on the first day.
function weekdayOf(day) {
  return new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'long' });
}
function RecapLine({ p }) {
  const r = recap(p);
  if (!r) return null;
  const title = (id) => lessonById(id).title;
  // After "Try 3 more" both rounds show: "2 of 4, then 2 of 3 right".
  const score = (h) => (!h.total ? '' : h.first ? `, ${h.first.right} of ${h.first.total}, then ${h.right} of ${h.total} right` : `, ${h.right} of ${h.total} right`);
  const when = !r.prev ? '' : r.ago === 1 ? 'Yesterday' : r.ago < 7 ? `Last time (${weekdayOf(r.prev.day)})` : 'Last time';
  // The hero card already says "Today's lesson is done": no Today part then.
  const heroSaysDone = p.session?.stage === 'done' && r.done;
  if (heroSaysDone && !r.prev) return null;
  return <p className="recap-line">
    {r.prev && (!r.done || heroSaysDone) && <><b>{when}:</b> {title(r.prev.lessonId)}{score(r.prev)}. </>}
    {heroSaysDone ? null : r.done
      ? <><b>Today:</b> {title(r.done.lessonId)}, done{score(r.done)}.{r.next ? <> <b>Next:</b> {title(r.next)}.</> : null}</>
      : r.next ? <><b>Today:</b> {title(r.next)}, about {LESSON_MINUTES} minutes.</> : null}
  </p>;
}

// ─── session: warm-up, lesson steps, practice ──────────────────────────
const STAGES = [['warmup', 'Warm-up'], ['learn', 'Lesson'], ['practice', 'Practice'], ['play', 'Play']];
const micSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
// Labels for the play step: the lesson's own labels for its example notes,
// plain note names for chord roots.
function playLabels(lesson, targets) {
  const own = noteLabels(lesson);
  return targets.map((m, i) => (lesson.notes?.[i] === m ? own[i] : FLAT_NAMES[m % 12]));
}
function Session({ p, save, onLibrary, onPause }) {
  const nt = useNt();
  const s = p.session;
  const lesson = lessonById(s.lessonId);
  const course = COURSES[lesson.course];
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0); }, [s.stage]);
  const order = ['warmup', 'learn', 'practice', 'play', 'done'];
  const real = sessionStages(s);
  const stages = STAGES.filter(([id]) => real.includes(id));
  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>{lesson.title}</h1>
    <p className="learn-step">{course.title} · lesson {lesson.lesson + 1} of {course.lessons.length}{s.repeat ? ' · review' : ''}</p>
    <ol className="session-steps" aria-label="Today’s lesson">
      {stages.map(([id, label], i) => {
        const done = order.indexOf(s.stage) > order.indexOf(id);
        return <li key={id} className={`${s.stage === id ? 'current' : ''} ${done ? 'done' : ''}`} aria-current={s.stage === id ? 'step' : undefined}>
          {done ? <Check aria-hidden="true" /> : <span className="step-n">{i + 1}</span>} {label}{done ? <span className="visually-hidden"> (done)</span> : ''}
        </li>;
      })}
    </ol>
    {s.stage === 'learn' ? <LessonSteps p={p} save={save} onLibrary={onLibrary} />
      : s.stage === 'play' ? <PlayStep key={s.lessonId} targets={s.play} labels={playLabels(lesson, s.play).map(nt)} onDone={(r) => save(finishPlay(p, r))} />
        : <QuestionCard p={p} save={save} />}
    {/* The play step has its own Skip; a second exit there would mean almost the same. */}
    {s.stage !== 'play' && <button className="btn ghost learn-pause" onClick={onPause}>Stop for now · your place is saved</button>}
  </div>;
}

function LessonSteps({ p, save, onLibrary }) {
  const nt = useNt();
  const s = p.session;
  const lesson = lessonById(s.lessonId);
  const info = LESSON_INFO[lesson.id];
  const steps = lessonSteps(lesson.teach);
  const total = steps.length + 1; // + worked example
  const step = Math.min(s.step, total - 1);
  const last = step === total - 1;
  const next = () => (last ? save(startPractice(p)) : save(learnStep(p, step + 1)));
  const back = () => step > 0 && save(learnStep(p, step - 1));
  useHotkeys({ ArrowRight: next, PageDown: next, ArrowLeft: back, PageUp: back });
  const chapter = LESSON_CHAPTER[lesson.id];
  return <section className="card learn-card" aria-labelledby="step-title">
    <p className="learn-step" id="step-title">Step {step + 1} of {total}{last ? ' · worked example' : ''}</p>
    <div className="learn-dots" aria-hidden="true">{Array.from({ length: total }, (_, i) => <span key={i} className={i < step ? 'done' : i === step ? 'now' : ''} />)}</div>
    {step === 0 && info.terms.length > 0 && <div className="terms">
      <p className="terms-title" id="terms-title">New words</p>
      <dl aria-labelledby="terms-title">{info.terms.map(([t, d]) => <div key={t}><dt>{nt(t)}</dt><dd>{nt(d)}</dd></div>)}</dl>
    </div>}
    <div aria-live="polite">
      {!last ? <p className="learn-text">{nt(steps[step])}</p> : <>
        <p className="learn-text">{nt(lesson.example)}</p>
        {lesson.notes && <NoteStrip notes={lesson.notes} labels={noteLabels(lesson).map(nt)} chord={!!lesson.chord} />}
        <p className="muted">Next you’ll practise with different notes and keys, so you can use the idea anywhere.</p>
      </>}
    </div>
    {last && chapter !== undefined && <p><button className="btn ghost" onClick={() => onLibrary(chapter)}><BookOpen aria-hidden="true" /> Read more: {CHAPTERS[chapter]}</button></p>}
    <div className="learn-nav">
      {step > 0 && <button className="btn" onClick={back}><ArrowLeft aria-hidden="true" /> Back</button>}
      <button className="btn primary learn-main" onClick={next}>{last ? 'Start practice' : 'Next'} <ArrowRight aria-hidden="true" /></button>
    </div>
  </section>;
}

// Individual note buttons; "Play all" lights each note as it sounds.
function NoteStrip({ notes, labels, chord }) {
  const [active, setActive] = useState(-1);
  const [failed, setFailed] = useState(false);
  const timers = useRef([]);
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => clear(), []);
  const one = async (i) => { clear(); stopAll(); setActive(i); const ok = await playChord([notes[i]], 1.2); setFailed(!ok); timers.current.push(setTimeout(() => setActive(-1), 700)); };
  const all = () => {
    clear(); stopAll();
    notes.forEach((_, i) => timers.current.push(setTimeout(() => { setActive(i); playChord([notes[i]], 0.9).then((ok) => setFailed(!ok)); }, i * 550)));
    timers.current.push(setTimeout(() => setActive(-1), notes.length * 550 + 300));
  };
  const together = async () => { clear(); stopAll(); setActive(-2); const ok = await playChord(notes, 2); setFailed(!ok); timers.current.push(setTimeout(() => setActive(-1), 1500)); };
  return <div className="note-strip">
    <div className="note-buttons" role="group" aria-label="Notes in this example">
      {notes.map((m, i) => <button key={i} className={`note-btn ${active === i || active === -2 ? 'on' : ''}`} onClick={() => one(i)} aria-label={`Play ${labels[i]}`}>{labels[i]}</button>)}
    </div>
    <div className="learn-actions">
      <button className="btn" onClick={all}><Volume2 aria-hidden="true" /> Play one by one</button>
      {chord && <button className="btn" onClick={together}><Volume2 aria-hidden="true" /> Play together</button>}
    </div>
    {failed && <p className="muted" role="status">Sound is unavailable right now. The note names above still show the example.</p>}
  </div>;
}

function QuestionCard({ p, save }) {
  const nt = useNt();
  const s = p.session;
  const q = currentQuestion(s);
  const answered = s.picked !== null;
  const right = answered && s.picked === q.answer;
  const worked = answered && needsWorkedExample(q, s.picked);
  // The profile reloads after each answer, so the question is compared by content.
  const promptRef = useFocusOnChange(`${s.stage}|${q.prompt}|${q.retry ? 'r' : ''}|${s.warmup.length}|${s.practice.length}`);
  const list = s.stage === 'warmup' ? s.warmup : s.practice;
  const more = list.length - 1; // questions after this one
  const label = q.retry ? 'A similar question to one you missed'
    : s.stage === 'warmup' ? `Warm-up · review of ${lessonById(q.lesson).title}`
      : `Practice · ${list.filter((x) => !x.retry).length} new question${list.filter((x) => !x.retry).length === 1 ? '' : 's'} left`;
  return <section className="card learn-card quiz-card" aria-labelledby="q-prompt">
    <p className="learn-step">{label}</p>
    <h2 className="learn-question" id="q-prompt" ref={promptRef}>{nt(q.prompt)}</h2>
    <Options key={q.prompt + (q.retry ? 'r' : '')} options={q.choices.map((c, i) => ({ label: nt(c), correct: i === q.answer }))}
      picked={answered ? s.picked : null} onPick={(i) => { if (answered) return; save(pickAnswer(p, i)); recordLessonAnswer(); }} onNext={() => save(continueSession(p))} layout="wide" />
    {answered && (worked ? <div className="explain bad worked" role="status">
      <p className="feedback-title">Let’s work this one through.</p>
      <p>You chose <b>{nt(q.choices[s.picked])}</b>. The answer is <b>{nt(q.choices[q.answer])}</b>.</p>
      <h3 className="learn-sub">Worked example</h3>
      <p>{nt(q.prompt)}</p>
      <p>{nt(q.explanation)}</p>
      <p className="muted">No more tries on this one today. It comes back in a later warm-up, and Progress lists it under To review.</p>
      <NextButton onClick={() => save(continueSession(p))}>Continue</NextButton>
    </div> : <div className={`explain ${right ? 'good' : 'bad'}`} role="status">
      <p className="feedback-title">{right ? <><Check aria-hidden="true" /> Correct.</> : 'Not quite.'}</p>
      {!right && <p>You chose <b>{nt(q.choices[s.picked])}</b>. The correct answer is <b>{nt(q.choices[q.answer])}</b>.</p>}
      <p>{nt(q.explanation)}</p>
      {!right && <p className="muted">{more > 0 ? 'We’ll come back to a similar question after one more.' : 'Next, a similar question with different notes.'}</p>}
      {right && q.retry && <p className="muted">That clears up the earlier mistake.</p>}
      <NextButton onClick={() => save(continueSession(p))}>Continue</NextButton>
    </div>)}
  </section>;
}

// ─── completion ──────────────────────────────────────────────────────────
function Completion({ p, onFinish, onMore, onContinue, onNextCourse }) {
  const nt = useNt();
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0); }, []);
  const s = p.session;
  const lesson = lessonById(s.lessonId);
  const r = s.results;
  const nextId = nextLessonId(p, lesson.course);
  const next = nextId && lessonById(nextId);
  const courseFinished = !nextId;
  const nextCourse = courseFinished && lesson.course < COURSES.length - 1 ? lesson.course + 1 : null;
  const mastered = lessonMastered(s);
  const score = lessonScore(s);
  const reviewSoon = Object.entries(p.mistakes).filter(([, n]) => n > 0).map(([id]) => lessonById(id).title);
  return <div className="theory-path learn">
    <h1 ref={heading} tabIndex={-1}>Lesson complete</h1>
    <section className="card learn-hero completion">
      <p className="learn-step"><Check aria-hidden="true" /> {lesson.title}</p>
      <h2>{mastered ? 'You can now' : 'You’ve practised how to'} {nt(LESSON_INFO[lesson.id].outcome.replace(/^./, (c) => c.toLowerCase()))}</h2>
      {r.played && <p>On your guitar: {r.played.hit} of {r.played.total} notes.</p>}
      <p>You answered {r.total} question{r.total === 1 ? '' : 's'}, {r.right} right first time.
        {r.first ? ` In the practice on this lesson: ${r.first.right} of ${r.first.total}, then ${score.right} of ${score.total} in the extra round.`
          : !mastered && score.total !== r.total ? ` In the practice on this lesson, ${score.right} of ${score.total} were right first time.` : ''}
        {!mastered && ' A few more questions help it stick.'}</p>
      {/* The next action sits right under the result, above the fold on a phone.
          A lesson not yet mastered leads with another short round. */}
      <div className="learn-actions">
        {!mastered && <button className="btn primary learn-main" onClick={onMore}><RotateCcw aria-hidden="true" /> Try {MORE_PRACTICE} more</button>}
        <button className={`btn${mastered ? ' primary learn-main' : ''}`} onClick={onFinish}>Finish for today</button>
        {next && <button className="btn" onClick={() => onContinue(nextId)}>Continue learning <ArrowRight aria-hidden="true" /></button>}
        {nextCourse !== null && <button className="btn" onClick={() => onNextCourse(nextCourse)}>Start {COURSES[nextCourse].title} <ArrowRight aria-hidden="true" /></button>}
      </div>
      {r.fixed.length > 0 && <><h3 className="learn-sub">Mistakes you corrected</h3>
        <ul className="learn-list">{r.fixed.map((x) => <li key={x}>{x}</li>)}</ul></>}
      {r.open.length > 0 && <><h3 className="learn-sub">Still to practise</h3>
        <ul className="learn-list">{r.open.map((x) => <li key={x}>{x}</li>)}</ul></>}
      <h3 className="learn-sub">What comes next</h3>
      <p>{next ? <>Next lesson: <b>{next.title}</b>. </> : courseFinished ? <>You finished <b>{COURSES[lesson.course].title}</b>. </> : null}
        {reviewSoon.length ? `Your next warm-up reviews ${reviewSoon.slice(0, 2).join(' and ')}.` : 'Your next warm-up reviews lessons you’ve finished.'}</p>
    </section>
  </div>;
}
