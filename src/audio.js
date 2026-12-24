// Tone.js (about 260 KB) loads on the first sound, not at app start.
let Tone = null;
let tonePromise = null;
export const loadTone = () => tonePromise || (tonePromise = import('./toneParts.js').then((m) => { Tone = m; return m; }));
import { chordMidis, walkingBass } from './theory.js';

// ─── Audio engine ───────────────────────────────────────────────────────
// All rhythmic material (progressions, metronome, count-ins) is scheduled in
// Transport ticks, so the tempo can change at any time — including before
// the first play or live while a chart is running — without timing drift.

let guitar = null, piano = null, bass = null, nylon = null, fallback = null;
let ride = null, hat = null, kick = null, click = null, part = null, metroLoop = null;
let generation = 0;
const loaded = new Map();
const failed = new Set();
const pendingTimers = new Set();

const PIANO_URLS = {
  C2: 'C2.mp3', E2: 'E2.mp3', 'G#2': 'Gs2.mp3', C3: 'C3.mp3', E3: 'E3.mp3',
  'G#3': 'Gs3.mp3', C4: 'C4.mp3', E4: 'E4.mp3', 'G#4': 'Gs4.mp3',
  C5: 'C5.mp3', E5: 'E5.mp3', C6: 'C6.mp3',
};

const BASS_URLS = {
  E1: 'E1.mp3', G1: 'G1.mp3', 'A#1': 'As1.mp3', 'C#2': 'Cs2.mp3', E2: 'E2.mp3',
  G2: 'G2.mp3', 'A#2': 'As2.mp3', 'C#3': 'Cs3.mp3', E3: 'E3.mp3', G3: 'G3.mp3',
};

const GUITAR_URLS = {
  'C#2': 'Cs2.mp3', E2: 'E2.mp3', 'F#2': 'Fs2.mp3', A2: 'A2.mp3',
  C3: 'C3.mp3', 'D#3': 'Ds3.mp3', 'F#3': 'Fs3.mp3', A3: 'A3.mp3',
  C4: 'C4.mp3', 'D#4': 'Ds4.mp3', 'F#4': 'Fs4.mp3', A4: 'A4.mp3',
  C5: 'C5.mp3', 'D#5': 'Ds5.mp3', 'F#5': 'Fs5.mp3', A5: 'A5.mp3',
  C6: 'C6.mp3',
};

// Note: the file named D5.mp3 in the nylon set actually sounds D#5
// (measured at 622 Hz). Mapping it to D#5 keeps every nylon note in tune.
const NYLON_URLS = {
  E2: 'E2.mp3', 'F#2': 'Fs2.mp3', 'G#2': 'Gs2.mp3', A2: 'A2.mp3', B2: 'B2.mp3',
  'C#3': 'Cs3.mp3', D3: 'D3.mp3', E3: 'E3.mp3', 'F#3': 'Fs3.mp3', G3: 'G3.mp3',
  A3: 'A3.mp3', B3: 'B3.mp3', 'C#4': 'Cs4.mp3', 'D#4': 'Ds4.mp3', E4: 'E4.mp3',
  'F#4': 'Fs4.mp3', 'G#4': 'Gs4.mp3', A4: 'A4.mp3', B4: 'B4.mp3',
  'C#5': 'Cs5.mp3', 'D#5': 'D5.mp3', E5: 'E5.mp3',
};
export const SAMPLE_SETS = { piano: PIANO_URLS, bass: BASS_URLS, guitar: GUITAR_URLS, nylon: NYLON_URLS };

const notifyFallback = (name) => window.dispatchEvent(new CustomEvent('audio-fallback', { detail: name }));
// Transport.start('+0.05') reports 'started' only after the offset, so the
// engine keeps its own flag: true from the moment playback is scheduled.
let running = false;
const notifyState = (next) => { running = next; window.dispatchEvent(new CustomEvent('gl-audio-state', { detail: { running: next } })); };

// Sample downloads can take a few seconds on a slow connection: the shell shows a status.
const notifyLoading = (name, on) => window.dispatchEvent(new CustomEvent('gl-audio-loading', { detail: { name, on } }));

async function instrument(name, urls, release, volume) {
  if (failed.has(name)) return null;
  if (!loaded.has(name)) loaded.set(name, (async () => {
    const controller = new AbortController();
    let timer;
    notifyLoading(name, true);
    try {
      // Fetch buffers ourselves: Tone 14 re-encodes URL path segments, which
      // breaks file paths containing spaces (including Guitar Learner.app).
      const buffers = await Promise.race([
        Promise.all(Object.entries(urls).map(async ([note, file]) => {
          const url = new URL(`samples/${name}/${file}`, document.baseURI);
          const response = await fetch(url, { signal: controller.signal });
          if (!response.ok) throw new Error(`Sample unavailable: ${name}/${file}`);
          const buffer = await Tone.getContext().decodeAudioData(await response.arrayBuffer());
          return [note, buffer];
        })),
        new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('Instrument load timed out')); }, 15000); }),
      ]);
      const sampler = new Tone.Sampler({ urls: Object.fromEntries(buffers), release });
      sampler.volume.value = volume;
      if (name === 'guitar') {
        const eq = new Tone.EQ3({ low: 1.5, mid: 0, high: -5 });
        const verb = new Tone.Reverb({ decay: 1.5, wet: 0.12 });
        sampler.chain(eq, verb, Tone.getDestination());
      } else if (name === 'nylon') {
        const verb = new Tone.Reverb({ decay: 1.9, wet: 0.18 });
        sampler.chain(verb, Tone.getDestination());
      } else sampler.toDestination();
      return sampler;
    } catch (error) {
      controller.abort(); failed.add(name);
      console.warn(`Could not load ${name} samples`, error);
      notifyFallback(name); return null;
    } finally { clearTimeout(timer); notifyLoading(name, false); }
  })());
  return loaded.get(name);
}

function synthFallback() {
  if (!fallback) {
    fallback = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'triangle' }, envelope: { attack: 0.02, decay: 0.25, sustain: 0.35, release: 1.1 } }).toDestination();
    fallback.volume.value = -8;
  }
  return fallback;
}

export async function ensureAudio() {
  await loadTone();
  await Tone.start();
  guitar = await instrument('guitar', GUITAR_URLS, 0.6, -3);
  return guitar || synthFallback();
}

async function ensureBand() {
  [piano, bass] = await Promise.all([instrument('piano', PIANO_URLS, 0.9, -7), instrument('bass', BASS_URLS, 0.3, -2)]);
  if (!ride) {
    ride = new Tone.MetalSynth({ envelope: { attack: 0.001, decay: 1.1, release: 0.6 }, harmonicity: 5.1, modulationIndex: 18, resonance: 6500, octaves: 1 }).toDestination(); ride.volume.value = -18;
    hat = new Tone.NoiseSynth({ noise: { type: 'white' }, envelope: { attack: 0.001, decay: 0.04, sustain: 0 } }).toDestination(); hat.volume.value = -17;
    kick = new Tone.MembraneSynth({ pitchDecay: 0.02, octaves: 3, envelope: { attack: 0.001, decay: 0.25, sustain: 0 } }).toDestination(); kick.volume.value = -14;
  }
}

function ensureClick() {
  if (!click) {
    click = new Tone.MembraneSynth({
      pitchDecay: 0.008,
      octaves: 2,
      envelope: { attack: 0.001, decay: 0.12, sustain: 0, release: 0.05 },
    }).toDestination();
    click.volume.value = -4;
  }
  return click;
}

async function voiceFor(name) {
  await loadTone();
  if (name === 'nylon') { await Tone.start(); nylon = await instrument('nylon', NYLON_URLS, 1.2, -2); if (nylon) return nylon; }
  return ensureAudio();
}

export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const STRUM = 0.024;
const LOOKAHEAD = 0.25; // seconds: notes further out are scheduled by timer so Stop can cancel them

// Schedule [{midi, at (s from now), dur, vel}] on a voice. Near notes go to the
// audio clock directly; later notes are queued with timers that stopAll() clears.
function scheduleNotes(voice, notes, request, a4 = 440) {
  const start = Tone.now();
  for (const n of notes) {
    const fire = () => {
      if (request !== generation) return;
      voice.triggerAttackRelease(mtof(n.midi) * (a4 / 440), n.dur, Math.max(Tone.now(), start + n.at), n.vel);
    };
    if (n.at <= LOOKAHEAD) fire();
    else {
      const id = setTimeout(() => { pendingTimers.delete(id); fire(); }, (n.at - LOOKAHEAD / 2) * 1000);
      pendingTimers.add(id);
    }
  }
}

export async function playChord(midis, dur = 2.2, voice = 'guitar') {
  const request = generation;
  try {
    const s = await voiceFor(voice); if (request !== generation) return false;
    scheduleNotes(s, midis.map((m, i) => ({ midi: m, at: i * STRUM, dur, vel: 0.9 - i * 0.06 })), request);
    return true;
  } catch { window.dispatchEvent(new Event('audio-unavailable')); return false; }
}

// a4: reference pitch for the tuner's reference tones (other playback uses 440 Hz)
export async function playMelodic(midis, gap = 0.5, dur = 0.45, voice = 'guitar', { a4 = 440 } = {}) {
  const request = generation;
  try {
    const s = await voiceFor(voice); if (request !== generation) return false;
    scheduleNotes(s, midis.map((m, i) => ({ midi: m, at: i * gap, dur, vel: 0.86 })), request, a4);
    return true;
  } catch { window.dispatchEvent(new Event('audio-unavailable')); return false; }
}

// Optional feedback cues (Settings → Sound on right answers). A quiet sine
// voice of its own, so Stop and other playback never cut it off or clash with
// it. Plays nothing when audio cannot start; never throws.
let cueSynth = null;
const CUES = {
  correct: [{ midi: 84, at: 0, dur: 0.12 }, { midi: 88, at: 0.08, dur: 0.22 }], // C6 → E6
  finish: [72, 76, 79, 84].map((midi, i) => ({ midi, at: i * 0.11, dur: i === 3 ? 0.5 : 0.16 })), // C E G C rising
};
export async function playCue(kind) {
  const notes = CUES[kind];
  if (!notes) return false;
  try {
    await loadTone();
    await Tone.start();
    if (Tone.getContext().state !== 'running') return false;
    if (!cueSynth) {
      cueSynth = new Tone.PolySynth(Tone.Synth, { oscillator: { type: 'sine' }, envelope: { attack: 0.01, decay: 0.18, sustain: 0.15, release: 0.35 } }).toDestination();
      cueSynth.volume.value = -20;
    }
    const start = Tone.now() + 0.02;
    for (const n of notes) cueSynth.triggerAttackRelease(mtof(n.midi), n.dur, start + n.at, 0.6);
    return true;
  } catch { return false; }
}

export function stopAll() {
  generation++;
  pendingTimers.forEach(clearTimeout); pendingTimers.clear();
  if (Tone) { Tone.Transport.stop(); Tone.Transport.cancel(); Tone.Draw.cancel(0); }
  if (part) { part.dispose(); part = null; }
  if (metroLoop) { metroLoop.dispose(); metroLoop = null; }
  [guitar, nylon, fallback, piano, bass].forEach((s) => s?.releaseAll());
  notifyState(false);
}

const ticks = (beats) => `${Math.round(beats * Tone.Transport.PPQ)}i`;
const beatsToSec = (beats) => (beats * 60) / Tone.Transport.bpm.value;

// bars: [[{root, sym}, ...] per bar] — audio computes voicings and the band.
// opts: comp 'guitar'|'piano', drums, bass (walking), loop, countIn (bars), onBar, onDone, onCount
export async function playProgression(bars, bpm, {
  loop = false, comp = 'guitar', drums = false, bass: useBass = false, countIn = 0,
  onBar = () => {}, onChord = () => {}, onDone = () => {}, onCount = () => {},
} = {}) {
  stopAll();
  const request = generation;
  const s = await ensureAudio();
  if (comp === 'piano' || drums || useBass) await ensureBand();
  if (request !== generation) return false;

  const compInst = comp === 'piano' && piano ? piano : s;
  const compStrum = comp === 'piano' && piano ? 0.008 : STRUM;
  const band = drums || useBass;
  const events = []; // time in beats; durations in beats

  bars.forEach((chords, barIdx) => {
    const b0 = barIdx * 4;
    events.push({ type: 'bar', beat: b0, barIdx });
    const per = 4 / chords.length;
    chords.forEach((c, i) => {
      const midis = chordMidis(c.root, c.sym);
      const bc = b0 + i * per;
      events.push({ type: 'chord', beat: bc, barIdx, chordIdx: i });
      if (band) {
        // Charleston-style comping: hit on the beat, again on the swung "and of 2"
        events.push({ type: 'comp', beat: bc, midis, dur: Math.min(per * 0.6, 1.4) });
        if (chords.length === 1) events.push({ type: 'comp', beat: bc + 1 + 2 / 3, midis, dur: 0.9, soft: true });
      } else {
        events.push({ type: 'comp', beat: bc, midis, dur: per * 0.92 });
      }
    });
    if (drums) {
      // swing ride: 1, 2, 2-let, 3, 4, 4-let · hat on 2 & 4 · feathered kick
      [[0, 0.55], [1, 0.75], [1 + 2 / 3, 0.4], [2, 0.55], [3, 0.75], [3 + 2 / 3, 0.4]]
        .forEach(([b, vel]) => events.push({ type: 'ride', beat: b0 + b, vel }));
      [1, 3].forEach((b) => events.push({ type: 'hat', beat: b0 + b, vel: 0.5 }));
      [0, 2].forEach((b) => events.push({ type: 'kick', beat: b0 + b, vel: 0.22 }));
    }
  });

  if (useBass && bass) {
    walkingBass(bars).forEach((m, beat) => events.push({ type: 'bass', beat, midi: m, dur: 0.95 }));
  }

  Tone.Transport.bpm.value = bpm; // before converting anything to ticks
  const totalBeats = bars.length * 4;
  const startBeat = countIn * 4;

  if (countIn > 0) {
    const c = ensureClick();
    for (let b = 0; b < startBeat; b++) {
      Tone.Transport.schedule((time) => {
        c.triggerAttackRelease(b % 4 === 0 ? 'G5' : 'C5', 0.05, time);
        Tone.Draw.schedule(() => onCount((b % 4) + 1, Math.floor(b / 4)), time);
      }, ticks(b));
    }
  }

  part = new Tone.Part((time, ev) => {
    switch (ev.type) {
      case 'comp': {
        const dur = beatsToSec(ev.dur);
        ev.midis.forEach((m, i) => compInst.triggerAttackRelease(mtof(m), dur, time + i * compStrum, (ev.soft ? 0.62 : 0.85) - i * 0.05));
        break;
      }
      case 'bass': bass.triggerAttackRelease(mtof(ev.midi), beatsToSec(ev.dur), time, 0.9); break;
      case 'ride': ride.triggerAttackRelease(340, 0.5, time, ev.vel); break;
      case 'hat': hat.triggerAttackRelease(0.05, time, ev.vel); break;
      case 'kick': kick.triggerAttackRelease('A1', 0.1, time, ev.vel); break;
      case 'bar': Tone.Draw.schedule(() => onBar(ev.barIdx), time); break;
      case 'chord': Tone.Draw.schedule(() => onChord(ev.barIdx, ev.chordIdx), time); break;
      default: break;
    }
  }, events.map((ev) => ({ ...ev, time: ticks(ev.beat) })));
  part.loop = loop;
  part.loopEnd = ticks(totalBeats);
  part.start(ticks(startBeat));

  if (!loop) {
    Tone.Transport.scheduleOnce((t) => {
      Tone.Draw.schedule(() => { stopAll(); onDone(); }, t);
    }, ticks(startBeat + totalBeats + 0.05));
  }
  Tone.Transport.start('+0.05');
  notifyState(true);
  return true;
}

// subdivision: '4n' | '8n' | '8t' | '16n'
// opts: accent, beatsPerBar, onTick(beat, isDownbeat, bar), trainer {every: bars, step: bpm, max}
// live: optional function returning { accent, beatsPerBar, subdivision }, read
// as the click runs, so a change applies on the next beat (subdivision,
// accent) or the next bar (beats per bar) without restarting from beat 1.
// The loop runs on a grid of 12 steps per beat, which holds eighths,
// triplets and sixteenths alike.
const STEPS_PER_BEAT = 12;
const STEP_EVERY = { '4n': 12, '8n': 6, '8t': 4, '16n': 3 };
export async function startMetronome(bpm, subdivision = '4n', {
  accent = true, beatsPerBar = 4, onTick = () => {}, trainer = null, onTempo = () => {}, live = null,
} = {}) {
  stopAll();
  const request = generation;
  await loadTone();
  await Tone.start();
  if (request !== generation) return false;
  const c = ensureClick();
  const now = () => ({ accent, beatsPerBar, subdivision, ...(live ? live() : {}) });
  let step = 0; // step within the beat, 0..11
  let beat = 0; // beat within the bar
  let bar = 0;
  let meter = now().beatsPerBar; // changes take effect at the next bar
  let sinceStep = 0; // bars since the last tempo step
  Tone.Transport.bpm.value = bpm;
  // trainer: { every, step, max }, or a function returning it (or null). A
  // function is read at each downbeat, so edits reach a running click at the
  // next bar.
  const trainerNow = () => (typeof trainer === 'function' ? trainer() : trainer);
  metroLoop = new Tone.Loop((time) => {
    const o = now();
    const isBeat = step === 0;
    const isDownbeat = isBeat && beat === 0;
    if (isDownbeat) meter = Math.max(1, o.beatsPerBar);
    const t = isDownbeat && bar > 0 ? trainerNow() : null;
    if (t) sinceStep++;
    if (t && sinceStep >= t.every) {
      sinceStep = 0;
      const next = Math.min(t.max, Tone.Transport.bpm.value + t.step);
      if (next > Tone.Transport.bpm.value) {
        Tone.Transport.bpm.setValueAtTime(next, time);
        Tone.Draw.schedule(() => onTempo(Math.round(next)), time);
      }
    }
    if (step % (STEP_EVERY[o.subdivision] || 12) === 0) {
      const note = isDownbeat && o.accent ? 'G5' : isBeat ? 'C5' : 'G4';
      c.triggerAttackRelease(note, 0.05, time, isBeat ? 1 : 0.55);
    }
    if (isBeat) { const b = beat, n = bar; Tone.Draw.schedule(() => onTick(b, b === 0, n), time); }
    step++;
    if (step === STEPS_PER_BEAT) {
      step = 0; beat++;
      if (beat >= meter) { beat = 0; bar++; }
    }
  }, '48n');
  metroLoop.start(0);
  Tone.Transport.start('+0.05');
  notifyState(true);
  return true;
}

export function setBpm(bpm) {
  if (Tone) Tone.Transport.bpm.value = bpm;
}

export const isTransportRunning = () => running;

// Diagnostics for tests: open the app with ?debug to read the audio clock state.
if (typeof window !== 'undefined' && /[?&]debug\b/.test(window.location.search)) {
  window.__glAudio = () => (!Tone ? { running, loaded: false } : { running, transport: Tone.Transport.state, ticks: Tone.Transport.ticks, seconds: +Tone.Transport.seconds.toFixed(2), ctx: Tone.getContext().state, now: +Tone.now().toFixed(2), part: part ? { state: part.state, progress: part.progress } : null, bpm: Tone.Transport.bpm.value });
}

