// ─── Drill difficulty from the lessons the learner knows ────────────────
// Ear training and the Chord drill start at the learner's level: fewer
// answer choices and no double sharps or flats early on. "All" restores
// every choice. Pure functions, apart from reading and saving the scope.
import { lessonsKnown, loadProfile } from './learner.js';

const SCOPE_KEY = 'gl-drill-scope';
// Finished lessons plus the lessons of the courses the learner placed out of.
export const learnerLevel = () => lessonsKnown(loadProfile());
// The start of the "Your level" line in Ear training and the Chord drill.
export function levelSource({ finished, placed, total }) {
  if (!total) return 'For a new learner';
  if (!placed) return `From your ${finished} finished lesson${finished === 1 ? '' : 's'}`;
  return `From the ${total} lessons you know (${placed} placed out)`;
}

// 3 choices in the first two courses, 4 after that. Never 2: a coin toss
// says nothing about what the learner knows.
export const choiceCount = (done) => (done < 8 ? 3 : 4);

// Interval sets: half and whole steps first, with the major 3rd (two whole
// steps) as a clearly different third choice; then the intervals the second
// course teaches, then the thirds, fourths and fifths heard in chords.
export function intervalSet(done) {
  if (done < 4) return ['m2', 'M2', 'M3'];
  if (done < 8) return ['M2', 'M3', 'P5'];
  return ['m3', 'M3', 'P4', 'P5'];
}
// Chord qualities: major and minor, then all four triads (from the
// diminished and augmented lesson), then the four seventh chords.
export function qualitySet(done) {
  if (done < 10) return ['maj', 'min'];
  if (done < 12) return ['maj', 'min', 'dim', 'aug'];
  return ['maj7', 'dom7', 'm7', 'm7b5'];
}
// Chord drill: chord types to spell, and roots whose spellings stay simple.
export function spellSet(done) {
  if (done < 10) return ['', 'm'];
  if (done < 12) return ['', 'm', 'dim', 'aug'];
  return ['', 'm', 'dim', 'aug', 'maj7', '7', 'm7', 'm7b5'];
}
export const SIMPLE_ROOTS = ['C', 'D', 'Eb', 'E', 'F', 'G', 'A', 'Bb'];
// The Chord drill builds on two lessons: scale degrees on "Find a scale
// degree", chord spelling on "Build a major triad". Before the learner knows
// the lesson, "Your level" keeps to the keys of C, G and F and says which
// lesson to take first.
export const FIRST_ROOTS = ['C', 'G', 'F'];
export const DRILL_NEEDS = { degree: 'scale-degree', spell: 'major-triad' };
export const drillReady = (known, mode) => known.ids.includes(DRILL_NEEDS[mode]);
export const doubleAccidental = (note) => /bb|##/.test(note.slice(1));

export function loadScope() {
  try { return localStorage.getItem(SCOPE_KEY) === 'all' ? 'all' : 'level'; } catch { return 'level'; }
}
export function saveScope(scope) {
  try { localStorage.setItem(SCOPE_KEY, scope); } catch { /* storage full */ }
}
