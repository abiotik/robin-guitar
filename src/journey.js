import { readData, writeData, localDay } from './storage.js';
// ─── Learning journey: gated curriculum, mastery, diagnosis, achievements ─
import {
  DRILL_ROOTS, CHORD_BY_SYM, chordNotes, majorScale, noteForDegree,
  dn, dchord, ddeg, rnd, shuffle, closeIntervals,
} from './theory.js';
import { getStreak, markPracticeDay } from './practice.js';

export const PASS_POINTS = 10;

export const LEVELS = [
  { id: 'maj',  name: 'Major triads',      syms: [''],              blurb: 'Degrees 1, 3 and 5 of the major scale.' },
  { id: 'min',  name: 'Minor triads',      syms: ['m'],             blurb: 'A major triad with the 3rd lowered: 1, ♭3, 5.' },
  { id: 'dim',  name: 'Diminished triads', syms: ['dim'],           blurb: 'Lowered 3rd and lowered 5th: 1, ♭3, ♭5. It sounds tense.' },
  { id: 'aug',  name: 'Augmented triads',  syms: ['aug'],           blurb: 'Major 3rd and raised 5th: 1, 3, ♯5. It sounds unresolved.' },
  { id: 'sus',  name: 'Sus chords',        syms: ['sus2', 'sus4'],  blurb: 'No 3rd: the 2nd (sus2) or the 4th (sus4) replaces it.' },
  { id: 'maj7', name: 'Major 7th',         syms: ['maj7'],          blurb: 'A major triad plus the major 7th: 1, 3, 5, 7.' },
  { id: 'dom7', name: 'Dominant 7th',      syms: ['7'],             blurb: 'A major triad plus the lowered 7th: 1, 3, 5, ♭7. The V chord and the blues chord.' },
  { id: 'm7',   name: 'Minor 7th',         syms: ['m7'],            blurb: 'A minor triad plus the lowered 7th: 1, ♭3, 5, ♭7. The ii in a ii–V–I.' },
  { id: 'half', name: 'm7♭5 & dim7',       syms: ['m7b5', 'dim7'],  blurb: 'm7♭5 (1, ♭3, ♭5, ♭7) and dim7 (1, ♭3, ♭5, ♭♭7).' },
  { id: 'six',  name: '6ths & mMaj7',      syms: ['6', 'm6', 'mMaj7'], blurb: 'The 6th instead of the 7th (6, m6), and a minor triad with a major 7th (mMaj7).' },
  { id: 'nine', name: '9th chords',        syms: ['9', 'maj9', 'm9'], blurb: 'A seventh chord plus the 9th, which is the 2nd an octave up.' },
  { id: 'eleven', name: '11th chords',     syms: ['11', 'm11'],     blurb: 'A seventh chord plus the 9th and 11th. The 11th is the 4th an octave up.' },
  { id: 'thirteen', name: '13th chords',   syms: ['13'],            blurb: 'A dominant 7th plus the 9th and 13th. The 13th is the 6th an octave up.' },
];

// Checkpoints: short mixed exams gating progress. 8 questions, pass with 7.
export const CP_QUESTIONS = 8;
export const CP_PASS = 7;

export const CHORD_PATH = [
  { kind: 'level', ...LEVELS[0] },
  { kind: 'level', ...LEVELS[1] },
  { kind: 'checkpoint', id: 'cp-majmin', name: 'Checkpoint · Major vs Minor', covers: ['maj', 'min'], blurb: 'Eight mixed questions on major and minor triads, any root.' },
  { kind: 'level', ...LEVELS[2] },
  { kind: 'level', ...LEVELS[3] },
  { kind: 'level', ...LEVELS[4] },
  { kind: 'checkpoint', id: 'cp-triads', name: 'Checkpoint · All triads', covers: ['maj', 'min', 'dim', 'aug', 'sus'], blurb: 'Eight mixed questions on all the triad types.' },
  { kind: 'level', ...LEVELS[5] },
  { kind: 'level', ...LEVELS[6] },
  { kind: 'level', ...LEVELS[7] },
  { kind: 'level', ...LEVELS[8] },
  { kind: 'checkpoint', id: 'cp-sevenths', name: 'Checkpoint · Seventh chords', covers: ['maj7', 'dom7', 'm7', 'half'], blurb: 'Eight mixed questions on maj7, 7, m7, m7♭5 and dim7.' },
  { kind: 'level', ...LEVELS[9] },
  { kind: 'level', ...LEVELS[10] },
  { kind: 'level', ...LEVELS[11] },
  { kind: 'level', ...LEVELS[12] },
  { kind: 'checkpoint', id: 'cp-final', name: 'Final checkpoint · Everything', covers: LEVELS.map((l) => l.id), blurb: 'Eight mixed questions on every chord type, from triads to 13ths.' },
];

// Shuffled deck of all 12 roots: guarantees full coverage with no
// guessable order, reshuffling only when the deck is exhausted.
export function makeRootDeck() {
  let deck = [];
  return () => {
    if (!deck.length) deck = shuffle([...DRILL_ROOTS]);
    return deck.pop();
  };
}

// Theory-course placement can unlock a path up to a given level, so a
// learner who already knows triads does not have to start at major chords.
export function placedIndex(j, path) {
  const ids = Object.values(j.placed || {});
  return path.reduce((best, item, i) => (ids.includes(item.id) ? i : best), -1);
}

export function pathUnlocked(j, path, idx) {
  if (idx === 0 || idx <= placedIndex(j, path)) return true;
  const self = levelState(j, path[idx].id);
  if (self.done) return true;
  return levelState(j, path[idx - 1].id).done;
}

// The step to suggest next: the first unfinished, unlocked item from the
// placement point onwards, otherwise the first unfinished unlocked item.
export function nextPathStep(j, path, ok = () => true) {
  const from = Math.max(0, placedIndex(j, path));
  const open = (item, i) => ok(item) && !levelState(j, item.id).done && pathUnlocked(j, path, i);
  return path.find((item, i) => i >= from && open(item, i)) || path.find(open);
}

export const JOURNEY_PATHS = { chords: () => CHORD_PATH, scales: () => SCALE_PATH, ear: () => EAR_PATH };
// Unlock Journey levels that a theory placement or finished course covers.
export function placeInJourney(targets) {
  const j = loadJourney();
  const placed = { ...j.placed };
  for (const { track, level } of targets) {
    const path = JOURNEY_PATHS[track]?.();
    const idx = path ? path.findIndex((p) => p.id === level) : -1;
    if (idx > path?.findIndex((p) => p.id === placed[track])) placed[track] = level;
  }
  j.placed = placed;
  save(j);
}
export function journeyUnlocked({ track, level }, j = loadJourney()) {
  const path = JOURNEY_PATHS[track]?.();
  const idx = path ? path.findIndex((p) => p.id === level) : -1;
  return idx >= 0 && pathUnlocked(j, path, idx);
}

export function recordCheckpoint(id, correct, total) {
  const j = loadJourney();
  const s = { ...levelState(j, id) };
  s.total += total;
  s.correct += correct;
  s.best = Math.max(s.best || 0, correct);
  const passed = correct >= CP_PASS;
  if (passed) s.done = true;
  s.points = s.done ? PASS_POINTS : 0;
  j.levels[id] = s;
  save(j);
  markPracticeDay();
  return { ...s, passed };
}

// ─── state ──────────────────────────────────────────────────────────────
const KEY = 'gl-journey-v1';
const blank = () => ({ levels: {}, run: 0, bestRun: 0, speed: {}, ach: {}, placed: {} });

export function loadJourney() {
  const j = { ...blank(), ...readData(KEY, {}) };
  // One damaged entry must not hide the other tracks or prevent a new answer.
  for (const key of ['levels', 'speed', 'ach', 'placed']) {
    if (!j[key] || typeof j[key] !== 'object' || Array.isArray(j[key])) j[key] = {};
  }
  for (const [id, state] of Object.entries(j.levels)) {
    if (!state || !['points', 'total', 'correct'].every(k => Number.isFinite(state[k]) && state[k] >= 0)
      || state.points > PASS_POINTS || state.correct > state.total || typeof state.done !== 'boolean') delete j.levels[id];
  }
  for (const [id, date] of Object.entries(j.ach)) if (typeof date !== 'string') delete j.ach[id];
  for (const [id, n] of Object.entries(j.speed)) if (!Number.isFinite(n)) delete j.speed[id];
  for (const key of ['run', 'bestRun']) if (!Number.isFinite(j[key])) j[key] = 0;
  return j;
}
const save = (j) => writeData(KEY, j);

export const levelState = (j, id) => j.levels[id] || { points: 0, done: false, correct: 0, total: 0 };
export const isUnlocked = (j, idx) => idx === 0 || levelState(j, LEVELS[idx - 1].id).done;

export function recordAnswer(levelId, correct) {
  const j = loadJourney();
  const s = levelState(j, levelId);
  s.total += 1;
  s.reviewStreak = correct ? (s.reviewStreak || 0) + 1 : 0;
  s.lastAnswered = Date.now();
  s.dueAt = Date.now() + (correct ? Math.min(14, 2 ** Math.min(4, s.reviewStreak - 1)) * 86400000 : 5 * 60000);
  if (correct) {
    s.correct += 1;
    s.points = Math.min(PASS_POINTS, s.points + 1);
    j.run += 1;
    j.bestRun = Math.max(j.bestRun, j.run);
  } else {
    s.points = Math.max(0, s.points - 1);
    j.run = 0;
  }
  const justCompleted = !s.done && s.points >= PASS_POINTS;
  if (justCompleted) s.done = true;
  j.levels[levelId] = s;
  save(j);
  markPracticeDay();
  return { ...s, justCompleted, run: j.run };
}

// Answers from the standalone tools count toward the drill tracks too: an
// Ear training interval toward the Ear level that teaches it, a Chord drill
// spelling toward the Chords level of that chord type. Only a level that is
// open and not yet done is credited, so the tools never skip the path's
// order or its checkpoints. Returns the level's new state, or null.
export function creditPractice(track, matches, correct) {
  const path = JOURNEY_PATHS[track]?.();
  if (!path) return null;
  const j = loadJourney();
  const idx = path.findIndex((item, i) => item.kind === 'level' && matches(item) && pathUnlocked(j, path, i) && !levelState(j, item.id).done);
  return idx < 0 ? null : recordAnswer(path[idx].id, correct);
}

export function recordSpeed(poolId, score) {
  const j = loadJourney();
  const best = Math.max(j.speed[poolId] || 0, score);
  const isBest = score > (j.speed[poolId] || 0);
  j.speed[poolId] = best;
  save(j);
  markPracticeDay();
  return { best, isBest };
}

// ─── question generation with tagged mistakes ───────────────────────────
const DEG_NAMES = {
  1: 'root', 2: '2nd', b2: 'flat 2nd', 3: 'major 3rd', b3: 'minor 3rd', 4: '4th',
  b5: 'flat 5th', 5: 'perfect 5th', '#5': 'sharp 5th', 6: '6th', bb7: 'diminished 7th',
  b7: 'flat 7th', 7: 'major 7th', 9: '9th', 11: '11th', 13: '13th',
};
const degName = (d) => DEG_NAMES[d] || d;
const ordinal = (n) => `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' })[n] || 'th'}`;
const alterWord = (spec) => {
  const flats = (spec.match(/b/g) || []).length; const sharps = (spec.match(/#/g) || []).length;
  if (flats === 2) return 'flatten twice';
  if (sharps === 2) return 'raise twice';
  return flats ? 'flatten' : 'raise';
};

// which qualities people actually confuse with each one
const CONFUSIONS = {
  '': ['m', 'aug', 'dim'], m: ['', 'dim', 'aug'], dim: ['m', 'aug', ''], aug: ['', 'm', 'dim'],
  sus2: ['sus4', '', 'm'], sus4: ['sus2', '', 'm'],
  maj7: ['7', 'm7', 'mMaj7'], 7: ['maj7', 'm7', 'm7b5'], m7: ['7', 'mMaj7', 'm7b5'],
  m7b5: ['m7', 'dim7', '7'], dim7: ['m7b5', 'm7', '6'], mMaj7: ['m7', 'maj7', '7'],
  6: ['7', 'maj7', 'm6'], m6: ['6', 'm7', 'mMaj7'],
  9: ['maj9', 'm9', '7'], maj9: ['9', 'm9', 'maj7'], m9: ['9', 'maj9', 'm7'],
  11: ['m11', '9', '13'], m11: ['11', 'm9', 'm7'], 13: ['9', '11', '7'],
};

// Explain exactly how a chosen quality differs from the target on this root.
export function diagnose(root, targetSym, chosenSym, solfege) {
  const td = CHORD_BY_SYM[targetSym].d;
  const cd = CHORD_BY_SYM[chosenSym].d;
  const num = (s) => parseInt(s.replace(/[#b]/g, ''), 10);
  const tBy = Object.fromEntries(td.map((s) => [num(s) === 2 || num(s) === 4 ? 3 : num(s), s]));
  const cBy = Object.fromEntries(cd.map((s) => [num(s) === 2 || num(s) === 4 ? 3 : num(s), s]));
  // sus tones occupy the 3rd's slot so "sus4 vs major" reads as a 3rd-slot swap
  const lines = [];
  const nums = [...new Set([...Object.keys(tBy), ...Object.keys(cBy)])].map(Number).sort((a, b) => a - b);
  for (const n of nums) {
    const t = tBy[n]; const c = cBy[n];
    if (t && c && t !== c) {
      lines.push(`You used the ${degName(c)} (${dn(noteForDegree(root, c), solfege)}) where it needs the ${degName(t)} (${dn(noteForDegree(root, t), solfege)}).`);
    } else if (!t && c) {
      lines.push(`Your answer adds a ${degName(c)} (${dn(noteForDegree(root, c), solfege)}) that doesn't belong.`);
    } else if (t && !c) {
      lines.push(`You're missing the ${degName(t)} — ${dn(noteForDegree(root, t), solfege)}.`);
    }
  }
  lines.push(`What you chose actually spells ${dchord(root, chosenSym, solfege)}.`);
  return lines;
}

const fmtNotes = (root, sym, solfege) => chordNotes(root, sym).map((n) => dn(n, solfege)).join(' – ');

// A question object: { type, prompt, options[{label, correct, sym?}], explain(chosenIdx) }
export function makeQuestion(level, solfege, reviewLevels = [], draw = null) {
  // ~30% of questions review an already-completed level that is due
  const due = reviewLevels.filter(l => (levelState(loadJourney(), l.id).dueAt || 0) <= Date.now());
  const pool = due.length && Math.random() < 0.3 ? rnd(due) : level;
  const isReview = pool !== level;
  const sym = rnd(pool.syms);
  const root = draw ? draw() : rnd(DRILL_ROOTS);
  const kind = Math.random() < 0.5 ? 'spell' : Math.random() < 0.5 ? 'name' : 'degree';

  if (kind === 'degree') {
    // ask for the defining degree of this quality
    const d = CHORD_BY_SYM[sym].d;
    const spec = rnd(d.slice(1));
    const answer = noteForDegree(root, spec);
    const wrongs = shuffle(
      ['b', '', '#'].flatMap((a) => {
        const alt = a + spec.replace(/[#b]/g, '');
        return alt !== spec && CHORD_BY_SYM[sym] ? [alt] : [];
      }).map((s2) => { try { return noteForDegree(root, s2); } catch { return null; } })
        .filter((n) => n && n !== answer)
    );
    // fill with neighbours from the major scale if needed
    const scale = majorScale(root);
    for (const n of shuffle(scale)) if (wrongs.length < 3 && n !== answer && !wrongs.includes(n)) wrongs.push(n);
    const options = shuffle([
      { label: dn(answer, solfege), correct: true },
      ...wrongs.slice(0, 3).map((n) => ({ label: dn(n, solfege), correct: false, note: n })),
    ]);
    return {
      type: 'degree', levelId: pool.id, isReview,
      prompt: `What is the ${degName(spec)} of ${dchord(root, sym, solfege)}?`,
      root, sym, options,
      explain: () => [
        `Count up the ${dn(root, solfege)} major scale: ${scale.map((n) => dn(n, solfege)).join(' ')}.`,
        spec.match(/^[#b]/)
          ? `Take the ${ordinal(spec.replace(/[#b]/g, ''))} (${dn(noteForDegree(root, spec.replace(/[#b]/g, '')), solfege)}) and ${alterWord(spec)} it → ${dn(answer, solfege)}.`
          : `The ${degName(spec)} is ${dn(answer, solfege)}.`,
        `Full chord: ${dchord(root, sym, solfege)} = ${fmtNotes(root, sym, solfege)}.`,
      ],
    };
  }

  const confusions = (CONFUSIONS[sym] || []).filter((s) => CHORD_BY_SYM[s]);

  if (kind === 'name') {
    const options = shuffle([
      { label: dchord(root, sym, solfege), sym, correct: true },
      ...confusions.slice(0, 3).map((s) => ({ label: dchord(root, s, solfege), sym: s, correct: false })),
    ]);
    return {
      type: 'name', levelId: pool.id, isReview,
      prompt: `Which chord is ${fmtNotes(root, sym, solfege)}?`,
      root, sym, options,
      explain: (chosen) => [
        ...(chosen && !chosen.correct ? diagnose(root, sym, chosen.sym, solfege).slice(0, -1) : []),
        `${dchord(root, sym, solfege)} = ${CHORD_BY_SYM[sym].d.map(degName).join(' + ')} → ${fmtNotes(root, sym, solfege)}.`,
      ],
    };
  }

  // spell: pick the correct spelling among tagged wrong ones
  const options = shuffle([
    { label: fmtNotes(root, sym, solfege), sym, correct: true },
    ...confusions.slice(0, 3).map((s) => ({ label: fmtNotes(root, s, solfege), sym: s, correct: false })),
  ]);
  return {
    type: 'spell', levelId: pool.id, isReview,
    prompt: `Spell ${dchord(root, sym, solfege)}`,
    root, sym, options,
    explain: (chosen) => [
      ...(chosen && !chosen.correct ? diagnose(root, sym, chosen.sym, solfege) : []),
      `${dchord(root, sym, solfege)} = ${CHORD_BY_SYM[sym].d.map(degName).join(' + ')} → ${fmtNotes(root, sym, solfege)}.`,
    ],
  };
}

// ─── achievements ───────────────────────────────────────────────────────
const doneIds = (j) => LEVELS.filter((l) => levelState(j, l.id).done).map((l) => l.id);
const bestSpeed = (j) => Math.max(0, ...Object.values(j.speed));

export const ACHIEVEMENTS = [
  { id: 'first',    icon: '🎯', name: 'First steps',        desc: 'Complete Major triads',                 test: (j) => levelState(j, 'maj').done },
  { id: 'triads',   icon: '🧱', name: 'Triad colours',      desc: 'Major, minor, diminished & augmented',  test: (j) => ['maj', 'min', 'dim', 'aug'].every((id) => levelState(j, id).done) },
  { id: 'sevenths', icon: '🎷', name: 'Seventh heaven',     desc: 'All the seventh chords',                test: (j) => ['maj7', 'dom7', 'm7', 'half'].every((id) => levelState(j, id).done) },
  { id: 'ninths',   icon: '🌤', name: 'Past the octave',    desc: 'Complete the 9th chords',               test: (j) => levelState(j, 'nine').done },
  { id: 'elevens',  icon: '🌊', name: 'Eleventh hour',      desc: 'Complete the 11th chords',              test: (j) => levelState(j, 'eleven').done },
  { id: 'summit',   icon: '🏔', name: 'The full tower',     desc: 'Every level, up to the 13th',           test: (j) => doneIds(j).length === LEVELS.length },
  { id: 'cpace',    icon: '💥', name: 'Flawless checkpoint', desc: '8/8 on any checkpoint',                 test: (j) => Object.values(j.levels).some((s) => (s.best || 0) >= 8) },
  { id: 'earfirst', icon: '👂', name: 'First listen',       desc: 'Complete the Minor 2nd ear level',      test: (j) => levelState(j, 'ear-m2').done },
  { id: 'earall',   icon: '🎧', name: 'Golden ears',        desc: 'Complete the whole interval path',      test: (j) => EAR_PATH.every((p) => levelState(j, p.id).done) },
  { id: 'scfirst',  icon: '🌱', name: 'Do re mi',           desc: 'Complete the Major scale level',        test: (j) => levelState(j, 'sc-major').done },
  { id: 'scmodes',  icon: '🧭', name: 'Seven directions',   desc: 'Master all seven modes',                test: (j) => ['sc-major', 'sc-minor', 'sc-dormix', 'sc-lydphr', 'sc-loc'].every((id) => levelState(j, id).done) },
  { id: 'scall',    icon: '🗺', name: 'The whole map',      desc: 'Complete the entire scale path',        test: (j) => SCALE_PATH.every((p) => levelState(j, p.id).done) },
  { id: 'run10',    icon: '🎯', name: 'Ten straight',       desc: '10 correct answers in a row',           test: (j) => j.bestRun >= 10 },
  { id: 'run20',    icon: '💯', name: 'Twenty straight',    desc: '20 correct answers in a row',           test: (j) => j.bestRun >= 20 },
  { id: 'speed15',  icon: '🚀', name: 'Quick hands',        desc: '15+ in one speed round',                test: (j) => bestSpeed(j) >= 15 },
  { id: 'speed25',  icon: '⚡', name: 'Burning fretboard',  desc: '25+ in one speed round',                test: (j) => bestSpeed(j) >= 25 },
  { id: 'streak3',  icon: '🔥', name: 'Warming up',         desc: '3-day practice streak',                 test: () => getStreak() >= 3 },
  { id: 'streak7',  icon: '🔥', name: 'One full week',      desc: '7-day practice streak',                 test: () => getStreak() >= 7 },
  { id: 'streak14', icon: '💎', name: 'Two weeks strong',   desc: '14-day practice streak',                test: () => getStreak() >= 14 },
  { id: 'streak30', icon: '👑', name: 'The habit',          desc: '30-day practice streak',                test: () => getStreak() >= 30 },
];

// Evaluate all achievement tests; store & return newly earned ones.
export function checkAchievements() {
  const j = loadJourney();
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (!j.ach[a.id] && a.test(j)) {
      j.ach[a.id] = localDay();
      fresh.push(a);
    }
  }
  if (fresh.length) save(j);
  return fresh;
}

// ─── checkpoint questions (chords) ──────────────────────────────────────
// Mixed spell / name questions over the covered levels. Distractors come
// from the covered set first — the exam is exactly about telling them apart —
// and every option shares the same root, so the root gives nothing away.
export function makeCheckpointQuestion(cp, solfege, draw) {
  const syms = [...new Set(cp.covers.flatMap((id) => LEVELS.find((l) => l.id === id).syms))];
  const sym = rnd(syms);
  const root = draw();
  const covered = syms.filter((s) => s !== sym);
  const conf = (CONFUSIONS[sym] || []).filter((s) => CHORD_BY_SYM[s] && !covered.includes(s));
  const distractors = shuffle(covered).concat(conf).slice(0, 3);
  const kind = Math.random() < 0.5 ? 'spell' : 'name';
  const fmtN = (r, sy) => chordNotes(r, sy).map((n) => dn(n, solfege)).join(' – ');

  if (kind === 'name') {
    const options = shuffle([
      { label: dchord(root, sym, solfege), sym, correct: true },
      ...distractors.map((s) => ({ label: dchord(root, s, solfege), sym: s, correct: false })),
    ]);
    return {
      type: 'name', root, sym, options,
      prompt: `Which chord is ${fmtN(root, sym)}?`,
      explain: (chosen) => [
        ...(chosen && !chosen.correct ? diagnose(root, sym, chosen.sym, solfege).slice(0, -1) : []),
        `${dchord(root, sym, solfege)} = ${fmtN(root, sym)}.`,
      ],
    };
  }
  const options = shuffle([
    { label: fmtN(root, sym), sym, correct: true },
    ...distractors.map((s) => ({ label: fmtN(root, s), sym: s, correct: false })),
  ]);
  return {
    type: 'spell', root, sym, options,
    prompt: `Spell ${dchord(root, sym, solfege)}`,
    explain: (chosen) => [
      ...(chosen && !chosen.correct ? diagnose(root, sym, chosen.sym, solfege) : []),
      `${dchord(root, sym, solfege)} = ${fmtN(root, sym)}.`,
    ],
  };
}

// ─── ear training path ──────────────────────────────────────────────────
export const INTERVALS = {
  1: { name: 'Minor 2nd', hook: 'One semitone — the Jaws theme creeping in.' },
  2: { name: 'Major 2nd', hook: 'Two semitones — the first two notes of Happy Birthday.' },
  3: { name: 'Minor 3rd', hook: 'Three semitones — the opening of Greensleeves.' },
  4: { name: 'Major 3rd', hook: 'Four semitones — "Oh, When the Saints".' },
  5: { name: 'Perfect 4th', hook: 'Five semitones — "Here Comes the Bride".' },
  6: { name: 'Tritone', hook: 'Six semitones — "The Simp-sons". Maximum tension.' },
  7: { name: 'Perfect 5th', hook: 'Seven semitones — the Star Wars theme leap.' },
  8: { name: 'Minor 6th', hook: 'Eight semitones — a 5th stretched one darker step.' },
  9: { name: 'Major 6th', hook: 'Nine semitones — "My Bon-nie lies over the ocean".' },
  10: { name: 'Minor 7th', hook: 'Ten semitones — the old Star Trek theme leap.' },
  11: { name: 'Major 7th', hook: 'Eleven semitones — the big Take On Me jump. Almost home.' },
  12: { name: 'Octave', hook: 'Twelve semitones — "Somewhere Over the Rainbow".' },
};
export const iname = (st) => INTERVALS[st].name;

export const EAR_PATH = [
  { kind: 'level', id: 'ear-m2', name: 'Minor 2nd', intervals: [1], pool: [1, 2, 3, 4], blurb: 'One half step (one fret). Tell it from the wider steps next to it.' },
  { kind: 'level', id: 'ear-M2', name: 'Major 2nd', intervals: [2], pool: [1, 2, 3, 4], blurb: 'Two half steps. Tell a whole step from a half step and the 3rds.' },
  { kind: 'level', id: 'ear-3rds', name: '3rds', intervals: [3, 4], pool: [1, 2, 3, 4], blurb: 'Minor 3rd (3 half steps) and major 3rd (4 half steps).' },
  { kind: 'level', id: 'ear-4th', name: 'Perfect 4th', intervals: [5], pool: [1, 2, 3, 4, 5], blurb: 'Perfect 4th: 5 half steps.' },
  { kind: 'checkpoint', id: 'ear-cp1', name: 'Checkpoint · 2nds to 4th', pool: [1, 2, 3, 4, 5], blurb: 'Eight mixed intervals, from the minor 2nd to the perfect 4th.' },
  { kind: 'level', id: 'ear-tt5', name: 'Tritone & 5th', intervals: [6, 7], pool: [1, 2, 3, 4, 5, 6, 7], blurb: 'Tritone (6 half steps) and perfect 5th (7 half steps).' },
  { kind: 'level', id: 'ear-6ths', name: '6ths', intervals: [8, 9], pool: [1, 2, 3, 4, 5, 6, 7, 8, 9], blurb: 'Minor 6th (8 half steps) and major 6th (9 half steps).' },
  { kind: 'level', id: 'ear-7oct', name: '7ths & Octave', intervals: [10, 11, 12], pool: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], blurb: 'Minor 7th (10), major 7th (11) and the octave (12 half steps).' },
  { kind: 'checkpoint', id: 'ear-cp2', name: 'Final · All intervals', pool: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], blurb: 'Eight mixed intervals, from the minor 2nd to the octave.' },
];

// Ear questions: play the interval (nylon voice), identify it.
const EAR_LO = 52; // E3
const EAR_HI = 67; // G4
// Answers: the 4 intervals closest to the one played, all from the level's
// pool (closeIntervals), so an interval not yet met never appears.
// Half the questions play the level's new interval, the rest one from its
// pool, which keeps the earlier intervals in the mix.
export function makeEarQuestion(item) {
  const root = EAR_LO + Math.floor(Math.random() * (EAR_HI - EAR_LO + 1));
  const fresh = item.intervals || [];
  const st = fresh.length && Math.random() < 0.5 ? rnd(fresh) : rnd(item.pool);
  return {
    type: 'ear', levelId: item.id, st, root, midis: [root, root + st],
    prompt: 'Which interval do you hear?',
    options: closeIntervals(st, item.pool).map((o) => ({ label: iname(o), st: o, correct: o === st })),
    explain: (chosen) => [
      chosen && !chosen.correct
        ? `You picked ${iname(chosen.st)} (${chosen.st} semitone${chosen.st > 1 ? 's' : ''}). This was a ${iname(st)}: ${st} semitone${st > 1 ? 's' : ''}.`
        : `${iname(st)} = ${st} semitone${st > 1 ? 's' : ''}.`,
      INTERVALS[st].hook,
      ...(chosen && !chosen.correct ? ['Play them back-to-back below: the difference sticks faster than any rule.'] : []),
    ],
  };
}

export function makeEarCheckpointQuestion(cp) {
  return makeEarQuestion({ pool: cp.pool, intervals: [] });
}

// ─── scales path ─────────────────────────────────────────────────────────
import { SCALES, scaleNotes } from './theory.js';

const SC = Object.fromEntries(SCALES.map((s) => [s.name, s]));

export const SCALE_CHARACTER = {
  'Major (Ionian)': 'All natural degrees — the reference everything else is measured against.',
  'Natural minor (Aeolian)': '♭3 ♭6 ♭7 — the dark side of the same key signature.',
  'Harmonic minor': 'Natural minor with a raised 7th — the exotic step up to the leading tone.',
  'Melodic minor': 'Minor 3rd, but the top half is pure major: natural 6 and 7.',
  Dorian: 'Minor with a natural 6 — that 6 is the entire Dorian sound.',
  Phrygian: 'Minor with a ♭2 — the Spanish shadow right above the root.',
  Lydian: 'Major with a ♯4 — floating, never quite resolving.',
  Mixolydian: 'Major with a ♭7 — the scale of dominant chords.',
  Locrian: '♭2 and ♭5 — the darkest mode, home of m7♭5.',
  'Major pentatonic': 'Major minus the 4 and 7 — no tension notes left in it.',
  'Minor pentatonic': 'Minor minus the 2 and ♭6 — the rock and blues skeleton.',
  Blues: 'Minor pentatonic plus the ♭5 — the blue note.',
  'Bebop dominant': 'Mixolydian plus a passing natural 7 — eight notes so chord tones land on the beats.',
  'Bebop major': 'Major plus a passing ♯5 — same eight-note trick for major.',
  'Whole tone': 'Nothing but whole steps — six notes, zero gravity.',
  'Phrygian dominant': 'Harmonic minor from its 5th degree — flamenco and metal both live here.',
};

const SCALE_CONFUSIONS = {
  'Major (Ionian)': ['Mixolydian', 'Lydian', 'Natural minor (Aeolian)'],
  'Natural minor (Aeolian)': ['Dorian', 'Phrygian', 'Harmonic minor'],
  'Harmonic minor': ['Natural minor (Aeolian)', 'Melodic minor', 'Phrygian dominant'],
  'Melodic minor': ['Harmonic minor', 'Natural minor (Aeolian)', 'Dorian'],
  Dorian: ['Natural minor (Aeolian)', 'Mixolydian', 'Phrygian'],
  Phrygian: ['Natural minor (Aeolian)', 'Phrygian dominant', 'Locrian'],
  Lydian: ['Major (Ionian)', 'Mixolydian', 'Whole tone'],
  Mixolydian: ['Major (Ionian)', 'Dorian', 'Bebop dominant'],
  Locrian: ['Phrygian', 'Natural minor (Aeolian)', 'Whole tone'],
  'Major pentatonic': ['Minor pentatonic', 'Major (Ionian)', 'Blues'],
  'Minor pentatonic': ['Major pentatonic', 'Blues', 'Natural minor (Aeolian)'],
  Blues: ['Minor pentatonic', 'Dorian', 'Natural minor (Aeolian)'],
  'Bebop dominant': ['Mixolydian', 'Bebop major', 'Major (Ionian)'],
  'Bebop major': ['Major (Ionian)', 'Bebop dominant', 'Lydian'],
  'Whole tone': ['Lydian', 'Major (Ionian)', 'Mixolydian'],
  'Phrygian dominant': ['Phrygian', 'Harmonic minor', 'Mixolydian'],
};

export const SCALE_LEVELS = [
  { id: 'sc-major', name: 'The Major scale', scales: ['Major (Ionian)'], blurb: 'The reference scale. Every other scale formula is measured against it.' },
  { id: 'sc-minor', name: 'Natural Minor', scales: ['Natural minor (Aeolian)'], blurb: 'Major with a lowered 3rd, 6th and 7th: ♭3, ♭6, ♭7.' },
  { id: 'sc-pent', name: 'Pentatonics', scales: ['Major pentatonic', 'Minor pentatonic'], blurb: 'Five notes: major without the 4th and 7th, minor without the 2nd and ♭6th.' },
  { id: 'sc-blues', name: 'Blues scale', scales: ['Blues'], blurb: 'Minor pentatonic plus the ♭5.' },
  { id: 'sc-harm', name: 'Harmonic minor', scales: ['Harmonic minor'], blurb: 'Natural minor with a raised 7th.' },
  { id: 'sc-mel', name: 'Melodic minor', scales: ['Melodic minor'], blurb: 'Major with a lowered 3rd. Jazz players use it up and down.' },
  { id: 'sc-dormix', name: 'Dorian & Mixolydian', scales: ['Dorian', 'Mixolydian'], blurb: 'Dorian (minor with a natural 6th) and Mixolydian (major with a ♭7).' },
  { id: 'sc-lydphr', name: 'Lydian & Phrygian', scales: ['Lydian', 'Phrygian'], blurb: 'Lydian (major with a ♯4) and Phrygian (minor with a ♭2).' },
  { id: 'sc-loc', name: 'Locrian', scales: ['Locrian'], blurb: 'Minor with a ♭2 and ♭5. It fits the m7♭5 chord.' },
  { id: 'sc-bebop', name: 'Bebop scales', scales: ['Bebop dominant', 'Bebop major'], blurb: 'Eight-note scales with one passing note, so chord tones fall on the beat.' },
  { id: 'sc-exotic', name: 'Exotic colours', scales: ['Whole tone', 'Phrygian dominant'], blurb: 'Whole tone and Phrygian dominant.' },
];

export const SCALE_PATH = [
  { kind: 'level', ...SCALE_LEVELS[0] },
  { kind: 'level', ...SCALE_LEVELS[1] },
  { kind: 'level', ...SCALE_LEVELS[2] },
  { kind: 'level', ...SCALE_LEVELS[3] },
  { kind: 'checkpoint', id: 'sc-cp1', name: 'Checkpoint · Foundations', covers: ['sc-major', 'sc-minor', 'sc-pent', 'sc-blues'], blurb: 'Eight mixed questions on major, minor, pentatonic and blues scales.' },
  { kind: 'level', ...SCALE_LEVELS[4] },
  { kind: 'level', ...SCALE_LEVELS[5] },
  { kind: 'level', ...SCALE_LEVELS[6] },
  { kind: 'level', ...SCALE_LEVELS[7] },
  { kind: 'level', ...SCALE_LEVELS[8] },
  { kind: 'checkpoint', id: 'sc-cp2', name: 'Checkpoint · The modes', covers: ['sc-major', 'sc-minor', 'sc-dormix', 'sc-lydphr', 'sc-loc'], blurb: 'Eight mixed questions on the seven modes of the major scale.' },
  { kind: 'level', ...SCALE_LEVELS[9] },
  { kind: 'level', ...SCALE_LEVELS[10] },
  { kind: 'checkpoint', id: 'sc-final', name: 'Final checkpoint · All scales', covers: SCALE_LEVELS.map((l) => l.id), blurb: 'Eight mixed questions on every scale, any root.' },
];

const scaleFmt = (root, name, solfege) => scaleNotes(root, SC[name].d).map((n) => dn(n, solfege)).join(' ');
const formulaFmt = (name) => SC[name].d.map(ddeg).join(' ');

// Diff two scale formulas degree-by-degree for teaching feedback.
export function diagnoseScale(root, targetName, chosenName, solfege) {
  // Compare formulas as sets of degree specs so scales that hold two forms of
  // one degree (Blues: ♭5 and 5, Bebop: ♭7 and 7) are diagnosed correctly.
  const td = SC[targetName].d;
  const cd = SC[chosenName].d;
  const num = (s) => parseInt(s.replace(/[#b]/g, ''), 10);
  const extra = cd.filter((s) => !td.includes(s));
  const missing = td.filter((s) => !cd.includes(s));
  const note = (s) => dn(noteForDegree(root, s), solfege);
  const lines = [];
  for (const c of extra) {
    const swap = missing.find((t) => num(t) === num(c) && !cd.includes(t));
    if (swap) {
      lines.push(`You used ${ddeg(c)} (${note(c)}) where ${targetName} has ${ddeg(swap)} (${note(swap)}).`);
      missing.splice(missing.indexOf(swap), 1);
    } else {
      lines.push(`Your answer includes a ${ddeg(c)} (${note(c)}) that ${targetName} leaves out.`);
    }
  }
  for (const t of missing) lines.push(`You're missing the ${ddeg(t)} — ${note(t)}.`);
  lines.push(`What you spelled is actually ${dn(root, solfege)} ${chosenName}.`);
  return lines;
}

function scaleDistractors(name, preferred = []) {
  const conf = (SCALE_CONFUSIONS[name] || []).filter((s) => SC[s]);
  const pref = preferred.filter((s) => s !== name && SC[s]);
  return [...new Set([...shuffle(pref), ...conf])].slice(0, 3);
}

export function makeScaleQuestion(level, solfege, reviewLevels = [], draw = null) {
  const due = reviewLevels.filter(l => (levelState(loadJourney(), l.id).dueAt || 0) <= Date.now());
  const pool = due.length && Math.random() < 0.3 ? rnd(due) : level;
  const isReview = pool !== level;
  const name = rnd(pool.scales);
  const root = draw ? draw() : rnd(DRILL_ROOTS);
  const r = Math.random();
  const kind = r < 0.4 ? 'spell' : r < 0.65 ? 'name' : r < 0.85 ? 'degree' : 'formula';
  const char = SCALE_CHARACTER[name];

  if (kind === 'degree') {
    const spec = rnd(SC[name].d.slice(1));
    const answer = noteForDegree(root, spec);
    const wrongs = [];
    for (const alt of ['b', '', '#']) {
      const s2 = alt + spec.replace(/[#b]/g, '');
      if (s2 !== spec) { const n = noteForDegree(root, s2); if (n !== answer && !wrongs.includes(n)) wrongs.push(n); }
    }
    for (const n of shuffle(scaleNotes(root, SC[name].d))) {
      if (wrongs.length >= 3) break;
      if (n !== answer && !wrongs.includes(n)) wrongs.push(n);
    }
    const options = shuffle([
      { label: dn(answer, solfege), correct: true },
      ...wrongs.slice(0, 3).map((n) => ({ label: dn(n, solfege), correct: false })),
    ]);
    return {
      type: 'degree', levelId: pool.id, isReview, root, name, options,
      prompt: `In ${dn(root, solfege)} ${name}, what is the ${ddeg(spec)} degree?`,
      explain: () => [
        `${dn(root, solfege)} ${name}: ${scaleFmt(root, name, solfege)}.`,
        `The ${ddeg(spec)} is ${dn(answer, solfege)}.`,
        char,
      ],
    };
  }

  if (kind === 'formula') {
    const distractors = scaleDistractors(name, pool.scales);
    const options = shuffle([
      { label: formulaFmt(name), name, correct: true },
      ...distractors.map((s) => ({ label: formulaFmt(s), name: s, correct: false })),
    ]);
    return {
      type: 'formula', levelId: pool.id, isReview, root, name, options,
      prompt: `Which formula builds the ${name} scale?`,
      explain: (chosen) => [
        ...(chosen && !chosen.correct ? [`${formulaFmt(chosen.name)} is the ${chosen.name} formula.`] : []),
        `${name} = ${formulaFmt(name)} — in ${dn(root, solfege)}: ${scaleFmt(root, name, solfege)}.`,
        char,
      ],
    };
  }

  const distractors = scaleDistractors(name, pool.scales);
  if (kind === 'name') {
    const options = shuffle([
      { label: `${dn(root, solfege)} ${name}`, name, correct: true },
      ...distractors.map((s) => ({ label: `${dn(root, solfege)} ${s}`, name: s, correct: false })),
    ]);
    return {
      type: 'name', levelId: pool.id, isReview, root, name, options,
      prompt: `Which scale is ${scaleFmt(root, name, solfege)}?`,
      explain: (chosen) => [
        ...(chosen && !chosen.correct ? diagnoseScale(root, chosen.name, name, solfege).slice(0, -1) : []),
        `${dn(root, solfege)} ${name} = ${scaleFmt(root, name, solfege)}.`,
        char,
      ],
    };
  }

  const options = shuffle([
    { label: scaleFmt(root, name, solfege), name, correct: true },
    ...distractors.map((s) => ({ label: scaleFmt(root, s, solfege), name: s, correct: false })),
  ]);
  return {
    type: 'spell', levelId: pool.id, isReview, root, name, options,
    prompt: `Spell ${dn(root, solfege)} ${name}`,
    explain: (chosen) => [
      ...(chosen && !chosen.correct ? diagnoseScale(root, name, chosen.name, solfege) : []),
      `${name} = ${formulaFmt(name)} → ${scaleFmt(root, name, solfege)}.`,
      char,
    ],
  };
}

export function makeScaleCheckpointQuestion(cp, solfege, draw) {
  const names = [...new Set(cp.covers.flatMap((id) => SCALE_LEVELS.find((l) => l.id === id).scales))];
  const level = { scales: names };
  // checkpoints stick to spell / name / formula (no degree freebies)
  let q;
  do { q = makeScaleQuestion(level, solfege, [], draw); } while (q.type === 'degree');
  // distractors should come from the covered set when possible
  return q;
}
