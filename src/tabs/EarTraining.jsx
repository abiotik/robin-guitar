import React, { useEffect, useState } from 'react';
import { useQuiz, QuizCard } from '../QuizShell.jsx';
import LevelScope from '../components/LevelScope.jsx';
import { intervalFocus, intervalSet, learnerLevel, levelSource, loadScope, pickFocused, qualityChoices, qualityFocus, qualitySet, saveScope } from '../level.js';
import { rnd, chordMidis, closeIntervals } from '../theory.js';
import { creditPractice } from '../journey.js';
import { playMelodic, playChord, stopAll } from '../audio.js';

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

// Every question offers 4 close answers. keys: the intervals or qualities the
// drill plays (null = all), focus: the newest of them, asked most often.
const BY_SEMIS = Object.fromEntries(INTERVALS.map((i) => [i.semis, i]));
const INTERVAL_GAP = 0.6;
function makeIntervalQuestion(keys, focus) {
  const all = INTERVALS.filter((i) => !keys || keys.includes(i.key)).map((i) => i.key);
  const key = keys ? pickFocused(focus, all) : rnd(all);
  const target = INTERVALS.find((i) => i.key === key);
  const sizes = INTERVALS.filter((i) => all.includes(i.key)).map((i) => i.semis);
  const base = 52 + Math.floor(Math.random() * 13); // E3..E4
  const play = (semis) => playMelodic([base, base + semis], INTERVAL_GAP, 0.55, 'nylon');
  return {
    prompt: <>Which interval is this?<span className="prompt-note">Played low note first, then high.</span></>,
    // At "Your level" every answer is an interval of that level.
    options: closeIntervals(target.semis, Math.random, keys ? Math.min(...sizes) : 1, keys ? Math.max(...sizes) : 12).map((n) => ({ key: BY_SEMIS[n].key, label: BY_SEMIS[n].label })),
    correct: target.key,
    explain: <><b>{target.label}</b>: {target.semis} half step{target.semis > 1 ? 's' : ''}. Replay it and sing both notes before moving on.</>,
    play: () => play(target.semis),
    credit: (ok) => creditPractice('ear', (item) => item.intervals.includes(target.semis), ok),
    hear: (key) => play(INTERVALS.find((i) => i.key === key).semis), // same low note
    duration: (INTERVAL_GAP + 0.55) * 1000,
    autoPlay: true,
    listen: true,
  };
}

// taught: the qualities the learner's level covers; other answers get a preview.
function makeChordQuestion(keys, focus) {
  const all = QUALITIES.filter((q) => !keys || keys.includes(q.key)).map((q) => q.key);
  const key = keys ? pickFocused(focus, all) : rnd(all);
  const target = QUALITIES.find((q) => q.key === key);
  const root = rnd(EAR_ROOTS);
  const play = (sym) => playChord(chordMidis(root, sym), 1.8, 'nylon');
  const choices = QUALITIES.filter((q) => qualityChoices(target.key).includes(q.key));
  return {
    prompt: <>Which chord quality is this?</>,
    options: choices.map((q) => ({ key: q.key, label: q.label })),
    correct: target.key,
    explain: <><b>{target.label}</b>. Listen for the 3rd first (bright or dark), then the 7th, if any, for the flavour.</>,
    play: () => play(target.sym),
    hear: (key) => play(QUALITIES.find((q) => q.key === key).sym), // same root
    previews: keys ? choices.filter((q) => !keys.includes(q.key)).map((q) => ({ key: q.key, label: q.label })) : [],
    duration: 1200,
    autoPlay: true,
    listen: true,
  };
}

export default function EarTab() {
  const [mode, setMode] = useState('interval');
  const [scope, setScope] = useState(() => loadScope('ear'));
  const known = useState(learnerLevel)[0];
  const done = known.total;
  const level = scope === 'level';
  const iKeys = level ? intervalSet(done) : null;
  const qKeys = level ? qualitySet(done) : null;
  const intervalQuiz = useQuiz('ear-interval', () => makeIntervalQuestion(iKeys, intervalFocus(done)), [scope], { resetAnswered: true });
  const chordQuiz = useQuiz('ear-chord', () => makeChordQuestion(qKeys, qualityFocus(done)), [scope], { resetAnswered: true });
  // A new mode or leaving the page stops the sound.
  useEffect(() => { stopAll(); }, [mode]);
  useEffect(() => () => stopAll(), []);
  const changeScope = (v) => { setScope(v); saveScope('ear', v); };
  const names = (keys, list) => list.filter((x) => keys.includes(x.key)).map((x) => x.label.toLowerCase()).join(', ');
  const summary = level
    ? `${levelSource(known)}: ${mode === 'interval' ? `${names(iKeys, INTERVALS)}. Every answer is one of these` : names(qKeys, QUALITIES)}. Choose All for every ${mode === 'interval' ? 'interval' : 'chord quality'}.`
    : `Every ${mode === 'interval' ? 'interval up to the octave' : 'chord quality'}.`;

  return (
    <div>
      <h1>Ear training</h1>
      <p className="sub quiz-intro">Press Play, listen, then name what you hear. After each answer the next sound plays by itself.</p>
      <div className="seg quiz-mode">
        <button className={mode === 'interval' ? 'active' : ''} aria-pressed={mode === 'interval'} onClick={() => setMode('interval')}>Intervals</button>
        <button className={mode === 'chord' ? 'active' : ''} aria-pressed={mode === 'chord'} onClick={() => setMode('chord')}>Chord quality</button>
      </div>
      <LevelScope scope={scope} onChange={changeScope} summary={summary} />
      {mode === 'interval' ? <QuizCard quiz={intervalQuiz} layout="compact" /> : <QuizCard quiz={chordQuiz} layout="compact" />}
    </div>
  );
}
