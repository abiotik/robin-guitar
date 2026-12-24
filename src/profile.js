// ─── Learner profile: shape, validation and migration (no side effects) ──
// Saved under the theory-course key as version 3. Kept free of storage and
// Journey imports so backups can validate it. See learner.js for the logic.
import { ALL_LESSONS, COURSES, PLACEMENT, lessonById, migrateTheory, validQuestion, validTheory } from './theoryCourses.js';

export const PROFILE_VERSION = 3;
const MAX_QUESTIONS = 24;

export const EMPTY = {
  version: PROFILE_VERSION,
  // answers[i] is the chosen option for PLACEMENT[i], or null for "not sure
  // yet". Questions after the last answer were not asked.
  placement: { answers: [], done: false, source: '', known: [], intro: false },
  course: null, // current course index
  finished: [], // lesson ids
  stats: {}, // lesson id → { right, total } first-attempt answers
  mistakes: {}, // lesson id → missed questions not yet answered correctly later
  session: null,
  lastDone: '', // day the last lesson was finished
  nudge: '', // suggestion the learner dismissed
};

// ─── validation and migration ───────────────────────────────────────────
const isInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;
const isDay = (d) => typeof d === 'string' && (d === '' || /^\d{4}-\d{2}-\d{2}$/.test(d));
const plainObject = (v) => v && typeof v === 'object' && !Array.isArray(v);
function validSessionQuestion(q) {
  return validQuestion({ ...q, review: undefined }) && ['warmup', 'practice'].includes(q.part)
    && (q.retry === undefined || typeof q.retry === 'boolean') && (q.tries === undefined || isInt(q.tries, 0, 9)) && (q.fixes === undefined || (typeof q.fixes === 'string' && q.fixes.length <= 400));
}
function validSession(s) {
  if (s === null) return true;
  return plainObject(s) && isDay(s.day) && s.day !== '' && !!lessonById(s.lessonId)
    && ['warmup', 'learn', 'practice', 'play', 'done'].includes(s.stage)
    && (s.play === undefined || (Array.isArray(s.play) && s.play.length <= 4 && s.play.every((m) => isInt(m, 0, 127))))
    && (s.stage !== 'play' || s.play?.length > 0) && isInt(s.step, 0, 20)
    && (s.picked === null || isInt(s.picked, 0, 3)) && typeof s.repeat === 'boolean'
    && (s.hadWarmup === undefined || typeof s.hadWarmup === 'boolean')
    && (s.comeback === undefined || isInt(s.comeback, 1, 100000))
    && (s.completedOn === undefined || (isDay(s.completedOn) && s.completedOn !== ''))
    && Array.isArray(s.warmup) && Array.isArray(s.practice) && s.warmup.length + s.practice.length <= MAX_QUESTIONS
    && [...s.warmup, ...s.practice].every(validSessionQuestion)
    && (!['practice', 'warmup'].includes(s.stage) || (s[s.stage].length > 0
      && (s.picked === null || s.picked < s[s.stage][0].choices.length)))
    && plainObject(s.results) && isInt(s.results.right, 0, 99) && isInt(s.results.total, 0, 99) && s.results.right <= s.results.total
    && (s.results.played === undefined || (plainObject(s.results.played) && isInt(s.results.played.total, 1, 4) && isInt(s.results.played.hit, 0, s.results.played.total)))
    && (s.results.first === undefined || (plainObject(s.results.first) && isInt(s.results.first.total, 1, 99) && isInt(s.results.first.right, 0, s.results.first.total)))
    && (s.results.newTotal === undefined || (isInt(s.results.newTotal, 0, 99) && isInt(s.results.newRight, 0, s.results.newTotal)))
    && Array.isArray(s.results.fixed) && s.results.fixed.length <= MAX_QUESTIONS && s.results.fixed.every((x) => typeof x === 'string' && x.length <= 400)
    && Array.isArray(s.results.open) && s.results.open.length <= MAX_QUESTIONS && s.results.open.every((x) => typeof x === 'string' && x.length <= 400);
}
// history (4.2.7): the last finished lessons, oldest first, for Learn's
// "Yesterday / Today" line. Optional: older profiles have none.
export const HISTORY_MAX = 30;
const validEntry = (h) => plainObject(h) && isDay(h.day) && h.day !== '' && !!lessonById(h.lessonId)
  && isInt(h.total, 0, 99) && isInt(h.right, 0, h.total)
  && (h.first === undefined || (plainObject(h.first) && isInt(h.first.total, 1, 99) && isInt(h.first.right, 0, h.first.total)));
export function validProfile(p) {
  if (!plainObject(p) || p.version !== PROFILE_VERSION) return false;
  const pl = p.placement;
  return plainObject(pl) && Array.isArray(pl.answers) && pl.answers.length <= PLACEMENT.length
    && pl.answers.every((v, i) => v === null || isInt(v, 0, PLACEMENT[i].choices.length - 1))
    && typeof pl.done === 'boolean' && ['', 'check', 'self', 'migrated'].includes(pl.source) && typeof pl.intro === 'boolean'
    && Array.isArray(pl.known) && pl.known.every((c) => isInt(c, 0, COURSES.length - 1))
    && (p.course === null || isInt(p.course, 0, COURSES.length - 1))
    && Array.isArray(p.finished) && p.finished.length <= ALL_LESSONS.length && p.finished.every((id) => !!lessonById(id))
    && plainObject(p.stats) && Object.entries(p.stats).every(([id, s]) => !!lessonById(id) && plainObject(s) && isInt(s.total, 0, 1e6) && isInt(s.right, 0, s.total))
    && plainObject(p.mistakes) && Object.entries(p.mistakes).every(([id, n]) => !!lessonById(id) && isInt(n, 0, 1e6))
    && validSession(p.session) && isDay(p.lastDone) && typeof p.nudge === 'string' && p.nudge.length <= 40
    && (p.history === undefined || (Array.isArray(p.history) && p.history.length <= HISTORY_MAX && p.history.every(validEntry)));
}

// 4.2 and earlier: { version 2, answers (first eight questions), course,
// lesson, queue, finished }. Keep the course, finished lessons and any
// unfinished drill; the old answers become placement evidence.
export function migrateProfile(raw, today) {
  if (validProfile(raw)) return raw;
  const v2 = migrateTheory(raw);
  if (!validTheory(v2)) return null;
  const answered = v2.answers.length > 0;
  const p = {
    ...EMPTY,
    placement: { ...EMPTY.placement, answers: [...v2.answers], done: v2.course !== null || v2.answers.length >= 8, source: answered ? 'migrated' : '', intro: answered },
    course: v2.course,
    finished: [...v2.finished],
  };
  if (v2.course !== null && v2.lesson !== null && v2.queue.length) {
    const lessonId = COURSES[v2.course].lessons[v2.lesson].id;
    const practice = v2.queue.slice(0, MAX_QUESTIONS).map(({ review, ...q }) => ({ ...q, part: 'practice' })); // eslint-disable-line no-unused-vars
    p.session = { day: today, lessonId, stage: 'practice', step: 0, picked: null, repeat: v2.finished.includes(lessonId), warmup: [], practice, results: { right: 0, total: 0, fixed: [], open: [] } };
  }
  return validProfile(p) ? p : null;
}

