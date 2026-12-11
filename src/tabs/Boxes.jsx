import React, { useState, useContext, useMemo, useEffect, useRef } from 'react';
import { Play } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { SettingsContext } from '../settings.js';
import {
  SCALES, DRILL_ROOTS, scalePositions, scaleBoxes, scaleRun,
  SHAPE_FAMILIES, gripFor, dn, ddeg, dchord, csym, chordNotes, noteForDegree,
} from '../theory.js';
import { playMelodic, playChord, stopAll } from '../audio.js';
import FretDiagram from '../components/FretDiagram.jsx';
import KeyPicker from '../components/KeyPicker.jsx';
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
        Scale boxes with each note's degree, and chord shapes you can move to any root.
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
  const [scaleIdx, setScaleIdx] = useState(10); // Minor pentatonic
  // -1 = full neck. Phones open on the first box: the full neck is wider than
  // the screen, so it would open cut off.
  const [box, setBox] = useState(() => (window.matchMedia?.('(max-width: 700px)').matches ? 0 : -1));
  const [labels, setLabels] = useState('deg'); // 'deg' | 'note'

  const scale = SCALES[scaleIdx];
  const positions = useMemo(() => scalePositions(root, scale.d), [root, scale]);
  const boxes = useMemo(() => scaleBoxes(root, scale.d), [root, scale]);
  const win = box >= 0 ? boxes[box] : null;

  const [sounding, setSounding] = useState(null); // { string, fret } of the note playing now
  const timers = useRef([]);
  const clearTimers = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { clearTimers(); stopAll(); }, []);
  // Changing key, scale or position stops the run.
  useEffect(() => { clearTimers(); setSounding(null); }, [root, scaleIdx, box]);

  const dots = positions.map((p) => ({
    string: p.string,
    fret: p.fret,
    isRoot: p.isRoot,
    spec: p.spec,
    dim: win ? p.fret < win.from || p.fret > win.to : false,
    active: sounding?.string === p.string && sounding?.fret === p.fret,
    label: labels === 'deg' ? ddeg(p.spec) : dn(p.note, solfege),
  }));

  const STEP = 0.26;
  const playBox = async () => {
    clearTimers(); stopAll(); setSounding(null);
    const run = scaleRun(positions, win);
    if (!(await playMelodic(run.map((n) => n.midi), STEP, 0.24))) return;
    run.forEach((n, i) => timers.current.push(setTimeout(() => setSounding(n), i * STEP * 1000)));
    timers.current.push(setTimeout(() => setSounding(null), run.length * STEP * 1000 + 200));
  };

  const neckRef = useRef(null);
  const lefty = !!useContext(SettingsContext).settings?.leftHanded;
  const mid = win ? (win.from + win.to) / 2 : 6;
  useEffect(() => {
    const el = neckRef.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const at = (mid + 0.5) / 16; // mirrored for left-handed players: fret 0 on the right
    el.scrollTo({ left: Math.max(0, (lefty ? 1 - at : at) * el.scrollWidth - el.clientWidth / 2), behavior: 'smooth' });
  }, [mid, lefty]);

  return (
    <div className="card">
      {/* Key and Play first, then scale, position and labels: compact enough
          that the neck starts on the first screen of a phone. */}
      <div className="boxes-top">
        <KeyPicker roots={DRILL_ROOTS} value={root} onChange={setRoot} solfege={solfege} />
        <button className="btn" onClick={playBox}><Play aria-hidden="true" /> Play {box >= 0 ? boxes[box].name : 'scale'}</button>
      </div>
      <div className="boxes-controls">
        <label className="boxes-field"><span className="muted">Scale</span>
          <select value={scaleIdx} onChange={(e) => { setScaleIdx(Number(e.target.value)); setBox(-1); }}>
            {SCALES.map((s, i) => <option key={s.name} value={i}>{s.name}</option>)}
          </select>
        </label>
        <label className="boxes-field boxes-position"><span className="muted">Position</span>
          <select value={box} onChange={(e) => setBox(Number(e.target.value))}>
            <option value={-1}>Full neck</option>
            {boxes.map((b, i) => <option key={i} value={i}>{b.name}</option>)}
          </select>
        </label>
        <div className="seg" role="group" aria-label="Labels on the neck">
          <button className={labels === 'deg' ? 'active' : ''} aria-pressed={labels === 'deg'} onClick={() => setLabels('deg')}>Degrees</button>
          <button className={labels === 'note' ? 'active' : ''} aria-pressed={labels === 'note'} onClick={() => setLabels('note')}>Notes</button>
        </div>
      </div>

      {/* Phones scroll the neck sideways at a readable size, centred on the chosen box. */}
      <div className="neck-scroll guide-neck whole" ref={neckRef} tabIndex={0} role="region" aria-label="Scale neck, scrolls sideways on small screens">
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
        <KeyPicker roots={DRILL_ROOTS} value={root} onChange={setRoot} solfege={solfege} />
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
        Every shape is movable: the dot marked 1 is the root. Slide it to any fret and the grip becomes that chord.
      </p>
      <div className="card">
        {!checking
          ? <button className="btn primary" onClick={() => setChecking(true)}><Mic /> Check my playing of {dchord(root, sym, solfege)}</button>
          : <ToneCheck key={root + sym} root={root} sym={sym} onComplete={() => recordPlaying(root, sym, { verified: true })} />}
      </div>
    </div>
  );
}
