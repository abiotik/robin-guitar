// Chord finder: playable shapes for a chord name, each with the exact pitches it sounds.
// Shapes come from three places, in this order: open-position chords, the two
// movable barre shapes, then the jazz grips in SHAPE_FAMILIES.
import { CHORD_BY_SYM, SHAPE_FAMILIES, TUNING, gripFor, noteForDegree, pc } from './theory.js';

// Open chords: frets low E → high E, null = not played. Keyed by root pitch class.
const OPEN = {
  '0:': [null, 3, 2, 0, 1, 0], '9:': [null, 0, 2, 2, 2, 0], '7:': [3, 2, 0, 0, 0, 3], '4:': [0, 2, 2, 1, 0, 0], '2:': [null, null, 0, 2, 3, 2],
  '9:m': [null, 0, 2, 2, 1, 0], '4:m': [0, 2, 2, 0, 0, 0], '2:m': [null, null, 0, 2, 3, 1],
  '9:7': [null, 0, 2, 0, 2, 0], '2:7': [null, null, 0, 2, 1, 2], '4:7': [0, 2, 0, 1, 0, 0], '7:7': [3, 2, 0, 0, 0, 1], '0:7': [null, 3, 2, 3, 1, 0], '11:7': [null, 2, 1, 2, 0, 2],
  '9:m7': [null, 0, 2, 0, 1, 0], '4:m7': [0, 2, 0, 0, 0, 0], '2:m7': [null, null, 0, 2, 1, 1],
  '0:maj7': [null, 3, 2, 0, 0, 0], '9:maj7': [null, 0, 2, 1, 2, 0], '2:maj7': [null, null, 0, 2, 2, 2], '5:maj7': [null, null, 3, 2, 1, 0],
  '9:sus2': [null, 0, 2, 2, 0, 0], '2:sus2': [null, null, 0, 2, 3, 0], '9:sus4': [null, 0, 2, 2, 3, 0], '2:sus4': [null, null, 0, 2, 3, 3], '4:sus4': [0, 2, 2, 2, 0, 0],
};

// Movable shapes: offsets from the root fret on the anchor string.
const BARRE = [
  { name: 'Barre · root on 6th string', desc: 'The E-shape barre: slide it so the lowest note is the root.', anchor: 0, shapes: {
    '': [0, 2, 2, 1, 0, 0], m: [0, 2, 2, 0, 0, 0], 7: [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], maj7: [0, null, 1, 1, 0, null], sus4: [0, 2, 2, 2, 0, 0],
  } },
  { name: 'Barre · root on 5th string', desc: 'The A-shape barre: the root is on the A string.', anchor: 1, shapes: {
    '': [null, 0, 2, 2, 2, 0], m: [null, 0, 2, 2, 1, 0], 7: [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0], maj7: [null, 0, 2, 1, 2, 0],
    sus2: [null, 0, 2, 2, 0, 0], sus4: [null, 0, 2, 2, 3, 0], mMaj7: [null, 0, 2, 1, 1, 0], aug: [null, 0, 3, 2, 2, null], dim: [null, 0, 1, 2, 1, null],
    m6: [null, 0, null, -1, 1, 0], maj9: [null, 0, -1, 1, 0, null], m9: [null, 0, -2, 0, 0, null], 11: [null, 0, 0, 0, 0, null], m11: [null, 0, 0, 0, 1, null],
  } },
];

// The chord degree a pitch plays in this chord, or null if it is not a chord tone.
export function degreeOf(root, sym, midi) {
  const r = pc(root);
  return CHORD_BY_SYM[sym].d.find((spec) => (pc(noteForDegree(root, spec)) - r + 12) % 12 === ((midi - r) % 12 + 12) % 12) ?? null;
}

function voicing(root, sym, frets, meta) {
  const midis = frets.map((f, s) => (f === null ? null : TUNING[s] + f));
  const played = frets.filter((f) => f !== null);
  const lo = Math.min(...played); const hi = Math.max(...played);
  const from = hi <= 4 ? 0 : Math.max(0, lo - 1);
  return { ...meta, frets, midis, degs: midis.map((m) => (m === null ? null : degreeOf(root, sym, m))), from, to: Math.max(from + 4, hi + 1) };
}

// Every shape for root + sym, simplest first, without duplicates.
export function voicingsFor(root, sym) {
  if (!CHORD_BY_SYM[sym]) return [];
  const out = [];
  const open = OPEN[`${pc(root)}:${sym}`];
  if (open) out.push(voicing(root, sym, open, { id: 'open', name: 'Open position', desc: 'Uses open strings, so it rings and is easiest to start with.' }));
  const movable = [
    ...BARRE.filter((b) => b.shapes[sym]).map((b) => ({ name: b.name, desc: b.desc, anchor: b.anchor, frets: b.shapes[sym] })),
    ...SHAPE_FAMILIES.filter((f) => f.shapes[sym]).map((f) => ({ name: f.family, desc: f.desc, anchor: f.anchor, frets: f.shapes[sym].frets })),
  ].map((m) => voicing(root, sym, gripFor({ frets: m.frets }, m.anchor, root).frets, { id: m.name, name: m.name, desc: m.desc }));
  movable.sort((a, b) => a.from - b.from);
  const seen = new Set();
  return [...out, ...movable].filter((v) => {
    const key = v.frets.join(',');
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}

// Lowest to highest string: the order a strum or "one string at a time" plays.
export const soundingMidis = (v) => v.midis.filter((m) => m !== null);
