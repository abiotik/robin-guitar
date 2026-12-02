// ─── Fretboard notes: string-by-string learning data and progress ────────
// Strings are indexed 0 = low E … 5 = high E. Notes are spelled the way
// guitarists usually read them (C♯, E♭, F♯, G♯, B♭).

export const TUNING = [40, 45, 50, 55, 59, 64];
export const STRING_NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];
export const STRING_NUMBERS = [6, 5, 4, 3, 2, 1];
export const DOTS = [3, 5, 7, 9];
export const LANDMARKS = [0, ...DOTS, 12];
export const LAST_FRET = 12;
// ASCII spellings so theory.dn() can show letters or solfège.
const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
export const pcAt = (s, fret) => (TUNING[s] + fret) % 12;
export const noteAt = (s, fret) => PC_NAMES[pcAt(s, fret)];
export const midiAt = (s, fret) => TUNING[s] + fret;
// Frets 0–12 where a pitch class sits on a string (the open note also at 12).
export const fretsOf = (s, pc) => Array.from({ length: LAST_FRET + 1 }, (_, f) => f).filter((f) => pcAt(s, f) === pc);

// The learning order. High E is short: it has the same names as low E.
export const ORDER = [0, 1, 2, 3, 4, 5];

// Steps of one string's unit. Each step is one short sentence and one idea
// the neck shows. `text(n)` receives a note-name formatter.
export function unitSteps(s) {
  const name = STRING_NAMES[s];
  const open = (n) => n(noteAt(s, 0));
  if (s === 5) {
    return [
      { id: 'intro', text: () => 'The high E string has the same notes as the low E.' },
      { id: 'dots', text: (n) => `So its landmarks match too: ${DOTS.map((f) => n(noteAt(s, f))).join(', ')}.` },
      { id: 'octave', text: (n) => `Fret 12 is ${open(n)} again, one octave higher.` },
      { id: 'check', text: () => '' },
    ];
  }
  return [
    { id: 'intro', text: (n) => `This is the ${name} string. Played open, it’s ${open(n)}.` },
    { id: 'dots', text: () => `The dot frets are your landmarks. Learn these first.` },
    { id: 'octave', text: (n) => `Fret 12 is ${open(n)} again, one octave higher.` },
    { id: 'count', text: () => `Every other note is one fret from a landmark.` },
    { id: 'gap', text: (n) => `${n('E')}–${n('F')} and ${n('B')}–${n('C')} sit side by side, with no note between.` },
    { id: 'check', text: () => '' },
  ];
}

// The counting demo: from a landmark, one fret up and one fret down.
export function countDemo(s) {
  // Prefer the landmark whose neighbours are both sharps or flats, so the
  // demo shows a real in-between note.
  const natural = (f) => !noteAt(s, f).match(/[#b]/);
  const from = DOTS.find((f) => !natural(f + 1) && f + 1 < 12) ?? 5;
  return { from, up: from + 1, down: from - 1 };
}

// Where E–F and B–C sit on a string (frets 0–11).
export function halfStepPairs(s) {
  const at = (pc) => fretsOf(s, pc).find((f) => f < 12);
  return [[at(4), at(5)], [at(11), at(0)]].map(([a, b]) => (a < b ? [a, b] : [b, a]));
}

// Tap targets for the end-of-unit check: two landmarks, then one counted note.
export function checkTargets(s, seed = Date.now()) {
  const r = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const dots = [...DOTS];
  const a = dots.splice(r(dots.length), 1)[0];
  const b = dots.splice(r(dots.length), 1)[0];
  const between = [1, 2, 4, 6, 8, 10, 11].filter((f) => !LANDMARKS.includes(f));
  const c = between[r(between.length)];
  return [a, b, c].map((f) => pcAt(s, f));
}

// A practice round: 10 tap questions, landmarks first, then any fret.
export const PRACTICE_SIZE = 10;
export const PASS_MARK = 8;
export function practiceTargets(s, seed = Date.now()) {
  const r = (n) => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * n); };
  const pick = (pool, n) => { const p = [...pool]; const out = []; while (out.length < n && p.length) out.push(p.splice(r(p.length), 1)[0]); return out; };
  const landmarks = pick([0, ...DOTS], 5).map((f) => pcAt(s, f));
  const rest = pick(Array.from({ length: 11 }, (_, i) => i + 1).filter((f) => !DOTS.includes(f)), 5).map((f) => pcAt(s, f));
  return [...landmarks, ...rest];
}

// ─── progress ────────────────────────────────────────────────────────────
// { strings: { [s]: { learned, practised, best } }, unit: { s, step } | null }
export const FRET_KEY = 'gl-fret-learn-v1';
const OLD_PLAN_KEY = 'gl-fret-plan';
const EMPTY_STRING = { learned: false, practised: false, best: 0 };
export const EMPTY_PROGRESS = { strings: {}, unit: null };

export function validFretProgress(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p) || !p.strings || typeof p.strings !== 'object') return false;
  const okString = (k, v) => /^[0-5]$/.test(k) && v && typeof v === 'object' && typeof v.learned === 'boolean'
    && typeof v.practised === 'boolean' && Number.isInteger(v.best) && v.best >= 0 && v.best <= PRACTICE_SIZE;
  return Object.entries(p.strings).every(([k, v]) => okString(k, v))
    && (p.unit === null || (p.unit && Number.isInteger(p.unit.s) && p.unit.s >= 0 && p.unit.s < 6
      && Number.isInteger(p.unit.step) && p.unit.step >= 0 && p.unit.step < unitSteps(p.unit.s).length));
}

// The 4.2 plan stored which step of an 8-step plan was selected. Strings
// before that step count as learned, so returning learners keep their place.
const OLD_STEP_DONE = [[], [0], [0, 1], [0, 1], [0, 1, 2], [0, 1, 2, 3], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5]];
const OLD_STEPS = [[[0], 0], [[1], 0], [[0, 1], 2], [[2], 2], [[3], 2], [[4], 2], [[5], 2], [[0, 1, 2, 3, 4, 5], 2]];
export function migrateFretPlan(plan) {
  const out = ({ strings: {}, unit: null });
  if (!plan || !Array.isArray(plan.strings)) return out;
  const idx = OLD_STEPS.findIndex(([st, range]) => st.join() === plan.strings.join() && range === plan.range);
  for (const s of OLD_STEP_DONE[idx] || []) out.strings[s] = { ...EMPTY_STRING, learned: true };
  return out;
}

export function loadFretProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(FRET_KEY));
    if (validFretProgress(raw)) return raw;
    return migrateFretPlan(JSON.parse(localStorage.getItem(OLD_PLAN_KEY)));
  } catch { return ({ strings: {}, unit: null }); }
}
export function saveFretProgress(p) {
  try { localStorage.setItem(FRET_KEY, JSON.stringify(p)); window.dispatchEvent(new Event('gl-data-change')); } catch { /* storage full */ }
}
export const stringState = (p, s) => ({ ...EMPTY_STRING, ...(p.strings[s] || {}) });
export const nextString = (p) => ORDER.find((s) => !stringState(p, s).learned) ?? null;
export function markLearned(p, s) { return { ...p, unit: null, strings: { ...p.strings, [s]: { ...stringState(p, s), learned: true } } }; }
export function recordRound(p, s, score) {
  const st = stringState(p, s);
  return { ...p, strings: { ...p.strings, [s]: { ...st, best: Math.max(st.best, score), practised: st.practised || score >= PASS_MARK } } };
}
export const saveUnitStep = (p, s, step) => ({ ...p, unit: { s, step } });
