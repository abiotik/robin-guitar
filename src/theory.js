// ─── Music theory engine ────────────────────────────────────────────────
// Everything is derived from the major-scale rule: a degree is always
// measured against the root's major scale, never counted chromatically.

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const LETTER_PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];

// Practical key set (circle of fifths order)
export const ROOTS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
// Roots used in drills (chromatic order, both common spellings)
export const DRILL_ROOTS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// Pitch class of a spelled note, e.g. "Bb" -> 10, "F#" -> 6, "E#" -> 5
export function pc(note) {
  let p = LETTER_PC[note[0]];
  for (const ch of note.slice(1)) p += ch === '#' ? 1 : -1;
  return ((p % 12) + 12) % 12;
}

const acc = (n) => (n >= 0 ? '#'.repeat(n) : 'b'.repeat(-n));

// The note for a degree spec like '3', 'b7', '#5', 'bb7', '9', '13',
// spelled correctly relative to the root's major scale.
export function noteForDegree(root, spec) {
  const m = String(spec).match(/^([#b]*)(\d+)$/);
  if (!m) throw new Error('bad degree spec: ' + spec);
  const alt = [...m[1]].reduce((a, c) => a + (c === '#' ? 1 : -1), 0);
  const deg = parseInt(m[2], 10);
  const idx = (deg - 1) % 7;
  const letter = LETTERS[(LETTERS.indexOf(root[0]) + idx) % 7];
  const targetPc = (((pc(root) + MAJOR_STEPS[idx] + alt) % 12) + 12) % 12;
  let diff = (((targetPc - LETTER_PC[letter]) % 12) + 12) % 12;
  if (diff > 6) diff -= 12;
  return letter + acc(diff);
}

export const scaleNotes = (root, degrees) => degrees.map((d) => noteForDegree(root, d));
export const majorScale = (root) => scaleNotes(root, ['1', '2', '3', '4', '5', '6', '7']);

// ─── Scales ─────────────────────────────────────────────────────────────
export const SCALES = [
  { name: 'Major (Ionian)', d: ['1', '2', '3', '4', '5', '6', '7'] },
  { name: 'Natural minor (Aeolian)', d: ['1', '2', 'b3', '4', '5', 'b6', 'b7'] },
  { name: 'Harmonic minor', d: ['1', '2', 'b3', '4', '5', 'b6', '7'] },
  { name: 'Melodic minor', d: ['1', '2', 'b3', '4', '5', '6', '7'] },
  { name: 'Dorian', d: ['1', '2', 'b3', '4', '5', '6', 'b7'] },
  { name: 'Phrygian', d: ['1', 'b2', 'b3', '4', '5', 'b6', 'b7'] },
  { name: 'Lydian', d: ['1', '2', '3', '#4', '5', '6', '7'] },
  { name: 'Mixolydian', d: ['1', '2', '3', '4', '5', '6', 'b7'] },
  { name: 'Locrian', d: ['1', 'b2', 'b3', '4', 'b5', 'b6', 'b7'] },
  { name: 'Major pentatonic', d: ['1', '2', '3', '5', '6'] },
  { name: 'Minor pentatonic', d: ['1', 'b3', '4', '5', 'b7'] },
  { name: 'Blues', d: ['1', 'b3', '4', 'b5', '5', 'b7'] },
  { name: 'Bebop dominant', d: ['1', '2', '3', '4', '5', '6', 'b7', '7'] },
  { name: 'Bebop major', d: ['1', '2', '3', '4', '5', '#5', '6', '7'] },
  { name: 'Whole tone', d: ['1', '2', '3', '#4', '#5', 'b7'] },
  { name: 'Phrygian dominant', d: ['1', 'b2', '3', '4', '5', 'b6', 'b7'] },
  // added in 4.1 for the play-along scale guide (kept at the end: indices above are stable)
  { name: 'Lydian dominant', d: ['1', '2', '3', '#4', '5', '6', 'b7'] },
  { name: 'Altered', d: ['1', 'b2', '#2', '3', '#4', '#5', 'b7'] },
  { name: 'Diminished (whole-half)', d: ['1', '2', 'b3', '4', 'b5', 'b6', 'bb7', '7'] },
  // added in 4.2.7: the half-diminished alternative (6th mode of melodic minor)
  { name: 'Locrian ♮2', d: ['1', '2', 'b3', '4', 'b5', 'b6', 'b7'] },
];

// ─── Chords ─────────────────────────────────────────────────────────────
export const CHORD_GROUPS = [
  {
    group: 'Triads',
    chords: [
      { sym: '', name: 'Major', d: ['1', '3', '5'] },
      { sym: 'm', name: 'Minor', d: ['1', 'b3', '5'] },
      { sym: 'dim', name: 'Diminished', d: ['1', 'b3', 'b5'] },
      { sym: 'aug', name: 'Augmented', d: ['1', '3', '#5'] },
      { sym: 'sus2', name: 'Suspended 2nd', d: ['1', '2', '5'] },
      { sym: 'sus4', name: 'Suspended 4th', d: ['1', '4', '5'] },
    ],
  },
  {
    group: 'Sevenths & sixths',
    chords: [
      { sym: 'maj7', name: 'Major 7th', d: ['1', '3', '5', '7'] },
      { sym: '7', name: 'Dominant 7th', d: ['1', '3', '5', 'b7'] },
      { sym: 'm7', name: 'Minor 7th', d: ['1', 'b3', '5', 'b7'] },
      { sym: 'm7b5', name: 'Half-diminished', d: ['1', 'b3', 'b5', 'b7'] },
      { sym: 'dim7', name: 'Diminished 7th', d: ['1', 'b3', 'b5', 'bb7'] },
      { sym: 'mMaj7', name: 'Minor–major 7th', d: ['1', 'b3', '5', '7'] },
      { sym: '6', name: 'Major 6th', d: ['1', '3', '5', '6'] },
      { sym: 'm6', name: 'Minor 6th', d: ['1', 'b3', '5', '6'] },
    ],
  },
  {
    group: 'Extended',
    chords: [
      { sym: '9', name: 'Dominant 9th', d: ['1', '3', '5', 'b7', '9'] },
      { sym: 'maj9', name: 'Major 9th', d: ['1', '3', '5', '7', '9'] },
      { sym: 'm9', name: 'Minor 9th', d: ['1', 'b3', '5', 'b7', '9'] },
      { sym: '11', name: 'Dominant 11th', d: ['1', '3', '5', 'b7', '9', '11'] },
      { sym: 'm11', name: 'Minor 11th', d: ['1', 'b3', '5', 'b7', '9', '11'] },
      { sym: '13', name: 'Dominant 13th', d: ['1', '3', '5', 'b7', '9', '13'] },
    ],
  },
];

export const ALL_CHORDS = CHORD_GROUPS.flatMap((g) => g.chords);
export const CHORD_BY_SYM = Object.fromEntries(ALL_CHORDS.map((c) => [c.sym, c]));
export const chordNotes = (root, sym) => scaleNotes(root, CHORD_BY_SYM[sym].d);

// Diatonic 7th chords of a major key
export const DIATONIC_7 = [
  { deg: '1', sym: 'maj7', rn: 'Imaj7' },
  { deg: '2', sym: 'm7', rn: 'iim7' },
  { deg: '3', sym: 'm7', rn: 'iiim7' },
  { deg: '4', sym: 'maj7', rn: 'IVmaj7' },
  { deg: '5', sym: '7', rn: 'V7' },
  { deg: '6', sym: 'm7', rn: 'vim7' },
  { deg: '7', sym: 'm7b5', rn: 'viim7b5' },
];

// ─── Display (with solfège support) ─────────────────────────────────────
const SOLFEGE = { C: 'Do', D: 'Ré', E: 'Mi', F: 'Fa', G: 'Sol', A: 'La', B: 'Si' };
const pretty = (s) => s.replace(/#/g, '♯').replace(/b/g, '♭');

// display a note name
export function dn(note, solfege = false) {
  const head = solfege ? SOLFEGE[note[0]] : note[0];
  return head + pretty(note.slice(1));
}
// Note names inside lesson text, shown with the Do Ré Mi setting. Lesson text
// is written and saved with letter names; this turns them into solfège when
// the setting is on, at display time, so switching mid-lesson changes nothing
// that is saved. A note name is a letter A–G, an optional ♯/♭, and an optional
// chord suffix, with no other letter touching it ("Each", "Dimmed" stay).
// A capital "A" with nothing after it is the article only where a sentence
// starts and a general noun follows, maybe after a describing word: "A note
// has", "A major third is", "A half step". Anywhere else it is the note: "In A
// major", "the A chord", "A falls to G♯", "this is A diminished". Solfège names
// all start with a consonant, so "an A" becomes "a La".
const ARTICLE_ADJ = '(?:(?:major|minor|perfect|diminished|augmented|dominant|half|whole|common|jazz|chord) )*';
const ARTICLE_NOUN = '(?:second|third|fourth|fifth|sixth|seventh|ninth|eleventh|thirteenth|octave|interval|triad|chord|scale|step|note|key|progression|flat|sharp|chart|song|tone|string|fret)s?';
const ARTICLE_A = new RegExp(`^ ${ARTICLE_ADJ}${ARTICLE_NOUN}(?![A-Za-z\u00C0-\u024F])`);
const SENTENCE_START = /(?:^|[.?!:;]\s+|\n\s*|["“(]\s*)$/;
const NOTE_IN_TEXT = /(?<![A-Za-z\u00C0-\u024F])([A-G])([♯♭#]{0,2})(?=(?:maj|m|dim|aug|sus|add|ø|°|\+)?(?![A-Za-z\u00C0-\u024F]))/g;
const SOLFEGE_AFTER_AN = /\b([Aa])n (?=(?:Do|Ré|Mi|Fa|Sol|La|Si)(?![a-z]))/g;
export function solfegeText(text, solfege) {
  if (!solfege || typeof text !== 'string') return text;
  return text.replace(NOTE_IN_TEXT, (m, letter, acc, at, all) => {
    if (letter === 'A' && !acc && SENTENCE_START.test(all.slice(0, at)) && ARTICLE_A.test(all.slice(at + 1))) return m;
    return SOLFEGE[letter] + acc;
  }).replace(SOLFEGE_AFTER_AN, '$1 ');
}
// display a chord symbol suffix (m7b5 -> m7♭5)
export const csym = (sym) => sym.replace('b5', '♭5');
// display a full chord (root + suffix)
export const dchord = (root, sym, solfege = false) => dn(root, solfege) + csym(sym);
// display a degree spec (b3 -> ♭3)
export const ddeg = pretty;

export const DEGREE_WORDS = { 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 6: '6th', 7: '7th' };

// ─── MIDI helpers for audio ─────────────────────────────────────────────
export const noteMidi = (note, oct = 4) => 12 * (oct + 1) + pc(note);

// Jazz guitar voicing instead of a close-position piano stack.
// Root sits in the guitar's low register (E2–D#3), then the tones are
// spread the way a guitarist grabs them: shell voicings (1–7–3–5) for
// seventh chords, 1–7–3–ext with the 5th omitted for extended chords,
// open spread (1–5–8–3) for triads.
export function chordMidis(root, sym) {
  const d = CHORD_BY_SYM[sym].d;
  const num = (s) => parseInt(s.replace(/[#b]/g, ''), 10);
  const find = (n) => d.find((s) => num(s) === n);
  const seventh = find(7);
  const third = find(3) || find(2) || find(4); // sus chords use their sus tone
  const fifth = find(5);
  const sixth = find(6);
  const exts = d.filter((s) => num(s) > 7);

  let order;
  if (seventh) {
    const top = exts.length ? exts[exts.length - 1] : fifth; // highest extension on top
    order = ['1', seventh, third, top]; // 5th omitted on extended chords
  } else if (sixth) {
    order = ['1', sixth, third, fifth];
  } else {
    order = ['1', fifth, '8', third]; // triads: root, 5th, octave, 3rd on top
  }

  // root placed in E2..D#3 (the guitar's bottom register)
  const rootMidi = 40 + ((pc(root) - 4 + 12) % 12);
  const out = [rootMidi];
  let prev = rootMidi;
  for (const spec of order.slice(1)) {
    const p = pc(noteForDegree(root, spec));
    let m = prev + 1;
    while (m % 12 !== p) m++;
    out.push(m);
    prev = m;
  }
  return out;
}

export function scaleMidis(root, degrees, baseOct = 3) {
  let prev = 12 * (baseOct + 1) + pc(root);
  const out = [prev];
  for (const d of degrees.slice(1)) {
    let m = 12 * (baseOct + 1) + pc(noteForDegree(root, d));
    while (m <= prev) m += 12;
    out.push(m);
    prev = m;
  }
  out.push(out[0] + 12); // top octave
  return out;
}

// ─── Progressions ───────────────────────────────────────────────────────
// Chart roots never use double accidentals: B𝄫 is written A, F𝄪 is written G.
const SIMPLE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const readableRoot = (note) => (note.length > 2 ? SIMPLE_NAMES[pc(note)] : note);

// 12-bar jazz blues in any key: the basic I7–IV7–V7 blues with added ii–Vs
// and the #IVdim7 passing chord
export function jazzBlues(root) {
  const c = (deg, sym) => ({ root: readableRoot(noteForDegree(root, deg)), sym, deg });
  return [
    [c('1', '7')],
    [c('4', '7')],
    [c('1', '7')],
    [c('5', 'm7'), c('1', '7')],
    [c('4', '7')],
    [c('#4', 'dim7')],
    [c('1', '7')],
    [c('3', 'm7'), c('6', '7')],
    [c('2', 'm7')],
    [c('5', '7')],
    [c('1', '7'), c('6', '7')],
    [c('2', 'm7'), c('5', '7')],
  ];
}

const ch = (root, sym) => ({ root, sym });

// 12-bar minor blues: i7 – iv7 with the bVI7–V7 cadence in bars 9–10
export function minorBlues(root) {
  const c = (deg, sym) => ({ root: readableRoot(noteForDegree(root, deg)), sym, deg });
  return [
    [c('1', 'm7')], [c('4', 'm7')], [c('1', 'm7')], [c('1', 'm7')],
    [c('4', 'm7')], [c('4', 'm7')], [c('1', 'm7')], [c('1', 'm7')],
    [c('b6', '7')], [c('5', '7')], [c('1', 'm7')], [c('1', 'm7'), c('5', '7')],
  ];
}

// Bird blues (Charlie Parker "Blues for Alice" changes):
// a 12-bar blues re-harmonised as a chain of descending ii–Vs.
export function birdBlues(root) {
  const c = (deg, sym) => ({ root: readableRoot(noteForDegree(root, deg)), sym, deg });
  return [
    [c('1', 'maj7')],
    [c('7', 'm7b5'), c('3', '7')],
    [c('6', 'm7'), c('2', '7')],
    [c('5', 'm7'), c('1', '7')],
    [c('4', '7')],
    [c('4', 'm7'), c('b7', '7')],
    [c('3', 'm7'), c('6', '7')],
    [c('b3', 'm7'), c('b6', '7')],
    [c('2', 'm7')],
    [c('5', '7')],
    [c('1', 'maj7'), c('6', '7')],
    [c('2', 'm7'), c('5', '7')],
  ];
}

// Roman-numeral label for a generated chord, e.g. ('b6','7') -> '♭VI7'
const RN = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V', 6: 'VI', 7: 'VII' };
export function rnLabel(deg, sym) {
  const m = String(deg).match(/^([#b]*)(\d)$/);
  if (!m) return '';
  return m[1].replace(/#/g, '♯').replace(/b/g, '♭') + RN[m[2]] + csym(sym);
}

export const STANDARDS = [
  {
    name: 'Blue Bossa',
    root: 'C',
    key: 'C minor',
    tempo: 140,
    bars: [
      [ch('C', 'm7')], [ch('C', 'm7')], [ch('F', 'm7')], [ch('F', 'm7')],
      [ch('D', 'm7b5')], [ch('G', '7')], [ch('C', 'm7')], [ch('C', 'm7')],
      [ch('Eb', 'm7')], [ch('Ab', '7')], [ch('Db', 'maj7')], [ch('Db', 'maj7')],
      [ch('D', 'm7b5')], [ch('G', '7')], [ch('C', 'm7')], [ch('D', 'm7b5'), ch('G', '7')],
    ],
  },
  {
    name: 'Autumn Leaves',
    root: 'G',
    key: 'G minor',
    tempo: 120,
    bars: [
      [ch('C', 'm7')], [ch('F', '7')], [ch('Bb', 'maj7')], [ch('Eb', 'maj7')],
      [ch('A', 'm7b5')], [ch('D', '7')], [ch('G', 'm7')], [ch('G', 'm7')],
      [ch('C', 'm7')], [ch('F', '7')], [ch('Bb', 'maj7')], [ch('Eb', 'maj7')],
      [ch('A', 'm7b5')], [ch('D', '7')], [ch('G', 'm7')], [ch('G', 'm7')],
      [ch('A', 'm7b5')], [ch('D', '7')], [ch('G', 'm7')], [ch('G', 'm7')],
      [ch('C', 'm7')], [ch('F', '7')], [ch('Bb', 'maj7')], [ch('Bb', 'maj7')],
      [ch('A', 'm7b5')], [ch('D', '7')], [ch('G', 'm7'), ch('C', '7')], [ch('F', 'm7'), ch('Bb', '7')],
      [ch('Eb', 'maj7')], [ch('A', 'm7b5'), ch('D', '7')], [ch('G', 'm7')], [ch('G', 'm7')],
    ],
  },
  {
    name: "Take the 'A' Train",
    root: 'C',
    key: 'C major',
    tempo: 160,
    bars: [
      [ch('C', 'maj7')], [ch('C', 'maj7')], [ch('D', '7')], [ch('D', '7')],
      [ch('D', 'm7')], [ch('G', '7')], [ch('C', 'maj7')], [ch('D', 'm7'), ch('G', '7')],
      [ch('C', 'maj7')], [ch('C', 'maj7')], [ch('D', '7')], [ch('D', '7')],
      [ch('D', 'm7')], [ch('G', '7')], [ch('C', 'maj7')], [ch('C', 'maj7')],
      [ch('F', 'maj7')], [ch('F', 'maj7')], [ch('F', 'maj7')], [ch('F', 'maj7')],
      [ch('D', '7')], [ch('D', '7')], [ch('D', 'm7')], [ch('G', '7')],
      [ch('C', 'maj7')], [ch('C', 'maj7')], [ch('D', '7')], [ch('D', '7')],
      [ch('D', 'm7')], [ch('G', '7')], [ch('C', 'maj7')], [ch('D', 'm7'), ch('G', '7')],
    ],
  },
  {
    name: 'So What',
    root: 'D',
    key: 'D dorian (modal)',
    tempo: 136,
    bars: [
      ...Array(16).fill([ch('D', 'm7')]),
      ...Array(8).fill([ch('Eb', 'm7')]),
      ...Array(8).fill([ch('D', 'm7')]),
    ],
  },
  {
    name: 'All of Me',
    root: 'C',
    key: 'C major',
    tempo: 140,
    bars: [
      [ch('C', 'maj7')], [ch('C', 'maj7')], [ch('E', '7')], [ch('E', '7')],
      [ch('A', '7')], [ch('A', '7')], [ch('D', 'm7')], [ch('D', 'm7')],
      [ch('E', '7')], [ch('E', '7')], [ch('A', 'm7')], [ch('A', 'm7')],
      [ch('D', '7')], [ch('D', '7')], [ch('D', 'm7')], [ch('G', '7')],
      [ch('C', 'maj7')], [ch('C', 'maj7')], [ch('E', '7')], [ch('E', '7')],
      [ch('A', '7')], [ch('A', '7')], [ch('D', 'm7')], [ch('D', 'm7')],
      [ch('F', 'maj7')], [ch('F', 'm6')], [ch('C', 'maj7')], [ch('A', '7')],
      [ch('D', 'm7')], [ch('G', '7')], [ch('C', '6')], [ch('D', 'm7'), ch('G', '7')],
    ],
  },
  {
    name: 'Fly Me to the Moon (A)',
    root: 'C',
    key: 'C major',
    tempo: 130,
    bars: [
      [ch('A', 'm7')], [ch('D', 'm7')], [ch('G', '7')], [ch('C', 'maj7')],
      [ch('F', 'maj7')], [ch('B', 'm7b5')], [ch('E', '7')], [ch('A', 'm7'), ch('A', '7')],
      [ch('D', 'm7')], [ch('G', '7')], [ch('C', 'maj7'), ch('A', 'm7')], [ch('D', 'm7'), ch('G', '7')],
      [ch('C', 'maj7')], [ch('B', 'm7b5'), ch('E', '7')], [ch('A', 'm7')], [ch('D', 'm7'), ch('G', '7')],
    ],
  },
];

// Transpose a spelled note from one key to another, keeping correct letter
// names (Bb in F → Eb in Bb). Falls back to a simpler enharmonic spelling
// if the strict spelling would need a double accidental.
export function transposeNote(note, fromKey, toKey) {
  const steps = (LETTERS.indexOf(toKey[0]) - LETTERS.indexOf(fromKey[0]) + 7) % 7;
  const semis = (pc(toKey) - pc(fromKey) + 12) % 12;
  const letter = LETTERS[(LETTERS.indexOf(note[0]) + steps) % 7];
  const target = (pc(note) + semis) % 12;
  let diff = (((target - LETTER_PC[letter]) % 12) + 12) % 12;
  if (diff > 6) diff -= 12;
  if (Math.abs(diff) <= 1) return letter + acc(diff);
  const SIMPLE = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  return SIMPLE[target];
}
export const transposeBars = (bars, fromKey, toKey) => (fromKey === toKey ? bars
  : bars.map((bar) => bar.map((c) => ({ ...c, root: transposeNote(c.root, fromKey, toKey) }))));

// ─── Small utilities used by drills ─────────────────────────────────────
export const rnd = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Alter one note's accidental by ±1 (same letter) — used for distractors
export function alterNote(note, dir) {
  const letter = note[0];
  let n = [...note.slice(1)].reduce((a, c) => a + (c === '#' ? 1 : -1), 0);
  n += dir;
  if (Math.abs(n) > 2) return null; // avoid triple accidentals
  return letter + acc(n);
}

// ─── Fretboard ──────────────────────────────────────────────────────────
// Standard tuning, low E to high E, as MIDI numbers
export const TUNING = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
export const TUNING_LABELS = ['E', 'A', 'D', 'G', 'B', 'E'];

// All (string, fret) positions of a scale up to maxFret, with degree labels
export function scalePositions(root, degrees, maxFret = 15) {
  const tones = degrees.map((spec) => ({ spec, note: noteForDegree(root, spec) }));
  const byPc = new Map(tones.map((t) => [pc(t.note), t]));
  const out = [];
  TUNING.forEach((open, str) => {
    for (let fret = 0; fret <= maxFret; fret++) {
      const t = byPc.get((open + fret) % 12);
      if (t) out.push({ string: str, fret, spec: t.spec, note: t.note, isRoot: t.spec === '1' });
    }
  });
  return out;
}

// Ear training answers: always 4 close intervals, a run of 4 neighbouring
// sizes in semitones (1–12) that holds the one played. The run's position is
// random, so the place of the right answer in the sorted list says nothing.
export const EAR_CHOICES = 4;
// min/max: keep every answer inside a range of sizes (the learner's level).
export function closeIntervals(st, random = Math.random, min = 1, max = 12) {
  const lo = Math.max(min, st - EAR_CHOICES + 1);
  const hi = Math.min(max - EAR_CHOICES + 1, st);
  const start = lo + Math.floor(random() * (hi - lo + 1));
  return Array.from({ length: EAR_CHOICES }, (_, i) => start + i);
}

// "Play scale": one clean ascending run from the lowest root in the window,
// up to two octaves. Each pitch sounds once, at one position: the one closest
// to the previous note's fret (lower string on a tie), so the run stays in
// the hand's area. Returns [{ midi, string, fret }].
export function scaleRun(positions, win = null) {
  const inWin = positions.filter((p) => !win || (p.fret >= win.from && p.fret <= win.to))
    .map((p) => ({ ...p, midi: TUNING[p.string] + p.fret }));
  const roots = inWin.filter((p) => p.isRoot).map((p) => p.midi);
  if (!inWin.length) return [];
  const start = roots.length ? Math.min(...roots) : Math.min(...inWin.map((p) => p.midi));
  const midis = [...new Set(inWin.map((p) => p.midi))].filter((m) => m >= start && m <= start + 24).sort((a, b) => a - b);
  const run = [];
  let prevFret = inWin.find((p) => p.midi === start && p.isRoot)?.fret ?? null;
  for (const m of midis) {
    const at = inWin.filter((p) => p.midi === m)
      .sort((a, b) => (prevFret == null ? 0 : Math.abs(a.fret - prevFret) - Math.abs(b.fret - prevFret)) || a.string - b.string)[0];
    run.push({ midi: m, string: at.string, fret: at.fret });
    prevFret = at.fret;
  }
  return run;
}

// Box windows: positions anchored where each scale tone falls on the low E
// string, numbered from the root anchor (Box 1 = the root-position box).
export function scaleBoxes(root, degrees) {
  const pcs = degrees.map((spec) => pc(noteForDegree(root, spec)));
  const rootFret = ((pc(root) - TUNING[0]) % 12 + 12) % 12 || 12; // 1..12
  const span = degrees.length <= 6 ? 3 : 4;
  const anchors = [];
  for (let f = rootFret; f < rootFret + 12; f++) {
    if (pcs.includes((TUNING[0] + f) % 12)) anchors.push(f);
  }
  return anchors.map((a, i) => {
    let from = a;
    if (from + span > 15) from -= 12;
    if (from < 0) from = 0;
    return { name: `Box ${i + 1}`, from, to: from + span };
  });
}

// ─── Walking bass (quarter notes, root → chord tones → chromatic approach)
const BASS_LO = 28; // E1
const BASS_HI = 50; // D3
const bClamp = (m) => { let x = m; while (x > BASS_HI) x -= 12; while (x < BASS_LO) x += 12; return x; };

export function walkingBass(bars) {
  const rootM = (c) => bClamp(BASS_LO + ((pc(c.root) - TUNING[0] + 12) % 12));
  const tone = (c, spec) =>
    bClamp(rootM(c) + ((pc(noteForDegree(c.root, spec)) - pc(c.root) + 12) % 12));
  const num = (s) => parseInt(s.replace(/[#b]/g, ''), 10);
  const out = [];
  bars.forEach((bar, i) => {
    const next = rootM(bars[(i + 1) % bars.length][0]);
    if (bar.length === 1) {
      const c = bar[0];
      const d = CHORD_BY_SYM[c.sym].d;
      const third = d.find((s) => [2, 3, 4].includes(num(s))) || d[1];
      const fifth = d.find((s) => num(s) === 5) || '5';
      const approach = next + (Math.random() < 0.5 ? 1 : -1);
      out.push(rootM(c), tone(c, third), tone(c, fifth), bClamp(approach));
    } else if (bar.length === 2) {
      const [c1, c2] = bar;
      const r2 = rootM(c2);
      out.push(
        rootM(c1),
        bClamp(r2 + (Math.random() < 0.5 ? 1 : -1)),
        r2,
        bClamp(next + (Math.random() < 0.5 ? -1 : 1))
      );
    } else {
      // one chord per beat (or any other split): the root of the chord on each beat
      for (let b = 0; b < 4; b++) out.push(rootM(bar[Math.floor((b * bar.length) / 4)]));
    }
  });
  return out;
}

// ─── Jazz chord grips (movable shapes) ──────────────────────────────────
// frets: offset from the root fret per string (low E → high E), null = muted.
// degs: the chord degree each fretted string sounds.
export const SHAPE_FAMILIES = [
  {
    family: 'Shell voicings',
    desc: 'Root–7th–3rd. The Freddie Green comping core: everything else is decoration.',
    anchor: 0,
    shapes: {
      maj7: { frets: [0, null, 1, 1, null, null], degs: ['1', null, '7', '3', null, null] },
      7:    { frets: [0, null, 0, 1, null, null], degs: ['1', null, 'b7', '3', null, null] },
      m7:   { frets: [0, null, 0, 0, null, null], degs: ['1', null, 'b7', 'b3', null, null] },
    },
  },
  {
    family: 'Drop-3 · root on 6th string',
    desc: 'Big-band voicings with the root on the low E string.',
    anchor: 0,
    shapes: {
      maj7: { frets: [0, null, 1, 1, 0, null], degs: ['1', null, '7', '3', '5', null] },
      7:    { frets: [0, null, 0, 1, 0, null], degs: ['1', null, 'b7', '3', '5', null] },
      m7:   { frets: [0, null, 0, 0, 0, null], degs: ['1', null, 'b7', 'b3', '5', null] },
      m7b5: { frets: [0, null, 0, 0, -1, null], degs: ['1', null, 'b7', 'b3', 'b5', null] },
      dim7: { frets: [0, null, -1, 0, -1, null], degs: ['1', null, 'bb7', 'b3', 'b5', null] },
      6:    { frets: [0, null, -1, 1, 0, null], degs: ['1', null, '6', '3', '5', null] },
      13:   { frets: [0, null, 0, 1, 2, null], degs: ['1', null, 'b7', '3', '13', null] },
    },
  },
  {
    family: 'Drop-3 · root on 5th string',
    desc: 'The same voicings moved to an A-string root.',
    anchor: 1,
    shapes: {
      maj7: { frets: [null, 0, null, 1, 2, 0], degs: [null, '1', null, '7', '3', '5'] },
      7:    { frets: [null, 0, null, 0, 2, 0], degs: [null, '1', null, 'b7', '3', '5'] },
      m7:   { frets: [null, 0, null, 0, 1, 0], degs: [null, '1', null, 'b7', 'b3', '5'] },
      m7b5: { frets: [null, 0, null, 0, 1, -1], degs: [null, '1', null, 'b7', 'b3', 'b5'] },
      dim7: { frets: [null, 0, null, -1, 1, -1], degs: [null, '1', null, 'bb7', 'b3', 'b5'] },
      6:    { frets: [null, 0, null, -1, 2, 0], degs: [null, '1', null, '6', '3', '5'] },
    },
  },
  {
    family: 'Drop-2 · root on 5th string',
    desc: 'Compact four-note grips on the middle strings — the modern comping default.',
    anchor: 1,
    shapes: {
      maj7: { frets: [null, 0, 2, 1, 2, null], degs: [null, '1', '5', '7', '3', null] },
      7:    { frets: [null, 0, 2, 0, 2, null], degs: [null, '1', '5', 'b7', '3', null] },
      m7:   { frets: [null, 0, 2, 0, 1, null], degs: [null, '1', '5', 'b7', 'b3', null] },
      m7b5: { frets: [null, 0, 1, 0, 1, null], degs: [null, '1', 'b5', 'b7', 'b3', null] },
      dim7: { frets: [null, 0, 1, -1, 1, null], degs: [null, '1', 'b5', 'bb7', 'b3', null] },
      6:    { frets: [null, 0, 2, -1, 2, null], degs: [null, '1', '5', '6', '3', null] },
      9:    { frets: [null, 0, -1, 0, 0, null], degs: [null, '1', '3', 'b7', '9', null] },
      13:   { frets: [null, 0, null, 0, 2, 2], degs: [null, '1', null, 'b7', '3', '13'] },
    },
  },
];

// Absolute grip for a root: {frets, degs, midis, rootFret}
export function gripFor(shape, anchorString, root) {
  const stringPc = TUNING[anchorString] % 12;
  let rootFret = ((pc(root) - stringPc) % 12 + 12) % 12;
  const minOff = Math.min(...shape.frets.filter((f) => f !== null));
  while (rootFret + minOff < 1) rootFret += 12; // keep everything on the neck
  const frets = shape.frets.map((f) => (f === null ? null : rootFret + f));
  const midis = frets
    .map((f, s) => (f === null ? null : TUNING[s] + f))
    .filter((m) => m !== null);
  return { frets, degs: shape.degs, midis, rootFret };
}

// A ii–V–I to play the target chord in, only when the cadence holds it: as
// the ii (minor), the V (dominant) or the I (major). Returns bars or null.
const CADENCE_ROLE = { m7: 'ii', m: 'ii', 7: 'V', '': 'I', maj7: 'I', 6: 'I' };
export function cadenceFor({ root, sym }) {
  const role = CADENCE_ROLE[sym];
  if (!role) return null;
  const key = role === 'ii' ? noteForDegree(root, 'b7') : role === 'V' ? noteForDegree(root, '4') : root;
  const ii = role === 'ii' ? { root, sym } : { root: noteForDegree(key, '2'), sym: 'm7' };
  const V = role === 'V' ? { root, sym } : { root: noteForDegree(key, '5'), sym: '7' };
  const I = role === 'I' ? { root, sym } : { root: key, sym: 'maj7' };
  return [[ii], [V], [I], [I]];
}

// ─── The first play step: where to play a lesson's notes ───────────────
// One comfortable place on the neck for a note: the lowest string where it
// sits within the first five frets, else the lowest fret anywhere.
export function placeOf(midi) {
  for (let s = 0; s < 6; s++) { const f = midi - TUNING[s]; if (f >= 0 && f <= 4) return { string: s, fret: f }; }
  for (let s = 5; s >= 0; s--) { const f = midi - TUNING[s]; if (f >= 0 && f <= 12) return { string: s, fret: f }; }
  return null;
}
// Places for the whole sequence. Notes that rise (or repeat) go on one string
// in ascending frets when one string holds them all within fret 12: the one
// with the lowest frets. Otherwise each note gets its own place and the dots
// are numbered in playing order.
export function placeNotes(midis) {
  const rising = midis.every((m, i) => i === 0 || m >= midis[i - 1]);
  if (rising && midis.length > 1) {
    let best = null;
    for (let s = 0; s < 6; s++) {
      const frets = midis.map((m) => m - TUNING[s]);
      if (frets.every((f) => f >= 0 && f <= 12) && (!best || frets[frets.length - 1] < best.frets[best.frets.length - 1])) best = { s, frets };
    }
    if (best) return { places: best.frets.map((fret) => ({ string: best.s, fret })), numbered: false };
  }
  return { places: midis.map(placeOf), numbered: midis.length > 1 };
}
