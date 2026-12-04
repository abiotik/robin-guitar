import VerticalNeck from '../components/VerticalNeck.jsx';
import { DROP_SETS, dropVoicing } from '../dropVoicings.js';
import './boxes.css';
import React, { useState, useContext, useMemo, useRef, useEffect } from 'react';
import { Play, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import {
  CHORD_BY_SYM, SCALES, DRILL_ROOTS, TUNING, scalePositions, scaleBoxes,
  SHAPE_FAMILIES, gripFor, dn, ddeg, dchord, csym, chordNotes, noteForDegree,
} from '../theory.js';
import { playMelodic, playChord } from '../audio.js';
import FretDiagram from '../components/FretDiagram.jsx';
import ToneCheck from '../components/ToneCheck.jsx';
import { Mic } from 'lucide-react';
import { recordPlaying } from '../storage.js';

const INVERSIONS = ['Root position', 'First inversion', 'Second inversion', 'Third inversion'];
const GRIP_SYMS = ['maj7', '7', 'm7', 'm7b5', 'dim7', '6', '9', '13'];

export default function BoxesTab() {
  const solfege = useContext(SolfegeContext);
  const [mode, setMode] = useState('scales');

  return (
    <div className={mode === 'scales' ? 'boxes-page' : undefined}>
      <h1>Boxes &amp; grips</h1>
      <div className="seg" style={{ marginBottom: 16 }}>
        <button className={mode === 'scales' ? 'active' : ''} onClick={() => setMode('scales')}>Scale boxes</button>
        <button className={mode === 'grips' ? 'active' : ''} onClick={() => setMode('grips')}>Chord grips</button>
      </div>
      {mode === 'scales' ? <ScaleBoxes solfege={solfege} /> : <ChordGrips solfege={solfege} />}
    </div>
  );
}

function ScaleBoxes({ solfege }) {
  const [root, setRoot] = useState('A');
  const [scaleIdx, setScaleIdx] = useState(10); // Minor Pentatonic
  const [box, setBox] = useState(0); // -1 = full neck
  const [labels, setLabels] = useState('note'); // 'deg' | 'note'

  const scale = SCALES[scaleIdx];
  const positions = useMemo(() => scalePositions(root, scale.d), [root, scale]);
  const boxes = useMemo(() => scaleBoxes(root, scale.d), [root, scale]);
  const win = box >= 0 ? boxes[box] : null;

  const [drop, setDrop] = useState('');
  const [sym, setSym] = useState('maj7');
  const [inversion, setInversion] = useState(0);
  const [setIndex, setSetIndex] = useState(0);
  const dialog = useRef(null);
  const isViewer = () => window.location.hash === '#/boxes/choose';
  const openedHere = useRef(false);
  useEffect(() => {
    const d = dialog.current;
    const sync = () => {
      if (isViewer() && !d.open) d.showModal();
      else if (!isViewer() && d.open) d.close();
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  const open = () => { openedHere.current = true; window.location.hash = '/boxes/choose'; };
  const close = () => {
    if (openedHere.current) history.back();
    else window.location.replace('#/boxes');
    openedHere.current = false;
  };
  const strings = drop ? DROP_SETS[drop][setIndex] : [];
  const notes = drop ? dropVoicing(root, sym, drop, inversion, strings) : positions;
  const active = !drop && win ? notes.filter(n => n.fret >= win.from && n.fret <= win.to) : notes;
  const dots = active.map(n => ({...n, label: labels === 'deg' ? ddeg(n.spec) : dn(n.note, solfege)}));
  const from = drop ? Math.min(...active.map(n => n.fret)) : win?.from ?? 0;
  const to = drop ? Math.max(...active.map(n => n.fret)) : win?.to ?? 15;
  const muted = drop ? TUNING.map((_, i) => i).filter(i => !strings.includes(i)) : [];
  const title = drop ? dchord(root,sym,solfege) + (drop === 'drop2' ? ' · Drop 2' : ' · Drop 3') : dn(root,solfege) + ' ' + scale.name;
  function play() {
    if (drop) return playChord(notes.map(n => n.midi), 2.4);
    const pitches = active.map(n => TUNING[n.string] + n.fret);
    const roots = active.filter(n => n.isRoot).map(n => TUNING[n.string] + n.fret);
    const low = roots.length ? Math.min(...roots) : Math.min(...pitches);
    playMelodic([...new Set(pitches)].sort((a,b) => a-b).filter(m => m >= low).slice(0,17), .26, .24);
  }
  const controls = <div className="box-fields">
    <label>Root<select aria-label="Root" value={root} onChange={e => setRoot(e.target.value)}>{DRILL_ROOTS.map(r => <option key={r} value={r}>{dn(r, solfege)}</option>)}</select></label>
    <label>Scale or voicing<select aria-label="Scale or voicing" value={drop || scaleIdx} onChange={e => {
      const value = e.target.value;
      if (DROP_SETS[value]) { setDrop(value); setSetIndex(0); }
      else { setDrop(''); setScaleIdx(Number(value)); setBox(0); }
    }}>
      <optgroup label="Scales">{SCALES.map((s,i) => <option key={s.name} value={i}>{s.name}</option>)}</optgroup>
      <optgroup label="Drop voicings"><option value="drop2">Drop 2</option><option value="drop3">Drop 3</option></optgroup>
    </select></label>
    {drop ? <>
      <label>Chord<select aria-label="Chord" value={sym} onChange={e => setSym(e.target.value)}>{['maj7','7','m7','m7b5','dim7','mMaj7'].map(k => <option key={k} value={k}>{CHORD_BY_SYM[k].name}</option>)}</select></label>
      <label>Inversion<select aria-label="Inversion" value={inversion} onChange={e => setInversion(Number(e.target.value))}>{INVERSIONS.map((name,i) => <option value={i} key={name}>{name}</option>)}</select></label>
      <label>Strings<select aria-label="Strings" value={setIndex} onChange={e => setSetIndex(Number(e.target.value))}>{DROP_SETS[drop].map((set,i) => <option key={i} value={i}>{set.map(s => 6-s).join(' · ')}</option>)}</select></label>
    </> : <label>Position<select aria-label="Position" value={box} onChange={e => setBox(Number(e.target.value))}><option value={-1}>Full neck</option>{boxes.map((b,i) => <option key={i} value={i}>{b.name}</option>)}</select></label>}
  </div>;
  const position = drop ? INVERSIONS[inversion] : win?.name ?? 'Full neck';
  function move(step) {
    if (drop) setInversion((inversion + step + 4) % 4);
    else setBox((box + step + boxes.length) % boxes.length);
  }
  return <section className="box-explorer">
    <button className="box-title" onClick={open} aria-haspopup="dialog">{title}<ChevronDown size={22}/></button>
    <p className="box-caption" aria-live="polite">{position} · Frets {from}–{to}</p>
    <VerticalNeck dots={dots} from={from} to={to} solfege={solfege} muted={muted} title={title}/>
    <div className="box-tools">
      <span className="box-key">{dn(root, solfege)} = root</span>
      <button aria-label="Show scale degrees" aria-pressed={labels === 'deg'} onClick={() => setLabels(labels === 'deg' ? 'note' : 'deg')}>{labels === 'deg' ? 'Degrees' : 'Notes'} ⇄</button>
      <button onClick={play} aria-label={'Play ' + (drop ? 'voicing' : 'scale')}><Play size={17}/> Play</button>
    </div>
    {(drop || win) && <div className="box-nav">
      <button onClick={() => move(-1)}><ChevronLeft size={18}/> Previous {drop ? 'inversion' : 'box'}</button>
      <button onClick={() => move(1)}>Next {drop ? 'inversion' : 'box'} <ChevronRight size={18}/></button>
    </div>}
    <dialog className="box-picker" ref={dialog} aria-labelledby="box-picker-title" onCancel={e => { e.preventDefault(); close(); }}>
      <h2 id="box-picker-title">Choose a shape</h2>
      {controls}
      <p className="box-tones">{(drop ? notes.map(n => n.spec) : scale.d).map(spec => ddeg(spec) + ' · ' + dn(noteForDegree(root,spec), solfege)).join('　')}</p>
      <button className="box-done" onClick={close}>Done</button>
    </dialog>
  </section>;
}

function ChordGrips({ solfege }) {
  const [root, setRoot] = useState('C');
  const [sym, setSym] = useState('m7');
  const [checking, setChecking] = useState(false);

  return (
    <div>
      <div className="card" style={{ marginBottom: 14 }}>
        <div className="row" style={{ marginBottom: 10 }}>
          <span className="muted">Root</span>
          <div className="seg">
            {DRILL_ROOTS.map((r) => (
              <button key={r} className={r === root ? 'active' : ''} onClick={() => setRoot(r)}>{dn(r, solfege)}</button>
            ))}
          </div>
        </div>
        <div className="row">
          <span className="muted">Chord</span>
          <div className="seg">
            {GRIP_SYMS.map((s) => (
              <button key={s} className={s === sym ? 'active' : ''} onClick={() => setSym(s)}>{csym(s) || 'maj'}</button>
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
      <p className="muted small-text" style={{ marginTop: 10 }}>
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
