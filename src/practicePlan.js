// One decision for Learn and Practice. Reasons use only recorded evidence.
import { nextLessonId, practiceFor, startSession, endSession, daysAway, isComeback, WARMUP_AFTER_BREAK } from './learner.js';
import { COURSES, lessonById } from './theoryCourses.js';
import { JOURNEY_PATHS, levelState, pathUnlocked, nextPathStep } from './journey.js';
import { localDay } from './storage.js';

export function nextPractice(p, journey, { today = localDay(), completed = {}, now = Date.now() } = {}) {
  if (p.session && p.session.stage !== 'done') return { kind: 'resume', route: 'today', lessonId: p.session.lessonId,
    title: `Continue: ${lessonById(p.session.lessonId).title}`, reason: 'Your place is saved, including any unanswered questions.', label: 'Continue lesson' };
  if (p.course === null) return { kind: 'placement', route: 'today', title: 'Find your starting point', reason: 'Choose a course before starting your daily practice.', label: 'Go to Learn' };
  const next = nextLessonId(p);
  const courseTarget = practiceFor(p);
  // Only completed, previously answered levels are due; placement is not evidence of practice.
  const due = Object.entries(JOURNEY_PATHS).flatMap(([track, pathOf]) => pathOf().flatMap((item, i) => {
    const s = levelState(journey, item.id);
    return item.kind === 'level' && s.done && s.total > 0 && s.dueAt && s.dueAt <= now && pathUnlocked(journey, pathOf(), i)
      ? [{ track, level: item.id, title: item.name, dueAt: s.dueAt }] : [];
  })).sort((a, b) => a.dueAt - b.dueAt || a.level.localeCompare(b.level));
  let track = due[0];
  if (!track && courseTarget) {
    const path = JOURNEY_PATHS[courseTarget.track]();
    const item = nextPathStep(journey, path) || path.find(x => x.id === courseTarget.level);
    const idx = path.indexOf(item);
    if (item && pathUnlocked(journey, path, idx)) track = { track: courseTarget.track, level: item.id, title: item.name };
  }
  const extra = track ? { kind: 'track', route: 'journey', ...track, reason: track.dueAt ? 'A review is due on a track you have practised.' : 'This drill builds on your current course.', label: 'Start a short drill' } : null;
  const finishedToday = completed[today] || (p.lastDone === today ? { title: p.session ? lessonById(p.session.lessonId).title : 'your lesson' } : null);
  if (finishedToday) return { kind: 'complete', title: 'Today’s practice is done', reason: `You finished ${finishedToday.title}. Extra practice is optional.`, extra,
    nextLesson: next, label: 'See today’s summary' };
  if (next) {
    const missed = Object.entries(p.mistakes).filter(([id, n]) => n > 0 && id !== next && (p.finished.includes(id) || p.stats[id]?.total > 0)).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    if (isComeback(p, today)) return { kind: 'lesson', route: 'today', lessonId: next, title: `Up next: ${lessonById(next).title}`, label: 'Start today’s practice',
      away: daysAway(p, today),
      reason: `${WARMUP_AFTER_BREAK} quick review questions come first, so the new lesson rests on what you remember.` };
    return { kind: 'lesson', route: 'today', lessonId: next, title: `Up next: ${lessonById(next).title}`, label: 'Start today’s practice',
      reason: missed.length ? `Begin with a short review of ${lessonById(missed[0][0]).title}, then learn something new.`
        : p.finished.length ? 'A short warm-up brings earlier learning back before your next lesson.' : 'Start with one idea, hear it, then try it yourself.' };
  }
  if (due.length) return extra;
  if (p.course < COURSES.length - 1) return { kind: 'course', course: p.course + 1, title: `Next: ${COURSES[p.course + 1].title}`,
    reason: `You finished ${COURSES[p.course].title}. Your next course builds on it.`, label: 'Start the next course' };
  return extra || { kind: 'explore', route: 'chords', title: 'Put it on the guitar', reason: 'You have finished the theory courses. Choose a chord to explore and play.', label: 'Find a chord' };
}

export function beginPlannedLesson(p, plan, options = {}) {
  // A stale link must never replace unfinished work.
  if (p.session && p.session.stage !== 'done') return p;
  return plan.kind === 'lesson' ? startSession(endSession(p), plan.lessonId, options) : p;
}

export function queueTrack(plan) {
  try {
    localStorage.setItem('gl-track', plan.track);
    localStorage.setItem('gl-journey-focus', plan.level);
    sessionStorage.setItem('gl-guided-track', JSON.stringify({ track: plan.track, level: plan.level }));
  } catch { /* The path remains accessible when storage is unavailable. */ }
}
