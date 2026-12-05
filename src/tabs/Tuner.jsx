import React, { useRef, useState } from 'react';
import { Mic, MicOff, Volume2, Check } from 'lucide-react';
import { useMicPitch, NOTE_NAMES_SHARP, freqToMidi } from '../mic.js';
import { playMelodic } from '../audio.js';
import { useSettings } from '../settings.js';
import NumberField from '../components/NumberField.jsx';

const TUNINGS = [
  { name: 'Standard', strings: [40, 45, 50, 55, 59, 64] },
  { name: 'Drop D', strings: [38, 45, 50, 55, 59, 64] },
  { name: 'Half step down', strings: [39, 44, 49, 54, 58, 63] },
  { name: 'DADGAD', strings: [38, 45, 50, 55, 57, 62] },
  { name: 'Open G', strings: [38, 43, 50, 55, 59, 62] },
];
const nameOf = (m) => `${NOTE_NAMES_SHARP[((Math.round(m) % 12) + 12) % 12]}${Math.floor(Math.round(m) / 12) - 1}`;
const IN_TUNE = 5; // cents

export default function TunerTab() {
  const { settings, update } = useSettings();
  const a4 = settings.a4 || 440;
  const [tuningIdx, setTuningIdx] = useState(0);
  const [reading, setReading] = useState(null); // { midi, cents, freq }
  const history = useRef([]);
  const lastHeard = useRef(0);
  const tuning = TUNINGS[tuningIdx];

  const mic = useMicPitch({
    onFrame: ({ frequency, now }) => {
      if (frequency && frequency > 60 && frequency < 1400) {
        const h = history.current; h.push(frequency); if (h.length > 5) h.shift();
        const sorted = [...h].sort((x, y) => x - y);
        const f = sorted[Math.floor(sorted.length / 2)]; // median: ignores pick attack glitches
        const m = freqToMidi(f, a4);
        setReading({ midi: Math.round(m), cents: Math.round((m - Math.round(m)) * 100), freq: f });
        lastHeard.current = now;
      } else if (now - lastHeard.current > 1500) {
        history.current = []; setReading(null);
      }
    },
  });

  const target = reading ? tuning.strings.reduce((best, s) => (Math.abs(s - reading.midi) < Math.abs(best - reading.midi) ? s : best), tuning.strings[0]) : null;
  const cents = reading?.cents ?? 0;
  const inTune = reading && Math.abs(cents) <= IN_TUNE;
  const angle = Math.max(-50, Math.min(50, cents)) * 1.6; // degrees

  return (
    <div>
      <h1>Tuner</h1>
      <p className="sub">Chromatic tuner. Play one string at a time and let it ring. Sound is analysed on this device only.</p>

      <section className={`card tuner ${inTune ? 'in-tune' : ''}`}>
        <div className="tuner-dial" aria-hidden="true">
          <svg viewBox="0 0 240 132">
            <path d="M20 120 A100 100 0 0 1 220 120" fill="none" stroke="var(--border)" strokeWidth="10" strokeLinecap="round" />
            <path d="M111 21 A100 100 0 0 1 129 21" fill="none" stroke={inTune ? 'var(--green)' : 'var(--border-strong)'} strokeWidth="10" />
            {[-50, -25, 0, 25, 50].map((c) => {
              const a = (c * 1.6 - 90) * Math.PI / 180;
              return <line key={c} x1={120 + 84 * Math.cos(a)} y1={120 + 84 * Math.sin(a)} x2={120 + 74 * Math.cos(a)} y2={120 + 74 * Math.sin(a)} stroke="var(--muted)" strokeWidth="2" />;
            })}
            <g style={{ transform: `rotate(${reading ? angle : 0}deg)`, transformOrigin: '120px 120px', transition: 'transform .1s ease-out', opacity: reading ? 1 : 0.25 }}>
              <line x1="120" y1="120" x2="120" y2="30" stroke={inTune ? 'var(--green)' : reading ? 'var(--amber)' : 'var(--muted)'} strokeWidth="4" strokeLinecap="round" />
            </g>
            <circle cx="120" cy="120" r="8" fill="var(--text)" />
          </svg>
        </div>
        <div className="tuner-readout" role="status" aria-live="polite">
          {mic.listening ? (reading ? (
            <>
              <strong className="tuner-note">{NOTE_NAMES_SHARP[((reading.midi % 12) + 12) % 12]}<sub>{Math.floor(reading.midi / 12) - 1}</sub></strong>
              <span className="tuner-cents">{inTune ? <><Check aria-hidden="true" className="inline-icon" /> In tune</> : `${Math.abs(cents)} cents ${cents < 0 ? 'flat — tighten' : 'sharp — loosen'}`}</span>
              <span className="muted small-text">{reading.freq.toFixed(1)} Hz{target != null && target !== reading.midi ? ` · nearest string ${nameOf(target)}` : ''}</span>
            </>
          ) : <span className="muted">Listening… play a single string.</span>) : <span className="muted">Start the microphone to tune.</span>}
        </div>
        <div className="row center">
          <button className={`btn ${mic.listening ? '' : 'primary'} big`} disabled={mic.pending} onClick={mic.listening ? mic.stop : mic.start}>
            {mic.listening ? <><MicOff /> Stop microphone</> : <><Mic /> {mic.pending ? 'Connecting…' : 'Start tuning'}</>}
          </button>
        </div>
        {mic.error && <p className="banner warn" role="alert">{mic.error}</p>}
      </section>

      <section className="card">
        <div className="row spread">
          <h2 className="h-inline">Strings</h2>
          <label className="row tight">Tuning
            <select value={tuningIdx} onChange={(e) => setTuningIdx(Number(e.target.value))}>
              {TUNINGS.map((t, i) => <option key={t.name} value={i}>{t.name}</option>)}
            </select>
          </label>
        </div>
        <p className="muted small-text">Tap a string to hear its reference pitch (tuned to A4 = {a4} Hz).</p>
        <div className="string-row">
          {tuning.strings.map((m, i) => (
            <button key={i} className={`string-btn ${reading && target === m && reading.midi === m ? (inTune ? 'ok' : 'near') : ''}`}
              onClick={() => playMelodic([m], 0.1, 2.2, 'guitar', { a4 })} aria-label={`Play string ${6 - i}, ${nameOf(m)}`}>
              <Volume2 aria-hidden="true" />
              <b>{nameOf(m).replace(/\d+$/, '')}</b><small>{6 - i} · {nameOf(m)}</small>
            </button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 14 }}>
          <label className="row tight">Reference A4
            <NumberField min={415} max={466} value={a4} onChange={(v) => update({ a4: v })} aria-label="Reference A4 in hertz" /> Hz
          </label>
          {a4 !== 440 && <button className="btn small" onClick={() => update({ a4: 440 })}>Reset to 440</button>}
        </div>
      </section>
    </div>
  );
}
