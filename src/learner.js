// ─── The learner profile: one learning path for the whole app ───────────
// Placement evidence, the current course, finished lessons, how lessons went
// and the daily session all live here, saved under the theory-course key as
// version 3. Learn, Practice and Library read the same profile, so the next
// step agrees everywhere. Versions 1 and 2 (4.2 and earlier) are migrated.
import { COURSES, PLACEMENT, THEORY_KEY, generate, lessonById, makeRng, placementJourney } from './theoryCourses.js';
import { EMPTY, HISTORY_MAX, migrateProfile } from './profile.js';
import { placeInJourney } from './journey.js';
import { localDay, readData, writeData } from './storage.js';
import { recordDailyCompletion } from './practice.js';

export { EMPTY, PROFILE_VERSION, validProfile, migrateProfile } from './profile.js';
export const WARMUP_MAX = 2; // review questions before the new lesson
export const PRACTICE_NEW = 4; // practice questions on the new lesson
export const BREAK_DAYS = 7; // this many days away counts as a break
export const WARMUP_AFTER_BREAK = 4; // review questions when coming back from a break

export function loadProfile(today = localDay()) {
  const raw = readData(THEORY_KEY, null);
  // If only the active lesson is damaged, keep the validated course, scores
  // and history. Never rewrite storage just because the page was opened.
  const p = raw ? migrateProfile(raw, today) || (raw.version === EMPTY.version && raw.session
    ? migrateProfile({ ...raw, session: null }, today) : null) : null;
  const profile = p || structuredClone(EMPTY);
  // A finished session belongs to its day; a new day starts fresh.
  // A play step left open on an earlier day: its lesson is already finished.
  if (['done', 'play'].includes(profile.session?.stage) && profile.session.day !== today) profile.session = null;
  // Lessons no longer end with a microphone check: a session saved at that step
  // is finished, and one saved earlier simply drops it.
  if (profile.session?.stage === 'play') {
    const { play, ...s } = profile.session; // eslint-disable-line no-unused-vars
    profile.session = { ...s, stage: 'done', completedOn: profile.session.completedOn || today };
  } else if (profile.session?.play) {
    const { play, ...s } = profile.session; // eslint-disable-line no-unused-vars
    profile.session = s;
  }
  return profile;
}
export const saveProfile = (p) => {
  const saved = writeData(THEORY_KEY, p);
  if (saved && p.session?.stage === 'done' && p.session.completedOn) {
    recordDailyCompletion(`${p.session.day}:${p.session.lessonId}`, lessonById(p.session.lessonId).title, p.session.completedOn);
  }
  return saved;
};

// ─── placement ───────────────────────────────────────────────────────────
// Two questions per topic, in course order. The check stops early once two
// topics in a row show clear gaps; later topics count as "not checked".
const pair = (answers, course) => [answers[course * 2], answers[course * 2 + 1]];
const right = (answers, i) => answers[i] === PLACEMENT[i].answer;
export function topicResults(placement) {
  return COURSES.map((c, course) => {
    if (placement.source === 'self') {
      const known = placement.known.includes(course);
      return { course, status: known ? 'known' : 'gap', self: true, right: 0, asked: 0, unsure: 0, questions: [] };
    }
    const idx = [course * 2, course * 2 + 1].filter((i) => i < placement.answers.length && PLACEMENT[i]);
    if (!idx.length) return { course, status: 'unchecked', right: 0, asked: 0, unsure: 0, questions: [] };
    const r = idx.filter((i) => right(placement.answers, i)).length;
    const unsure = idx.filter((i) => placement.answers[i] === null).length;
    const status = idx.length < 2 ? 'unchecked' : r === 2 ? 'known' : r === 1 ? 'partly' : 'gap';
    return { course, status, right: r, asked: idx.length, unsure, questions: idx.map((i) => ({ ...PLACEMENT[i], chosen: placement.answers[i] })) };
  });
}
export function nextPlacementIndex(placement) {
  const a = placement.answers;
  if (a.length >= PLACEMENT.length) return null;
  // Two topics in a row with no right answers: enough to place the learner.
  const topicsDone = Math.floor(a.length / 2);
  if (a.length % 2 === 0 && topicsDone >= 2) {
    const gap = (c) => pair(a, c).every((v, k) => !right(a, c * 2 + k));
    if (gap(topicsDone - 1) && gap(topicsDone - 2)) return null;
  }
  return a.length;
}
// The first topic that is not clearly known. Everything known: the last course.
export function recommendedCourse(placement) {
  const first = topicResults(placement).findIndex((t) => t.status !== 'known');
  return first < 0 ? COURSES.length - 1 : first;
}

// ─── courses and lessons ────────────────────────────────────────────────
export const lessonsOf = (course) => COURSES[course].lessons.map((l) => l.id);
export function nextLessonId(p, course = p.course) {
  if (course === null) return null;
  return lessonsOf(course).find((id) => !p.finished.includes(id)) || null;
}
export const courseDone = (p, course) => lessonsOf(course).every((id) => p.finished.includes(id));
// Lessons the learner placed out of: the lessons of every topic the placement
// showed as known (the check, or the topics they ticked), not yet finished.
// Choosing a course is separate: it never credits the lessons before it.
export function creditedCourses(p) {
  if (!p.placement?.done) return [];
  return topicResults(p.placement).filter((t) => t.status === 'known').map((t) => t.course);
}
export function placedOut(p) {
  const known = creditedCourses(p);
  return known.flatMap((c) => COURSES[c].lessons.map((l) => l.id)).filter((id) => !p.finished.includes(id));
}
export function lessonsKnown(p) {
  const out = placedOut(p);
  return { finished: p.finished.length, placed: out.length, total: p.finished.length + out.length, ids: [...p.finished, ...out] };
}

// Accuracy of first attempts in one course's lessons.
export function courseAccuracy(p, course) {
  let right = 0; let total = 0;
  for (const id of lessonsOf(course)) { right += p.stats[id]?.right || 0; total += p.stats[id]?.total || 0; }
  return { right, total, rate: total ? right / total : null };
}

// Lesson performance refines the placement: very high accuracy suggests
// moving on; low accuracy suggests reviewing the course before.
export function suggestion(p) {
  if (p.course === null || p.session) return null;
  const { total, rate } = courseAccuracy(p, p.course);
  if (total >= 8 && rate >= 0.9 && p.course < COURSES.length - 1 && !courseDone(p, p.course)) {
    const key = `ahead-${p.course}`;
    return p.nudge === key ? null : { key, kind: 'ahead', course: p.course + 1 };
  }
  if (total >= 6 && rate < 0.5 && p.course > 0) {
    const key = `back-${p.course}`;
    return p.nudge === key ? null : { key, kind: 'back', course: p.course - 1 };
  }
  return null;
}

// The Practice drill that matches the current course.
export function practiceFor(p) {
  if (p.course === null) return null;
  return { ...COURSES[p.course].journey, course: p.course };
}

// ─── changes to the profile (each returns a new profile) ────────────────
export function answerPlacement(p, choice) {
  return { ...p, placement: { ...p.placement, answers: [...p.placement.answers, choice], source: 'check', intro: true } };
}
export function undoPlacement(p) {
  return { ...p, placement: { ...p.placement, answers: p.placement.answers.slice(0, -1) } };
}
export function finishPlacement(p) {
  return { ...p, placement: { ...p.placement, done: true } };
}
export function restartPlacement(p, { intro = false } = {}) {
  return { ...p, course: null, session: null, placement: { ...EMPTY.placement, intro } };
}
export function selfPlacement(p, known) {
  return { ...p, placement: { ...EMPTY.placement, done: true, source: 'self', known: [...known].sort(), intro: true } };
}
// Choosing a course opens its Practice level. A lesson in progress (paused,
// perhaps from another course) is kept, so "Continue lesson" still works.
export function chooseCourse(p, course) {
  placeInJourney(placementJourney(course));
  const keep = p.session && p.session.stage !== 'done' ? p.session : null;
  return { ...p, course, session: keep, nudge: '' };
}
export const dismissSuggestion = (p, key) => ({ ...p, nudge: key });

// Lessons to warm up with: unresolved mistakes first, then other finished
// lessons from earlier days (least recently done first). After a break the
// most recent lessons come first instead: the new lesson builds on them, and
// they are what a break wipes out first.
function warmupLessons(p, lessonId, r, comeback = false) {
  const missed = Object.entries(p.mistakes).filter(([id, n]) => n > 0 && id !== lessonId).sort((a, b) => b[1] - a[1]).map(([id]) => id);
  // Ties are stable within the day's seeded session.
  const last = Object.fromEntries((p.history || []).map(h => [h.lessonId, h.day]));
  const order = (a, b) => (last[a] || '').localeCompare(last[b] || '');
  const rest = r.shuffle(p.finished.filter((id) => id !== lessonId && !missed.includes(id)));
  if (comeback) {
    rest.reverse(); // most recently finished (the end of `finished`) first when there is no history
    rest.sort((a, b) => order(b, a));
  } else rest.sort(order);
  return [...missed, ...rest];
}
// Whole days since the last practice before today, from the lesson history
// (or lastDone in older profiles). null when the learner has never finished a lesson.
export function daysAway(p, today = localDay()) {
  const days = [...(p.history || []).map((h) => h.day), p.lastDone || ''].filter((d) => d && d < today).sort();
  return days.length ? dayDiff(days.at(-1), today) : null;
}
// A break: BREAK_DAYS or more since the last practice, with lessons to review.
export const isComeback = (p, today = localDay()) => p.finished.length > 0 && (daysAway(p, today) ?? 0) >= BREAK_DAYS;
// Whether starting this lesson now would begin with a warm-up.
export function willWarmUp(p, lessonId) {
  if (p.session?.stage === 'done') return false; // "keep going" skips it
  return p.finished.some((id) => id !== lessonId) || Object.entries(p.mistakes).some(([id, n]) => n > 0 && id !== lessonId);
}
function questionsFor(id, r, n, taken, part) {
  const out = [];
  for (let i = 0; i < 60 && out.length < n; i++) {
    const q = generate(id, r);
    if (!taken.has(q.prompt)) { taken.add(q.prompt); out.push({ ...q, part }); }
  }
  return out;
}

// A daily session: warm-up review, one lesson taught in short steps, then
// practice with new notes and keys. `warmup: false` when the learner keeps
// going after finishing a lesson today.
export function startSession(p, lessonId, { today = localDay(), warmup = true, seed } = {}) {
  const repeat = p.finished.includes(lessonId);
  const r = makeRng(seed || `${today}|${lessonId}${repeat ? `|repeat|${Date.now()}` : ''}`);
  const taken = new Set();
  // After a break: WARMUP_AFTER_BREAK review questions, more than one per lesson when few are finished.
  const comeback = warmup && isComeback(p, today);
  const lessons = warmup ? warmupLessons(p, lessonId, r, comeback) : [];
  const want = comeback ? WARMUP_AFTER_BREAK : WARMUP_MAX;
  const warm = [];
  for (let round = 0; round < (comeback ? want : 1) && warm.length < want && lessons.length; round++) {
    for (const id of lessons.slice(0, want)) if (warm.length < want) warm.push(...questionsFor(id, r, 1, taken, 'warmup'));
  }
  const practice = questionsFor(lessonId, r, PRACTICE_NEW, taken, 'practice');
  return {
    ...p,
    session: {
      day: today, lessonId, stage: warm.length ? 'warmup' : 'learn', step: 0, picked: null, repeat, hadWarmup: warm.length > 0,
      ...(comeback && warm.length ? { comeback: daysAway(p, today) } : {}),
      warmup: warm, practice, results: { right: 0, total: 0, newRight: 0, newTotal: 0, fixed: [], open: [] },
    },
  };
}

// The steps a session really has, known from the start: a session without
// warm-up questions never shows a Warm-up step. Sessions saved before 4.2.7
// have no hadWarmup flag, so they fall back to what is still visible.
export function sessionStages(s) {
  const warm = s.hadWarmup ?? (s.stage === 'warmup' || s.warmup.length > 0 || (s.stage === 'learn' && s.results.total > 0));
  return [...(warm ? ['warmup'] : []), 'learn', 'practice'];
}

// Practice questions on the new lesson answered right first time (retries and
// warm-up excluded). Sessions saved before 4.2.7 fall back to all answers.
export function lessonScore(s) {
  const r = s.results;
  return Number.isInteger(r.newTotal) ? { right: r.newRight, total: r.newTotal } : { right: r.right, total: r.total };
}
// "You can now…" needs at least 3 of 4 (75%) right first time. After
// "Try 3 more", 2 of 3 in the extra round is enough: with 3 questions, 75%
// would ask for a perfect round.
export const MASTERY = 0.75;
export const MORE_PASS = 2;
export function lessonMastered(s) {
  const { right, total } = lessonScore(s);
  if (!total) return false;
  return s.results.first ? right >= Math.min(MORE_PASS, total) : right / total >= MASTERY;
}
// "Try 3 more": another short practice round on the same lesson. The round's
// own score decides the summary line; the first round's score is kept in
// results.first so the summary and the Today line can show both. Overall
// answers keep adding up.
export const MORE_PRACTICE = 3;
export function morePractice(p, { now = Date.now() } = {}) {
  const s = p.session;
  if (!s || s.stage !== 'done') return p;
  const practice = questionsFor(s.lessonId, makeRng(`${s.lessonId}|more|${now}`), MORE_PRACTICE, new Set(), 'practice');
  const done = lessonScore(s);
  const first = s.results.first || (done.total ? done : undefined);
  return { ...p, session: { ...s, stage: 'practice', picked: null, practice, play: [], results: { ...s.results, first, newRight: 0, newTotal: 0 } } };
}
// A concept missed this many times in one session (the first miss and
// RETRY_MAX similar questions) gets a worked example instead of another retry.
// It stays open, so a later warm-up brings it back.
export const RETRY_MAX = 2;
export const needsWorkedExample = (q, picked) => picked !== null && picked !== q.answer && (q.tries || 0) >= RETRY_MAX;
export const currentQuestion = (s) => (s?.stage === 'warmup' ? s.warmup[0] : s?.stage === 'practice' ? s.practice[0] : null);

export function pickAnswer(p, choice) {
  const s = p.session; const q = currentQuestion(s);
  if (!q || s.picked !== null) return p;
  const correct = choice === q.answer;
  const stats = { ...p.stats }; const mistakes = { ...p.mistakes };
  const results = { ...s.results, fixed: [...s.results.fixed], open: [...s.results.open] };
  if (!q.retry) {
    const st = stats[q.lesson] || { right: 0, total: 0 };
    stats[q.lesson] = { right: st.right + (correct ? 1 : 0), total: st.total + 1 };
    results.total += 1; if (correct) results.right += 1;
    if (q.part === 'practice' && Number.isInteger(results.newTotal)) { results.newTotal += 1; if (correct) results.newRight += 1; }
  }
  if (!correct) {
    // Each concept counts once while it is open: missing its retry again
    // adds no more review debt than the first miss.
    const concept = q.fixes || q.prompt;
    if (!results.open.includes(concept)) {
      mistakes[q.lesson] = (mistakes[q.lesson] || 0) + 1;
      results.open.push(concept);
    }
  } else if (q.retry || q.part === 'warmup') {
    // A later right answer resolves the concept: one unit of review debt.
    if (mistakes[q.lesson]) mistakes[q.lesson] -= 1;
    if (!mistakes[q.lesson]) delete mistakes[q.lesson];
    if (q.retry) {
      results.fixed.push(q.fixes);
      results.open = results.open.filter((x) => x !== q.fixes);
    }
  }
  return { ...p, stats, mistakes, session: { ...s, picked: choice, results } };
}

// After feedback: a missed question comes back as a similar one with
// different notes after one more question (straight away if none is left).
export function continueSession(p, { now = Date.now() } = {}) {
  const s = p.session; const q = currentQuestion(s);
  if (!q || s.picked === null) return p;
  const part = s.stage === 'warmup' ? 'warmup' : 'practice';
  const list = [...s[part]].slice(1);
  if (s.picked !== q.answer && !needsWorkedExample(q, s.picked)) {
    const again = { ...generate(q.lesson, makeRng(`${q.prompt}|${now}`)), part, retry: true, fixes: q.fixes || q.prompt, tries: (q.tries || 0) + 1 };
    list.splice(Math.min(1, list.length), 0, again);
  }
  let session = { ...s, [part]: list, picked: null };
  // After practice the lesson is done.
  if (!list.length) session = part === 'warmup' ? { ...session, stage: 'learn', step: 0 } : { ...session, stage: 'done' };
  if (session.stage === 'done') session.completedOn = localDay();
  let next = { ...p, session };
  if (part === 'practice' && !list.length) next = completeLesson(next);
  return next;
}
export function learnStep(p, step) { return { ...p, session: { ...p.session, step } }; }
export function startPractice(p) { return { ...p, session: { ...p.session, stage: 'practice', picked: null } }; }

function completeLesson(p) {
  const id = p.session.lessonId;
  const finished = p.finished.includes(id) ? p.finished : [...p.finished, id];
  const course = lessonById(id).course;
  const score = lessonScore(p.session);
  const first = p.session.results.first;
  const entry = { day: p.session.day, lessonId: id, right: score.right, total: score.total, ...(first ? { first } : {}) };
  // One entry per lesson and day: "Try 3 more" updates it instead of adding another.
  const history = [...(p.history || []).filter((h) => !(h.day === entry.day && h.lessonId === id)), entry].slice(-HISTORY_MAX);
  const next = { ...p, finished, lastDone: p.session.day, history };
  // Finishing a course opens its practice level and the next course's levels.
  if (courseDone(next, course)) placeInJourney(placementJourney(Math.min(course + 1, COURSES.length - 1)));
  return next;
}
// "Finish for today" keeps the finished session so Learn shows today's summary.
export const endSession = (p) => ({ ...p, session: null });

// ─── "Yesterday / Today" on Learn ───────────────────────────────────────
// What the learner did last time and what comes next, from the lesson
// history. Older profiles without history fall back to the last finished
// lesson and its day. Returns null on the first day (nothing to recap).
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
export function recap(p, today = localDay()) {
  let history = p.history || [];
  if (!history.length && p.lastDone && p.finished.length) history = [{ day: p.lastDone, lessonId: p.finished[p.finished.length - 1], right: 0, total: 0 }];
  const done = history.filter((h) => h.day === today).at(-1) || null;
  const prev = history.filter((h) => h.day < today).at(-1) || null;
  if (!done && !prev) return null;
  const ago = prev ? dayDiff(prev.day, today) : null;
  return { prev, ago, done, next: nextLessonId(p) };
}
