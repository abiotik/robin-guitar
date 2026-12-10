import React, { useState } from 'react';
import { useQuiz, QuizCard } from '../QuizShell.jsx';
import LevelScope from '../components/LevelScope.jsx';
import { intervalSet, lessonsDone, loadScope, qualitySet, saveScope } from '../level.js';
import { rnd, chordMidis } from '../theory.js';
import { playMelodic, playChord } from '../audio.js';

const INTERVALS = [
  { key: 'm2', label: 'Minor 2nd', semis: 1 },
  { key: 'M2', label: 'Major 2nd', semis: 2 },
  { key: 'm3', label: 'Minor 3rd', semis: 3 },
  { key: 'M3', label: 'Major 3rd', semis: 4 },
  { key: 'P4', label: 'Perfect 4th', semis: 5 },
  { key: 'TT', label: 'Tritone', semis: 6 },
  { key: 'P5', label: 'Perfect 5th', semis: 7 },
  { key: 'm6', label: 'Minor 6th', semis: 8 },
  { key: 'M6', label: 'Major 6th', semis: 9 },
  { key: 'm7', label: 'Minor 7th', semis: 10 },
  { key: 'M7', label: 'Major 7th', semis: 11 },
  { key: 'P8', label: 'Octave', semis: 12 },
];

const QUALITIES = [
  { key: 'maj', label: 'Major', sym: '' },
  { key: 'min', label: 'Minor', sym: 'm' },
  { key: 'dim', label: 'Diminished', sym: 'dim' },
  { key: 'aug', label: 'Augmented', sym: 'aug' },
  { key: 'maj7', label: 'Major 7th', sym: 'maj7' },
  { key: 'dom7', label: 'Dominant 7th', sym: '7' },
  { key: 'm7', label: 'Minor 7th', sym: 'm7' },
  { key: 'm7b5', label: 'Half-dim (m7♭5)', sym: 'm7b5' },
];

// random roots that keep chords in a comfortable register
const EAR_ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// keys: the intervals to ask about and offer as answers (null = all).
function makeIntervalQuestion(keys) {
  const pool = keys ? INTERVALS.filter((i) => keys.includes(i.key)) : INTERVALS;
  const target = rnd(pool);
  const base = 52 + Math.floor(Math.random() * 13); // E3..E4
  const midis = [base, base + target.semis];
  const play = () => playMelodic(midis, 0.6, 0.55, 'nylon');
  return {
    prompt: <>Which interval is this?<span className="prompt-note">Played low note first, then high.</span></>,
    options: pool.map((i) => ({ key: i.key, label: i.label })),
    correct: target.key,
    explain: <><b>{target.label}</b> — {target.semis} half step{target.semis > 1 ? 's' : ''}. Replay it and sing both notes before moving on.</>,
    play,
    autoPlay: true,
  };
}

function makeChordQuestion(keys) {
  const pool = keys ? QUALITIES.filter((q) => keys.includes(q.key)) : QUALITIES;
  const target = rnd(pool);
  const root = rnd(EAR_ROOTS);
  const midis = chordMidis(root, target.sym);
  const play = () => playChord(midis, 1.8, 'nylon');
  return {
    prompt: <>Which chord quality is this?</>,
    options: pool.map((q) => ({ key: q.key, label: q.label })),
    correct: target.key,
    explain: <><b>{target.label}</b>. Listen for the 3rd first (bright vs dark), then the 7th (if any) for the flavor.</>,
    play,
    autoPlay: true,
  };
}

export default function EarTab() {
  const [mode, setMode] = useState('interval');
  const [scope, setScope] = useState(loadScope);
  const done = useState(lessonsDone)[0];
  const level = scope === 'level';
  const iKeys = level ? intervalSet(done) : null;
  const qKeys = level ? qualitySet(done) : null;
  const intervalQuiz = useQuiz('ear-interval', () => makeIntervalQuestion(iKeys), [scope], { resetAnswered: true });
  const chordQuiz = useQuiz('ear-chord', () => makeChordQuestion(qKeys), [scope], { resetAnswered: true });
  const changeScope = (v) => { setScope(v); saveScope(v); };
  const names = (keys, list) => list.filter((x) => keys.includes(x.key)).map((x) => x.label.toLowerCase()).join(', ');
  const summary = level
    ? `${done ? `From your ${done} finished lesson${done === 1 ? '' : 's'}` : 'For a new learner'}: ${mode === 'interval' ? names(iKeys, INTERVALS) : names(qKeys, QUALITIES)}. Choose All for every ${mode === 'interval' ? 'interval' : 'chord quality'}.`
    : `Every ${mode === 'interval' ? 'interval up to the octave' : 'chord quality'}.`;

  return (
    <div>
      <h1>Ear training</h1>
      <p className="sub quiz-intro">Listen, then name what you hear. After each answer the next sound plays by itself.</p>
      <div className="seg quiz-mode">
        <button className={mode === 'interval' ? 'active' : ''} aria-pressed={mode === 'interval'} onClick={() => setMode('interval')}>Intervals</button>
        <button className={mode === 'chord' ? 'active' : ''} aria-pressed={mode === 'chord'} onClick={() => setMode('chord')}>Chord quality</button>
      </div>
      <LevelScope scope={scope} onChange={changeScope} summary={summary} />
      {mode === 'interval' ? <QuizCard quiz={intervalQuiz} layout="compact" /> : <QuizCard quiz={chordQuiz} layout="compact" />}
    </div>
  );
}
