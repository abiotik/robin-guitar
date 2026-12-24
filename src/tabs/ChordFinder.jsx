// Page pattern: detail. One chord at a time; the selected shape is the focus.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Play, Search, Square } from 'lucide-react';
import { ALL_CHORDS, CHORD_BY_SYM, DRILL_ROOTS, chordNotes, csym, dchord, ddeg, dn } from '../theory.js';
import { parseChord } from '../charts.js';
import { soundingMidis, voicingsFor } from '../chordFinder.js';
import { playChord, playMelodic, stopAll } from '../audio.js';
import { useSettings } from '../settings.js';
import { recordPlaying } from '../storage.js';
import FretDiagram, { revealDelays } from '../components/FretDiagram.jsx';
import KeyPicker from '../components/KeyPicker.jsx';
import { usePhone } from '../hooks.js';

const KEY = 'gl-chord-finder';
const COMMON = ['', 'm', '7', 'maj7', 'm7', 'sus4', 'm7b5', 'dim7'];
const NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];

function loadChoice() {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (c && DRILL_ROOTS.includes(c.root) && Object.hasOwn(CHORD_BY_SYM, c.sym)) return c;
  } catch { /* first visit */ }
  return { root: 'A', sym: 'm7' };
}

export default function ChordFinder() {
  const { settings } = useSettings();
  const solfege = !!settings.solfege;
  const [choice, setChoice] = useState(loadChoice);
  const { root, sym } = choice;
  const [shape, setShape] = useState(0);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [labels, setLabels] = useState('deg');
  const [sounding, setSounding] = useState(-1); // string index ringing in "one string at a time"; 6 = whole chord
  const [played, setPlayed] = useState(false);
  const timers = useRef([]);
  const phone = usePhone();
  const list = useMemo(() => voicingsFor(root, sym), [root, sym]);
  const v = list[Math.min(shape, list.length - 1)];

  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; stopAll(); setSounding(-1); };
  useEffect(() => () => { timers.current.forEach(clearTimeout); stopAll(); }, []);
  useEffect(() => {
    stop(); setPlayed(false);
    try { localStorage.setItem(KEY, JSON.stringify(choice)); } catch { /* still works without saving */ }
  }, [choice]);
  useEffect(() => { stop(); }, [shape]);

  const choose = (next) => { setChoice((c) => ({ ...c, ...next })); setShape(0); setError(''); };
  const find = (e) => {
    e.preventDefault();
    if (!query.trim()) { setError('Enter a chord name, such as Am7.'); return; }
    const r = parseChord(query);
    if (r.error || !DRILL_ROOTS.includes(r.root)) { setError('Try a name like Am7, F, B♭7 or Cmaj7.'); return; }
    choose({ root: r.root, sym: r.sym }); setQuery('');
  };

  const strings = v.frets.map((f, s) => (f === null ? null : s)).filter((s) => s !== null);
  const strum = async () => {
    if (sounding !== -1) { stop(); return; }
    stop();
    if (!(await playChord(soundingMidis(v), 2.4))) return;
    setSounding(6); timers.current.push(setTimeout(() => setSounding(-1), 2400));
  };
  const pick = async () => {
    if (sounding !== -1) { stop(); return; }
    stop();
    const gap = 0.55;
    if (!(await playMelodic(soundingMidis(v), gap, 0.5))) return;
    strings.forEach((s, i) => timers.current.push(setTimeout(() => setSounding(s), i * gap * 1000)));
    timers.current.push(setTimeout(() => setSounding(-1), strings.length * gap * 1000 + 200));
  };

  const dots = v.frets.map((f, s) => (f === null ? null : {
    string: s, fret: f, spec: v.degs[s], isRoot: v.degs[s] === '1',
    active: sounding === s || sounding === 6,
    label: labels === 'deg' ? ddeg(v.degs[s]) : dn(chordNotes(root, sym)[CHORD_BY_SYM[sym].d.indexOf(v.degs[s])], solfege),
  })).filter(Boolean);
  // Dots pop in two at a time; each note chip lights up as its first dot lands.
  const revealKey = `${root}${sym}:${Math.min(shape, list.length - 1)}`;
  const dotDelay = revealDelays(dots);
  const chipDelay = (spec) => Math.min(...dots.map((d, i) => (d.spec === spec ? dotDelay[i] : Infinity)));
  const muted = v.frets.map((f, s) => (f === null ? s : null)).filter((s) => s !== null);
  const title = dchord(root, sym, solfege);
  const spelled = CHORD_BY_SYM[sym].d.map((spec, i) => ({ spec, note: dn(chordNotes(root, sym)[i], solfege), played: v.degs.includes(spec) }));
  const left = spelled.filter((x) => !x.played);
  const where = v.frets.map((f, s) => (f === null ? `${NAMES[s]}: not played` : `${NAMES[s]}: ${f === 0 ? 'open' : `fret ${f}`}`)).join('; ');

  return <div className="chord-finder">
    <h1>Find a chord</h1>
    <p className="sub">See where your fingers go, hear that exact shape, then play it yourself.</p>

    <form className="finder-search" onSubmit={find} role="search">
      <label htmlFor="chord-query">Chord name</label>
      <div className="finder-search-row">
        <input id="chord-query" type="text" value={query} onChange={(e) => { setQuery(e.target.value); setError(''); }}
          onFocus={() => setError('')} onBlur={() => {
            if (query.trim() && parseChord(query).error) setError('Try a name like Am7, F, B♭7 or Cmaj7.');
          }}
          placeholder="Am7"  autoComplete="off" autoCapitalize="off" spellCheck="false" aria-describedby={error ? 'chord-query-error' : undefined} aria-invalid={!!error} />
        <button className="btn" type="submit"><Search aria-hidden="true" /> Find</button>
      </div>
      {error && <p id="chord-query-error" className="field-error" role="alert">{error}</p>}
    </form>

    <div className="finder-pickers">
      <KeyPicker roots={DRILL_ROOTS} value={root} onChange={(r) => choose({ root: r })} solfege={solfege} />
      <div className="row finder-quality">
        <span className="muted">Type</span>
        {!phone && <div className="seg" role="group" aria-label="Chord type">
          {COMMON.map((s) => <button key={s} className={s === sym ? 'active' : ''} aria-pressed={s === sym} onClick={() => choose({ sym: s })}>{csym(s) || 'maj'}</button>)}
        </div>}
        <label className="finder-more"><span className="sr-only">{phone ? 'Chord type' : 'More chord types'}</span>
          <select value={phone || !COMMON.includes(sym) ? sym : ''} onChange={(e) => e.target.value !== '' && choose({ sym: e.target.value })}>
            {!phone && <option value="">More types…</option>}
            {ALL_CHORDS.filter((c) => phone || !COMMON.includes(c.sym)).map((c) => <option key={c.sym} value={c.sym}>{c.name} ({csym(c.sym) || 'maj'})</option>)}
          </select>
        </label>
      </div>
    </div>

    <section className="card finder-detail" aria-labelledby="finder-title">
      <div className="finder-head">
        <div>
          <h2 id="finder-title">{title}</h2>
          <p className="finder-name">{CHORD_BY_SYM[sym].name}</p>
        </div>
        <p className="finder-spelling" role="img" key={revealKey} aria-label={`Notes in ${title}: ${spelled.map((x) => `${ddeg(x.spec)} ${x.note}`).join(', ')}`}>
          {spelled.map((x) => <span key={x.spec} className={x.played ? 'chip-in' : 'left-out'} style={x.played ? { animationDelay: `${chipDelay(x.spec) + 60}ms` } : undefined} aria-hidden="true"><b>{x.note}</b><small>{ddeg(x.spec)}</small></span>)}
        </p>
      </div>

      <div className="finder-shape-nav">
        <button className="icon-btn" aria-label="Previous shape" data-tip="Previous shape" disabled={shape === 0} onClick={() => setShape(shape - 1)}><ChevronLeft aria-hidden="true" /></button>
        <p aria-live="polite"><b>{v.name}</b><span className="muted"> · <span className="nowrap">shape {Math.min(shape, list.length - 1) + 1} of {list.length}</span>{v.from > 0 ? ` · from fret ${v.from + 1}` : ''}</span></p>
        <button className="icon-btn" aria-label="Next shape" data-tip="Next shape" disabled={shape >= list.length - 1} onClick={() => setShape(shape + 1)}><ChevronRight aria-hidden="true" /></button>
      </div>

      <div className="finder-neck">
        <FretDiagram dots={dots} from={v.from} to={v.to} mutedStrings={muted} fretWidth={phone ? 64 : 104} reveal={revealKey}
          label={`${title}, ${v.name}. ${where}.`} />
      </div>
      <p className="muted small-text finder-desc">{v.desc}{left.length ? ` Leaves out the ${left.map((x) => ddeg(x.spec)).join(' and ')}.` : ''}</p>

      <div className="finder-actions">
        <button className="btn primary" onClick={strum}>{sounding === 6 ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}{sounding === 6 ? 'Stop' : 'Hear this shape'}</button>
        <button className="btn" onClick={pick}>{sounding >= 0 && sounding < 6 ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}{sounding >= 0 && sounding < 6 ? 'Stop' : 'One string at a time'}</button>
        <div className="seg" role="group" aria-label="Labels on the dots">
          <button className={labels === 'deg' ? 'active' : ''} aria-pressed={labels === 'deg'} onClick={() => setLabels('deg')}>Degrees</button>
          <button className={labels === 'note' ? 'active' : ''} aria-pressed={labels === 'note'} onClick={() => setLabels('note')}>Notes</button>
        </div>
      </div>
    </section>

    <section className="finder-practice" aria-labelledby="finder-practice-title">
      <h2 id="finder-practice-title" className="h-inline">Play it yourself</h2>
      <p className="muted">Play the strings one at a time and say each degree, then strum it four times slowly.</p>
      <button className="btn" disabled={played} onClick={() => { recordPlaying(root, sym); setPlayed(true); }}>
        {played ? <><Check aria-hidden="true" /> Saved as played</> : 'I played it'}
      </button>
    </section>
  </div>;
}
