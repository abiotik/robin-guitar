// ─── Guitar basics: ten hands-on lessons for someone who has never played ──
// Each lesson is a few short cards (one idea each), a quick check, then a
// "try it on your guitar" step. Shapes list frets from the thickest string
// to the thinnest; -1 means the string is not played. `fingers` uses
// 1 = index, 2 = middle, 3 = ring (0 or null = open or not played).
export const OPEN = [40, 45, 50, 55, 59, 64];

const EM = [0, 2, 2, 0, 0, 0];
const EM_FINGERS = [0, 2, 3, 0, 0, 0];
const AM = [-1, 0, 2, 2, 1, 0];
const AM_FINGERS = [null, 0, 2, 3, 1, 0];

export const LESSONS = [
  {
    id: 'first-string', title: 'Play your first string', goal: 'Make one clear sound and let it ring.',
    shape: [0, -1, -1, -1, -1, -1], notes: [40],
    cards: [
      { text: 'Sit with the guitar’s body resting against you. Lay your picking arm over the top.' },
      { text: 'Find the thickest string and rest your thumb on it.', show: ['shape'] },
      { text: 'Brush your thumb gently down past the string and let it ring. Keep your other hand off the strings.', show: ['shape', 'listen'] },
      { text: 'Playing a string without pressing it down is called playing it open.' },
    ],
    question: 'How do you play an open string?', choices: ['Press the string against the neck', 'Pluck it without pressing it down'], answer: 1,
    hint: 'Let the hand holding the neck relax. Only your picking hand needs to move.',
    drill: 'Pluck the thickest string four times. Between plucks, wait until the sound fades. Then find the thinnest string and try the same thing.',
    easier: 'Rest your thumb on just the thickest string. Brush it once and freeze your hand while the string rings.',
  },
  {
    id: 'steady-beat', title: 'Keep a steady beat', goal: 'Play four sounds with equal space between them.',
    notes: [40, 40, 40, 40],
    cards: [
      { text: 'A beat is the steady pulse you could walk to.' },
      { text: 'Listen to these four plucks. Say “one, two, three, four” along with them.', show: ['listen'] },
      { text: 'Each number gets the same amount of time, like footsteps.', show: ['pattern'] },
    ],
    pattern: ['1', '2', '3', '4'],
    question: 'How should the space between these four beats feel?', choices: ['Even, like footsteps', 'Shorter each time'], answer: 0,
    hint: 'Walk four slow steps in place. Use each footfall as the moment for one pluck.',
    drill: 'Count to four out loud and pluck the thickest open string on each count. Do three rounds at a speed where you can keep talking.',
    easier: 'Set the guitar down. Tap your knee and count four evenly spaced taps. Pick up the guitar and replace the taps with plucks.',
  },
  {
    id: 'first-fret', title: 'Press your first fret', goal: 'Change the sound of one string with one finger.',
    shape: [-1, -1, -1, -1, -1, 1], fingers: [null, null, null, null, null, 1], notes: [64, 65],
    cards: [
      { text: 'The thin metal strips across the neck are frets.' },
      { text: 'Start at the tuning-peg end and count to the first strip. Put your index fingertip in the space just before it, close to the metal.', show: ['shape'] },
      { text: 'Pluck the thinnest string open. Then press at fret 1 and pluck again. The pressed note sounds higher.', show: ['shape', 'listen'] },
    ],
    question: 'Where does your fingertip go for the first fret?', choices: ['Directly on the metal strip', 'In the space just before the first strip'], answer: 1,
    hint: 'Slide your fingertip toward the first strip from the tuning-peg side. Stop just short of the metal.',
    drill: 'On the thinnest string, alternate one open pluck and one first-fret pluck. Lift your finger between pairs. Try four pairs with a clean sound.',
    easier: 'Try only the pressed note. Bring your fingertip closer to the wire and pluck again. Use just enough pressure for a clear sound.',
  },
  {
    id: 'tiny-tune', title: 'Play a tiny tune', goal: 'Play a four-note tune on one string.',
    pattern: ['0', '1', '3', '1'], notes: [64, 65, 67, 65],
    cards: [
      { text: 'You can write a tune with fret numbers. 0 means play the string open.' },
      { text: '1 means press just before the first fret. 3 means count to the third strip and press just before it.' },
      { text: 'Stay on the thinnest string and read from left to right.', show: ['pattern', 'listen'] },
    ],
    question: 'In this tune, what do you do when you see 0?', choices: ['Play the open string', 'Skip a beat'], answer: 0,
    hint: 'The zero counts how many frets you use. Lift your finger and pluck.',
    drill: 'Play 0, 1, 3, 1 on the thinnest string. Say each number before playing it. Repeat three times, leaving time to find each fret.',
    easier: 'Split the tune in half. Play 0 then 1. Pause. Play 3 then 1. Join the halves once both feel familiar.',
  },
  {
    id: 'first-chord', title: 'Play your first chord', goal: 'Make several strings ring together as E minor.',
    shape: EM, fingers: EM_FINGERS, chord: true,
    cards: [
      { text: 'A chord is a group of notes you hear together.' },
      { text: 'Count strings from the thickest. Put your middle finger on the 2nd string and your ring finger on the 3rd, both at fret 2.', show: ['shape'] },
      { text: 'Leave the other four strings open. Brush across all six in one smooth movement. That brush is a strum.', show: ['shape', 'listen'] },
      { text: 'This chord is E minor, written Em.', show: ['shape', 'listen'] },
    ],
    question: 'With the Em shape in place, which strings do you strum?', choices: ['Only the two you press', 'All six strings'], answer: 1,
    hint: 'The two fingers change two sounds. The four open strings belong to this chord too.',
    drill: 'Make Em and pluck each string separately, from thickest to thinnest. Adjust one finger if a string sounds dull. Finish with four gentle strums.',
    easier: 'Place just the middle finger first and pluck its string. Add the ring finger only after the first note rings.',
  },
  {
    id: 'space', title: 'Leave space in the rhythm', goal: 'Keep counting while your picking hand rests.',
    shape: EM, fingers: EM_FINGERS, chord: true, pattern: ['Strum', 'Ring', 'Ring', 'Ring'],
    cards: [
      { text: 'Musicians group beats into bars. Here, one bar lasts four beats.' },
      { text: 'Strum Em on beat one. Let it ring while you count two, three, four.', show: ['pattern', 'shape'] },
      { text: 'The beat keeps going between strums. Your picking hand only moves on “one”.', show: ['pattern'] },
    ],
    question: 'After you strum on one, what happens on two, three and four?', choices: ['Keep counting while the chord rings', 'Start counting from one again'], answer: 0,
    hint: 'Tap your foot four times. Your picking hand moves only on the first tap.',
    drill: 'Count four bars out loud. Strum Em once at the start of each bar. Aim to arrive at the next “one” without speeding up.',
    easier: 'Put your picking hand on your knee. Tap once on “one” and say the other three numbers out loud before tapping again.',
  },
  {
    id: 'second-chord', title: 'Add a second chord', goal: 'Play A minor and hear how it differs from E minor.',
    shape: AM, fingers: AM_FINGERS, chord: true,
    cards: [
      { text: 'Your second chord is A minor, written Am. This time, count strings from the thinnest.' },
      { text: 'Index finger on the 2nd string at fret 1. Middle finger on the 4th string and ring finger on the 3rd, both at fret 2.', show: ['shape'] },
      { text: 'Start your strum on the second-thickest string. The thickest string sits out.', show: ['shape', 'listen'] },
    ],
    question: 'Where do you start an Am strum?', choices: ['On the thickest string', 'On the second-thickest string'], answer: 1,
    hint: 'Find the thickest string with your thumb, then move one string toward the floor before brushing across.',
    drill: 'Build Am. Pluck its five strings one at a time and listen for clear notes. Release your hand, rebuild the shape, and strum once. Try three rounds.',
    easier: 'Start with your index finger alone. Pluck the two thinnest strings and make both ring before adding the other fingers.',
  },
  {
    id: 'change', title: 'Change chords in time', goal: 'Play a short piece using Em and Am.',
    pattern: ['Em', 'Am', 'Em', 'Am'],
    shapes: [{ name: 'Em', shape: EM, fingers: EM_FINGERS }, { name: 'Am', shape: AM, fingers: AM_FINGERS }],
    cards: [
      { text: 'A chord change means moving to a new shape while the beat keeps going.' },
      { text: 'Give each chord a whole bar. Strum Em on “one”. While you count two, three, four, get your fingers ready for Am.', show: ['shapes'] },
      { text: 'Strum Am on the next “one”. Listen to both chords before you join them.', show: ['pattern', 'shapes'] },
    ],
    question: 'If the change to Am feels rushed, what can you try?', choices: ['Slow the whole count so both bars stay even', 'Skip counts two and three'], answer: 0,
    hint: 'Choose a pace that gives your fingers enough time to move. Keep all four counts.',
    drill: 'Play four bars in order: Em, Am, Em, Am. Give each chord one strum and four counts. Play the piece twice at your own pace.',
    easier: 'Leave the beat out for a moment. Build Em, release it, and build Am. Once you can find both, count very slowly and add one strum.',
  },
  {
    id: 'three-notes', title: 'Find three notes inside a chord', goal: 'Hear why the notes C, E and G make a C major chord.',
    shape: [-1, -1, -1, 0, 1, 0], fingers: [null, null, null, 0, 1, 0], chord: true,
    cards: [
      { text: 'Notes have names. From thickest to thinnest, the open strings are E, A, D, G, B, E.' },
      { text: 'Use just the three thinnest strings. Leave G open, press B at fret 1 to make C, and leave the thin E open.', show: ['shape'] },
      { text: 'Play them one at a time, then brush across all three. You just played G, C and E together.', show: ['shape', 'listen'] },
      { text: 'Three different notes played together like this make a triad. This one is C major. C is its root, the note it is named after.' },
    ],
    question: 'Which three note names did you use for C major?', choices: ['C, D and E', 'C, E and G'], answer: 1,
    hint: 'Move slowly across the three thin strings. Say G for the open string, C for the pressed string, and E for the last open string.',
    drill: 'Name and play G, C, E one at a time. Strum only those three strings. Lift your finger, rebuild the shape and repeat three times.',
    easier: 'Find just C first: press the second-thinnest string at fret 1. Keep it ringing, then add its two open neighbours one at a time.',
  },
  {
    id: 'major-triad', title: 'Build a major triad', goal: 'Use a simple counting pattern to work out a chord.',
    notes: [60, 64, 67], pattern: ['1 · C', '3 · E', '5 · G'],
    cards: [
      { text: 'A scale is a family of notes in order. The C major scale is C, D, E, F, G, A, B.' },
      { text: 'Count from C as one. Take notes one, three and five: C, E and G.', show: ['pattern', 'listen'] },
      { text: 'That is the recipe for a major triad. The same numbers work in any major scale.' },
    ],
    question: 'Try it in G. The scale goes G, A, B, C, D, E, F♯. Which are notes one, three and five?', choices: ['G, B and D', 'G, A and B'], answer: 0,
    hint: 'Start on G and take every other name. Skip A to reach B, then skip C to reach D.',
    drill: 'Play the C triad in rising order. For C, press the second-thinnest string at fret 1. For E, pluck the thinnest string open. For G, press that same string at fret 3. Play the three notes twice saying their names, then twice counting “one, three, five”.',
    easier: 'Say C, D, E, F, G as you count on five fingers. Touch fingers one, three and five and say their note names before picking up the guitar.',
  },
];

// MIDI notes of the strings a shape plays, thickest first.
export const shapeMidis = (shape) => shape.flatMap((f, s) => (f >= 0 ? [OPEN[s] + f] : []));

// Saved state. Older backups (the 4.1 version of this course) use the same
// key and fields; `card` and `active` were added and are optional.
// stage: 'home' (lesson list) · 'learn' (cards) · 'check' (question) ·
// 'drill' (try it on the guitar) · 'done' (lesson finished).
// active: Guitar basics is the course shown in Today's theory track.
export const COURSE_KEY = 'gl-foundations-v1';
export const START = { completed: 0, index: 0, stage: 'home', card: 0, lastDay: '', review: null, struggled: false, active: false };
export function validCourse(s) {
  return s && Number.isInteger(s.completed) && s.completed >= 0 && s.completed <= LESSONS.length
    && Number.isInteger(s.index) && s.index >= 0 && s.index < LESSONS.length && s.index <= s.completed
    && ['home', 'learn', 'check', 'drill', 'done'].includes(s.stage)
    && (s.stage !== 'done' || s.index < s.completed)
    && (s.card === undefined || (Number.isInteger(s.card) && s.card >= 0 && s.card < LESSONS[s.index].cards.length))
    && (s.active === undefined || typeof s.active === 'boolean')
    && (s.review === null || (Number.isInteger(s.review) && s.review >= 0 && s.review < s.completed))
    && typeof s.struggled === 'boolean' && (s.lastDay === '' || /^\d{4}-\d{2}-\d{2}$/.test(s.lastDay));
}
export const loadBasics = (raw) => (validCourse(raw) ? { ...START, ...raw } : START);
