import React, { useContext, useMemo, useRef, useState } from 'react';
import { Mic, MicOff, RotateCcw, Volume2, Check } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { CHORD_BY_SYM, noteForDegree, pc as pcOfNote, dn, ddeg, dchord, noteMidi } from '../theory.js';
import { useMicPitch } from '../mic.js';
import { createToneTracker } from '../tonecheck.js';
import { playMelodic, stopAll, isTransportRunning } from '../audio.js';
import { useSettings } from '../settings.js';

const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

// Microphone check: play the chord tones one at a time, low to high.
// Any octave counts. Completing it records verified playing practice.
export default function ToneCheck({ root, sym, onComplete }) {
  const solfege = useContext(SolfegeContext);
  const { settings } = useSettings();
  const targets = useMemo(() => CHORD_BY_SYM[sym].d.map((spec) => {
    const note = noteForDegree(root, spec);
    return { spec, note, pc: pcOfNote(note) };
  }), [root, sym]);
  const tracker = useRef(null);
  if (!tracker.current) tracker.current = createToneTracker(targets, { a4: settings.a4 || 440 });
  const [index, setIndex] = useState(0);
  const [heard, setHeard] = useState(null); // { pc, wrong }
  const completed = index >= targets.length;
  const doneRef = useRef(false);
  const mutedUntil = useRef(0); // ignore the microphone while the app itself plays a note
  const [stoppedBacking, setStoppedBacking] = useState(false);

  const mic = useMicPitch({
    onFrame: ({ frequency, now }) => {
      if (now < mutedUntil.current) { tracker.current.feed(null); return; }
      const r = tracker.current.feed(frequency);
      if (r.heardPc !== undefined) setHeard({ pc: r.heardPc, wrong: r.event === 'wrong' || (heard?.wrong && r.heardPc === heard.pc) });
      else if (!frequency) setHeard(null);
      if (r.event === 'hit') {
        setIndex(r.index);
        if (r.index >= targets.length && !doneRef.current) {
          doneRef.current = true;
          onComplete?.();
          setTimeout(() => mic.stop(), 300);
        }
      }
    },
  });

  const restart = () => { tracker.current.reset(); doneRef.current = false; setIndex(0); setHeard(null); };
  const target = targets[index];
  const hearTarget = () => {
    if (!target) return;
    mutedUntil.current = performance.now() + 2200; // the speaker must not count as playing
    playMelodic([noteMidi(target.note, 3) < 45 ? noteMidi(target.note, 4) : noteMidi(target.note, 3)], 0.4, 1.2);
  };
  // The backing track would be heard by the microphone, so it stops during the check.
  const startMic = () => {
    if (isTransportRunning()) { stopAll(); setStoppedBacking(true); }
    mic.start();
  };
  const heardName = heard ? dn(PC_NAMES[heard.pc], solfege) : null;

  return (
    <section className="tone-check" aria-label="Microphone chord-tone check">
      <h3>Play the chord tones · {dchord(root, sym, solfege)}</h3>
      <p className="muted small-text">Play each tone on its own, low to high, and let it ring for a moment. Any octave counts. Sound is analysed on this device only.</p>
      <ol className="tone-steps">
        {targets.map((t, i) => (
          <li key={t.spec} className={i < index ? 'done' : i === index ? 'current' : ''} aria-current={i === index ? 'step' : undefined}>
            {i < index ? <Check aria-hidden="true" /> : null}
            <b>{ddeg(t.spec)}</b><span>{dn(t.note, solfege)}</span>
          </li>
        ))}
      </ol>
      <div className="tone-status" role="status" aria-live="polite">
        {completed ? <span className="ok">All {targets.length} chord tones played ✓</span>
          : !mic.listening ? <span className="muted">Start the microphone, then play the {ddeg(target.spec)} ({dn(target.note, solfege)}).</span>
            : <>
              <span>Play the <b>{ddeg(target.spec)}</b> · <b className="accent">{dn(target.note, solfege)}</b></span>
              {heardName && <span className={heard.wrong ? 'bad' : 'muted'}>{heard.wrong ? `Heard ${heardName} — not ${dn(target.note, solfege)} yet` : `Hearing ${heardName}`}</span>}
            </>}
      </div>
      <div className="row">
        {!completed && (
          <button className={`btn ${mic.listening ? '' : 'primary'}`} disabled={mic.pending} onClick={mic.listening ? mic.stop : startMic}>
            {mic.listening ? <><MicOff /> Stop microphone</> : <><Mic /> {mic.pending ? 'Connecting…' : 'Start microphone check'}</>}
          </button>
        )}
        {!completed && target && <button className="btn" onClick={hearTarget}><Volume2 /> Hear {dn(target.note, solfege)}</button>}
        {index > 0 && <button className="btn ghost" onClick={restart}><RotateCcw /> Start over</button>}
      </div>
      {stoppedBacking && mic.listening && <p className="muted small-text">The backing track stopped so the microphone hears only your guitar.</p>}
      {mic.error && <p className="banner warn" role="alert">{mic.error}</p>}
    </section>
  );
}
