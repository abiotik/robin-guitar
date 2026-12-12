import React, { useContext, useEffect, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { SHAPE_FAMILIES, gripFor, dchord, ddeg, CHORD_BY_SYM, scalePositions } from '../theory.js';
import { playChord } from '../audio.js';
import { recordPlaying } from '../storage.js';
import FretDiagram from './FretDiagram.jsx';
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
// and an "I played it" button. Nothing listens to the guitar.
export default function PlayOnGuitar({ root, sym, onPlayed }) {
  const solfege = useContext(SolfegeContext);
  const [played, setPlayed] = useState(false);
  useKeepAwake(true); // the player reads this grip with both hands on the guitar
  useEffect(() => { setPlayed(false); }, [root, sym]);

  const grip = gripForChord(root, sym);
  const dots = grip
    ? grip.frets.flatMap((f, s) => (f === null ? [] : [{ string: s, fret: f, label: ddeg(grip.degs[s]), isRoot: grip.degs[s] === '1', spec: grip.degs[s] }]))
    : scalePositions(root, CHORD_BY_SYM[sym].d, 12).map((p) => ({ ...p, label: ddeg(p.spec) }));
  const frets = grip ? grip.frets.filter((f) => f !== null) : [0, 11];
  const lo = grip ? Math.max(0, Math.min(...frets) - 1) : 0;
  const hi = grip ? Math.max(lo + 4, Math.max(...frets) + 1) : 12;

  const save = () => {
    if (played) return;
    recordPlaying(root, sym);
    setPlayed(true);
    onPlayed?.();
  };

  return (
    <section className="card playing-card">
      <span className="eyebrow">Put it on the guitar</span>
      <h3>{dchord(root, sym, solfege)} · {grip ? 'play this grip' : 'find the chord tones'}</h3>
      <p className="muted">{grip ? 'Play only the marked strings. Say each degree as you play it, then strum the chord four times slowly.' : 'Find each marked chord tone on the neck, then build a comfortable voicing.'}</p>
      <FretDiagram dots={dots} from={lo} to={hi} mutedStrings={grip ? grip.frets.flatMap((f, s) => (f === null ? [s] : [])) : []} compact reveal={grip ? root + sym : undefined} />
      <div className="row">
        {grip && <button className="btn" onClick={() => playChord(grip.midis)}><Volume2 /> Hear this grip</button>}
        <button className="btn primary" disabled={played} onClick={save}>
          {played ? <><Check /> Saved as played</> : 'I played it'}
        </button>
      </div>
      <p className="muted small-text">Playing practice is tracked separately from quiz mastery.</p>
    </section>
  );
}
