import React, { useState, useContext, useMemo, useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import {
  SCALES, DRILL_ROOTS, TUNING, scalePositions, scaleBoxes,
  SHAPE_FAMILIES, gripFor, dn, ddeg, dchord, csym, chordNotes, noteForDegree,
} from '../theory.js';
import { playMelodic, playChord } from '../audio.js';
import FretDiagram from '../components/FretDiagram.jsx';
import ToneCheck from '../components/ToneCheck.jsx';
import { Mic } from 'lucide-react';
import { recordPlaying } from '../storage.js';

// Legend swatch in the same chord-tone colour the neck uses for this degree.
const TONE_VAR = { 1: '--tone-root', 3: '--tone-3', 5: '--tone-5', 7: '--tone-7' };
const toneSwatch = (spec) => {
  const v = TONE_VAR[Number(String(spec).replace(/[^0-9]/g, ''))];
  return v ? { background: `var(${v})`, borderColor: `var(${v})` } : undefined;
};

const GRIP_SYMS = ['maj7', '7', 'm7', 'm7b5', 'dim7', '6', '9', '13'];

export default function BoxesTab() {
  const solfege = useContext(SolfegeContext);
  const [mode, setMode] = useState('scales');

  return (
    <div>
      <h1>Boxes &amp; grips</h1>
      <p className="sub">
        Scale boxes with each note's degree, and jazz chord shapes you can move to any root.
      </p>
      <div className="seg" style={{ marginBottom: 16 }}>
        <button className={mode === 'scales' ? 'active' : ''} aria-pressed={mode === 'scales'} onClick={() => setMode('scales')}>Scale boxes</button>
        <button className={mode === 'grips' ? 'active' : ''} aria-pressed={mode === 'grips'} onClick={() => setMode('grips')}>Chord grips</button>
      </div>
      {mode === 'scales' ? <ScaleBoxes solfege={solfege} /> : <ChordGrips solfege={solfege} />}
    </div>
  );
}

function ScaleBoxes({ solfege }) {
  const [root, setRoot] = useState('A');
  const [scaleIdx, setScaleIdx] = useState(10); // Minor Pentatonic
  const [box, setBox] = useState(-1); // -1 = full neck
  const [labels, setLabels] = useState('deg'); // 'deg' | 'note'

  const scale = SCALES[scaleIdx];
  const positions = useMemo(() => scalePositions(root, scale.d), [root, scale]);
  const boxes = useMemo(() => scaleBoxes(root, scale.d), [root, scale]);
  const win = box >= 0 ? boxes[box] : null;

  const dots = positions.map((p) => ({
    string: p.string,
    fret: p.fret,
    isRoot: p.isRoot,
    spec: p.spec,
    dim: win ? p.fret < win.from || p.fret > win.to : false,
    label: labels === 'deg' ? ddeg(p.spec) : dn(p.note, solfege),
  }));

  const playBox = () => {
    const inWin = positions
      .filter((p) => !win || (p.fret >= win.from && p.fret <= win.to))
      .map((p) => TUNING[p.string] + p.fret)
      .sort((a, b) => a - b);
    // start from the lowest root in the window and run one pass up
    const firstRoot = inWin.find((m) => positions.some((p) => p.isRoot && TUNING[p.string] + p.fret === m));
    const run = inWin.filter((m) => m >= (firstRoot ?? inWin[0]));
    playMelodic(run.slice(0, 17), 0.26, 0.24);
  };

  const neckRef = useRef(null);
  const mid = win ? (win.from + win.to) / 2 : 6;
  useEffect(() => {
    const el = neckRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    el.scrollTo({ left: Math.max(0, (mid / 16) * el.scrollWidth - el.clientWidth / 2), behavior: 'smooth' });
  }, [mid]);

  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="muted">Root</span>
        <div className="seg">
          {DRILL_ROOTS.map((r) => (
            <button key={r} className={r === root ? 'active' : ''} aria-pressed={r === root} onClick={() => { setRoot(r); }}>{dn(r, solfege)}</button>
          ))}
        </div>
      </div>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="muted">Scale</span>
        <select aria-label="Scale" value={scaleIdx} onChange={(e) => { setScaleIdx(Number(e.target.value)); setBox(-1); }}>
          {SCALES.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
        </select>
        <div className="seg">
          <button className={labels === 'deg' ? 'active' : ''} aria-pressed={labels === 'deg'} onClick={() => setLabels('deg')}>Degrees</button>
          <button className={labels === 'note' ? 'active' : ''} aria-pressed={labels === 'note'} onClick={() => setLabels('note')}>Notes</button>
        </div>
      </div>
      <div className="row" style={{ marginBottom: 16 }}>
        <div className="seg">
          <button className={box === -1 ? 'active' : ''} aria-pressed={box === -1} onClick={() => setBox(-1)}>Full neck</button>
          {boxes.map((b, i) => (
            <button key={i} className={box === i ? 'active' : ''} aria-pressed={box === i} onClick={() => setBox(i)}>{b.name}</button>
          ))}
        </div>
        <button className="btn" onClick={playBox}><Play /> Play {box >= 0 ? boxes[box].name : 'scale'}</button>
      </div>

      {/* Phones scroll the neck sideways at a readable size, centred on the chosen box. */}
      <div className="neck-scroll guide-neck whole" ref={neckRef}>
        <FretDiagram dots={dots} from={0} to={15} fretWidth={50} />
      </div>

      <div className="row" style={{ marginTop: 12, gap: 8 }}>
        {scale.d.map((spec) => (
          <span key={spec} className="chip">
            <span className="tone-swatch" style={toneSwatch(spec)} aria-hidden="true" />
            {ddeg(spec)} · {dn(noteForDegree(root, spec), solfege)}
          </span>
        ))}
      </div>
      {win && (
        <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>
          {boxes[box].name}: frets {win.from}–{win.to}. Dimmed notes belong to the neighbouring positions — connect boxes through them.
        </p>
      )}
    </div>
  );
}

function ChordGrips({ solfege }) {
  const [root, setRoot] = useState('C');
  const [sym, setSym] = useState('m7');
  const [checking, setChecking] = useState(false);

  return (
    <div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="muted">Root</span>
          <div className="seg">
            {DRILL_ROOTS.map((r) => (
              <button key={r} className={r === root ? 'active' : ''} aria-pressed={r === root} onClick={() => setRoot(r)}>{dn(r, solfege)}</button>
            ))}
          </div>
        </div>
        <div className="row">
          <span className="muted">Chord</span>
          <div className="seg">
            {GRIP_SYMS.map((s) => (
              <button key={s} className={s === sym ? 'active' : ''} aria-pressed={s === sym} onClick={() => setSym(s)}>{csym(s) || 'maj'}</button>
            ))}
          </div>
          <span className="chip amber">
            {dchord(root, sym, solfege)} = {chordNotes(root, sym).map((n) => dn(n, solfege)).join(' – ')}
          </span>
        </div>
      </div>

      <div className="grips-grid">
        {SHAPE_FAMILIES.filter((f) => f.shapes[sym]).map((fam) => {
          const grip = gripFor(fam.shapes[sym], fam.anchor, root);
          const lo = Math.min(...grip.frets.filter((f) => f !== null));
          const hi = Math.max(...grip.frets.filter((f) => f !== null));
          const dots = grip.frets
            .map((f, s) => (f === null ? null : {
              string: s, fret: f,
              isRoot: fam.shapes[sym].degs[s] === '1',
              spec: fam.shapes[sym].degs[s],
              label: ddeg(fam.shapes[sym].degs[s]),
            }))
            .filter(Boolean);
          const muted = grip.frets.map((f, s) => (f === null ? s : null)).filter((s) => s !== null);
          return (
            <div className="card" key={fam.family}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong>{fam.family}</strong>
                <button className="btn small" onClick={() => playChord(grip.midis, 2.4)}><Play /> Play</button>
              </div>
              <p className="muted" style={{ fontSize: 12, margin: '4px 0 8px' }}>{fam.desc}</p>
              <FretDiagram
                dots={dots}
                from={Math.max(0, lo - 1)}
                to={Math.min(17, hi + 1) < lo + 4 ? lo + 4 : hi + 1}
                mutedStrings={muted}
                compact
                fretWidth={64}
              />
            </div>
          );
        })}
      </div>
      <p className="muted small-text" style={{ marginTop: 12 }}>
        Every shape is movable: the filled green dot is the root. Slide it to any fret and the grip becomes that chord.
      </p>
      <div className="card">
        {!checking
          ? <button className="btn primary" onClick={() => setChecking(true)}><Mic /> Check my playing of {dchord(root, sym, solfege)}</button>
          : <ToneCheck key={root + sym} root={root} sym={sym} onComplete={() => recordPlaying(root, sym, { verified: true })} />}
      </div>
    </div>
  );
}
