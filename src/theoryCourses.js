// Each placement pair samples a prerequisite. A learner who needs that
// prerequisite can stop there instead of facing increasingly unfamiliar terms.
const question = (prompt, choices, answer, explanation) => ({ prompt, choices, answer, explanation });
export const COURSES = [
  {
    title: 'Notes and pitch', goal: 'Read note letters, sharps and flats.',
    topic: 'note names and half steps',
    placement: [
      question('What letter comes after G in the musical alphabet?', ['H', 'A', 'F'], 1, 'The seven note letters repeat from A after G.'),
      question('What does the ♭ sign in B♭ tell you?', ['Raise B a half step', 'Play B twice', 'Lower B a half step'], 2, 'A flat lowers the named note by one half step.'),
    ],
    lessons: [
      { title: 'The seven note letters', teach: 'A note has a name and a pitch, which tells you how high or low it sounds. Music uses seven letters in a repeating order. After G the letters begin again at A, higher than before.',
        example: 'A · B · C · D · E · F · G · A', notes: [57,59,60,62,64,65,67,69],
        drills: [question('Continue the pattern: F, G, …', ['E','H','A'], 2, 'Read the end of the row: F, G, A. The alphabet wraps around.'),
          question('Start on B and move forward two letters. Where do you land?', ['C','D','A'], 1, 'The first move takes you to C. The second takes you to D.')] },
      { title: 'What sharps and flats change', teach: 'A half step is the smallest distance between neighbouring pitches in the tuning used here. A sharp (♯) raises a note one half step. A flat (♭) lowers it one half step. Two half steps make a whole step.',
        example: 'C → C♯ → D. Each arrow is one half step.', notes: [60,61,62],
        drills: [question('Which note is one half step above F?', ['F♭','F♯','G'], 1, 'A sharp raises the pitch, so F becomes F♯.'),
          question('A melody moves from D down one half step. Which spelling shows that change?', ['D♯','E','D♭'], 2, 'Keep the letter D and add the flat sign to show that it moved down.')] },
    ],
  },
  {
    title: 'Scales and intervals', goal: 'Count the distance between notes and find your place in a key.',
    topic: 'intervals and scale degrees',
    placement: [
      question('Count C as one. What interval goes up from C to E?', ['A second','A third','A fifth'], 1, 'C, D, E covers three letter names.'),
      question('In G major (G A B C D E F♯), which note is scale degree five?', ['E','C','D'], 2, 'Counting G as one puts D at five.'),
    ],
    lessons: [
      { title: 'Count an interval', teach: 'An interval is the distance between two notes. To name its number, count the letter names from the first note through the last, including both ends. C to D is a second. C to E is a third.',
        example: 'D (1) → E (2) → F (3). D to F is a third.', notes: [62,65],
        drills: [question('What interval number goes up from E to G?', ['Second','Third','Fourth'], 1, 'Count E, F, G. The starting note counts as one.'),
          question('What interval number goes up from G to C?', ['Third','Fifth','Fourth'], 2, 'G, A, B, C covers four letter names.')] },
      { title: 'Find a scale degree', teach: 'A scale is a sequence of notes. A key gives those notes a home, called the tonic. Number the scale from that home note. These numbers are called scale degrees. A major scale follows the step pattern whole, whole, half, whole, whole, whole, half.',
        example: 'C major: C (1) · D (2) · E (3) · F (4) · G (5) · A (6) · B (7)', notes: [60,62,64,65,67,69,71,72],
        drills: [question('Which degree is A in C major?', ['6','4','3'], 0, 'Count C D E F G A. A is the sixth note.'),
          question('In F major (F G A B♭ C D E), which note is degree three?', ['B♭','C','A'], 2, 'F is one, G is two and A is three.')] },
    ],
  },
  {
    title: 'How chords are built', goal: 'Work out the notes in a major or minor chord.',
    topic: 'major and minor triads',
    placement: [
      question('Which notes make a C major chord?', ['C, D, E','C, E♭, G','C, E, G'], 2, 'A major triad takes degrees one, three and five.'),
      question('What changes when an A major triad becomes A minor?', ['Its third moves down a half step','Its fifth moves down a half step','Its root moves up a half step'], 0, 'A, C♯, E becomes A, C, E. Only its third changes.'),
    ],
    lessons: [
      { title: 'Build a major triad', teach: 'A triad is a chord with three different note names, arranged in thirds. A major triad uses degrees one, three and five of its root’s major scale. The root gives the chord its name.',
        example: 'C D E F G → take C, E and G → C major', notes: [60,64,67], chord: true,
        drills: [question('From G A B C D E F♯, take 1, 3 and 5. What is G major?', ['G, B, D','G, A, B','G, C, D'], 0, 'Start on G and take every other scale note: G, B, D.'),
          question('The notes F, A and C form which major triad?', ['A major','C major','F major'], 2, 'F is the root. A is its third and C its fifth.')] },
      { title: 'Change major into minor', teach: 'Keep the root and fifth of a major triad. Lower its third by one half step to get a minor triad. In chord symbols a small m means minor.',
        example: 'C major: C E G → Cm: C E♭ G', notes: [60,63,67], chord: true,
        drills: [question('D major contains D, F♯ and A. Which notes form Dm?', ['D, F♯, A♭','D, F, A','D♭, F♯, A'], 1, 'The third, F♯, moves down to F. D and A stay in place.'),
          question('Em contains E, G and B. Which note changes to turn it back into E major?', ['B becomes B♭','E becomes F','G becomes G♯'], 2, 'Reverse the minor change by raising the third, G, one half step.')] },
    ],
  },
  {
    title: 'Sevenths and chord progressions', goal: 'Read jazz chord symbols and follow a ii–V–I.',
    topic: 'seventh chords and progressions',
    placement: [
      question('Which note changes when Cmaj7 becomes C7?', ['E becomes E♭','B becomes B♭','G becomes G♭'], 1, 'C7 has a lowered seventh, B♭. Cmaj7 has B.'),
      question('Which progression is a ii–V–I in C major?', ['Dm7 → G7 → Cmaj7','G7 → Dm7 → Cmaj7','Cmaj7 → Fmaj7 → G7'], 0, 'The roots are degrees two, five and one: D, G and C.'),
    ],
    lessons: [
      { title: 'Read a seventh chord', teach: 'Add the seventh scale degree to a major triad and you get a major seventh chord, written maj7. Lower just that seventh by a half step and you get a dominant seventh chord, written simply 7.',
        example: 'Cmaj7 = C E G B     ·     C7 = C E G B♭', notes: [60,64,67,70], chord: true,
        drills: [question('Gmaj7 is G, B, D, F♯. What is G7?', ['G, B♭, D, F♯','G, B, D, F','G, B, D♭, F♯'], 1, 'Lower the seventh from F♯ to F. Keep the major triad.'),
          question('Which symbol fits F, A, C, E? E is the seventh of F major.', ['Fm7','F7','Fmaj7'], 2, 'F, A, C is major and E is its natural seventh, so the symbol is Fmaj7.')] },
      { title: 'Follow a ii–V–I', teach: 'A progression is an ordered series of chords. Roman numerals describe their roots by scale degree. A common jazz progression in a major key goes from degree two (minor seventh) to five (dominant seventh) and home to one (major seventh). A minor seventh chord is a minor triad with a lowered seventh.',
        example: 'C major: Dm7 (ii) → G7 (V) → Cmaj7 (I)',
        drills: [question('In F major (F G A B♭ C D E), which chord starts a ii–V–I?', ['Gm7','C7','Fmaj7'], 0, 'The second scale degree is G, so the starting chord is Gm7.'),
          question('Am7 → D7 → ? is a ii–V–I in G major. Where does it land?', ['Amaj7','Gmaj7','Dmaj7'], 1, 'The last chord is built on degree one, the home note G.')] },
    ],
  },
  {
    title: 'Jazz harmony in context', goal: 'Follow the moving notes in a cadence and add chord extensions.',
    topic: 'guide tones and extensions',
    lessons: [
      { title: 'Hear a chord resolve', teach: 'Guide tones are the third and seventh of a chord. Follow where they go when the chord changes. In G7, B and F are the guide tones. Moving B up to C and F down to E gives a smooth resolution into C major.',
        example: 'G7 → C: B rises to C while F falls to E.', notes: [65,64],
        drills: [question('In D7 → G, which note does the third F♯ reach by rising a half step?', ['A','G','E'], 1, 'F♯ lies a half step below the home note G.'),
          question('In that same change, the seventh of D7 is C. Which note of G major is a half step below C?', ['B','D','G'], 0, 'C falls to B, the third of G major.')] },
      { title: 'Decode a ninth chord', teach: 'Keep counting a scale past eight and the second becomes the ninth, one octave higher. A dominant ninth chord adds this ninth to a dominant seventh chord. The chord symbol 9 includes the lowered seventh.',
        example: 'C9 = C E G B♭ D. D is the ninth.', notes: [48,52,55,58,62], chord: true,
        drills: [question('G7 is G, B, D, F. Which extra note makes G9?', ['E','C','A'], 2, 'A is degree two of G major. One octave higher it is called the ninth.'),
          question('Which notes distinguish C9 from a plain C major triad?', ['B and D','B♭ and D','B♭ and F'], 1, 'C9 adds both the lowered seventh B♭ and the ninth D.')] },
    ],
  },
];

export const THEORY_KEY = 'gl-theory-course-v1';
export const INITIAL = { answers: [], course: null, lesson: null, queue: [], finished: [] };
const placement = COURSES.flatMap(c => c.placement || []);
export function placementResult(answers) {
  for (let i = 0; i < placement.length; i += 2) {
    if (answers.length < i + 2) return { question: placement[answers.length] };
    if (answers[i] !== placement[i].answer || answers[i + 1] !== placement[i + 1].answer) return { recommended: i / 2 };
  }
  return { recommended: COURSES.length - 1 };
}
export const lessonId = (course, lesson) => course * 2 + lesson;
export function validTheory(s) {
  if (!s || !Array.isArray(s.answers) || s.answers.length > placement.length
    || !s.answers.every((v, i) => v === null || (Number.isInteger(v) && v >= 0 && v < placement[i].choices.length))
    || !Array.isArray(s.finished) || !s.finished.every(n => Number.isInteger(n) && n >= 0 && n < COURSES.length * 2)
    || !Array.isArray(s.queue) || s.queue.length > 2 || !s.queue.every(n => n === 0 || n === 1)) return false;
  if (s.course === null) return s.lesson === null && !s.queue.length;
  return Number.isInteger(s.course) && !!COURSES[s.course] && placementResult(s.answers).recommended !== undefined
    && (s.lesson === null ? !s.queue.length : Number.isInteger(s.lesson) && !!COURSES[s.course].lessons[s.lesson]);
}
