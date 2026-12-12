import React, { useState, useContext, useEffect } from 'react';
import { Layers, LayoutGrid, Search } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import {
  majorScale, noteForDegree, chordNotes, dn, dchord, ddeg, jazzBlues,
  DIATONIC_7, SCALES, scaleNotes,
} from '../theory.js';

function Notes({ notes, rootIdx = 0, hl = [] }) {
  const solfege = useContext(SolfegeContext);
  return (
    <div className="notes">
      {notes.map((n, i) => (
        <span key={i} className={`note-chip ${i === rootIdx ? 'root' : ''} ${hl.includes(i) ? 'hl' : ''}`}>
          {dn(n, solfege)}
        </span>
      ))}
    </div>
  );
}

function DegreesTable({ root }) {
  const solfege = useContext(SolfegeContext);
  const scale = majorScale(root);
  return (
    <table>
      <thead><tr>{['1', '2', '3', '4', '5', '6', '7'].map((d) => <th key={d}>{d}</th>)}</tr></thead>
      <tbody><tr>{scale.map((n, i) => <td key={i}><b>{dn(n, solfege)}</b></td>)}</tr></tbody>
    </table>
  );
}

function LessonIntervals() {
  const solfege = useContext(SolfegeContext);
  return (
    <div className="card">
      <p><b>The one rule everything else builds on:</b> a degree is always measured against the <span className="accent">major scale of the root</span> — never counted in half steps.</p>
      <p>Ask "what is the 6th of {dn('C#', solfege)}?" and the answer comes from the {dn('C#', solfege)} major scale, not from counting frets. The 6th of {dn('C#', solfege)} is <b>{dn(noteForDegree('C#', '6'), solfege)}</b>; the 4th of {dn('F', solfege)} is <b>{dn(noteForDegree('F', '4'), solfege)}</b>.</p>
      <h3>The A major scale</h3>
      <DegreesTable root="A" />
      <p style={{ marginTop: 12 }}>A note like {dn('F', solfege)} isn't inherently flat or natural — its quality depends on what the root's major scale expects. In A major the scale expects {dn('F#', solfege)} as the 6th, so {dn('F', solfege)} natural is the <span className="amber">♭6</span>. Likewise {dn('C', solfege)} natural is the <span className="amber">♭3</span> because A major expects {dn('C#', solfege)}.</p>
      <p>Flat a degree = lower it a half step <i>from what the major scale expects</i>. Sharp = raise it. That's the whole system.</p>
    </div>
  );
}

function LessonTriads() {
  const solfege = useContext(SolfegeContext);
  return (
    <div className="card">
      <p>Triads are three notes: root, 3rd, 5th. Four qualities from two choices (major/minor 3rd, perfect/altered 5th):</p>
      <table>
        <thead><tr><th>Quality</th><th>Formula</th><th>In C</th><th>In F</th></tr></thead>
        <tbody>
          {[['Major', ''], ['Minor', 'm'], ['Diminished', 'dim'], ['Augmented', 'aug']].map(([name, sym]) => (
            <tr key={sym}>
              <td>{name}</td>
              <td className="formula">{['', 'm', 'dim', 'aug'].includes(sym) && { '': '1 3 5', m: '1 ♭3 5', dim: '1 ♭3 ♭5', aug: '1 3 ♯5' }[sym]}</td>
              <td>{chordNotes('C', sym).map((n) => dn(n, solfege)).join(' – ')}</td>
              <td>{chordNotes('F', sym).map((n) => dn(n, solfege)).join(' – ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: 12 }}>The 3rd carries the mood (major vs minor); the 5th is stability. Sus chords replace the 3rd entirely: sus2 = 1 2 5, sus4 = 1 4 5 — neither major nor minor, just suspended.</p>
    </div>
  );
}

function LessonSevenths() {
  const solfege = useContext(SolfegeContext);
  const rows = [
    ['maj7', '1 3 5 7'], ['7', '1 3 5 ♭7'], ['m7', '1 ♭3 5 ♭7'],
    ['m7b5', '1 ♭3 ♭5 ♭7'], ['dim7', '1 ♭3 ♭5 𝄫7'], ['mMaj7', '1 ♭3 5 7'],
    ['6', '1 3 5 6'], ['m6', '1 ♭3 5 6'],
  ];
  return (
    <div className="card">
      <p>Add one more third on top of a triad and you get the seventh chords — the basic vocabulary of jazz. Two worked examples first, because they're the classic traps:</p>
      <p><b>{dchord('F', '7', solfege)}</b> (dominant): F major scale gives {majorScale('F').map((n) => dn(n, solfege)).join(' ')} → take 1 3 5 ♭7:</p>
      <Notes notes={chordNotes('F', '7')} hl={[3]} />
      <p><b>{dchord('B', 'm7', solfege)}</b>: from B major, flat the 3 and the 7:</p>
      <Notes notes={chordNotes('B', 'm7')} hl={[1, 3]} />
      <table style={{ marginTop: 12 }}>
        <thead><tr><th>Symbol</th><th>Formula</th><th>On C</th></tr></thead>
        <tbody>
          {rows.map(([sym, f]) => (
            <tr key={sym}>
              <td><b>{dchord('C', sym, solfege)}</b></td>
              <td className="formula">{f}</td>
              <td>{chordNotes('C', sym).map((n) => dn(n, solfege)).join(' – ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: 12 }}>Watch the two sound-alikes: <b>m7♭5</b> (half-diminished) keeps the ♭7, while <b>dim7</b> flattens it twice (𝄫7 — sounds like the 6 but is spelled as a 7th). And <b>6</b> chords use the natural 6 instead of any 7.</p>
    </div>
  );
}

function LessonExtensions() {
  const solfege = useContext(SolfegeContext);
  return (
    <div className="card">
      <p>Extensions keep stacking thirds past the 7th: the <b>9</b>, <b>11</b>, and <b>13</b>. They're the same notes as the 2, 4, and 6 — just an octave up, and named that way because the 7th is (usually) still in the chord underneath.</p>
      <table>
        <thead><tr><th>Chord</th><th>Formula</th><th>Notes</th></tr></thead>
        <tbody>
          {[['C', 'maj9'], ['C', '9'], ['C', 'm9'], ['G', '13']].map(([r, sym]) => (
            <tr key={r + sym}>
              <td><b>{dchord(r, sym, solfege)}</b></td>
              <td className="formula">{{ maj9: '1 3 5 7 9', 9: '1 3 5 ♭7 9', m9: '1 ♭3 5 ♭7 9', 13: '1 3 5 ♭7 9 13' }[sym]}</td>
              <td>{chordNotes(r, sym).map((n) => dn(n, solfege)).join(' – ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: 12 }}>On guitar you almost never play all six notes — the 5th and even the root get dropped first. The notes that define the chord's sound are the <span className="amber">3rd and 7th (the guide tones)</span> plus whatever extension gives the color.</p>
    </div>
  );
}

function LessonHarmonize() {
  const solfege = useContext(SolfegeContext);
  const keys = ['C', 'Bb'];
  return (
    <div className="card">
      <p>Build a seventh chord on every degree of a major scale, using only notes from that scale, and you get the seven <b>diatonic chords</b> — the chords that "belong" to the key. The pattern of qualities is always the same:</p>
      {keys.map((k) => (
        <div key={k}>
          <h3>Key of {dn(k, solfege)} major</h3>
          <table>
            <thead><tr>{DIATONIC_7.map((d) => <th key={d.rn}>{d.rn.replace('b5', '♭5')}</th>)}</tr></thead>
            <tbody>
              <tr>
                {DIATONIC_7.map((d) => (
                  <td key={d.rn}><b>{dchord(noteForDegree(k, d.deg), d.sym, solfege)}</b></td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      ))}
      {/* unslop-anything-ignore template-punctuation -- the dots separate chord qualities */}
      <p style={{ marginTop: 12 }}>Memorize the quality sequence — <span className="formula">maj7 · m7 · m7 · maj7 · 7 · m7 · m7♭5</span> — and you can name every chord in any key instantly. The V7 is the only dominant chord in the key, which is why it points so strongly home to I.</p>
    </div>
  );
}

function LessonModes() {
  const solfege = useContext(SolfegeContext);
  const modeNames = ['Major (Ionian)', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Natural minor (Aeolian)', 'Locrian'];
  return (
    <div className="card">
      <p>Each mode is easiest to learn as a <b>major scale with alterations</b>, not as "starting from a different note". Compare every mode to the major scale of the same root:</p>
      <table>
        <thead><tr><th>Mode</th><th>Formula</th><th>On D</th></tr></thead>
        <tbody>
          {modeNames.map((name) => {
            const s = SCALES.find((x) => x.name === name);
            return (
              <tr key={name}>
                <td>{name}</td>
                <td className="formula">{s.d.map(ddeg).join(' ')}</td>
                <td>{scaleNotes('D', s.d).map((n) => dn(n, solfege)).join(' ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p style={{ marginTop: 12 }}>For jazz, prioritize <b>Dorian</b> (m7 chords), <b>Mixolydian</b> (dominant 7 chords), and <b>Ionian/Lydian</b> (maj7 chords) — they map straight onto the ii–V–I.</p>
    </div>
  );
}

function LessonTwoFiveOne() {
  const solfege = useContext(SolfegeContext);
  return (
    <div className="card">
      <p>The <b>ii–V–I</b> is jazz's core cadence: tension building through the ii and V, resolving to I. In {dn('C', solfege)} major:</p>
      <div className="row" style={{ gap: 20, margin: '12px 0' }}>
        {[['2', 'm7', 'iim7'], ['5', '7', 'V7'], ['1', 'maj7', 'Imaj7']].map(([deg, sym, rn]) => (
          <div key={rn} style={{ textAlign: 'center' }}>
            <div className="chip accent" style={{ marginBottom: 8 }}>{rn}</div>
            <div style={{ fontSize: 20, fontWeight: 600 }}>{dchord(noteForDegree('C', deg), sym, solfege)}</div>
            <div className="muted" style={{ fontSize: 12 }}>{chordNotes(noteForDegree('C', deg), sym).map((n) => dn(n, solfege)).join(' ')}</div>
          </div>
        ))}
      </div>
      <p>Why it works: the <span className="amber">guide tones</span> (3rds and 7ths) move by half step or stay put. The 7th of Dm7 ({dn('C', solfege)}) falls to the 3rd of G7 ({dn('B', solfege)}); the 7th of G7 ({dn('F', solfege)}) falls to the 3rd of Cmaj7 ({dn('E', solfege)}). Voice-leading does the resolving for you.</p>
      <p>Learn to spot and spell the ii–V–I in all 12 keys. The ii–V–I page drills exactly this.</p>
    </div>
  );
}

function LessonBlues() {
  const solfege = useContext(SolfegeContext);
  const bars = jazzBlues('F');
  return (
    <div className="card">
      <p>The <b>12-bar jazz blues</b> starts from the basic blues (I7–IV7–V7) and adds jazz movement: a ii–V into the IV chord (bar 4), the <span className="amber">♯IVdim7 passing chord</span> (bar 6), a iii–VI to restart the cycle (bar 8), and a ii–V turnaround (bars 11–12). In F:</p>
      <div className="chart-grid">
        {bars.map((bar, i) => (
          <div className="bar-cell" key={i}>
            <span className="bar-num">{i + 1}</span>
            <div className="chords">{bar.map((c, j) => <span key={j}>{dchord(c.root, c.sym, solfege)}</span>)}</div>
          </div>
        ))}
      </div>
      <p>The same skeleton transposes to any key. The Play-along page generates it in all 12 keys and plays it with a rhythm section.</p>
    </div>
  );
}

const LESSONS = [
  { title: '1 · The major-scale rule', comp: LessonIntervals },
  { title: '2 · Triads', comp: LessonTriads },
  { title: '3 · Seventh chords', comp: LessonSevenths },
  { title: '4 · Extensions: 9, 11, 13', comp: LessonExtensions },
  { title: '5 · Harmonizing the major scale', comp: LessonHarmonize },
  { title: '6 · Modes', comp: LessonModes },
  { title: '7 · The ii–V–I', comp: LessonTwoFiveOne },
  { title: '8 · The 12-bar jazz blues', comp: LessonBlues },
];

// Library: reference to read at any time. Lessons in Learn link to the
// matching chapter (gl-theory-chapter).
export default function TheoryTab({ onNavigate }) {
  const [idx, setIdx] = useState(() => {
    let i = 0;
    try { i = Number(localStorage.getItem('gl-theory-chapter')) || 0; } catch { /* ignore */ }
    return LESSONS[i] ? i : 0;
  });
  useEffect(() => { try { localStorage.removeItem('gl-theory-chapter'); } catch { /* ignore */ } }, []);
  const Lesson = LESSONS[idx].comp;
  return (
    <div>
      <h1>Library</h1>
      <p className="sub">Reference to read whenever you like. Your lessons in Learn link here when a chapter goes deeper.</p>
      <div className="tool-grid library-links">
        <button className="tool-card" onClick={() => onNavigate?.('chords')}><Search aria-hidden="true" /><span><b>Find a chord</b><small>Type a chord name, see where to play it and hear it.</small></span></button>
        <button className="tool-card" onClick={() => onNavigate?.('reference')}><Layers aria-hidden="true" /><span><b>Scales & chords</b><small>Every scale and chord, spelled in any key.</small></span></button>
        <button className="tool-card" onClick={() => onNavigate?.('boxes')}><LayoutGrid aria-hidden="true" /><span><b>Boxes & grips</b><small>Scale boxes and chord shapes on the neck.</small></span></button>
      </div>
      <h2 className="h-inline">Theory chapters</h2>
      <div className="lesson-layout">
        <div className="lesson-list">
          {LESSONS.map((l, i) => (
            <button key={i} className={i === idx ? 'active' : ''} aria-current={i === idx ? 'true' : undefined} onClick={() => setIdx(i)}>{l.title}</button>
          ))}
        </div>
        <div className="lesson-body"><Lesson /></div>
      </div>
    </div>
  );
}
