// The parts of Tone.js the app uses. audio.js imports this module on the
// first sound, so the bundler can still leave out the rest of Tone.js.
export {
  Draw, EQ3, Loop, MembraneSynth, MetalSynth, NoiseSynth, Part, PolySynth, Reverb, Sampler, Synth,
  Transport, getContext, getDestination, now, start,
} from 'tone';
