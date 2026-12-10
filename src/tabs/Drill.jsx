import React, { useState, useContext } from 'react';
import { SolfegeContext } from '../App.jsx';
import { useQuiz, QuizCard } from '../QuizShell.jsx';
import {
  DRILL_ROOTS, ALL_CHORDS, majorScale, noteForDegree, chordNotes,
  dn, dchord, ddeg, DEGREE_WORDS, rnd, shuffle, alterNote, chordMidis, noteMidi,
} from '../theory.js';
import { playChord, playMelodic } from '../audio.js';
import LevelScope from '../components/LevelScope.jsx';
import { SIMPLE_ROOTS, choiceCount, doubleAccidental, lessonsDone, loadScope, saveScope, spellSet } from '../level.js';

// lv: null for every key and chord with four choices, or { choices, chords }
// for the learner's level: simple keys, no double sharps or flats.
const noDoubles = (notes) => !notes.some(doubleAccidental);

// drillable chord set: triads + sevenths + sixths (skip sus and extended for spelling)
const SPELL_CHORDS = ALL_CHORDS.filter((c) =>
  ['', 'm', 'dim', 'aug', 'maj7', '7', 'm7', 'm7b5', 'dim7', 'mMaj7', '6', 'm6'].includes(c.sym));

function ScaleWithHighlight({ root, hlDegrees }) {
  const solfege = useContext(SolfegeContext);
  const scale = majorScale(root);
  return (
    <div className="notes" style={{ marginTop: 8 }}>
      {scale.map((n, i) => (
        <span key={i} className={`note-chip ${i === 0 ? 'root' : ''} ${hlDegrees.includes(i + 1) ? 'hl' : ''}`}>
          {dn(n, solfege)}<small>{i + 1}</small>
        </span>
      ))}
    </div>
  );
}

function makeDegreeQuestion(solfege, lv) {
  const root = rnd(lv ? SIMPLE_ROOTS : DRILL_ROOTS);
  const wanted = lv ? lv.choices - 1 : 3;
  const deg = rnd([2, 3, 4, 5, 6, 7]);
  const correct = noteForDegree(root, String(deg));
  const wrongs = new Set();
  for (const cand of [
    alterNote(correct, 1), alterNote(correct, -1),
    noteForDegree(root, String(deg === 7 ? 2 : deg + 1)),
    noteForDegree(root, String(deg === 2 ? 7 : deg - 1)),
  ]) {
    if (cand && cand !== correct && !(lv && doubleAccidental(cand))) wrongs.add(cand);
    if (wrongs.size === wanted) break;
  }
  const options = shuffle([correct, ...wrongs]).map((n) => ({ key: n, label: dn(n, solfege) }));
  return {
    prompt: <>What is the <span className="amber">{DEGREE_WORDS[deg]}</span> of {dn(root, solfege)}?</>,
    options,
    correct,
    explain: (
      <>
        Measure against the {dn(root, solfege)} major scale — the {DEGREE_WORDS[deg]} is <b>{dn(correct, solfege)}</b>:
        <ScaleWithHighlight root={root} hlDegrees={[deg]} />
      </>
    ),
    play: () => playMelodic([noteMidi(root, 3), noteMidi(root, 3) + ((noteMidi(correct, 3) - noteMidi(root, 3) + 12) % 12)], 0.5),
  };
}

function makeSpellQuestion(solfege, lv) {
  let root = rnd(DRILL_ROOTS);
  let chord = rnd(SPELL_CHORDS);
  if (lv) {
    const pairs = SPELL_CHORDS.filter((c) => lv.chords.includes(c.sym))
      .flatMap((c) => SIMPLE_ROOTS.filter((r) => noDoubles(chordNotes(r, c.sym))).map((r) => [r, c]));
    [root, chord] = rnd(pairs);
  }
  const wanted = lv ? lv.choices - 1 : 3;
  const notes = chordNotes(root, chord.sym);
  const correctKey = notes.join(' ');
  const label = (ns) => ns.map((n) => dn(n, solfege)).join(' – ');

  const wrongs = new Set();
  let guard = 0;
  while (wrongs.size < wanted && guard++ < 60) {
    const i = 1 + Math.floor(Math.random() * (notes.length - 1));
    const altered = alterNote(notes[i], Math.random() < 0.5 ? 1 : -1);
    if (!altered || (lv && doubleAccidental(altered))) continue;
    const variant = [...notes];
    variant[i] = altered;
    const key = variant.join(' ');
    if (key !== correctKey) wrongs.add(key);
  }
  const options = shuffle([correctKey, ...wrongs]).map((k) => ({ key: k, label: label(k.split(' ')) }));
  const hlDegrees = chord.d.map((d) => ((parseInt(d.replace(/[#b]/g, ''), 10) - 1) % 7) + 1);
  return {
    prompt: <>Spell <span className="amber">{dchord(root, chord.sym, solfege)}</span> <span className="muted" style={{ fontSize: 14 }}>({chord.name})</span></>,
    options,
    correct: correctKey,
    explain: (
      <>
        <span className="formula">{chord.d.map(ddeg).join(' ')}</span> applied to the {dn(root, solfege)} major scale
        → <b>{label(notes)}</b>
        <ScaleWithHighlight root={root} hlDegrees={hlDegrees} />
      </>
    ),
    play: () => playChord(chordMidis(root, chord.sym)),
  };
}

export default function DrillTab() {
  const solfege = useContext(SolfegeContext);
  const [mode, setMode] = useState('degree');

  const [scope, setScope] = useState(loadScope);
  const done = useState(lessonsDone)[0];
  const lv = scope === 'level' ? { choices: choiceCount(done), chords: spellSet(done) } : null;
  const degreeQuiz = useQuiz('degree', () => makeDegreeQuestion(solfege, lv), [solfege, scope], { resetAnswered: true });
  const spellQuiz = useQuiz('spell', () => makeSpellQuestion(solfege, lv), [solfege, scope], { resetAnswered: true });
  const changeScope = (v) => { setScope(v); saveScope(v); };
  const kinds = { '': 'major', m: 'minor', dim: 'diminished', aug: 'augmented', maj7: 'seventh chords' };
  const chordWords = lv && [...new Set(lv.chords.map((c) => kinds[c] || 'seventh chords'))].join(', ');
  const summary = lv
    ? `${done ? `From your ${done} finished lesson${done === 1 ? '' : 's'}` : 'For a new learner'}: ${lv.choices} choices, common keys${mode === 'spell' ? `, ${chordWords}` : ''}, no double sharps or flats. Choose All for every key${mode === 'spell' ? ' and chord' : ''}.`
    : `Every key${mode === 'spell' ? ' and chord type' : ''}, four choices.`;

  return (
    <div>
      <h1>Chord drill</h1>
      <p className="sub">Name scale degrees and spell chords in any key with the major-scale rule.</p>
      <div className="seg" style={{ marginBottom: 16 }}>
        <button className={mode === 'degree' ? 'active' : ''} aria-pressed={mode === 'degree'} onClick={() => setMode('degree')}>Scale degrees</button>
        <button className={mode === 'spell' ? 'active' : ''} aria-pressed={mode === 'spell'} onClick={() => setMode('spell')}>Spell the chord</button>
      </div>
      <LevelScope scope={scope} onChange={changeScope} summary={summary} />
      {mode === 'degree'
        ? <QuizCard quiz={degreeQuiz} />
        : <QuizCard quiz={spellQuiz} layout="wide" />}
    </div>
  );
}
