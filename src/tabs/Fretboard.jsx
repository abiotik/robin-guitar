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

const TUNING = [40, 45, 50, 55, 59, 64]; // low E → high E
const STRING_NAMES = ['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'];
const PC_OPTIONS = [
  { pc: 0, sharp: 'C' }, { pc: 1, sharp: 'C#', flat: 'Db' }, { pc: 2, sharp: 'D' }, { pc: 3, sharp: 'D#', flat: 'Eb' },
  { pc: 4, sharp: 'E' }, { pc: 5, sharp: 'F' }, { pc: 6, sharp: 'F#', flat: 'Gb' }, { pc: 7, sharp: 'G' },
  { pc: 8, sharp: 'G#', flat: 'Ab' }, { pc: 9, sharp: 'A' }, { pc: 10, sharp: 'A#', flat: 'Bb' }, { pc: 11, sharp: 'B' },
];
const RANGES = [[0, 5, 'Frets 0–5'], [0, 12, 'Frets 0–12'], [5, 12, 'Frets 5–12'], [0, 15, 'Frets 0–15']];

function pickPosition(strings, lo, hi) {
  const s = rnd(strings);
  const fret = lo + Math.floor(Math.random() * (hi - lo + 1));
  return { s, fret, midi: TUNING[s] + fret };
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

export default function FretboardTab() {
  const solfege = useContext(SolfegeContext);
  const [mode, setMode] = useState('name');
  const [strings, setStrings] = useState([0, 1, 2, 3, 4, 5]);
  const [range, setRange] = useState(1);
  const [lo, hi] = RANGES[range];
  const optLabel = (o) => (o.flat ? `${dn(o.sharp, solfege)} / ${dn(o.flat, solfege)}` : dn(o.sharp, solfege));

  const gen = () => {
    const { s, fret, midi } = pickPosition(strings, lo, hi);
    const pc = midi % 12;
    const target = PC_OPTIONS[pc];
    return {
      prompt: <>What note is on string <span className="amber">{STRING_NAMES[s]}</span>, fret <span className="amber">{fret}</span>?</>,
      options: PC_OPTIONS.map((o) => ({ key: String(o.pc), label: optLabel(o) })),
      correct: String(pc),
      midi, s, fret,
      explain: <><b>{optLabel(target)}</b>. The open string is {dn(['E', 'A', 'D', 'G', 'B', 'E'][s], solfege)}; count {fret} fret{fret === 1 ? '' : 's'} up.{fret >= 12 && <> Fret 12 repeats the open note one octave higher.</>}</>,
      play: () => playMelodic([midi], 0.4, 0.9),
    };
  };
  const quiz = useQuiz('fretboard', gen, [solfege, strings.join(), range]);

  const toggleString = (s) => setStrings((cur) => (cur.includes(s) ? (cur.length > 1 ? cur.filter((x) => x !== s) : cur) : [...cur, s].sort()));

  return (
    <div>
      <h1>Fretboard notes</h1>
      <p className="sub">Learn every note on the neck. Name the marked note, or find a named note yourself.</p>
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
          {RANGES.map((r, i) => <option key={r[2]} value={i}>{r[2]}</option>)}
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
        <FindTheNote key={`${strings.join()}-${range}`} strings={strings} lo={lo} hi={hi} solfege={solfege} optLabel={optLabel} />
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
function FindTheNote({ strings, lo, hi, solfege, optLabel }) {
  const make = () => {
    const s = rnd(strings);
    const pc = Math.floor(Math.random() * 12);
    const frets = [];
    for (let f = lo; f <= hi; f++) if ((TUNING[s] + f) % 12 === pc) frets.push(f);
    if (!frets.length) return make();
    return { s, pc, frets };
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
          <b>{correct ? 'Correct.' : 'Not quite.'}</b> {optLabel(PC_OPTIONS[q.pc])} on string {STRING_NAMES[q.s]} is at fret {q.frets.join(' and ')}.
        </div>
      )}
      <div className="quiz-foot">
        {picked && <NextButton onClick={next}>Next</NextButton>}
        <div className="statline">
          <span className="chip violet">streak {stats.streak}</span>
          <span className="chip amber">best {stats.best}</span>
          {stats.total > 0 && <span className="chip">{Math.round((100 * stats.correct) / stats.total)}% · {stats.total} answered</span>}
        </div>
      </div>
    </div>
  );
}
