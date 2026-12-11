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

// "Play it on your guitar": the last, optional step of a lesson. The
// microphone hears each note in turn (any octave) for up to 30 seconds.
// onDone({ hit, total }) after listening, onDone(null) when skipped.
export default function PlayStep({ targets, labels, onDone }) {
  const total = targets.length;
  const [hits, setHits] = useState(0);
  const [left, setLeft] = useState(PLAY_SECONDS);
  const [over, setOver] = useState(false);
  const tracker = useRef(createToneTracker(targets.map((m, i) => ({ pc: m % 12, label: labels[i] }))));
  const mic = useMicPitch({
    onFrame: ({ frequency }) => { const r = tracker.current.feed(frequency); if (r.event === 'hit') setHits(r.index); },
  });
  const stopMic = mic.stop;
  useEffect(() => () => stopAll(), []);
  useEffect(() => {
    if (!mic.listening || over) return undefined;
    const t = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(t);
  }, [mic.listening, over]);
  useEffect(() => { if (!over && (left <= 0 || hits >= total)) { setOver(true); stopMic(); } }, [left, hits, total, over, stopMic]);

  const skip = () => { stopMic(); onDone(null); };
  const dots = targets.map((m, i) => { const at = placeOf(m); return at && { ...at, label: labels[i], isRoot: i < hits, highlight: i === hits && !over }; }).filter(Boolean);
  const maxFret = Math.max(4, ...dots.map((d) => d.fret));
  return <section className="card learn-card play-step" aria-labelledby="play-title">
    <h2 className="learn-question" id="play-title">Play it on your guitar</h2>
    <p>Optional, about {PLAY_SECONDS} seconds. Play these notes in order, in any octave.</p>
    <ol className="play-notes" aria-label="Notes to play">
      {labels.map((l, i) => <li key={i} className={i < hits ? 'done' : i === hits && mic.listening ? 'now' : ''}>
        {i < hits && <Check aria-hidden="true" />}{l}{i < hits && <span className="visually-hidden"> (heard)</span>}
      </li>)}
    </ol>
    {/* Where to play them, right under the notes: a lesson-1 learner needs it before starting. */}
    <p className="muted small-text play-where">One place to play each note:</p>
    <FretDiagram dots={dots} from={0} to={maxFret} compact label="Where to play the notes" />
    {mic.listening && !over && <div className="play-timer">
      <div className="play-bar" aria-hidden="true"><span style={{ width: `${(100 * left) / PLAY_SECONDS}%` }} /></div>
      <span className="muted small-text">{left} s left</span>
    </div>}
    <p role="status" className="play-status">{over ? `You played ${hits} of ${total} notes.${hits < total ? ' The lesson counts either way.' : ''}`
      : mic.listening ? `Listening: ${hits} of ${total} heard.` : ''}</p>
    {mic.error && <p className="banner warn" role="alert">{mic.error}</p>}
    {!over && !mic.listening && <div className="play-start">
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
