import { SCALES, CHORD_BY_SYM, noteForDegree, pc } from './theory.js';

// ─── Scale guide for play-along ─────────────────────────────────────────
// For each chord: one scale that contains every chord tone, an alternative
// colour, and a one-line reason. Dominant chords look at the next chord to
// see whether they resolve (V7 → I) and to a major or a minor chord.
const SC = Object.fromEntries(SCALES.map((s) => [s.name, s]));
const MINOR = new Set(['m', 'm7', 'm6', 'mMaj7', 'm9', 'm11']);
const DOMINANT = new Set(['7', '9', '11', '13']);

export function scaleForChord(chord, next) {
  const s = chord.sym;
  if (['', '6', 'maj7', 'maj9'].includes(s)) return { scale: 'Major (Ionian)', alt: 'Lydian', why: 'Major chord: the major scale of its root. Lydian (♯4) avoids the clash of the 4th.' };
  if (['m', 'm7', 'm9', 'm11'].includes(s)) return { scale: 'Dorian', alt: 'Natural minor (Aeolian)', why: 'Minor 7th chord: Dorian, the minor scale with a natural 6.' };
  if (s === 'm6') return { scale: 'Melodic minor', alt: 'Dorian', why: 'Minor 6th chord: melodic minor (natural 6 and 7). Dorian also fits.' };
  if (s === 'mMaj7') return { scale: 'Melodic minor', alt: 'Harmonic minor', why: 'Minor chord with a major 7th: melodic minor, or harmonic minor for a darker ♭6.' };
  if (s === 'm7b5') return { scale: 'Locrian', alt: 'Locrian ♮2', why: 'Half-diminished: Locrian, with ♭2 and ♭5. Locrian ♮2 keeps the ♭5 with a softer natural 2nd.' };
  if (s === 'dim' || s === 'dim7') return { scale: 'Diminished (whole-half)', alt: null, why: 'Diminished: whole step, half step, repeated. Every chord tone is in it.' };
  if (s === 'aug') return { scale: 'Whole tone', alt: null, why: 'Augmented: the whole-tone scale holds the ♯5.' };
  if (s === 'sus2' || s === 'sus4') return { scale: 'Mixolydian', alt: s === 'sus2' ? 'Major pentatonic' : null, why: 'Suspended chord: Mixolydian of its root. Avoid leaning on the 3rd.' };
  if (DOMINANT.has(s)) {
    const resolves = next && (pc(next.root) - pc(chord.root) + 12) % 12 === 5;
    const plain = s === '7'; // written 9/11/13 extensions rule out ♭9 / ♭13 scales
    if (!plain) return { scale: 'Mixolydian', alt: s === '11' ? null : 'Lydian dominant', why: 'Dominant chord with natural extensions: Mixolydian keeps the written 9, 11 and 13.' };
    if (resolves && (MINOR.has(next.sym) || next.sym === 'm7b5')) {
      return { scale: 'Phrygian dominant', alt: 'Altered', why: 'Dominant resolving to a minor chord: Phrygian dominant (♭9, ♭13). The altered scale adds more tension.' };
    }
    if (resolves) return { scale: 'Mixolydian', alt: 'Altered', why: 'Dominant resolving to a major chord: Mixolydian. Try the altered scale for tension before the resolution.' };
    return { scale: 'Mixolydian', alt: 'Lydian dominant', why: 'Dominant that does not resolve down a 5th: Mixolydian, or Lydian dominant (♯11).' };
  }
  return { scale: 'Major (Ionian)', alt: null, why: '' };
}

// chord tones as degree specs ('9' → '9' etc.) and as pitch classes
export const chordTones = (chord) => CHORD_BY_SYM[chord.sym].d.map((spec) => ({ spec, note: noteForDegree(chord.root, spec), pc: pc(noteForDegree(chord.root, spec)) }));

export function guideAt(bars, barIdx, chordIdx = 0) {
  const bar = bars[barIdx];
  if (!bar) return null;
  const chord = bar[Math.min(chordIdx, bar.length - 1)];
  const flat = bars.flatMap((b, bi) => b.map((c, ci) => ({ ...c, bi, ci })));
  const pos = flat.findIndex((c) => c.bi === barIdx && c.ci === Math.min(chordIdx, bar.length - 1));
  const next = flat[(pos + 1) % flat.length];
  const rec = scaleForChord(chord, next);
  return { chord, next, ...rec, scaleDegrees: SC[rec.scale].d, tones: chordTones(chord) };
}
