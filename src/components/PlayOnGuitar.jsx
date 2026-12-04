import React, { useContext, useEffect, useState } from 'react';
import { Mic, Check, Volume2 } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { SHAPE_FAMILIES, gripFor, dchord, ddeg, CHORD_BY_SYM, scalePositions } from '../theory.js';
import { playChord } from '../audio.js';
import { recordPlaying } from '../storage.js';
import FretDiagram from './FretDiagram.jsx';
import ToneCheck from './ToneCheck.jsx';
import { useKeepAwake } from '../keepAwake.js';

// Triad shapes on the D–G–B strings (offsets from the root on the D string).
const TRIADS = {
  '': { frets: [null, null, 0, -1, -2, null], degs: [null, null, '1', '3', '5', null] },
  m: { frets: [null, null, 0, -2, -2, null], degs: [null, null, '1', 'b3', '5', null] },
  dim: { frets: [null, null, 0, -2, -3, null], degs: [null, null, '1', 'b3', 'b5', null] },
  aug: { frets: [null, null, 0, -1, -1, null], degs: [null, null, '1', '3', '#5', null] },
  sus2: { frets: [null, null, 0, -3, -2, null], degs: [null, null, '1', '2', '5', null] },
  sus4: { frets: [null, null, 0, 0, -2, null], degs: [null, null, '1', '4', '5', null] },
};

export function gripForChord(root, sym) {
  const family = SHAPE_FAMILIES.find((f) => f.shapes[sym]);
  const shape = family?.shapes[sym] || TRIADS[sym];
  return shape ? gripFor(shape, family ? family.anchor : 2, root) : null;
}

// "Put it on the guitar": a grip (or the chord tones on the neck), a
// microphone check that hears each chord tone, and a self-report fallback.
export default function PlayOnGuitar({ root, sym, onPlayed }) {
  const solfege = useContext(SolfegeContext);
  const [played, setPlayed] = useState(null); // null | 'self' | 'mic'
  const [checking, setChecking] = useState(false);
  useKeepAwake(true); // the player reads this grip with both hands on the guitar
  useEffect(() => { setPlayed(null); setChecking(false); }, [root, sym]);

  const grip = gripForChord(root, sym);
  const dots = grip
    ? grip.frets.flatMap((f, s) => (f === null ? [] : [{ string: s, fret: f, label: ddeg(grip.degs[s]), isRoot: grip.degs[s] === '1', spec: grip.degs[s] }]))
    : scalePositions(root, CHORD_BY_SYM[sym].d, 12).map((p) => ({ ...p, label: ddeg(p.spec) }));
  const frets = grip ? grip.frets.filter((f) => f !== null) : [0, 11];
  const lo = grip ? Math.max(0, Math.min(...frets) - 1) : 0;
  const hi = grip ? Math.max(lo + 4, Math.max(...frets) + 1) : 12;

  const save = (how) => {
    if (played === 'mic' || (played === 'self' && how === 'self')) return;
    recordPlaying(root, sym, { verified: how === 'mic', upgrade: played === 'self' });
    setPlayed(how);
    onPlayed?.(how);
  };

  return (
    <section className="card playing-card">
      <span className="eyebrow">Put it on the guitar</span>
      <h3>{dchord(root, sym, solfege)} · {grip ? 'play this grip' : 'find the chord tones'}</h3>
      <p className="muted">{grip ? 'Play only the marked strings. Say each degree as you play it, then strum the chord four times slowly.' : 'Find each marked chord tone on the neck, then build a comfortable voicing.'}</p>
      <FretDiagram dots={dots} from={lo} to={hi} mutedStrings={grip ? grip.frets.flatMap((f, s) => (f === null ? [s] : [])) : []} compact />
      <div className="row">
        {grip && <button className="btn" onClick={() => playChord(grip.midis)}><Volume2 /> Hear this grip</button>}
        {!checking && played !== 'mic' && <button className="btn primary" onClick={() => setChecking(true)}><Mic /> Check my playing</button>}
        <button className="btn" disabled={!!played} onClick={() => save('self')}>
          {played ? <><Check /> {played === 'mic' ? 'Checked by microphone' : 'Saved as played'}</> : 'I played it (no microphone)'}
        </button>
      </div>
      {checking && <ToneCheck key={root + sym} root={root} sym={sym} onComplete={() => save('mic')} />}
      <p className="muted small-text">Playing practice is tracked separately from quiz mastery. The microphone check counts as verified practice.</p>
    </section>
  );
}
