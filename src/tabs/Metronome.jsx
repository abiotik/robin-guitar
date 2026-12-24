import React, { useState, useEffect, useRef } from 'react';
import { Play, Square, Hand, TrendingUp } from 'lucide-react';
import { startMetronome, stopAll, setBpm } from '../audio.js';
import { useHotkeys, useTransportRunning } from '../hooks.js';
import NumberField from '../components/NumberField.jsx';

const SUBS = [
  { key: '4n', label: '♩', title: 'Quarter notes' },
  { key: '8n', label: '♫', title: 'Eighth notes' },
  { key: '8t', label: '3', title: 'Triplets', spoken: '3, triplets' }, // the name starts with the visible 3
  { key: '16n', label: '♬', title: 'Sixteenth notes' },
];
const METERS = [2, 3, 4, 5, 6, 7];
const TEMPO_NAMES = [[40, 'Grave'], [60, 'Largo'], [76, 'Adagio'], [108, 'Andante'], [120, 'Moderato'], [168, 'Allegro'], [200, 'Presto'], [999, 'Prestissimo']];
const tempoName = (b) => TEMPO_NAMES.find(([max]) => b < max)?.[1] || '';
const clamp = (v) => Math.min(260, Math.max(30, Math.round(v)));

export default function MetronomeTab() {
  const [bpm, setBpmState] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('gl-metro-bpm'));
      return Number.isFinite(saved) && saved ? clamp(saved) : 100;
    } catch { return 100; }
  });
  const [sub, setSub] = useState('4n');
  const [meter, setMeter] = useState(4);
  const [accent, setAccent] = useState(true);
  const [beat, setBeat] = useState(-1);
  const [bar, setBar] = useState(0);
  const [trainerOn, setTrainerOn] = useState(false);
  const [trainer, setTrainer] = useState({ every: 4, step: 2, max: 180 });
  const running = useTransportRunning();
  const mounted = useRef(true);
  const taps = useRef([]);
  // The running click reads the trainer at each downbeat: edits apply at the next bar.
  const trainerRef = useRef(null);
  trainerRef.current = trainerOn ? trainer : null;

  useEffect(() => () => { mounted.current = false; stopAll(); }, []);
  useEffect(() => { try { localStorage.setItem('gl-metro-bpm', String(bpm)); } catch { /* ignore */ } }, [bpm]);
  useEffect(() => { if (!running) { setBeat(-1); setBar(0); } }, [running]);

  // Accent, beats per bar and subdivision are read as the click runs, so a
  // change applies without stopping it or going back to beat 1.
  const liveRef = useRef(null);
  liveRef.current = { accent, beatsPerBar: meter, subdivision: sub };
  const start = () => {
    startMetronome(bpm, sub, {
      live: () => liveRef.current,
      trainer: () => trainerRef.current,
      onTick: (b, _down, barN) => { if (mounted.current) { setBeat(b); setBar(barN); } },
      onTempo: (v) => { if (mounted.current) setBpmState(v); },
    }).catch(() => { if (mounted.current) { setBeat(-1); window.dispatchEvent(new Event('audio-unavailable')); } });
  };
  const stop = () => stopAll();
  const toggle = () => (running ? stop() : start());
  const changeBpm = (v) => { const c = clamp(v); setBpmState(c); if (running) setBpm(c); };

  const tap = () => {
    const now = performance.now();
    const t = taps.current.filter((x) => now - x < 2500);
    t.push(now);
    taps.current = t.slice(-6);
    if (taps.current.length >= 2) {
      const gaps = taps.current.slice(1).map((x, i) => x - taps.current[i]);
      changeBpm(60000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length));
    }
  };

  useHotkeys({ ' ': toggle, PageDown: toggle, t: tap, ArrowUp: () => changeBpm(bpm + 1), ArrowDown: () => changeBpm(bpm - 1), '+': () => changeBpm(bpm + 5), '-': () => changeBpm(bpm - 5) });

  return (
    <div>
      <h1>Metronome</h1>
      <p className="sub">Set a tempo and press Start. Changes apply at once.</p>

      <section className="card metro">
        <div className="metro-top">
          <div className="bpm-big" aria-live="polite"><span>{bpm}</span><small>bpm · {tempoName(bpm)}</small></div>
          <div className="beat-dots" aria-hidden="true">
            {Array.from({ length: meter }, (_, b) => (
              <div key={b} className={`beat-dot ${b === beat ? 'on' : ''} ${b === 0 && accent ? 'accent' : ''}`} />
            ))}
          </div>
          {running && <span className="chip">bar {bar + 1}</span>}
          {/* The main action sits next to the tempo, above the settings. */}
          <div className="metro-go">
            {!running
              ? <button className="btn primary big" onClick={() => start()}><Play /> Start <kbd className="kbd-hint">Space</kbd></button>
              : <button className="btn big" onClick={stop}><Square /> Stop <kbd className="kbd-hint">Space</kbd></button>}
          </div>
        </div>

        <input aria-label="Tempo in beats per minute" type="range" min="30" max="260" value={bpm} onChange={(e) => changeBpm(Number(e.target.value))} className="tempo-slider" />
        <div className="row tempo-adjust">
          {[-5, -1, +1, +5].map((d) => <button key={d} className="btn small" onClick={() => changeBpm(bpm + d)}>{d > 0 ? `+${d}` : d}</button>)}
          <button className="btn" onClick={tap} title="Tap tempo (T)"><Hand /> Tap <kbd className="kbd-hint">T</kbd></button>
        </div>

        <div className="metro-grid">
          <div className="field"><span>Beats per bar</span>
            <div className="seg">
              {METERS.map((m) => <button key={m} className={m === meter ? 'active' : ''} aria-pressed={m === meter} onClick={() => setMeter(m)}>{m}</button>)}
            </div>
          </div>
          <div className="field"><span>Subdivision</span>
            <div className="seg">
              {SUBS.map((s) => <button key={s.key} title={s.title} aria-label={s.spoken || s.title} className={s.key === sub ? 'active' : ''} aria-pressed={s.key === sub} onClick={() => setSub(s.key)}>{s.label}</button>)}
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={accent} onChange={(e) => setAccent(e.target.checked)} /> Accent beat 1</label>
        </div>

        <div className="trainer">
          <label className="check"><input type="checkbox" checked={trainerOn} onChange={(e) => setTrainerOn(e.target.checked)} /> <TrendingUp aria-hidden="true" /> Speed trainer</label>
          {trainerOn && (
            <div className="row tight">
              Add <NumberField min={1} max={20} value={trainer.step} onChange={(v) => setTrainer({ ...trainer, step: v })} aria-label="Tempo step in bpm" /> bpm every
              <NumberField min={1} max={32} value={trainer.every} onChange={(v) => setTrainer({ ...trainer, every: v })} aria-label="Bars between steps" /> bars, up to
              <NumberField min={40} max={260} value={trainer.max} onChange={(v) => setTrainer({ ...trainer, max: v })} aria-label="Maximum tempo" /> bpm
            </div>
          )}
        </div>

      </section>

      <section className="plain-section">
        <h2 className="h-inline">Practice tip: scales in time</h2>
        <p className="muted">A one-octave scale up and down returns to beat 1 only if the note count fits the bar. Repeat the top note so the round trip has 16 notes: in eighth notes that is exactly 2 bars, in quarter notes exactly 4. When that feels automatic, drop the repeated note and feel the pattern shift across the beat.</p>
      </section>
    </div>
  );
}
