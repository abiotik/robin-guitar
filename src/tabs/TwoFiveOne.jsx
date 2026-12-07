import React, { useState, useContext } from 'react';
import { Play, Square } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { useQuiz, QuizCard } from '../QuizShell.jsx';
import { ROOTS, noteForDegree, chordNotes, dn, dchord, rnd, shuffle, pc } from '../theory.js';
import { playProgression, stopAll } from '../audio.js';
import { useTransportRunning } from '../hooks.js';

const CADENCES = {
  // unslop-anything-ignore template-punctuation -- the dots separate chord functions
  major: { label: 'Major ii–V–I', parts: [{ deg: '2', sym: 'm7', rn: 'iim7' }, { deg: '5', sym: '7', rn: 'V7' }, { deg: '1', sym: 'maj7', rn: 'Imaj7' }], quality: 'm7 · 7 · maj7' },
  // unslop-anything-ignore template-punctuation -- the dots separate chord functions
  minor: { label: 'Minor ii–V–i', parts: [{ deg: '2', sym: 'm7b5', rn: 'iiø7' }, { deg: '5', sym: '7', rn: 'V7' }, { deg: '1', sym: 'm7', rn: 'im7' }], quality: 'm7♭5 · 7 · m7' },
};

const cadenceChords = (key, type) => CADENCES[type].parts.map((p) => ({ root: noteForDegree(key, p.deg), sym: p.sym }));
const cadenceLabel = (key, type, solfege) => cadenceChords(key, type).map((c) => dchord(c.root, c.sym, solfege)).join(' – ');

function playCadence(key, type) {
  const [ii, V, I] = cadenceChords(key, type);
  return playProgression([[ii], [V], [I], [I]], 120, { drums: true, bass: true });
}

function makeQuestion(solfege) {
  const type = Math.random() < 0.7 ? 'major' : 'minor';
  const key = rnd(ROOTS);
  const correct = cadenceLabel(key, type, solfege);
  const [ii, V, I] = cadenceChords(key, type);
  const other = type === 'major' ? 'minor' : 'major';
  const wrongs = new Set([
    // wrong tonic quality
    [dchord(ii.root, ii.sym, solfege), dchord(V.root, V.sym, solfege), dchord(I.root, type === 'major' ? '7' : 'maj7', solfege)].join(' – '),
    // the other mode's qualities on the same roots
    cadenceLabel(key, other, solfege),
    // a different key that is not the same key spelled differently (F# vs Gb)
    cadenceLabel(rnd(ROOTS.filter((r) => pc(r) !== pc(key))), type, solfege),
  ]);
  wrongs.delete(correct);
  const options = shuffle([correct, ...wrongs]).map((k) => ({ key: k, label: k }));
  return {
    prompt: <>Name the {type === 'major' ? 'ii–V–I' : 'minor ii–V–i'} in <span className="amber">{dn(key, solfege)} {type}</span></>,
    options,
    correct,
    explain: (
      <>
        In {dn(key, solfege)} {type}: ii = {dn(ii.root, solfege)}, V = {dn(V.root, solfege)}, I = {dn(key, solfege)}. The qualities are always <span className="formula">{CADENCES[type].quality}</span> → <b>{correct}</b>
      </>
    ),
    play: () => playCadence(key, type),
  };
}

export default function TwoFiveOneTab() {
  const solfege = useContext(SolfegeContext);
  const [key, setKey] = useState('C');
  const [type, setType] = useState('major');
  const playing = useTransportRunning();
  const quiz = useQuiz('251', () => makeQuestion(solfege), [solfege]);
  const cad = CADENCES[type];

  return (
    <div>
      <h1>ii–V–I</h1>
      <p className="sub">The cadence behind most jazz standards. Hear it in any key, then name it in all twelve.</p>

      <div className="card">
        <div className="toolbar">
          <div className="seg" aria-label="Cadence type">
            {Object.entries(CADENCES).map(([id, c]) => <button key={id} className={type === id ? 'active' : ''} aria-pressed={type === id} onClick={() => setType(id)}>{c.label}</button>)}
          </div>
          <label className="row tight">Key
            <select value={key} onChange={(e) => setKey(e.target.value)}>
              {ROOTS.map((r) => <option key={r} value={r}>{dn(r, solfege)} {type}</option>)}
            </select>
          </label>
        </div>
        <div className="cadence">
          {cad.parts.map((p) => {
            const root = noteForDegree(key, p.deg);
            return (
              <div key={p.rn} className="cadence-chord">
                <span className="chip accent">{p.rn}</span>
                <b>{dchord(root, p.sym, solfege)}</b>
                <small className="muted">{chordNotes(root, p.sym).map((n) => dn(n, solfege)).join(' ')}</small>
              </div>
            );
          })}
        </div>
        <div className="row">
          {!playing
            ? <button className="btn primary" onClick={() => playCadence(key, type)}><Play /> Play cadence</button>
            : <button className="btn" onClick={stopAll}><Square /> Stop</button>}
        </div>
      </div>

      <h2>Quiz · all keys</h2>
      <QuizCard quiz={quiz} layout="wide" />
    </div>
  );
}
