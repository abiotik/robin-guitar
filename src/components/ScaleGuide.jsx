import React, { useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { guideAt } from '../guide.js';
import { SCALES, scalePositions, dchord, dn, ddeg, scaleNotes, pc as pcOf } from '../theory.js';
import FretDiagram from './FretDiagram.jsx';

const SC = Object.fromEntries(SCALES.map((s) => [s.name, s]));
const WINDOWS = [[0, 15, 'Whole neck'], [0, 4, 'Frets 0–4'], [2, 6, 'Frets 2–6'], [4, 8, 'Frets 4–8'], [7, 11, 'Frets 7–11'], [9, 13, 'Frets 9–13'], [11, 15, 'Frets 11–15']];
const pref = (k, d) => { try { return JSON.parse(localStorage.getItem('gl-guide-v1'))?.[k] ?? d; } catch { return d; } };

// What to play over the current chord: a scale that holds every chord tone,
// shown on the neck with the chord tones marked, plus the next chord.
export default function ScaleGuide({ bars, bar, chord, solfege }) {
  const [mode, setMode] = useState(() => pref('mode', 'scale')); // 'scale' | 'alt' | 'arp'
  const [win, setWin] = useState(() => pref('win', 0));
  const save = (patch) => { try { localStorage.setItem('gl-guide-v1', JSON.stringify({ mode, win, ...patch })); } catch { /* ignore */ } };
  const g = useMemo(() => guideAt(bars, bar, chord), [bars, bar, chord]);
  if (!g) return null;
  const nextG = guideAt(bars, g.next.bi, g.next.ci);
  const useMode = mode === 'alt' && !g.alt ? 'scale' : mode;
  const scaleName = useMode === 'alt' ? g.alt : g.scale;
  const [lo, hi] = WINDOWS[win];

  // scale (or chord-tone) positions, labelled with degrees of the chord root
  const tonePcs = new Set(g.tones.map((t) => t.pc));
  const positions = useMode === 'arp'
    ? scalePositions(g.chord.root, g.tones.map((t) => t.spec), 15)
    : scalePositions(g.chord.root, SC[scaleName].d, 15);
  const dots = positions
    .filter((p) => p.fret >= lo && p.fret <= hi)
    .map((p) => ({
      string: p.string, fret: p.fret, label: ddeg(p.spec).replace(/^1$/, 'R'), isRoot: p.spec === '1',
      // Chord tones take their chord-tone colour; the other scale notes stay neutral.
      spec: useMode === 'arp' || tonePcs.has(pcOf(p.note)) ? p.spec : undefined,
    }));

  return (
    <section className="card guide" aria-label="Scale guide">
      <div className="guide-head">
        <div>
          <span className="eyebrow">Now</span>
          <div className="guide-chord">{dchord(g.chord.root, g.chord.sym, solfege)}</div>
          <div className="guide-scale">{useMode === 'arp' ? 'Arpeggio (chord tones)' : `${dn(g.chord.root, solfege)} ${scaleName}`}</div>
        </div>
        <ArrowRight className="guide-arrow" aria-hidden="true" />
        <div className="guide-next">
          <span className="eyebrow">Next</span>
          <div>{dchord(g.next.root, g.next.sym, solfege)}</div>
          <small className="muted">{dn(g.next.root, solfege)} {nextG?.scale}</small>
        </div>
      </div>
      <div className="notes">
        {(useMode === 'arp' ? g.tones.map((t) => t.spec) : SC[scaleName].d).map((spec, i) => {
          const note = scaleNotes(g.chord.root, [spec])[0];
          const isTone = g.tones.some((t) => t.pc === pcOf(note));
          return <span key={spec + i} className={`note-chip ${spec === '1' ? 'root' : isTone ? 'hl' : ''}`}>{dn(note, solfege)}<small>{ddeg(spec)}</small></span>;
        })}
      </div>
      {useMode !== 'arp' && <p className="muted small-text">{g.why} Amber notes are chord tones: land on them on strong beats.</p>}
      <div className="toolbar">
        <div className="seg" aria-label="Guide mode">
          <button className={useMode === 'scale' ? 'active' : ''} aria-pressed={useMode === 'scale'} onClick={() => { setMode('scale'); save({ mode: 'scale' }); }}>Scale</button>
          <button className={useMode === 'alt' ? 'active' : ''} aria-pressed={useMode === 'alt'} disabled={!g.alt} title={g.alt ? `${g.alt}` : 'No alternative for this chord'} onClick={() => { setMode('alt'); save({ mode: 'alt' }); }}>Alternative{g.alt ? `: ${g.alt}` : ''}</button>
          <button className={useMode === 'arp' ? 'active' : ''} aria-pressed={useMode === 'arp'} onClick={() => { setMode('arp'); save({ mode: 'arp' }); }}>Arpeggio</button>
        </div>
        <select value={win} aria-label="Neck position" onChange={(e) => { const v = Number(e.target.value); setWin(v); save({ win: v }); }}>
          {WINDOWS.map((w, i) => <option key={w[2]} value={i}>{w[2]}</option>)}
        </select>
      </div>
      {/* Narrow screens: the whole neck keeps a readable size and scrolls sideways. */}
      <div className={`neck-scroll guide-neck ${lo === 0 && hi === 15 ? 'whole' : ''}`} tabIndex={0} role="region" aria-label="Scale guide neck">
        <FretDiagram dots={dots} from={lo === 0 ? 0 : lo - 1} to={hi} fretWidth={lo === 0 && hi === 15 ? 50 : 70} compact={hi - lo > 6}
          label={`${dchord(g.chord.root, g.chord.sym)}: ${useMode === 'arp' ? 'arpeggio' : scaleName} between frets ${lo} and ${hi}`} />
      </div>
    </section>
  );
}
