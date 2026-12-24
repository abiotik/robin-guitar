import React, { useContext, useEffect, useRef, useState } from 'react';
import { SolfegeContext } from '../App.jsx';
import { SettingsContext } from '../settings.js';
import { useQuiz, QuizCard } from '../QuizShell.jsx';
import { dn, rnd } from '../theory.js';
import { playMelodic } from '../audio.js';
import { cueCorrect } from '../feedback.js';
import { recordResult, loadStats } from '../stats.js';
import FretDiagram from '../components/FretDiagram.jsx';
import { NextButton } from '../components/Options.jsx';
import { useFocusOnChange, useHotkeys } from '../hooks.js';
import StatLine from '../components/StatLine.jsx';

const TUNING = [40, 45, 50, 55, 59, 64]; // low E → high E
const OPEN = ['E', 'A', 'D', 'G', 'B', 'E'];
// "6 · low E" … "1 · high E"; with solfège on, "6 · low Mi" … "1 · high Mi".
const stringName = (s, solfege = false) => `${6 - s} · ${s === 0 ? 'low ' : s === 5 ? 'high ' : ''}${dn(OPEN[s], solfege)}`;
const PC_OPTIONS = [
  { pc: 0, sharp: 'C' }, { pc: 1, sharp: 'C#', flat: 'Db' }, { pc: 2, sharp: 'D' }, { pc: 3, sharp: 'D#', flat: 'Eb' },
  { pc: 4, sharp: 'E' }, { pc: 5, sharp: 'F' }, { pc: 6, sharp: 'F#', flat: 'Gb' }, { pc: 7, sharp: 'G' },
  { pc: 8, sharp: 'G#', flat: 'Ab' }, { pc: 9, sharp: 'A' }, { pc: 10, sharp: 'A#', flat: 'Bb' }, { pc: 11, sharp: 'B' },
];
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// The open string and the dotted frets are landmarks: learn them first, then
// count from the nearest one.
const LANDMARKS = [0, 3, 5, 7, 9, 12];
const RANGES = [
  { label: 'Open + dot frets (3 5 7 9 12)', frets: LANDMARKS },
  { label: 'Frets 0–5', frets: span(0, 5) },
  { label: 'Frets 0–12', frets: span(0, 12) },
  { label: 'Frets 5–12', frets: span(5, 12) },
  { label: 'Frets 0–15', frets: span(0, 15) },
];
const DOTS = 0, FRETS_0_12 = 2;
// A learning order: landmarks on the two root strings, then every fret on
// them, then one string at a time.
const STEPS = [
  { strings: [0], range: DOTS, title: 'Low E string: the dots', tip: 'Learn the open string and the five dotted frets. These are your landmarks.' },
  { strings: [1], range: DOTS, title: 'A string: the dots', tip: 'Same idea on the A string. Low E and A hold the roots of most movable chord shapes.' },
  { strings: [0, 1], range: FRETS_0_12, title: 'Low E and A: every fret', tip: 'Fill the gaps by counting one or two frets from the nearest dot.' },
  { strings: [2], range: FRETS_0_12, title: 'D string', tip: 'Start with its dots, then count from them.' },
  { strings: [3], range: FRETS_0_12, title: 'G string', tip: 'Start with its dots, then count from them.' },
  { strings: [4], range: FRETS_0_12, title: 'B string', tip: 'Start with its dots, then count from them.' },
  { strings: [5], range: FRETS_0_12, title: 'High E string', tip: 'Same note names as the low E string, so you already know it.' },
  { strings: [0, 1, 2, 3, 4, 5], range: FRETS_0_12, title: 'All strings', tip: 'Mix everything. Aim for an answer within two seconds.' },
];
const PLAN_KEY = 'gl-fret-plan';
function loadPlan() {
  try {
    const p = JSON.parse(localStorage.getItem(PLAN_KEY));
    if (p && Array.isArray(p.strings) && p.strings.length && p.strings.every((x) => Number.isInteger(x) && x >= 0 && x < 6) && Number.isInteger(p.range) && RANGES[p.range]) return p;
  } catch { /* first visit */ }
  return { strings: STEPS[0].strings, range: STEPS[0].range };
}

function pickPosition(strings, frets) {
  const s = rnd(strings);
  const fret = rnd(frets);
  return { s, fret, midi: TUNING[s] + fret };
}

// Hint for any fret: name the nearest landmark and count from it.
function landmarkHint(s, fret, name) {
  const marks = [...LANDMARKS, 15];
  const near = marks.reduce((best, m) => (Math.abs(m - fret) < Math.abs(best - fret) ? m : best), 0);
  const noteAt = (f) => name(PC_OPTIONS[(TUNING[s] + f) % 12]);
  if (near === fret) return fret === 0 ? <>Fret 0 is the open string.</> : fret === 12 ? <>Fret 12 repeats the open note one octave higher.</> : <>Fret {fret} is a dot landmark, a good one to remember.</>;
  const n = Math.abs(fret - near);
  return <>Count from the {near === 0 ? 'open string' : `dot at fret ${near}`} ({noteAt(near)}): {n} fret{n === 1 ? '' : 's'} {fret > near ? 'up' : 'down'} is <b>{noteAt(fret)}</b>.</>;
}

// On phones the neck keeps a readable, tappable size and scrolls sideways,
// centred on the fret that matters (the marked note, or the middle of the range).
// On a phone the neck is wider than the screen. The edges fade where more
// frets are hidden, and a line under the neck says it scrolls.
// Left-handed necks are mirrored, so fret 0 sits at the right edge. The neck
// takes keyboard focus when it scrolls, so arrow keys can scroll it.
export function ScrollNeck({ focusFret, maxFret, label = 'Fretboard', children }) {
  const ref = useRef(null);
  const lefty = !!useContext(SettingsContext).settings?.leftHanded;
  const [edge, setEdge] = useState({ left: false, right: false });
  const measure = () => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 4, right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdge((e) => (e.left === left && e.right === right ? e : { left, right }));
  };
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (el.scrollWidth > el.clientWidth) {
      const at = (focusFret + 0.5) / (maxFret + 1);
      const x = (lefty ? 1 - at : at) * el.scrollWidth - el.clientWidth / 2;
      el.scrollTo({ left: Math.max(0, x), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [focusFret, maxFret, lefty]);
  const scrolls = edge.left || edge.right;
  return <>
    <div className={`neck-scroll${edge.left ? ' more-left' : ''}${edge.right ? ' more-right' : ''}`} ref={ref} onScroll={measure}
      tabIndex={scrolls ? 0 : undefined} role={scrolls ? 'region' : undefined} aria-label={scrolls ? `${label}, scrolls sideways` : undefined}>{children}</div>
    {(edge.left || edge.right) && <p className="neck-hint">Swipe the neck sideways to see frets 0–{maxFret}.</p>}
  </>;
}

export default function FretboardTab({ onNavigate }) {
  const solfege = useContext(SolfegeContext);
  const [mode, setMode] = useState('name');
  const [plan, setPlan] = useState(loadPlan);
  const { strings, range } = plan;
  const frets = RANGES[range].frets;
  const lo = Math.min(...frets), hi = Math.max(...frets);
  const changePlan = (patch) => setPlan((p) => { const next = { ...p, ...patch }; try { localStorage.setItem(PLAN_KEY, JSON.stringify(next)); } catch { /* storage full */ } return next; });
  const setRange = (r) => changePlan({ range: r });
  const optLabel = (o) => (o.flat ? `${dn(o.sharp, solfege)} / ${dn(o.flat, solfege)}` : dn(o.sharp, solfege));
  const stepIdx = STEPS.findIndex((st) => st.range === range && st.strings.join() === strings.join());

  const gen = () => {
    const { s, fret, midi } = pickPosition(strings, frets);
    const pc = midi % 12;
    const target = PC_OPTIONS[pc];
    return {
      prompt: <>What note is on string <span className="amber">{stringName(s, solfege)}</span>, fret <span className="amber">{fret}</span>?</>,
      options: PC_OPTIONS.map((o) => ({ key: String(o.pc), label: optLabel(o) })),
      correct: String(pc),
      midi, s, fret,
      explain: <>It’s <b>{optLabel(target)}</b>. {landmarkHint(s, fret, optLabel)}{fret > 12 && <> Fret 12 repeats the open note one octave higher.</>}</>,
      play: () => playMelodic([midi], 0.4, 0.9),
    };
  };
  const quiz = useQuiz('fretboard', gen, [solfege, strings.join(), range], { resetAnswered: true });

  const toggleString = (s) => changePlan({ strings: strings.includes(s) ? (strings.length > 1 ? strings.filter((x) => x !== s) : strings) : [...strings, s].sort() });

  return (
    <div>
      <h1>Fretboard notes</h1>
      <p className="sub quiz-intro">Learn the neck one string at a time, starting from the dotted frets.</p>
      <div className="fret-top">
        <StepBar stepIdx={stepIdx} onStep={(st) => changePlan({ strings: st.strings, range: st.range })} />
        <div className="seg fret-mode" aria-label="Mode">
          <button className={mode === 'name' ? 'active' : ''} aria-pressed={mode === 'name'} onClick={() => setMode('name')}>Name the note</button>
          <button className={mode === 'find' ? 'active' : ''} aria-pressed={mode === 'find'} onClick={() => setMode('find')}>Find the note</button>
        </div>
      </div>

      {mode === 'name' ? (
        <div className={solfege ? 'fretboard-name solfege' : 'fretboard-name'}><QuizCard quiz={quiz} layout="notes">
          <ScrollNeck focusFret={quiz.q.fret} maxFret={Math.max(12, hi)}>
            <FretDiagram dots={[quiz.answered
              ? { string: quiz.q.s, fret: quiz.q.fret, mark: 'right', label: optLabel(PC_OPTIONS[quiz.q.midi % 12]).split(' / ')[0] }
              : { string: quiz.q.s, fret: quiz.q.fret, mark: 'ask', label: '?' }]} from={0} to={Math.max(12, hi)} fretWidth={48}
              label={`String ${stringName(quiz.q.s, solfege)}, fret ${quiz.q.fret}`} />
          </ScrollNeck>
        </QuizCard></div>
      ) : (
        <FindTheNote key={`${strings.join()}-${range}`} strings={strings} frets={frets} lo={lo} hi={hi} solfege={solfege} optLabel={optLabel} />
      )}

      <LearningPlan stepIdx={stepIdx} strings={strings} optLabel={optLabel} onStep={(st) => changePlan({ strings: st.strings, range: st.range })} onNavigate={onNavigate}>
        <div className="toolbar">
          <div className="seg" aria-label="Strings to practise">
            {[0, 1, 2, 3, 4, 5].map((s) => (
              <button key={s} className={strings.includes(s) ? 'active' : ''} aria-pressed={strings.includes(s)} onClick={() => toggleString(s)} aria-label={`String ${stringName(s, solfege)}`}>
                {s === 5 && !solfege ? 'e' : dn(OPEN[s], solfege)}
              </button>
            ))}
          </div>
          <select value={range} onChange={(e) => setRange(Number(e.target.value))} aria-label="Fret range">
            {RANGES.map((r, i) => <option key={r.label} value={i}>{r.label}</option>)}
          </select>
        </div>
      </LearningPlan>
    </div>
  );
}

// The plan card: where you are in the string-by-string order, your
// landmarks on that string, and ways to remember the neck.
// One line above the drill: where you are in the string-by-string plan.
function StepBar({ stepIdx, onStep }) {
  return (
    <div className="fret-step-bar">
      <p><span className="muted">{stepIdx >= 0 ? `Step ${stepIdx + 1} of ${STEPS.length}` : 'Custom practice'}</span> <b>{stepIdx >= 0 ? STEPS[stepIdx].title : 'Your own strings and frets'}</b></p>
      <div className="row">
        {stepIdx > 0 && <button className="btn" onClick={() => onStep(STEPS[stepIdx - 1])}>Previous step</button>}
        {stepIdx < STEPS.length - 1 && <button className="btn" onClick={() => onStep(STEPS[stepIdx + 1] || STEPS[0])}>{stepIdx < 0 ? 'Back to the plan' : 'Next step'}</button>}
      </div>
    </div>
  );
}

function LearningPlan({ stepIdx, strings, optLabel, onStep, onNavigate, children }) {
  const solfege = useContext(SolfegeContext);
  const one = strings.length === 1 ? strings[0] : null;
  return (
    <section className="card fret-plan">
      <h2>Learn the neck string by string</h2>
      {stepIdx >= 0 && <p className="muted">{STEPS[stepIdx].tip}</p>}
      {children}
      {one !== null && <p className="small-text"><b>Landmarks on the {stringName(one, solfege).split(' · ')[1]} string:</b> {LANDMARKS.map((f) => `${f === 0 ? 'open' : f} ${optLabel(PC_OPTIONS[(TUNING[one] + f) % 12])}`).join(' · ')}</p>}
      <details className="fret-tips">
        <summary>All steps{one !== null ? ' and the landmark diagram' : ''}</summary>
        <ol className="fret-steps">
          {STEPS.map((st, i) => (
            <li key={st.title}>
              <button className={'btn' + (i === stepIdx ? ' toggle on' : '')} aria-pressed={i === stepIdx} onClick={() => onStep(st)}>{i + 1}. {st.title}</button>
            </li>
          ))}
        </ol>
        {one !== null && (
          <ScrollNeck focusFret={6} maxFret={12}>
            <FretDiagram dots={LANDMARKS.map((f) => ({ string: one, fret: f, isRoot: true, label: optLabel(PC_OPTIONS[(TUNING[one] + f) % 12]).split(' / ')[0] }))} from={0} to={12} fretWidth={48}
              label={`Landmark notes on string ${stringName(one, solfege)}`} />
          </ScrollNeck>
        )}
      </details>
      <details className="fret-tips">
        <summary>How to remember the neck</summary>
        <ul>
          <li><b>Dots first.</b> Learn the open string and frets 3, 5, 7, 9 and 12 on the low E and A strings. Every other fret is only one or two frets from one of them.</li>
          <li><b>Fret 12 is the open string again</b>, one octave higher. Everything above fret 12 repeats the pattern.</li>
          <li><b>E–F and B–C are one fret apart.</b> Every other pair of neighbouring letters has a sharp or flat between them.</li>
          <li><b>Both E strings match.</b> Once you know the low E string, you know the high E string.</li>
          <li><b>Fret 5 gives the next open string</b>: low E fret 5 is A, A fret 5 is D, D fret 5 is G, B fret 5 is E. The G string is the exception: its fret 4 is B.</li>
          <li><b>Octave shape.</b> From a note on the low E or A string, the same note sits two strings higher and two frets higher. Use it to check yourself.</li>
          <li><b>Then build chords on those roots.</b> Find G at fret 3 of the low E string and play an E-shape barre there: G major. Find C at fret 3 of the A string and play an A-shape barre: C major. Change the shape for minor or seventh chords and you can play any chord anywhere.{onNavigate && <> <button className="btn ghost" onClick={() => onNavigate('boxes')}>See movable chord shapes</button></>}</li>
        </ul>
      </details>
    </section>
  );
}

// Reverse drill: a note name is given; tap where it lives on one string.
function FindTheNote({ strings, frets: allowed, lo, hi, solfege, optLabel }) {
  const lefty = !!useContext(SettingsContext).settings?.leftHanded;
  const make = () => {
    for (;;) {
      const s = rnd(strings);
      const pc = Math.floor(Math.random() * 12);
      const frets = allowed.filter((f) => (TUNING[s] + f) % 12 === pc);
      if (frets.length) return { s, pc, frets };
    }
  };
  const [q, setQ] = useState(make);
  const [picked, setPicked] = useState(null); // {fret, s}
  const [stats, setStats] = useState(() => loadStats()['fretboard-find'] || { correct: 0, total: 0, streak: 0, best: 0 });
  const correct = picked && picked.s === q.s && q.frets.includes(picked.fret);
  const promptRef = useFocusOnChange(q);
  const next = () => { setPicked(null); setQ(make()); };
  useHotkeys({ Enter: () => picked && next(), ' ': () => picked && next() });

  const choose = (s, fret) => {
    if (picked || s !== q.s || fret < lo || fret > hi) return;
    setPicked({ s, fret });
    setStats(recordResult('fretboard-find', q.frets.includes(fret)));
    playMelodic([TUNING[s] + fret], 0.4, 0.9);
    if (q.frets.includes(fret)) setTimeout(cueCorrect, 450); // after the note itself
  };
  const dots = picked
    ? [
      ...q.frets.map((f) => ({ string: q.s, fret: f, mark: 'right', label: dn(PC_OPTIONS[q.pc].sharp, solfege) })),
      ...(correct ? [] : [{ string: picked.s, fret: picked.fret, mark: 'wrong', label: '✕' }]),
    ]
    : [];
  return (
    <div className="card quiz-card">
      <div className="quiz-prompt" ref={promptRef}>Find <span className="amber">{optLabel(PC_OPTIONS[q.pc])}</span> on string <span className="amber">{stringName(q.s, solfege)}</span></div>
      <p className="muted small-text">Tap the fret on the highlighted string, between frets {lo} and {hi}, or choose its number below.</p>
      <div className="find-board" data-string={q.s}>
        <ScrollNeck focusFret={picked ? picked.fret : (lo + hi) / 2} maxFret={Math.max(12, hi)} label={`Neck, string ${stringName(q.s, solfege)}`}>
          <FretDiagram dots={dots} from={0} to={Math.max(12, hi)} fretWidth={48} onFretClick={choose} hitString={q.s}
          />
        </ScrollNeck>
      </div>
      {/* The same answer without pointing at the drawing: one button per fret,
          in the neck's order (mirrored for left-handed players). */}
      <div className="fret-buttons" role="group" aria-label={`Frets on string ${stringName(q.s, solfege)}`}>
        {(lefty ? span(lo, hi).reverse() : span(lo, hi)).map((f) => {
          const state = !picked ? '' : q.frets.includes(f) ? 'correct' : picked.fret === f ? 'wrong' : 'dim';
          return <button key={f} className={`option fret-btn ${state}`} disabled={!!picked} onClick={() => choose(q.s, f)}>
            {f}<span className="visually-hidden">{f === 0 ? ', open string' : ''}{state === 'correct' ? ', correct' : state === 'wrong' ? ', your answer' : ''}</span>
          </button>;
        })}
      </div>
      {picked && (
        <div className={`explain ${correct ? 'good' : 'bad'}`} role="status">
          <b>{correct ? 'Correct.' : 'Not quite.'}</b> {optLabel(PC_OPTIONS[q.pc])} on string {stringName(q.s, solfege)} is at fret {q.frets.join(' and ')}. {landmarkHint(q.s, q.frets[0], optLabel)}
        </div>
      )}
      <div className="quiz-foot">
        {picked && <NextButton onClick={next}>Next</NextButton>}
        <StatLine stats={stats} />
      </div>
    </div>
  );
}
