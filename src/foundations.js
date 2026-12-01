// Notes use standard six-string tuning. A shape lists frets from thickest
// string to thinnest. A negative fret means the player skips that string.
export const OPEN = [40, 45, 50, 55, 59, 64];
export const LESSONS = [
  {
    title: 'Play your first string', goal: 'Make one clear sound and let it ring.',
    teach: 'Sit with the guitar body against you and rest your picking arm over it. Look for the thickest string. Rest your thumb against it, then brush gently past it. Leave your other hand off the strings. Playing a string this way is called playing it open.',
    shape: [0, -1, -1, -1, -1, -1], notes: [40],
    question: 'How do you play an open string?', choices: ['Press the string against the neck', 'Pluck it without pressing it down'], answer: 1,
    hint: 'Let the hand holding the neck relax. Only your picking hand needs to move.',
    drill: 'Pluck the thickest string four times. Between plucks, wait until the sound fades. Then find the thinnest string and try the same thing.',
    easier: 'Rest your thumb on just the thickest string. Brush it once and freeze your hand while the string rings.',
    review: 'Pluck the thickest string once, then the thinnest. Listen to how different they sound.',
  },
  {
    title: 'Keep a steady beat', goal: 'Play four sounds with equal space between them.',
    teach: 'A beat is the steady pulse you could walk to. Listen to the four plucks below. Say “one, two, three, four” along with them. Each number gets the same amount of time.',
    notes: [40, 40, 40, 40],
    question: 'How should the space between these four beats feel?', choices: ['Even, like footsteps', 'Shorter each time'], answer: 0,
    hint: 'Walk four slow steps in place. Use each footfall as the moment for one pluck.',
    drill: 'Count to four out loud and pluck the thickest open string on each count. Do three rounds at a speed where you can keep talking.',
    easier: 'Set the guitar down. Tap your knee and count four evenly spaced taps. Pick up the guitar and replace the taps with plucks.',
    review: 'Count four even beats and play an open string on each one.',
  },
  {
    title: 'Press your first fret', goal: 'Change the sound of one string with one finger.',
    teach: 'The thin metal strips across the neck are frets. Start at the end with the tuning pegs and count to the first strip. Place your index fingertip in the space just before it, close to the metal. Pluck the thinnest string open, then press there and pluck again. Listen for the higher sound.',
    shape: [-1, -1, -1, -1, -1, 1], notes: [64, 65],
    question: 'Where does your fingertip go for the first fret?', choices: ['Directly on the metal strip', 'In the space just before the first strip'], answer: 1,
    hint: 'Slide your fingertip toward the first strip from the tuning-peg side. Stop just short of the metal.',
    drill: 'On the thinnest string, alternate one open pluck and one first-fret pluck. Lift your finger between pairs. Try four pairs with a clean sound.',
    easier: 'Try only the pressed note. Bring your fingertip closer to the wire and pluck again. Use just enough pressure for a clear sound.',
    review: 'Play the thinnest string open, then at the first fret. Listen for two distinct sounds.',
  },
  {
    title: 'Play a tiny tune', goal: 'Play a four-note tune on one string.',
    teach: 'You can write a tune using fret numbers. A 0 means open. A 1 means press the first fret. A 3 means count to the third metal strip and press just before it. Stay on the thinnest string and read from left to right.',
    pattern: ['0', '1', '3', '1'], notes: [64, 65, 67, 65],
    question: 'In this tune, what do you do when you see 0?', choices: ['Play the open string', 'Skip a beat'], answer: 0,
    hint: 'The zero counts how many frets you use. Lift your finger and pluck.',
    drill: 'Play 0, 1, 3, 1 on the thinnest string. Say each number before playing it. Repeat three times, leaving time to find each fret.',
    easier: 'Split the tune in half. Play 0 then 1. Pause. Play 3 then 1. Join the halves once both feel familiar.',
    review: 'Play the four-note tune slowly on the thinnest string: 0, 1, 3, 1.',
  },
  {
    title: 'Play your first chord', goal: 'Make several strings ring together as E minor.',
    teach: 'A chord is a group of notes you hear together. Count from the thickest string. Put your middle finger on the second string you count and your ring finger on the third, both at fret 2. Leave the other strings open. Brush across all six strings in one smooth movement. That brush is a strum. This chord is E minor, written Em.',
    shape: [0, 2, 2, 0, 0, 0], chord: true,
    question: 'With the Em shape in place, which strings do you strum?', choices: ['Only the two you press', 'All six strings'], answer: 1,
    hint: 'The two fingers change two sounds. The four open strings belong to this chord too.',
    drill: 'Make Em and pluck each string separately, from thickest to thinnest. Adjust one finger if a string sounds dull. Finish with four gentle strums.',
    easier: 'Place just the middle finger first and pluck its string. Add the ring finger only after the first note rings.',
    review: 'Build Em at fret 2, check the two pressed notes, then strum all six strings.',
  },
  {
    title: 'Leave space in the rhythm', goal: 'Keep counting while your picking hand rests.',
    teach: 'Musicians group beats into bars. Here one bar lasts four beats. Strum Em on beat one and let the chord ring while you count two, three, four. The beat keeps going between strums.',
    shape: [0, 2, 2, 0, 0, 0], pattern: ['Strum', 'Ring', 'Ring', 'Ring'], chord: true,
    question: 'After you strum on one, what happens on two, three and four?', choices: ['Keep counting while the chord rings', 'Start counting from one again'], answer: 0,
    hint: 'Tap your foot four times. Your picking hand moves only on the first tap.',
    drill: 'Count four bars out loud. Strum Em once at the start of each bar. Aim to arrive at the next “one” without speeding up.',
    easier: 'Put your picking hand on your knee. Tap once on “one” and say the other three numbers out loud before tapping again.',
    review: 'Count two bars of four. Strum Em only on “one” in each bar.',
  },
  {
    title: 'Add a second chord', goal: 'Play A minor and hear how it differs from E minor.',
    teach: 'For A minor (Am), count strings from the thinnest this time. Put your index finger on the second string at fret 1, your ring finger on the third at fret 2, and your middle finger on the fourth at fret 2. Start your strum on the second-thickest string. The thickest string sits out.',
    shape: [-1, 0, 2, 2, 1, 0], chord: true,
    question: 'Where do you start an Am strum?', choices: ['On the thickest string', 'On the second-thickest string'], answer: 1,
    hint: 'Find the thickest string with your thumb, then move one string toward the floor before brushing across.',
    drill: 'Build Am. Pluck its five strings individually and listen for clear notes. Release your hand, rebuild the shape, and strum once. Try three rounds.',
    easier: 'Start with your index finger alone. Pluck the two thinnest strings and make both ring before adding the other fingers.',
    review: 'Make Am and slowly strum from the second-thickest string.',
  },
  {
    title: 'Change chords in time', goal: 'Play a short piece using Em and Am.',
    teach: 'A chord change means moving to a new shape while the beat continues. Start with a whole bar for each chord. Strum Em on one. While you count two, three, four, prepare Am. Strum Am on the next one. Listen to the two shapes below before you join them.',
    pattern: ['Em', 'Am', 'Em', 'Am'], shapes: [[0, 2, 2, 0, 0, 0], [-1, 0, 2, 2, 1, 0]],
    question: 'If the change to Am feels rushed, what can you try?', choices: ['Slow the whole count so both bars stay even', 'Skip counts two and three'], answer: 0,
    hint: 'Choose a pace that gives your fingers enough time to move. Keep all four counts.',
    drill: 'Play four bars in order: Em, Am, Em, Am. Give each chord one strum and four counts. Play the piece twice at your own pace.',
    easier: 'Leave the beat out for a moment. Build Em, release it, and build Am. Once you can find both, count very slowly and add one strum.',
    review: 'Play one bar of Em and one bar of Am, counting four for each.',
  },
  {
    title: 'Find three notes inside a chord', goal: 'Hear why the notes C, E and G make a C major chord.',
    teach: 'Notes have names. From thickest to thinnest the open strings are E, A, D, G, B, E. Try just the three thinnest strings. Leave G open, press B at fret 1 to make C, and leave the thin E open. Play them separately, then brush across the three. You just played G, C and E together. Musicians call this set of three different notes a C major triad. C is its root, the note it is named for.',
    shape: [-1, -1, -1, 0, 1, 0], chord: true,
    question: 'Which three note names did you use for C major?', choices: ['C, D and E', 'C, E and G'], answer: 1,
    hint: 'Move slowly across the three thin strings. Say G for the open string, C for the pressed string, and E for the last open string.',
    drill: 'Name and play G, C, E one at a time. Strum only those three strings. Lift your finger, rebuild the shape and repeat three times.',
    easier: 'Find just C first: press the second-thinnest string at fret 1. Keep it ringing, then add its two open neighbours one at a time.',
    review: 'Play the small C major shape. Say the three names G, C and E as you pluck.',
  },
  {
    title: 'Build a major triad', goal: 'Use a simple counting pattern to work out a chord.',
    teach: 'A scale is a family of notes arranged in order. The C major scale runs C, D, E, F, G, A, B. Count from C as one. Take notes one, three and five and you get C, E and G. This is the recipe for a major triad. You can use the same numbers with any major scale.',
    notes: [60, 64, 67], pattern: ['1 · C', '3 · E', '5 · G'],
    question: 'Try it in G. The scale goes G, A, B, C, D, E, F♯. Which are notes one, three and five?', choices: ['G, B and D', 'G, A and B'], answer: 0,
    hint: 'Start on G and take every other name. Skip A to reach B, then skip C to reach D.',
    drill: 'Play the C triad in rising order. For C, press the second-thinnest string at fret 1. For E, pluck the thinnest string open. For G, press that same string at fret 3. Play the three notes twice saying their names, then twice counting “one, three, five”.',
    easier: 'Say C, D, E, F, G as you count on five fingers. Touch fingers one, three and five and say their note names before picking up the guitar.',
    review: 'Play C, E and G separately. Say “one, three, five” as you play.',
  },
];

export const COURSE_KEY = 'gl-foundations-v1';
export const START = { completed: 0, index: 0, stage: 'home', lastDay: '', review: null, struggled: false };
export function validCourse(s) {
  return s && Number.isInteger(s.completed) && s.completed >= 0 && s.completed <= LESSONS.length
    && Number.isInteger(s.index) && s.index >= 0 && s.index < LESSONS.length && s.index <= s.completed
    && ['home', 'learn', 'check', 'drill', 'done'].includes(s.stage)
    && (s.stage !== 'done' || s.index < s.completed)
    && (s.review === null || (Number.isInteger(s.review) && s.review >= 0 && s.review < s.completed))
    && typeof s.struggled === 'boolean' && (s.lastDay === '' || /^\d{4}-\d{2}-\d{2}$/.test(s.lastDay));
}
