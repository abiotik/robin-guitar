import React, { useState, useContext } from 'react';
import { Play } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import {
  ROOTS, SCALES, CHORD_GROUPS, scaleNotes, chordNotes, dn, dchord, ddeg,
  scaleMidis, chordMidis, CHORD_BY_SYM,
} from '../theory.js';
import { playMelodic, playChord } from '../audio.js';

export default function ReferenceTab() {
  const solfege = useContext(SolfegeContext);
  const [root, setRoot] = useState('C');
  const [scaleIdx, setScaleIdx] = useState(0);
  const [chordSym, setChordSym] = useState('maj7');

  const scale = SCALES[scaleIdx];
  const sNotes = scaleNotes(root, scale.d);
  const cNotes = chordNotes(root, chordSym);
  const chordDef = CHORD_BY_SYM[chordSym];

  return (
    <div>
      <h1>Scales &amp; chords</h1>
      <p className="sub">Pick a root, then a scale or a chord. Both panels use the same root.</p>

      <div className="card">
        <div className="row">
          <span className="muted">Root</span>
          <div className="seg">
            {ROOTS.map((r) => (
              <button key={r} className={r === root ? 'active' : ''} aria-pressed={r === root} onClick={() => setRoot(r)}>{dn(r, solfege)}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Scales</h2>
        <div className="row" style={{ marginBottom: 8 }}>
          <select aria-label="Scale" value={scaleIdx} onChange={(e) => setScaleIdx(Number(e.target.value))}>
            {SCALES.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
          </select>
          <button className="btn" onClick={() => playMelodic(scaleMidis(root, scale.d))}><Play /> Play up</button>
        </div>
        <div className="notes">
          {sNotes.map((n, i) => (
            <span key={i} className={`note-chip ${i === 0 ? 'root' : ''}`}>
              {dn(n, solfege)}
              <small>{ddeg(scale.d[i])}</small>
            </span>
          ))}
        </div>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Chords</h2>
        {CHORD_GROUPS.map((g) => (
          <div key={g.group} style={{ marginBottom: 8 }}>
            <div className="muted" style={{ fontSize: 12, marginBottom: 4 }}>{g.group}</div>
            <div className="seg">
              {g.chords.map((c) => (
                <button key={c.sym || 'maj'} className={c.sym === chordSym ? 'active' : ''} aria-pressed={c.sym === chordSym} onClick={() => setChordSym(c.sym)}>
                  {c.sym === '' ? 'maj' : c.sym.replace('b5', '♭5')}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div className="row" style={{ margin: '12px 0 4px' }}>
          <span style={{ fontSize: 20, fontWeight: 600 }}>{dchord(root, chordSym, solfege)}</span>
          <span className="chip">{chordDef.name}</span>
          <span className="formula">{chordDef.d.map(ddeg).join(' ')}</span>
          <button className="btn small" onClick={() => playChord(chordMidis(root, chordSym))}><Play /> Play</button>
        </div>
        <div className="notes">
          {cNotes.map((n, i) => (
            <span key={i} className={`note-chip ${i === 0 ? 'root' : ''}`}>
              {dn(n, solfege)}
              <small>{ddeg(chordDef.d[i])}</small>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
