import { useEffect, useRef, useState } from 'react';
import { detectPitch } from './pitch.js';
import { useKeepAwake } from './keepAwake.js';

// ─── Microphone pitch input, shared by the Tuner and the note checks ─────
// Audio is analysed on this device only; nothing is recorded or uploaded.
// onFrame({ frequency, rms, now }) is called ~12× per second while listening.
export function useMicPitch({ onFrame, interval = 80 } = {}) {
  const [listening, setListening] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const res = useRef(null);
  const alive = useRef(true);
  const frameCb = useRef(onFrame);
  frameCb.current = onFrame;
  useKeepAwake(listening); // tuning or a note check: hands are on the guitar

  const release = () => {
    const r = res.current; res.current = null;
    if (!r) return;
    cancelAnimationFrame(r.frame);
    r.stream.getTracks().forEach((t) => t.stop());
    try { r.source.disconnect(); } catch { /* already gone */ }
    r.ctx.close().catch(() => {});
  };
  const stop = () => { release(); if (alive.current) setListening(false); };

  useEffect(() => { alive.current = true; return () => { alive.current = false; release(); }; }, []);

  const start = async () => {
    if (res.current) return;
    setPending(true); setError('');
    let stream, ctx;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone here. Use the desktop app, the Android app, or open the web app over https.');
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      if (!alive.current) { stream.getTracks().forEach((t) => t.stop()); return; }
      ctx = new AudioContext(); await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096; source.connect(analyser);
      const r = { ctx, source, stream, frame: 0 }; res.current = r;
      const data = new Float32Array(analyser.fftSize);
      let last = 0;
      const tick = (now) => {
        if (res.current !== r) return;
        if (now - last > interval) {
          analyser.getFloatTimeDomainData(data);
          let sum = 0; for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
          const rms = Math.sqrt(sum / data.length);
          frameCb.current?.({ frequency: detectPitch(data, ctx.sampleRate), rms, now });
          last = now;
        }
        r.frame = requestAnimationFrame(tick);
      };
      r.frame = requestAnimationFrame(tick);
      setListening(true);
      stream.getAudioTracks()[0].onended = () => { if (alive.current) { stop(); setError('The microphone was disconnected. Start it again to continue.'); } };
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop()); ctx?.close().catch(() => {});
      if (alive.current) {
        setError(e.name === 'NotAllowedError' ? 'Microphone access was declined. Allow it in your system or browser settings, then try again.'
          : e.name === 'NotFoundError' ? 'No microphone was found. Connect one and try again.' : e.message);
      }
    } finally { if (alive.current) setPending(false); }
  };
  return { listening, pending, error, start, stop };
}

export const NOTE_NAMES_SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const NOTE_NAMES_FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const freqToMidi = (f, a4 = 440) => 69 + 12 * Math.log2(f / a4);
