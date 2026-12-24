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
  if (!placed) return finished === 1 ? 'From your first finished lesson' : `From your ${finished} finished lessons`;
  return `From the ${total} lessons you know (${placed} placed out)`;
}

// 3 choices in the first two courses, 4 after that. Never 2: a coin toss
// says nothing about what the learner knows.
export const choiceCount = (done) => (done < 8 ? 3 : 4);

// Interval sets: the intervals a drill plays. Each set is a run of
// neighbouring sizes, so the 4 close answers (closeIntervals in theory.js,
// kept inside the set) are all intervals the learner has met: a choice they
// have never heard can't give the answer away. A new learner starts with the
// 2nds and 3rds, then the 4th joins, then the tritone and 5th. intervalFocus
// holds the newest ones, asked most; a new learner meets all four equally.
export function intervalSet(done) {
  if (done < 4) return ['m2', 'M2', 'm3', 'M3'];
  if (done < 8) return ['m2', 'M2', 'm3', 'M3', 'P4'];
  return ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5'];
}
export function intervalFocus(done) {
  if (done < 4) return ['m2', 'M2', 'm3', 'M3'];
  if (done < 8) return ['m3', 'M3', 'P4'];
  return ['P4', 'TT', 'P5'];
}
// Chord qualities a drill plays: major and minor, then all four triads (from
// the diminished and augmented lesson), then the four seventh chords with the
// triads mixed in. The answers are always the 4 of the same family: major,
// minor, diminished, augmented, or the four seventh chords. Answers not yet
// taught get a "hear it" preview.
export const TRIADS = ['maj', 'min', 'dim', 'aug'];
export const SEVENTHS = ['maj7', 'dom7', 'm7', 'm7b5'];
export function qualitySet(done) {
  if (done < 10) return ['maj', 'min'];
  if (done < 12) return [...TRIADS];
  return [...TRIADS, ...SEVENTHS];
}
export function qualityFocus(done) {
  return done < 12 ? qualitySet(done) : [...SEVENTHS];
}
export const qualityChoices = (key) => (TRIADS.includes(key) ? TRIADS : SEVENTHS);
// Mostly the newest, sometimes an earlier one.
export const pickFocused = (focus, all, random = Math.random) => {
  const pool = random() < 0.75 || all.length === focus.length ? focus : all.filter((k) => !focus.includes(k));
  return pool[Math.floor(random() * pool.length)];
};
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

// Each drill page remembers its own scope. Until a page has its own,
// it starts from the old shared choice, so nobody's setting is lost.
export function loadScope(drill) {
  try {
    const own = drill ? localStorage.getItem(`${SCOPE_KEY}-${drill}`) : null;
    return (own ?? localStorage.getItem(SCOPE_KEY)) === 'all' ? 'all' : 'level';
  } catch { return 'level'; }
}
export function saveScope(drill, scope) {
  try { localStorage.setItem(`${SCOPE_KEY}-${drill}`, scope); } catch { /* storage full */ }
}
