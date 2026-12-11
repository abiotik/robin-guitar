// Theory courses: a short placement, five courses of four lessons, and a
// daily drill generated from the theory engine so the questions change
// every day. Each placement pair samples a prerequisite, so a learner who
// needs that prerequisite stops there instead of facing unfamiliar terms.
import { DIATONIC_7, chordNotes, csym, dchord, dn, majorScale, noteForDegree, pc } from './theory.js';

const question = (prompt, choices, answer, explanation) => ({ prompt, choices, answer, explanation });

// ─── helpers for generated questions ─────────────────────────────────────
const ALPHA = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const ORDINAL = { 2: 'Second', 3: 'Third', 4: 'Fourth', 5: 'Fifth', 6: 'Sixth', 7: 'Seventh', 8: 'Octave' };
// Keys whose major scales need at most one sharp or flat per note and read
// naturally for a learner.
const KEYS = ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab'];
const ROOTS12 = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const AWKWARD = new Set(['Cb', 'Fb', 'E#', 'B#']);
export const plain = (n) => /^[A-G][#b]?$/.test(n) && !AWKWARD.has(n);
const list = (notes) => notes.map((n) => dn(n)).join(', ');
const letterAt = (start, k) => ALPHA[(((ALPHA.indexOf(start) + k) % 7) + 7) % 7];
const semis = (from, to) => (pc(to) - pc(from) + 12) % 12;
// Spell a pitch class on a given letter with at most one sharp or flat.
function spell(letter, target) {
  let d = (target - pc(letter) + 12) % 12;
  if (d > 6) d -= 12;
  return d === 0 ? letter : d === 1 ? letter + '#' : d === -1 ? letter + 'b' : null;
}

// Seeded random numbers so one day's drill is stable across reloads.
export function makeRng(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (n) => Math.floor(next() * n);
  const pick = (arr) => arr[int(arr.length)];
  const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return { next, int, pick, shuffle };
}

// Build a question from one right answer and wrong answers. Returns null when
// the choices collide so the generator can try another root.
function ask(r, prompt, right, wrong, explanation) {
  const choices = r.shuffle([right, ...wrong]);
  if (wrong.length < 2 || wrong.some((w) => !w) || new Set(choices).size !== choices.length) return null;
  return question(prompt, choices, choices.indexOf(right), explanation);
}
// Wrong note choices must be playable spellings and sound different from the
// right note and from each other.
function noteWrongs(r, right, candidates, n = 2) {
  const seen = new Set([pc(right)]);
  const out = [];
  for (const c of r.shuffle(candidates)) {
    if (!c || !plain(c) || seen.has(pc(c))) continue;
    seen.add(pc(c)); out.push(c);
    if (out.length === n) break;
  }
  return out.length === n ? out : null;
}
// One wrong answer of the right answer's kind and two of the other kind,
// all sounding different, so no choice stands out by its shape alone.
function kindWrongs(r, right, sameKind, otherKind) {
  const same = noteWrongs(r, right, sameKind, 1);
  if (!same) return null;
  const seen = new Set([pc(right), pc(same[0])]);
  const other = [];
  for (const c of r.shuffle(otherKind)) {
    if (!c || !plain(c) || seen.has(pc(c))) continue;
    seen.add(pc(c)); other.push(c);
    if (other.length === 2) break;
  }
  return other.length === 2 ? [...same, ...other] : null;
}
const chordOk = (root, sym) => chordNotes(root, sym).every(plain);
const rootFor = (r, syms, roots = ROOTS12) => r.pick(roots.filter((x) => syms.every((s) => chordOk(x, s))));
const up = (x) => (x === 'E' ? 'F' : x === 'B' ? 'C' : x + '#');
const down = (x) => (x === 'F' ? 'E' : x === 'C' ? 'B' : x + 'b');
const QUALITY = { '': 'major', m: 'minor', dim: 'diminished', aug: 'augmented' };
const DIATONIC_TRIAD = ['', 'm', 'm', '', '', 'm', 'dim'];
const rn = (s) => csym(s);

export const COURSES = [
  {
    title: 'Notes and pitch', goal: 'Read note letters, sharps and flats.',
    topic: 'note names and half steps',
    intro: 'Every style of music uses the same twelve notes, from rock, pop and blues to folk, metal and jazz. Knowing their names lets you read a chord chart, follow a lesson and talk with other musicians. It is the alphabet everything else is written in.',
    journey: { track: 'ear', level: 'ear-M2', name: 'Half and whole steps by ear' },
    placement: [
      question('What letter comes after G in the musical alphabet?', ['H', 'A', 'F'], 1, 'The seven note letters repeat from A after G.'),
      question('What does the ♭ sign in B♭ tell you?', ['Raise B a half step', 'Play B twice', 'Lower B a half step'], 2, 'A flat lowers the named note by one half step.'),
    ],
    lessons: [
      { id: 'letters', title: 'The seven note letters',
        teach: 'A note has a name and a pitch, which tells you how high or low it sounds. Music uses seven letters in a repeating order. After G the letters begin again at A, higher than before.',
        example: 'A · B · C · D · E · F · G · A', notes: [57, 59, 60, 62, 64, 65, 67, 69],
        make(r) {
          const s = r.pick(ALPHA);
          const at = (k) => letterAt(s, k);
          const t = r.int(3);
          if (t === 0) return ask(r, `Continue the pattern: ${at(0)}, ${at(1)}, …`, at(2), [at(3), at(2) === 'A' ? 'H' : at(-1)],
            `After ${at(1)} comes ${at(2)}.` + (at(2) === 'A' ? ' After G the letters start again at A.' : ''));
          if (t === 1) {
            const n = 2 + r.int(3);
            return ask(r, `Start on ${s} and move forward ${n} letters. Where do you land?`, at(n), [at(n - 1), at(n + 1)],
              `Step forward one letter at a time: ${[...Array(n)].map((_, i) => at(i + 1)).join(', ')}.`);
          }
          const n = 2 + r.int(2);
          return ask(r, `Start on ${s} and move back ${n} letters. Where do you land?`, at(-n), [at(1 - n), at(-1 - n)],
            `Step back one letter at a time: ${[...Array(n)].map((_, i) => at(-i - 1)).join(', ')}.` + ([...Array(n)].some((_, i) => at(-i) === 'A') ? ' Before A comes G.' : ''));
        } },
      { id: 'half-steps', title: 'Half steps and whole steps',
        teach: 'On a guitar string, each fret raises the pitch by one half step. Most neighbouring letters are two frets apart, called a whole step. Two pairs are only one fret apart: E to F and B to C. There is no note between them.',
        // unslop-anything-ignore template-punctuation -- the dots separate notes in a musical example
        example: 'C → D: two frets · E → F: one fret · B → C: one fret', notes: [60, 62, 64, 65, 71, 72],
        make(r) {
          const s = r.pick(ALPHA);
          const at = (k) => letterAt(s, k);
          const t = r.int(3);
          if (t === 0) {
            const one = semis(at(0), at(1)) === 1;
            return ask(r, `On one string, how far is it from ${s} up to the next letter, ${at(1)}?`,
              one ? 'One fret (a half step)' : 'Two frets (a whole step)',
              [one ? 'Two frets (a whole step)' : 'One fret (a half step)', 'Three frets'],
              one ? `${s} and ${at(1)} are one of the two pairs with no note between them, so they are one fret apart.`
                : `There is a note between them (${dn(s + '#')}), so ${s} to ${at(1)} is two frets.`);
          }
          if (t === 1) {
            const a = semis(at(0), at(1)), b = semis(at(1), at(2)), n = a + b;
            return ask(r, `On one string, how many frets is it from ${s} up to ${at(2)}?`, `${n} frets`, [`${n - 1} frets`, `${n + 1} frets`],
              `${s} to ${at(1)} is ${a === 1 ? 'one fret' : 'two frets'} and ${at(1)} to ${at(2)} is ${b === 1 ? 'one fret' : 'two frets'}, so ${n} in total.`);
          }
          const wrong = r.shuffle(['C and D', 'D and E', 'F and G', 'G and A', 'A and B']).slice(0, 2);
          return ask(r, 'Which neighbouring letters are only one fret (a half step) apart?', r.pick(['E and F', 'B and C']), wrong,
            'E–F and B–C are the only neighbouring letters with no note between them.');
        } },
      { id: 'accidentals', title: 'What sharps and flats change',
        teach: 'A half step is the smallest distance between neighbouring pitches in the tuning used here. A sharp (♯) raises a note one half step. A flat (♭) lowers it one half step. Two half steps make a whole step.',
        example: 'C → C♯ → D. Each arrow is one half step.', notes: [60, 61, 62],
        make(r) {
          const x = r.pick(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
          const t = r.int(3);
          if (t < 2) {
            const right = up(x);
            const prompt = t === 0 ? `Which note is one half step above ${x}?` : `${x} is at fret ${3 + r.int(6)} on a string. Which note is one fret higher?`;
            return ask(r, prompt, dn(right), [dn(down(x)), dn(noteForDegree(x, '2'))],
              x === 'E' || x === 'B' ? `${x} and ${right} have no note between them, so one half step above ${x} is ${right}.`
                : `A sharp raises a note one half step, so ${x} becomes ${dn(right)}.`);
          }
          const right = down(x);
          const whole = spell(letterAt(x, -1), (pc(x) + 10) % 12);
          return ask(r, `Which note is one half step below ${x}?`, dn(right), [dn(up(x)), whole && dn(whole)],
            x === 'F' || x === 'C' ? `${right} and ${x} have no note between them, so one half step below ${x} is ${right}.`
              : `A flat lowers a note one half step, so ${x} becomes ${dn(right)}.`);
        } },
      { id: 'enharmonic', title: 'Two names for one sound',
        teach: 'C♯ and D♭ sit on the same fret, so they sound the same. Notes that sound the same but are written differently are called enharmonic. The key you play in decides which name to use.',
        // unslop-anything-ignore template-punctuation -- the dots separate notes in a musical example
        example: 'C♯ = D♭ · F♯ = G♭ · A♯ = B♭', notes: [60, 61, 62],
        // Two choices of each kind (two flats, two sharps or naturals), so the
        // answer can't be picked out as the only flat or the only sharp.
        make(r) {
          if (r.int(2) === 0) {
            const x = r.pick(['C', 'D', 'F', 'G', 'A']);
            const next = letterAt(x, 1), right = next + 'b';
            const wrong = kindWrongs(r, right, [x + 'b', letterAt(x, 2) + 'b', letterAt(x, -1) + 'b'], [next + '#', next, x]);
            return wrong && ask(r, `Which note sounds the same as ${dn(x + '#')}?`, dn(right), wrong.map((n) => dn(n)),
              `${dn(x + '#')} is one fret above ${x} and ${dn(right)} is one fret below ${next}. It is the same fret.`);
          }
          const y = r.pick(['D', 'E', 'G', 'A', 'B']);
          const prev = letterAt(y, -1), right = prev + '#';
          const wrong = kindWrongs(r, right, [y + '#', letterAt(y, -2) + '#', letterAt(y, 1) + '#'], [prev + 'b', prev, y]);
          return wrong && ask(r, `Which note sounds the same as ${dn(y + 'b')}?`, dn(right), wrong.map((n) => dn(n)),
            `${dn(y + 'b')} is one fret below ${y} and ${dn(right)} is one fret above ${prev}. It is the same fret.`);
        } },
    ],
  },
  {
    title: 'Scales and intervals', goal: 'Count the distance between notes and find your place in a key.',
    topic: 'intervals and scale degrees',
    intro: 'Intervals measure the distance between two notes, and a scale tells you which notes belong to a key. Together they are the ruler of music. Every chord, melody and solo is built and measured with them.',
    journey: { track: 'scales', level: 'sc-major', name: 'The Major scale' },
    placement: [
      question('Count C as one. What interval goes up from C to E?', ['A second', 'A third', 'A fifth'], 1, 'C, D, E covers three letter names.'),
      question('In G major (G A B C D E F♯), which note is scale degree five?', ['E', 'C', 'D'], 2, 'Counting G as one puts D at five.'),
    ],
    lessons: [
      { id: 'count-interval', title: 'Count an interval',
        teach: 'An interval is the distance between two notes. To name its number, count the letter names from the first note through the last, including both ends. C to D is a second. C to E is a third.',
        example: 'D (1) → E (2) → F (3). D to F is a third.', notes: [62, 65],
        make(r) {
          const s = r.pick(ALPHA), n = 2 + r.int(6);
          let top = letterAt(s, n - 1);
          const accidental = r.int(3) === 0 && r.pick(['#', 'b']);
          if (accidental && plain(top + accidental)) top += accidental; else if (accidental) return null;
          const wrong = [n - 1 >= 2 ? n - 1 : n + 2, n + 1 <= 7 ? n + 1 : n - 2].map((k) => ORDINAL[k]);
          return ask(r, `What interval number goes up from ${s} to ${dn(top)}?`, ORDINAL[n], wrong,
            `Count the letters: ${[...Array(n)].map((_, i) => letterAt(s, i)).join(', ')}. That is ${n} letters, so it is a ${ORDINAL[n].toLowerCase()}.`
              + (top.length > 1 ? ' Sharps and flats do not change the count.' : ''));
        } },
      { id: 'major-scale', title: 'Build a major scale',
        teach: 'A major scale has seven notes. Start on the key note and climb in this pattern: whole, whole, half, whole, whole, whole, half. Use each letter once. The pattern decides which letters need a sharp or a flat.',
        example: 'G major: G A B C D E F♯. F needs a sharp so the last step to G is a half step.', notes: [55, 57, 59, 60, 62, 64, 66, 67],
        make(r) {
          const k = r.pick(KEYS), sc = majorScale(k), d = 2 + r.int(6);
          const right = sc[d - 1], letter = right[0];
          const pool = [letter, letter + '#', letter + 'b'].filter((n) => n !== right && plain(n));
          // Prefer the same letter with another sign; otherwise borrow a
          // neighbouring scale note. Every choice must sound different.
          const seen = new Set([pc(right)]), wrong = [];
          for (const n of [...r.shuffle(pool), sc[d % 7], sc[d - 2]]) if (wrong.length < 2 && !seen.has(pc(n))) { seen.add(pc(n)); wrong.push(n); }
          const half = semis(sc[d - 2], right) === 1;
          return ask(r, `Fill the gap in ${dn(k)} major: ${sc.map((n, i) => (i === d - 1 ? '___' : dn(n))).join(' · ')}`,
            dn(right), wrong.map((n) => dn(n)),
            `The pattern puts a ${half ? 'half' : 'whole'} step between degrees ${d - 1} and ${d}. A ${half ? 'half' : 'whole'} step above ${dn(sc[d - 2])} is ${dn(right)}.`);
        } },
      { id: 'scale-degree', title: 'Find a scale degree',
        teach: 'A key gives a scale a home note, called the tonic. Number the scale from that home note. These numbers are called scale degrees. Knowing them lets you name any note’s job in a key.',
        // unslop-anything-ignore template-punctuation -- the dots separate notes in a musical example
        example: 'C major: C (1) · D (2) · E (3) · F (4) · G (5) · A (6) · B (7)', notes: [60, 62, 64, 65, 67, 69, 71, 72],
        make(r) {
          const k = r.pick(KEYS), sc = majorScale(k), d = 2 + r.int(6);
          const shown = `${dn(k)} major (${sc.map((n) => dn(n)).join(' ')})`;
          const why = `Count from ${dn(k)} as 1: ${sc.slice(0, d).map((n, i) => `${dn(n)} (${i + 1})`).join(' · ')}.`;
          if (r.int(2) === 0) return ask(r, `In ${shown}, which note is degree ${d}?`, dn(sc[d - 1]), [dn(sc[d - 2]), dn(sc[d % 7])], why);
          return ask(r, `In ${shown}, which degree is ${dn(sc[d - 1])}?`, String(d), [String(d - 1), String(d === 7 ? 5 : d + 1)], why);
        } },
      { id: 'interval-size', title: 'Thirds, fourths and fifths',
        teach: 'An interval also has a size in half steps, which is the number of frets. A major third is 4 half steps and a minor third is 3. A perfect fourth is 5 and a perfect fifth is 7. Degrees 3, 4 and 5 of a major scale are a major third, perfect fourth and perfect fifth above the key note.',
        example: 'C → E: major third, 4 frets · C → G: perfect fifth, 7 frets', notes: [60, 64, 60, 67],
        make(r) {
          const SIZE = { '3': ['major third', 4], b3: ['minor third', 3], '4': ['perfect fourth', 5], '5': ['perfect fifth', 7] };
          const spec = r.pick(Object.keys(SIZE)), [name, size] = SIZE[spec];
          if (r.int(3) === 0) {
            const others = r.shuffle(Object.values(SIZE).map((v) => v[1]).filter((v) => v !== size)).slice(0, 2);
            return ask(r, `How many half steps (frets) make a ${name}?`, `${size}`, others.map(String), `A ${name} spans ${size} half steps.`);
          }
          const root = r.pick(KEYS), right = noteForDegree(root, spec);
          if (!plain(right)) return null;
          const wrong = noteWrongs(r, right, ['2', 'b3', '3', '4', '5', '6'].filter((s) => s !== spec).map((s) => noteForDegree(root, s)));
          return wrong && ask(r, `Which note is a ${name} above ${dn(root)}?`, dn(right), wrong.map((n) => dn(n)),
            `Count ${size} frets up from ${dn(root)} to reach ${dn(right)}.` + (spec === 'b3'
              ? ` It is a half step below ${dn(noteForDegree(root, '3'))}, the major third.`
              : ` It is also degree ${spec} of ${dn(root)} major.`));
        } },
    ],
  },
  {
    title: 'How chords are built', goal: 'Work out the notes in any triad and the chords that belong to a key.',
    topic: 'major and minor triads',
    intro: 'Chords are the backbone of almost every song. A chord chart is just a list of chord names, so being able to name a chord and know what is inside it is the most useful skill you can learn. Every chord follows one simple rule. Take a major scale and stack every other note (1, 3, 5) to get a triad. Change one of those notes and the chord changes colour: lower the 3rd for minor, or move the 5th for diminished or augmented. Once that clicks, chord names stop being a list to memorise. They become a formula you can work out in any key and find anywhere on the neck.',
    journey: { track: 'chords', level: 'maj', name: 'Major triads' },
    placement: [
      question('Which notes make a C major chord?', ['C, D, E', 'C, E♭, G', 'C, E, G'], 2, 'A major triad takes degrees one, three and five.'),
      question('What changes when an A major triad becomes A minor?', ['Its third moves down a half step', 'Its fifth moves down a half step', 'Its root moves up a half step'], 0, 'A, C♯, E becomes A, C, E. Only its third changes.'),
    ],
    lessons: [
      { id: 'major-triad', title: 'Build a major triad',
        teach: 'A triad is a chord with three different note names, arranged in thirds. A major triad uses degrees one, three and five of its root’s major scale. The root gives the chord its name.',
        example: 'C D E F G → take C, E and G → C major', notes: [60, 64, 67], chord: true,
        make(r) {
          const root = rootFor(r, ['', 'm']), maj = chordNotes(root, '');
          if (r.int(2) === 0) {
            const run = majorScale(root).slice(0, 3);
            if (!run.every(plain)) return null;
            return ask(r, `Which notes make ${dn(root)} major?`, list(maj), [list(chordNotes(root, 'm')), list(run)],
              `Take degrees 1, 3 and 5 of ${dn(root)} major: ${list(maj)}.`);
          }
          return ask(r, `The notes ${list(maj)} form which major triad?`, `${dn(root)} major`, [`${dn(maj[1])} major`, `${dn(maj[2])} major`],
            `${dn(root)} is the root and names the chord. ${dn(maj[1])} is its third and ${dn(maj[2])} its fifth.`);
        } },
      { id: 'minor-triad', title: 'Change major into minor',
        teach: 'Keep the root and fifth of a major triad. Lower its third by one half step to get a minor triad. In chord symbols a small m means minor.',
        example: 'C major: C E G → Cm: C E♭ G', notes: [60, 63, 67], chord: true,
        make(r) {
          const root = rootFor(r, ['', 'm', 'dim']), maj = chordNotes(root, ''), min = chordNotes(root, 'm');
          if (r.int(2) === 0) {
            const lowFifth = [maj[0], maj[1], noteForDegree(root, 'b5')];
            return ask(r, `${dn(root)} major is ${list(maj)}. Which notes form ${dn(root)}m?`, list(min), [list(lowFifth), list(chordNotes(root, 'dim'))],
              `Lower only the third, ${dn(maj[1])}, by a half step to ${dn(min[1])}. ${dn(root)} and ${dn(maj[2])} stay.`);
          }
          return ask(r, `${dn(root)}m is ${list(min)}. Which change turns it into ${dn(root)} major?`,
            `${dn(min[1])} moves up a half step`, [`${dn(min[2])} moves up a half step`, `${dn(root)} moves up a half step`],
            `Raise the third, ${dn(min[1])}, to ${dn(maj[1])}. The root and fifth stay.`);
        } },
      { id: 'dim-aug', title: 'Diminished and augmented triads',
        teach: 'Two more triads change the fifth. A diminished triad is a minor triad with its fifth lowered a half step: 1, ♭3, ♭5. It sounds tense. An augmented triad is a major triad with its fifth raised a half step: 1, 3, ♯5. It sounds unsettled.',
        example: 'Cdim = C E♭ G♭ · Caug = C E G♯', notes: [60, 63, 66], chord: true,
        make(r) {
          const sym = r.pick(['', 'm', 'dim', 'aug']), root = rootFor(r, ['', sym]);
          const notes = chordNotes(root, sym), maj = chordNotes(root, '');
          const wrong = r.shuffle(['', 'm', 'dim', 'aug'].filter((s) => s !== sym)).slice(0, 2).map((s) => dchord(root, s));
          const third = notes[1] === maj[1] ? `the third ${dn(notes[1])} is unchanged` : `the third is lowered to ${dn(notes[1])}`;
          const fifth = notes[2] === maj[2] ? `the fifth ${dn(notes[2])} is unchanged` : `the fifth is ${semis(maj[2], notes[2]) === 1 ? 'raised' : 'lowered'} to ${dn(notes[2])}`;
          return ask(r, `Which chord is ${list(notes)}?`, dchord(root, sym), wrong, sym === ''
            ? `${list(notes)} are degrees 1, 3 and 5 of ${dn(root)} major, so this is ${dn(root)} major.`
            : `${dn(root)} major is ${list(maj)}. Here ${third} and ${fifth}, so this is ${dn(root)} ${QUALITY[sym]}.`);
        } },
      { id: 'key-chords', title: 'Chords in a major key',
        teach: 'Build a triad on each note of a major scale using only notes from that scale. Degrees 1, 4 and 5 give major chords. Degrees 2, 3 and 6 give minor chords. Degree 7 gives a diminished chord. Roman numerals name them: I, ii, iii, IV, V, vi and vii°.',
        // unslop-anything-ignore template-punctuation -- the dots separate notes in a musical example
        example: 'C major: C · Dm · Em · F · G · Am · Bdim',
        make(r) {
          const k = r.pick(KEYS), sc = majorScale(k), d = 1 + r.int(7), sym = DIATONIC_TRIAD[d - 1], root = sc[d - 1];
          const stack = [sc[d - 1], sc[(d + 1) % 7], sc[(d + 3) % 7]];
          const wrong = ['', 'm', 'dim'].filter((s) => s !== sym).map((s) => dchord(root, s));
          return ask(r, `In ${dn(k)} major, which chord is built on degree ${d}?`, dchord(root, sym), wrong,
            `Degree ${d} is ${dn(root)}. Taking every other note of ${dn(k)} major gives ${list(stack)}, a ${QUALITY[sym]} triad.`);
        } },
    ],
  },
  {
    title: 'Sevenths and chord progressions', goal: 'Read jazz chord symbols and follow a ii–V–I.',
    topic: 'seventh chords and progressions',
    intro: 'Stack one more third on a triad and you get a seventh chord, the sound of jazz, soul, R&B and blues. Progressions such as the ii–V–I show how chords lead into each other, so you can predict where a song is going and play along by ear.',
    journey: { track: 'chords', level: 'maj7', name: 'Major 7th chords' },
    placement: [
      question('Which note changes when Cmaj7 becomes C7?', ['E becomes E♭', 'B becomes B♭', 'G becomes G♭'], 1, 'C7 has a lowered seventh, B♭. Cmaj7 has B.'),
      question('Which progression is a ii–V–I in C major?', ['Dm7 → G7 → Cmaj7', 'G7 → Dm7 → Cmaj7', 'Cmaj7 → Fmaj7 → G7'], 0, 'The roots are degrees two, five and one: D, G and C.'),
    ],
    lessons: [
      { id: 'seventh-chords', title: 'Read a seventh chord',
        teach: 'Add the seventh scale degree to a major triad and you get a major seventh chord, written maj7. Lower just that seventh by a half step and you get a dominant seventh chord, written simply 7.',
        example: 'Cmaj7 = C E G B     ·     C7 = C E G B♭', notes: [60, 64, 67, 70], chord: true,
        make(r) {
          const root = rootFor(r, ['maj7', '7', 'm7']), sym = r.pick(['maj7', '7']), other = sym === 'maj7' ? '7' : 'maj7';
          const notes = chordNotes(root, sym);
          const why = sym === 'maj7' ? `Add degree 7 of ${dn(root)} major, ${dn(notes[3])}, to the major triad.` : `Take the major triad and add the seventh lowered a half step, ${dn(notes[3])}.`;
          if (r.int(2) === 0) return ask(r, `Which notes form ${dchord(root, sym)}?`, list(notes), [list(chordNotes(root, other)), list(chordNotes(root, 'm7'))], why);
          return ask(r, `Which symbol fits ${list(notes)}?`, dchord(root, sym), [dchord(root, other), dchord(root, 'm7')], why);
        } },
      { id: 'minor-sevenths', title: 'Minor seventh and half-diminished',
        teach: 'Add a lowered seventh (♭7) to a minor triad and you get a minor seventh chord, m7: 1, ♭3, 5, ♭7. Lower its fifth as well and you get a half-diminished chord, m7♭5: 1, ♭3, ♭5, ♭7. With maj7 and 7 these are the four seventh chords found in a major key.',
        example: 'Dm7 = D F A C · Bm7♭5 = B D F A', notes: [62, 65, 69, 72], chord: true,
        make(r) {
          const syms = ['maj7', '7', 'm7', 'm7b5'], sym = r.pick(syms), root = rootFor(r, [sym]);
          const notes = chordNotes(root, sym);
          const triad = { maj7: 'major', 7: 'major', m7: 'minor', m7b5: 'diminished' }[sym];
          const wrong = r.shuffle(syms.filter((s) => s !== sym)).slice(0, 2).map((s) => dchord(root, s));
          return ask(r, `Which chord is ${list(notes)}?`, dchord(root, sym), wrong,
            `${list(notes.slice(0, 3))} is a ${triad} triad and ${dn(notes[3])} is ${sym === 'maj7' ? 'the major seventh' : 'the lowered seventh'}, so the chord is ${dchord(root, sym)}.`);
        } },
      { id: 'ii-v-i', title: 'Follow a ii–V–I',
        teach: 'A progression is an ordered series of chords. Roman numerals describe their roots by scale degree. A common jazz progression in a major key goes from degree two (minor seventh) to five (dominant seventh) and home to one (major seventh).',
        example: 'C major: Dm7 (ii) → G7 (V) → Cmaj7 (I)',
        make(r) {
          const k = r.pick(KEYS), sc = majorScale(k), ii = dchord(sc[1], 'm7'), v = dchord(sc[4], '7');
          const t = r.int(3);
          if (t === 0) return ask(r, `In ${dn(k)} major, which chord starts a ii–V–I?`, ii, [v, dchord(sc[3], 'maj7')],
            `Degree two of ${dn(k)} major is ${dn(sc[1])}, so the ii chord is ${ii}.`);
          if (t === 1) return ask(r, `${ii} → ${v} → ? is a ii–V–I. Where does it land?`, dchord(k, 'maj7'), [dchord(sc[1], 'maj7'), dchord(sc[4], 'maj7')],
            `${v} is the V chord of ${dn(k)} major, so it resolves home to ${dchord(k, 'maj7')}.`);
          return ask(r, `In ${dn(k)} major, which chord is V7?`, v, [dchord(sc[3], '7'), dchord(sc[1], '7')],
            `Count to degree five of ${dn(k)} major: ${sc.slice(0, 5).map((n) => dn(n)).join(' ')}. The V chord is a dominant seventh on ${dn(sc[4])}.`);
        } },
      { id: 'roman-numerals', title: 'Name chords with Roman numerals',
        teach: 'Every seventh chord in a major key has its own numeral: Imaj7, iim7, iiim7, IVmaj7, V7, vim7 and viim7♭5. If you know the key, the numeral tells you the chord. That is how you play one progression in any key.',
        example: 'F major: Fmaj7 (I) → Dm7 (vi) → Gm7 (ii) → C7 (V)',
        make(r) {
          const k = r.pick(KEYS), sc = majorScale(k), d = r.int(7), entry = DIATONIC_7[d];
          const chord = dchord(sc[d], entry.sym);
          const others = r.shuffle([0, 1, 2, 3, 4, 5, 6].filter((i) => i !== d)).slice(0, 2);
          const why = `${chord} is built on ${dn(sc[d])}, degree ${d + 1} of ${dn(k)} major, so it is ${rn(entry.rn)}.`;
          if (r.int(2) === 0) return ask(r, `In ${dn(k)} major, which Roman numeral is ${chord}?`, rn(entry.rn), others.map((i) => rn(DIATONIC_7[i].rn)), why);
          return ask(r, `In ${dn(k)} major, which chord is ${rn(entry.rn)}?`, chord, others.map((i) => dchord(sc[i], DIATONIC_7[i].sym)), why);
        } },
    ],
  },
  {
    title: 'Jazz harmony in context', goal: 'Follow the moving notes in a cadence and add chord extensions.',
    topic: 'guide tones and extensions',
    intro: 'Here the notes inside the chords start to move. Following the 3rd and 7th from chord to chord, and adding the 9th, 11th and 13th, is how jazz players make a simple progression sound rich.',
    journey: { track: 'chords', level: 'nine', name: '9th chords' },
    placement: [
      question('Which two notes are the guide tones of G7 (G B D F)?', ['G and D', 'B and F', 'D and F'], 1, 'Guide tones are the third and seventh: B and F.'),
      question('C7 is C E G B♭. What does the 9 in C9 add?', ['D, the second an octave up', 'A, the sixth', 'E♭, a minor third'], 0, 'Counting past the octave, the second becomes the ninth: D.'),
    ],
    lessons: [
      { id: 'resolve', title: 'Hear a chord resolve',
        teach: 'Guide tones are the third and seventh of a chord. Follow where they go when the chord changes. In G7, B and F are the guide tones. Moving B up to C and F down to E gives a smooth resolution into C major.',
        example: 'G7 → C: B rises to C while F falls to E.', notes: [65, 64],
        make(r) {
          const k = r.pick(KEYS), sc = majorScale(k), v = sc[4];
          const third = noteForDegree(v, '3'), seventh = noteForDegree(v, 'b7');
          if (r.int(2) === 0) return ask(r, `In ${dchord(v, '7')} → ${dn(k)}, the third of ${dchord(v, '7')} is ${dn(third)}. It rises a half step. Which note of the ${dn(k)} chord does it reach?`,
            dn(k), [dn(sc[2]), dn(sc[4])], `${dn(third)} is a half step below ${dn(k)}, so it rises to the home note.`);
          return ask(r, `In ${dchord(v, '7')} → ${dn(k)}, the seventh of ${dchord(v, '7')} is ${dn(seventh)}. It falls a half step. Which note of the ${dn(k)} chord does it reach?`,
            dn(sc[2]), [dn(k), dn(sc[4])], `${dn(seventh)} falls to ${dn(sc[2])}, the third of ${dn(k)} major.`);
        } },
      { id: 'guide-tones', title: 'Find the guide tones',
        teach: 'The third tells you whether a chord is major or minor. The seventh tells you which kind of seventh chord it is. Together they are the guide tones, the two notes that describe a chord best. Many jazz guitarists accompany with just these two notes and the root.',
        // unslop-anything-ignore template-punctuation -- the dots separate notes in a musical example
        example: 'Cmaj7: E and B · C7: E and B♭ · Cm7: E♭ and B♭', notes: [64, 71], chord: true,
        make(r) {
          const sym = r.pick(['maj7', '7', 'm7']), root = rootFor(r, [sym]), n = chordNotes(root, sym);
          const pair = (a, b) => `${dn(a)} and ${dn(b)}`;
          return ask(r, `Which two notes are the guide tones of ${dchord(root, sym)} (${list(n)})?`, pair(n[1], n[3]), [pair(n[0], n[2]), pair(n[1], n[2])],
            `The guide tones are the third, ${dn(n[1])}, and the seventh, ${dn(n[3])}.`);
        } },
      { id: 'ninth', title: 'Decode a ninth chord',
        teach: 'Keep counting a scale past eight and the second becomes the ninth, one octave higher. A dominant ninth chord adds this ninth to a dominant seventh chord. The chord symbol 9 includes the lowered seventh.',
        example: 'C9 = C E G B♭ D. D is the ninth.', notes: [48, 52, 55, 58, 62], chord: true,
        make(r) {
          const root = rootFor(r, ['9', 'maj9', 'm9']), ninth = noteForDegree(root, '9');
          if (r.int(2) === 0) {
            const wrong = noteWrongs(r, ninth, [noteForDegree(root, '6'), noteForDegree(root, '4')]);
            return wrong && ask(r, `${dchord(root, '7')} is ${list(chordNotes(root, '7'))}. Which extra note makes ${dchord(root, '9')}?`, dn(ninth), wrong.map((n) => dn(n)),
              `The ninth is degree two of ${dn(root)} major, ${dn(ninth)}, one octave higher.`);
          }
          return ask(r, `Which notes make ${dchord(root, '9')}?`, list(chordNotes(root, '9')), [list(chordNotes(root, 'maj9')), list(chordNotes(root, 'm9'))],
            `${dchord(root, '9')} is ${dchord(root, '7')} (${list(chordNotes(root, '7'))}) plus the ninth, ${dn(ninth)}.`);
        } },
      { id: 'thirteenth', title: 'Elevenths and thirteenths',
        teach: 'Stack thirds past the ninth and you reach the eleventh, which is the fourth an octave up, and the thirteenth, which is the sixth an octave up. The eleventh sounds good on minor chords (m11). On major and dominant chords it clashes with the major third, so players usually leave it out and use the thirteenth instead.',
        example: 'C13 = C E G B♭ D A. A is the thirteenth. Dm11 = D F A C E G. G is the eleventh.', notes: [48, 52, 58, 62, 69], chord: true,
        make(r) {
          if (r.int(2) === 0) {
            const root = rootFor(r, ['13']), n = noteForDegree(root, '13');
            return ask(r, `Which note is the 13th of ${dchord(root, '13')}?`, dn(n), [dn(noteForDegree(root, '9')), dn(noteForDegree(root, '11'))],
              `13 − 7 = 6: the thirteenth is degree six of ${dn(root)} major, ${dn(n)}, an octave up.`);
          }
          const root = rootFor(r, ['m11']), n = noteForDegree(root, '11');
          return ask(r, `Which note is the 11th of ${dchord(root, 'm11')}?`, dn(n), [dn(noteForDegree(root, '9')), dn(noteForDegree(root, '13'))],
            `11 − 7 = 4: the eleventh is degree four of ${dn(root)} major, ${dn(n)}, an octave up.`);
        } },
    ],
  },
];

// ─── lesson ids and daily drills ─────────────────────────────────────────
const LESSONS = COURSES.flatMap((c, course) => c.lessons.map((l, lesson) => ({ ...l, course, lesson })));
const BY_ID = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const ALL_LESSONS = LESSONS;
export const lessonId = (course, lesson) => COURSES[course].lessons[lesson].id;
export const lessonById = (id) => BY_ID[id];
export const DRILL_NEW = 4;
export const DRILL_REVIEW = 2;
const MAX_QUEUE = 20;

// One question from a lesson's generator. Generators may reject a root that
// gives awkward spellings, so try a few times.
export function generate(id, r) {
  for (let i = 0; i < 40; i++) {
    const q = BY_ID[id].make(r);
    if (q) return { ...q, lesson: id };
  }
  throw new Error('No question for ' + id);
}
function distinct(id, r, n, taken) {
  const out = [];
  for (let i = 0; i < 60 && out.length < n; i++) {
    const q = generate(id, r);
    if (!taken.has(q.prompt)) { taken.add(q.prompt); out.push(q); }
  }
  return out;
}
// A daily drill: new questions on the current lesson, then a short review of
// lessons already finished. The seed includes the day, so tomorrow differs.
export function makeDrill(id, finished, seed) {
  const r = makeRng(seed + '|' + id);
  const taken = new Set();
  const fresh = distinct(id, r, DRILL_NEW, taken);
  const pool = r.shuffle([...new Set(finished)].filter((f) => f !== id && BY_ID[f]));
  const review = pool.slice(0, DRILL_REVIEW).flatMap((f) => distinct(f, r, 1, taken)).map((q) => ({ ...q, review: true }));
  return [...fresh, ...review];
}

// ─── placement and saved state ───────────────────────────────────────────
export const THEORY_KEY = 'gl-theory-course-v1';
export const INITIAL = { version: 2, answers: [], course: null, lesson: null, queue: [], finished: [] };
// Two questions per course, in course order. Each carries its course index.
export const PLACEMENT = COURSES.flatMap((c, course) => (c.placement || []).map((q) => ({ ...q, course })));
// Version 2 saves (4.2 and earlier) used only the first eight questions and
// stopped at the first course with a miss. Kept to read those saves.
const placement = PLACEMENT.slice(0, 8);
export function placementResult(answers) {
  for (let i = 0; i < placement.length; i += 2) {
    if (answers.length < i + 2) return { question: placement[answers.length] };
    if (answers[i] !== placement[i].answer || answers[i + 1] !== placement[i + 1].answer) return { recommended: i / 2 };
  }
  return { recommended: COURSES.length - 1 };
}
// Journey levels that match the start of a course: every course up to and
// including it.
export const placementJourney = (recommended) => COURSES.slice(0, recommended + 1).map((c) => c.journey);

export function validQuestion(q) {
  return q && typeof q === 'object' && typeof q.prompt === 'string' && q.prompt.length <= 400
    && Array.isArray(q.choices) && q.choices.length >= 2 && q.choices.length <= 4
    && q.choices.every((c) => typeof c === 'string' && c.length <= 120) && new Set(q.choices).size === q.choices.length
    && Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.choices.length
    && typeof q.explanation === 'string' && q.explanation.length <= 600 && !!BY_ID[q.lesson]
    && (q.review === undefined || typeof q.review === 'boolean');
}
export function validTheory(s) {
  if (!s || s.version !== 2 || !Array.isArray(s.answers) || s.answers.length > placement.length
    || !s.answers.every((v, i) => v === null || (Number.isInteger(v) && v >= 0 && v < placement[i].choices.length))
    || !Array.isArray(s.finished) || s.finished.length > LESSONS.length || !s.finished.every((id) => !!BY_ID[id])
    || !Array.isArray(s.queue) || s.queue.length > MAX_QUEUE || !s.queue.every(validQuestion)
    || (s.size !== undefined && (!Number.isInteger(s.size) || s.size < 0 || s.size > MAX_QUEUE))) return false;
  if (s.course === null) return s.lesson === null && !s.queue.length;
  return Number.isInteger(s.course) && !!COURSES[s.course] && placementResult(s.answers).recommended !== undefined
    && (s.lesson === null ? !s.queue.length : Number.isInteger(s.lesson) && !!COURSES[s.course].lessons[s.lesson]);
}

// Version 1 stored two lessons per course as numbers (course * 2 + lesson)
// and a queue of fixed drill indices. Map them onto the new lesson ids.
const V1_IDS = ['letters', 'accidentals', 'count-interval', 'scale-degree', 'major-triad', 'minor-triad', 'seventh-chords', 'ii-v-i', 'resolve', 'ninth'];
export function migrateTheory(s) {
  if (!s || typeof s !== 'object' || s.version !== undefined) return s;
  if (!Array.isArray(s.finished) || !s.finished.every((n) => Number.isInteger(n) && n >= 0 && n < V1_IDS.length)) return s;
  let lesson = null;
  if (Number.isInteger(s.course) && Number.isInteger(s.lesson) && V1_IDS[s.course * 2 + s.lesson]) {
    lesson = COURSES[s.course]?.lessons.findIndex((l) => l.id === V1_IDS[s.course * 2 + s.lesson]);
    if (lesson < 0) lesson = null;
  }
  return { version: 2, answers: s.answers, course: s.course ?? null, lesson, queue: [], finished: [...new Set(s.finished.map((n) => V1_IDS[n]))] };
}
export const loadTheory = (raw) => { const s = migrateTheory(raw); return validTheory(s) ? s : INITIAL; };
