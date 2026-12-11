import React, { useEffect, useRef, useState } from 'react';
import { Check, Mic, Volume2 } from 'lucide-react';
import { useMicPitch } from '../mic.js';
import { createToneTracker } from '../tonecheck.js';
import { playMelodic, stopAll } from '../audio.js';
import { TUNING } from '../theory.js';
import { PLAY_SECONDS } from '../learner.js';
import FretDiagram from './FretDiagram.jsx';

// One comfortable place on the neck for a note: the lowest string where it
// sits within the first five frets, else the lowest fret anywhere.
function placeOf(midi) {
  for (let s = 0; s < 6; s++) { const f = midi - TUNING[s]; if (f >= 0 && f <= 4) return { string: s, fret: f }; }
  for (let s = 5; s >= 0; s--) { const f = midi - TUNING[s]; if (f >= 0 && f <= 12) return { string: s, fret: f }; }
  return null;
}

const STRING_NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];
const SHARP_NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
const NECK_HELP_KEY = 'gl-neck-help-seen';
const where = (at) => (at ? `string ${6 - at.string} (${STRING_NAMES[at.string]}), ${at.fret === 0 ? 'open, no finger' : `fret ${at.fret}`}` : 'any octave');

// "Play it on your guitar": the last, optional step of a lesson. The
// microphone hears each note in turn (any octave), for up to 30 seconds or,
// with "Take your time", without a timer. The next note's string and fret are
// shown and announced; a wrong note says what was heard.
// onDone({ hit, total }) after listening, onDone(null) when skipped.
export default function PlayStep({ targets, labels, onDone }) {
  const total = targets.length;
  const [hits, setHits] = useState(0);
  const [left, setLeft] = useState(PLAY_SECONDS);
  const [over, setOver] = useState(false);
  const [untimed, setUntimed] = useState(false);
  const [heard, setHeard] = useState(''); // what a wrong note sounded like
  const [neckHelp] = useState(() => { try { return !localStorage.getItem(NECK_HELP_KEY); } catch { return false; } });
  const tracker = useRef(createToneTracker(targets.map((m, i) => ({ pc: m % 12, label: labels[i] }))));
  const mic = useMicPitch({
    onFrame: ({ frequency }) => {
      const r = tracker.current.feed(frequency);
      if (r.event === 'hit') { setHits(r.index); setHeard(''); }
      if (r.event === 'wrong') setHeard(SHARP_NAMES[r.heardPc]);
    },
  });
  const stopMic = mic.stop;
  useEffect(() => () => stopAll(), []);
  // The neck explanation shows on the first play step only.
  useEffect(() => { if (neckHelp) try { localStorage.setItem(NECK_HELP_KEY, '1'); } catch { /* storage full */ } }, [neckHelp]);
  useEffect(() => {
    if (!mic.listening || over || untimed) return undefined;
    const t = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(t);
  }, [mic.listening, over, untimed]);
  useEffect(() => { if (!over && (left <= 0 || hits >= total)) { setOver(true); stopMic(); } }, [left, hits, total, over, stopMic]);

  const skip = () => { stopMic(); onDone(null); };
  const dots = targets.map((m, i) => { const at = placeOf(m); return at && { ...at, label: labels[i], isRoot: i < hits, highlight: i === hits && !over }; }).filter(Boolean);
  const maxFret = Math.max(4, ...dots.map((d) => d.fret));
  const nextAt = hits < total ? placeOf(targets[hits]) : null;
  const nextLine = hits < total ? `Next: ${labels[hits]}, ${where(nextAt)}.` : '';
  return <section className="card learn-card play-step" aria-labelledby="play-title">
    <h2 className="learn-question" id="play-title">Play it on your guitar</h2>
    <p>Optional, about {PLAY_SECONDS} seconds{untimed ? ', or as long as you like' : ''}. Play these notes in order, in any octave.</p>
    <ol className="play-notes" aria-label="Notes to play">
      {labels.map((l, i) => <li key={i} className={i < hits ? 'done' : i === hits && mic.listening ? 'now' : ''}>
        {i < hits && <Check aria-hidden="true" />}{l}{i < hits && <span className="visually-hidden"> (heard)</span>}
      </li>)}
    </ol>
    {/* Where to play them, right under the notes: a lesson-1 learner needs it before starting. */}
    {!over && <p className="play-next"><b>{nextLine}</b></p>}
    <p className="muted small-text play-where">One place to play each note{!over ? '; the next one is ringed' : ''}:</p>
    <FretDiagram dots={dots.map((d, i) => ({ ...d, active: i === hits && !over }))} from={0} to={maxFret} compact
      label={`Where to play the notes: ${targets.map((m, i) => `${labels[i]} on ${where(placeOf(m))}`).join('; ')}`} />
    {neckHelp && <p className="small-text neck-help"><b>Reading the neck:</b> each line is a string, seen as you look down at the guitar: the top line is the thin high E, the bottom line the thick low E. The numbers under it are frets; a dot on the left edge (0) means the open string, with no finger down.</p>}
    {mic.listening && !over && !untimed && <div className="play-timer">
      <div className="play-bar" aria-hidden="true"><span style={{ width: `${(100 * left) / PLAY_SECONDS}%` }} /></div>
      <span className="muted small-text">{left} s left</span>
    </div>}
    <p role="status" className="play-status">{over ? `You played ${hits} of ${total} notes.${hits < total ? ' The lesson counts either way.' : ''}`
      : mic.listening ? `Listening: ${hits} of ${total} heard. ${heard ? `Heard ${heard}, not ${labels[hits]} yet. ` : ''}${nextLine}` : ''}</p>
    {mic.error && <p className="banner warn" role="alert">{mic.error}</p>}
    {!over && !mic.listening && <div className="play-start">
      <label className="check"><input type="checkbox" checked={untimed} onChange={(e) => setUntimed(e.target.checked)} /> Take your time (no timer)</label>
      <button className="btn primary learn-main" onClick={mic.start} disabled={mic.pending}><Mic aria-hidden="true" /> Start listening</button>
      {/* Said right under the button that turns the microphone on. */}
      <p className="muted small-text">Sound is analysed on this device and never recorded or uploaded.</p>
    </div>}
    <div className="learn-actions">
      {over ? <button className="btn primary learn-main" onClick={() => onDone({ hit: hits, total })}>Continue</button>
        : mic.listening ? <button className="btn" onClick={() => { setOver(true); stopMic(); }}>I’m done</button>
          : <button className="btn" onClick={() => playMelodic(targets)}><Volume2 aria-hidden="true" /> Hear them</button>}
      {!over && <button className="btn ghost" onClick={skip}>{mic.error ? 'Continue without it' : 'Skip'}</button>}
    </div>
  </section>;
}
