import React, { useContext, useEffect, useRef, useState } from 'react';
import { SolfegeContext } from '../App.jsx';
import { useQuiz, QuizCard } from '../QuizShell.jsx';
import { dn, rnd } from '../theory.js';
import { playMelodic } from '../audio.js';
import { recordResult, loadStats } from '../stats.js';
import FretDiagram from '../components/FretDiagram.jsx';
import PitchCoach from '../components/PitchCoach.jsx';
import { NextButton } from '../components/Options.jsx';
import { useHotkeys } from '../hooks.js';
import { ArrowLeft } from 'lucide-react';
import { FretHome, FretLesson, FretPractice } from '../components/FretLearn.jsx';

const TUNING = [40, 45, 50, 55, 59, 64]; // low E → high E
const STRING_NAMES = ['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'];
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
const FRETS_0_12 = 2;
// Train remembers its strings and range. New learners start on every
// string, frets 0–12; the Learn lessons cover one string at a time.
const PLAN_KEY = 'gl-fret-plan';
function loadPlan() {
  try {
    const p = JSON.parse(localStorage.getItem(PLAN_KEY));
    if (p && Array.isArray(p.strings) && p.strings.length && p.strings.every((x) => Number.isInteger(x) && x >= 0 && x < 6) && RANGES[p.range]) return p;
  } catch { /* first visit */ }
  return { strings: [0, 1, 2, 3, 4, 5], range: FRETS_0_12 };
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
  if (near === fret) return <>Fret {fret} {fret === 0 ? 'is the open string' : 'is a dot landmark'}: <b>{noteAt(fret)}</b>.</>;
  const n = Math.abs(fret - near);
  return <>Count from the {near === 0 ? 'open string' : `dot at fret ${near}`} ({noteAt(near)}): {n} fret{n === 1 ? '' : 's'} {fret > near ? 'up' : 'down'} is <b>{noteAt(fret)}</b>.</>;
}

// On phones the neck keeps a readable, tappable size and scrolls sideways,
// centred on the fret that matters (the marked note, or the middle of the range).
function ScrollNeck({ focusFret, maxFret, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const x = (focusFret / (maxFret + 1)) * el.scrollWidth - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, x), behavior: 'smooth' });
  }, [focusFret, maxFret]);
  return <div className="neck-scroll" ref={ref}>{children}</div>;
}

// Sub-pages live in the hash: #/fretboard, #/fretboard/learn/2,
// #/fretboard/practice/2, #/fretboard/train. Back and Forward work.
const readSub = () => window.location.hash.replace(/^#\/?fretboard\/?/, '').split('?')[0];

export default function FretboardTab({ onNavigate }) {
  const [sub, setSub] = useState(readSub);
  useEffect(() => {
    const on = () => setSub(readSub());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = (path) => { window.location.hash = path ? `#/fretboard/${path}` : '#/fretboard'; };
  const m = sub.match(/^(learn|practice)\/([0-5])$/);
  if (m) return m[1] === 'learn' ? <FretLesson key={sub} s={Number(m[2])} go={go} /> : <FretPractice key={sub} s={Number(m[2])} go={go} />;
  if (sub === 'train') return <Train onNavigate={onNavigate} go={go} />;
  return <FretHome go={go} />;
}

// Train: name or find notes anywhere, on the strings and frets you choose.
function Train({ go }) {
  const solfege = useContext(SolfegeContext);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const [mode, setMode] = useState('name');
  const [plan, setPlan] = useState(loadPlan);
  const { strings, range } = plan;
  const frets = RANGES[range].frets;
  const lo = Math.min(...frets), hi = Math.max(...frets);
  const changePlan = (patch) => setPlan((p) => { const next = { ...p, ...patch }; try { localStorage.setItem(PLAN_KEY, JSON.stringify(next)); } catch { /* storage full */ } return next; });
  const setRange = (r) => changePlan({ range: r });
  const optLabel = (o) => (o.flat ? `${dn(o.sharp, solfege)} / ${dn(o.flat, solfege)}` : dn(o.sharp, solfege));

  const gen = () => {
    const { s, fret, midi } = pickPosition(strings, frets);
    const pc = midi % 12;
    const target = PC_OPTIONS[pc];
    return {
      prompt: <>What note is on string <span className="amber">{STRING_NAMES[s]}</span>, fret <span className="amber">{fret}</span>?</>,
      options: PC_OPTIONS.map((o) => ({ key: String(o.pc), label: optLabel(o) })),
      correct: String(pc),
      midi, s, fret,
      explain: <><b>{optLabel(target)}</b>. {landmarkHint(s, fret, optLabel)}{fret >= 12 && <> Fret 12 repeats the open note one octave higher.</>}</>,
      play: () => playMelodic([midi], 0.4, 0.9),
    };
  };
  const quiz = useQuiz('fretboard', gen, [solfege, strings.join(), range], { resetAnswered: true });

  const toggleString = (s) => changePlan({ strings: strings.includes(s) ? (strings.length > 1 ? strings.filter((x) => x !== s) : strings) : [...strings, s].sort() });

  return (
    <div>
      <button className="btn ghost fl-back" onClick={() => go('')}><ArrowLeft aria-hidden="true" /> Fretboard</button>
      <h1 ref={heading} tabIndex={-1}>Train</h1>
      <p className="sub">Name or find notes anywhere on the neck. Choose the strings and frets.</p>
      <div className="toolbar">
        <div className="seg" aria-label="Mode">
          <button className={mode === 'name' ? 'active' : ''} onClick={() => setMode('name')}>Name the note</button>
          <button className={mode === 'find' ? 'active' : ''} onClick={() => setMode('find')}>Find the note</button>
        </div>
        <div className="seg" aria-label="Strings to practise">
          {[5, 4, 3, 2, 1, 0].map((s) => (
            <button key={s} className={strings.includes(s) ? 'active' : ''} aria-pressed={strings.includes(s)} onClick={() => toggleString(s)} title={`String ${STRING_NAMES[s]}`}>
              {['E', 'A', 'D', 'G', 'B', 'e'][s]}
            </button>
          ))}
        </div>
        <select value={range} onChange={(e) => setRange(Number(e.target.value))} aria-label="Fret range">
          {RANGES.map((r, i) => <option key={r.label} value={i}>{r.label}</option>)}
        </select>
      </div>

      {mode === 'name' ? (
        <QuizCard quiz={quiz} layout="notes">
          <ScrollNeck focusFret={quiz.q.fret} maxFret={Math.max(12, hi)}>
            <FretDiagram dots={[{ string: quiz.q.s, fret: quiz.q.fret, highlight: true, label: '?' }]} from={0} to={Math.max(12, hi)} fretWidth={48}
              label={`String ${STRING_NAMES[quiz.q.s]}, fret ${quiz.q.fret}`} />
          </ScrollNeck>
        </QuizCard>
      ) : (
        <FindTheNote key={`${strings.join()}-${range}`} strings={strings} frets={frets} lo={lo} hi={hi} solfege={solfege} optLabel={optLabel} />
      )}

      {mode === 'name' && (
        <section className="card">
          <PitchCoach targetMidi={quiz.q.midi} title="Play it on your guitar" />
        </section>
      )}
    </div>
  );
}

// Reverse drill: a note name is given; tap where it lives on one string.
function FindTheNote({ strings, frets: allowed, lo, hi, solfege, optLabel }) {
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
  const next = () => { setPicked(null); setQ(make()); };
  useHotkeys({ Enter: () => picked && next(), ' ': () => picked && next() });

  const choose = (s, fret) => {
    if (picked || s !== q.s) return;
    setPicked({ s, fret });
    setStats(recordResult('fretboard-find', q.frets.includes(fret)));
    playMelodic([TUNING[s] + fret], 0.4, 0.9);
  };
  const dots = picked
    ? [
      ...q.frets.map((f) => ({ string: q.s, fret: f, isRoot: true, label: dn(PC_OPTIONS[q.pc].sharp, solfege) })),
      ...(correct ? [] : [{ string: picked.s, fret: picked.fret, highlight: true, label: '✕' }]),
    ]
    : [];
  return (
    <div className="card quiz-card">
      <div className="quiz-prompt">Find <span className="amber">{optLabel(PC_OPTIONS[q.pc])}</span> on string <span className="amber">{STRING_NAMES[q.s]}</span> <span className="muted small-text">(frets {lo}–{hi})</span></div>
      <p className="muted small-text">Click or tap the fret on the highlighted string.</p>
      <div className="find-board" data-string={q.s}>
        <ScrollNeck focusFret={picked ? picked.fret : (lo + hi) / 2} maxFret={Math.max(12, hi)}>
          <FretDiagram dots={dots} from={0} to={Math.max(12, hi)} fretWidth={48} onFretClick={choose}
            stringLabels={['E', 'A', 'D', 'G', 'B', 'E'].map((l, i) => (i === q.s ? `▸${l}` : l))} />
        </ScrollNeck>
      </div>
      {picked && (
        <div className={`explain ${correct ? 'good' : 'bad'}`} role="status">
          <b>{correct ? 'Correct.' : 'Not quite.'}</b> {optLabel(PC_OPTIONS[q.pc])} on string {STRING_NAMES[q.s]} is at fret {q.frets.join(' and ')}. {landmarkHint(q.s, q.frets[0], optLabel)}
        </div>
      )}
      <div className="quiz-foot">
        {picked && <NextButton onClick={next}>Next</NextButton>}
        <div className="statline">
          <span className="chip accent">streak {stats.streak}</span>
          <span className="chip amber">best {stats.best}</span>
          {stats.total > 0 && <span className="chip">{Math.round((100 * stats.correct) / stats.total)}% · {stats.total} answered</span>}
        </div>
      </div>
    </div>
  );
}
