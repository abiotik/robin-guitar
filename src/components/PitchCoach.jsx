import React, { useRef, useState } from 'react';
import { Mic, MicOff, Volume2 } from 'lucide-react';
import { midiFrequency, noteName } from '../pitch.js';
import { playMelodic, startMetronome, stopAll } from '../audio.js';
import { useMicPitch } from '../mic.js';
import { useTransportRunning } from '../hooks.js';
import NumberField from './NumberField.jsx';
import { useSettings } from '../settings.js';
import { solfegeText } from '../theory.js';

// Single-note check: compares what the microphone hears with a target note.
// Any octave of the right note counts (a root can be played on any string).
// The optional rhythm check estimates timing against a click.
// hideName: keep the target's name out of sight while it is the answer to a
// question on screen (Fretboard's Name the note), until that is answered.
export default function PitchCoach({ targetMidi = 40, title, hideName = false }) {
  const { settings } = useSettings();
  const nameOf = (m) => solfegeText(noteName(m), settings.solfege); // Do Ré Mi setting
  const [reading, setReading] = useState(null);
  const [rhythm, setRhythm] = useState(false);
  const [timing, setTiming] = useState(null);
  const [bpm, setBpm] = useState(80);
  const [msg, setMsg] = useState('');
  const clock = useRef(null);
  const onset = useRef({ prev: 0, last: 0 });
  const transport = useTransportRunning();

  const mic = useMicPitch({
    onFrame: ({ frequency, rms, now }) => {
      setReading(frequency ? { frequency, midi: 69 + 12 * Math.log2(frequency / 440) } : null);
      const c = clock.current; const o = onset.current;
      if (c && rms > 0.02 && rms > o.prev * 1.7 && now - o.last > 180) {
        const interval = 60000 / c.bpm;
        const elapsed = now - c.time;
        if (elapsed >= interval * 4) setTiming(Math.round(elapsed - Math.round(elapsed / interval) * interval));
        o.last = now;
      }
      o.prev = rms;
    },
  });

  if (targetMidi == null) return null;
  const stopRhythm = () => { stopAll(); clock.current = null; setRhythm(false); setTiming(null); };
  const startRhythm = async () => {
    setTiming(null); clock.current = null;
    try {
      await startMetronome(bpm, '4n', { onTick: () => { if (!clock.current) clock.current = { time: performance.now(), bpm }; } });
      setRhythm(true);
    } catch { setMsg('Could not start the click. Try again.'); }
  };
  const stopMic = () => { if (rhythm) stopRhythm(); mic.stop(); setReading(null); };

  // cents to the nearest octave of the target pitch class
  let cents = null; let octaveOff = 0;
  if (reading) {
    const raw = 1200 * Math.log2(reading.frequency / midiFrequency(targetMidi));
    octaveOff = Math.round(raw / 1200);
    cents = Math.round(raw - octaveOff * 1200);
  }
  const verdict = cents === null ? null : Math.abs(cents) <= 15 ? 'ok' : Math.abs(cents) > 100 ? 'other' : 'close';

  return (
    <section className="pitch-coach">
      <h3>{title || 'Check the note'}{!hideName && <> · <span className="accent">{nameOf(targetMidi).replace(/-?\d+$/, '')}</span></>}</h3>
      <p className="muted small-text">Play the note on your guitar; any octave counts. Sound is analysed on this device and never recorded or uploaded.</p>
      <div className="row">
        <button className={`btn ${mic.listening ? '' : 'primary'}`} disabled={mic.pending} onClick={mic.listening ? stopMic : mic.start}>
          {mic.listening ? <><MicOff /> Stop microphone</> : <><Mic /> {mic.pending ? 'Connecting…' : 'Use microphone'}</>}
        </button>
        <button className="btn" onClick={() => playMelodic([targetMidi], 0.4, 1)}><Volume2 /> Hear the note</button>
      </div>
      {(mic.error || msg) && <p className="banner warn" role="alert">{mic.error || msg}</p>}
      {mic.listening && (
        <div className={`pitch-reading ${verdict || ''}`} role="status" aria-live="polite">
          {reading ? (
            <>
              <strong>{nameOf(reading.midi)}</strong>
              <span>{verdict === 'ok' ? `On target${octaveOff ? ` (${octaveOff > 0 ? 'higher' : 'lower'} octave)` : ''}`
                : verdict === 'other' ? hideName ? 'Not that note yet. Find it on the neck.' : `Not ${nameOf(targetMidi).replace(/-?\d+$/, '')} yet — find it on the neck`
                  : `${Math.abs(cents)} cents ${cents < 0 ? 'flat' : 'sharp'}`}</span>
            </>
          ) : <span className="muted">Listening for a clear, sustained note…</span>}
        </div>
      )}
      {mic.listening && (
        <details className="rhythm-check">
          <summary>Rhythm check (optional)</summary>
          <div className="row">
            <label className="row tight">Tempo <NumberField min={40} max={180} value={bpm} disabled={rhythm} onChange={setBpm} /> bpm</label>
            <button className="btn" onClick={rhythm ? stopRhythm : startRhythm}>{rhythm ? 'Stop rhythm check' : 'Start rhythm check'}</button>
          </div>
          {!rhythm && transport && <p className="muted small-text">Starting the rhythm check stops the backing track that is playing.</p>}
          {rhythm && <p role="status">{timing === null ? 'Listen to four clicks, then pluck on each beat.' : Math.abs(timing) <= 65 ? 'On the beat' : `${Math.abs(timing)} ms ${timing < 0 ? 'early' : 'late'}`}</p>}
          <p className="muted small-text">Use headphones. Timing is an estimate: microphone and speaker delay affect it. It never changes mastery scores.</p>
        </details>
      )}
    </section>
  );
}
