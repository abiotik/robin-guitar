import { CHORD_BY_SYM, TUNING, noteMidi, noteForDegree } from './theory.js';

export const DROP_SETS = {
  drop2: [[0,1,2,3], [1,2,3,4], [2,3,4,5]],
  drop3: [[0,2,3,4], [1,3,4,5]],
};

// Inversion describes the bass after dropping the voice. Start with the
// matching close-position inversion, then lower its second or third highest.
export function dropVoicing(root, sym, type, inversion, strings) {
  const degrees = CHORD_BY_SYM[sym].d;
  const dropped = type === 'drop2' ? 2 : 1;
  const voices = [];
  for (let i = 0; i < 4; i++) {
    const spec = degrees[(inversion - dropped + i + 4) % 4];
    const note = noteForDegree(root, spec);
    let midi = noteMidi(note, 3);
    if (i) while (midi <= voices[i - 1].midi) midi += 12;
    voices.push({ note, spec, midi, isRoot: spec === '1' });
  }
  const [bass] = voices.splice(dropped, 1);
  bass.midi -= 12;
  voices.unshift(bass);
  const lowest = Math.min(...voices.map((v, i) => v.midi - TUNING[strings[i]]));
  const shift = -12 * Math.floor(lowest / 12);
  return voices.map((v, i) => ({ ...v, string: strings[i], midi: v.midi + shift, fret: v.midi + shift - TUNING[strings[i]] }));
}
