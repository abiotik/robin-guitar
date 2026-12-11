// ─── How the theory courses fit together ────────────────────────────────
// Learning outcomes, prerequisites, words a lesson introduces (taught before
// its questions), note labels for the playable examples, and the Library
// chapters that go deeper. The lessons themselves live in theoryCourses.js.

// Topic names used by the placement check and its evidence, one per course.
export const TOPICS = ['Note names', 'Intervals and scales', 'Chords', 'Seventh chords and progressions', 'Jazz harmony'];

export const COURSE_INFO = [
  {
    outcomes: ['Name the seven note letters in order, forwards and backwards', 'Tell a half step from a whole step on the guitar', 'Read sharps, flats and the two names one note can have'],
    chapters: [],
  },
  {
    outcomes: ['Count an interval by its letter names', 'Build a major scale in any key with the whole–half pattern', 'Name scale degrees and measure thirds, fourths and fifths'],
    chapters: [0],
  },
  {
    outcomes: ['Spell major and minor triads from the major scale', 'Spell diminished and augmented triads', 'List the chords that belong to a major key'],
    chapters: [1, 4],
  },
  {
    outcomes: ['Read maj7, 7, m7 and m7♭5 chord symbols', 'Find the ii–V–I in any major key', 'Turn Roman numerals into chords'],
    chapters: [2, 6],
  },
  {
    outcomes: ['Follow the 3rd and 7th as one chord moves to the next', 'Pick out the guide tones of any seventh chord', 'Decode 9th, 11th and 13th chords'],
    chapters: [3, 7],
  },
];

// Library chapter titles (Theory page), by index.
export const CHAPTERS = ['The major-scale rule', 'Triads', 'Seventh chords', 'Extensions: 9, 11, 13', 'Harmonizing the major scale', 'Modes', 'The ii–V–I', 'The 12-bar jazz blues'];

// The Library chapter that goes deeper on each lesson, for its "Read more"
// button. Lessons with no chapter of their own show no button.
export const LESSON_CHAPTER = {
  'count-interval': 0, 'major-scale': 0, 'scale-degree': 0, 'interval-size': 0,
  'major-triad': 1, 'minor-triad': 1, 'dim-aug': 1, 'key-chords': 4,
  'seventh-chords': 2, 'minor-sevenths': 2, 'ii-v-i': 6, 'roman-numerals': 4,
  resolve: 6, 'guide-tones': 6, ninth: 3, thirteenth: 3,
};

export const LESSON_INFO = {
  letters: { outcome: 'Continue the note-letter sequence forwards and backwards from any letter.',
    terms: [['Pitch', 'how high or low a note sounds.']] },
  'half-steps': { outcome: 'Say whether two neighbouring letters are a half step or a whole step apart.',
    terms: [['Half step', 'one fret on the same string, the smallest step.'], ['Whole step', 'two frets, which is two half steps.']] },
  accidentals: { outcome: 'Work out which note a sharp or a flat lands on.',
    terms: [['Sharp (♯)', 'raises a note one half step.'], ['Flat (♭)', 'lowers a note one half step.']], labels: ['C', 'C♯', 'D'] },
  enharmonic: { outcome: 'Give the other name of a sharp or flat note.',
    terms: [['Enharmonic', 'two names for one sound, such as C♯ and D♭.']], labels: ['C', 'C♯ / D♭', 'D'] },
  'count-interval': { outcome: 'Name an interval’s number by counting letters.',
    terms: [['Interval', 'the distance between two notes.']] },
  'major-scale': { outcome: 'Spell a major scale using the whole–half pattern.',
    terms: [['Scale', 'the notes of a key, in order.'], ['Key note', 'the note a scale starts on and comes home to.']],
    labels: ['G', 'A', 'B', 'C', 'D', 'E', 'F♯', 'G'] },
  'scale-degree': { outcome: 'Find any numbered note of a major scale.',
    terms: [['Tonic', 'the home note of a key, degree 1.'], ['Scale degree', 'a note’s number in its scale.']] },
  'interval-size': { outcome: 'Measure thirds, fourths and fifths in half steps.',
    terms: [['Major third', '4 half steps.'], ['Perfect fifth', '7 half steps.']] },
  'major-triad': { outcome: 'Spell a major triad from its root’s major scale.',
    terms: [['Triad', 'three different notes stacked in thirds.'], ['Root', 'the note a chord is named after.']] },
  'minor-triad': { outcome: 'Turn a major triad into minor by lowering its third.',
    terms: [['m', 'the chord symbol for minor, as in Cm.']] },
  'dim-aug': { outcome: 'Spell diminished and augmented triads.',
    terms: [['♭3, ♭5', 'the 3rd or 5th lowered one half step.'], ['♯5', 'the 5th raised one half step.']] },
  'key-chords': { outcome: 'Name the chord built on each degree of a major key.',
    terms: [['Roman numeral', 'a chord’s scale degree. Capitals are major chords, lower case minor.'], ['° (as in vii°)', 'a diminished chord.']] },
  'seventh-chords': { outcome: 'Tell a maj7 chord from a dominant 7 by its seventh.',
    terms: [['maj7', 'a major triad plus the major 7th.'], ['7 (dominant)', 'a major triad plus the lowered 7th.']] },
  'minor-sevenths': { outcome: 'Spell m7 and m7♭5 chords.',
    terms: [['m7', 'a minor triad plus the lowered 7th.'], ['m7♭5 (half-diminished)', 'an m7 chord with its 5th lowered.']] },
  'ii-v-i': { outcome: 'Find the ii, V and I chords in a major key.',
    terms: [['Progression', 'chords played in a set order.'], ['ii–V–I', 'the chords on degrees 2, 5 and 1 of a key.']] },
  'roman-numerals': { outcome: 'Turn Roman numerals into chords in a given key.', terms: [] },
  resolve: { outcome: 'Follow where the 3rd and 7th move when V7 goes to I.',
    terms: [['Guide tones', 'a chord’s 3rd and 7th.'], ['Resolve', 'move from a tense chord to a stable one.']] },
  'guide-tones': { outcome: 'Pick out the guide tones of a seventh chord.', terms: [] },
  ninth: { outcome: 'Find the ninth in a 9 chord.',
    terms: [['Octave', 'the same letter eight notes higher.'], ['9', 'the 2nd, an octave up.']] },
  thirteenth: { outcome: 'Find the 11th and 13th, and know which chords use each.',
    terms: [['11', 'the 4th, an octave up.'], ['13', 'the 6th, an octave up.']] },
};

// Note names for a playable example. Default spelling uses flats; lessons
// that need sharps list their own labels above.
const FLAT_NAMES = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const noteLabels = (lesson) => LESSON_INFO[lesson.id]?.labels || (lesson.notes || []).map((m) => FLAT_NAMES[m % 12]);

// Split a lesson's explanation into short steps: sentences are grouped up to
// about 150 characters, so each step holds one idea.
export function lessonSteps(teach) {
  const sentences = teach.match(/[^.!?]+[.!?]+(?=\s|$)/g)?.map((s) => s.trim()) || [teach];
  const steps = [];
  for (const s of sentences) {
    const last = steps[steps.length - 1];
    if (last && last.length + s.length < 150) steps[steps.length - 1] = `${last} ${s}`;
    else steps.push(s);
  }
  return steps;
}
