import { readData, writeData, localDay } from './storage.js';

// ─── Practice days ──────────────────────────────────────────────────────
// A day counts once you answer at least one question in a lesson, a drill,
// a Practice level or a chord session. The streak is the run of such days.
// (Earlier versions stored seconds from a practice timer here; any day with
// time on it still counts.)
const KEY = 'gl-practice-v1';

export function markPracticeDay(day = localDay()) {
  const p = readData(KEY, {});
  if ((p.days?.[day] || 0) > 0) return;
  const rest = { ...(p.rest || {}) }; delete rest[day];
  writeData(KEY, { ...p, rest, days: { ...(p.days || {}), [day]: 1 } });
}

// Completion is separate from activity. Old timer days remain activity only.
// One entry per day: replaying a finished screen cannot inflate the goal.
export function recordDailyCompletion(id, title, day = localDay()) {
  const p = readData(KEY, {});
  if (p.completed?.[day]) return false;
  return writeData(KEY, { ...p, days: { ...(p.days || {}), [day]: p.days?.[day] || 1 },
    completed: { ...(p.completed || {}), [day]: { id, title } } });
}

export function setRestDay(day = localDay(), rest = true) {
  const p = readData(KEY, {});
  if (p.days?.[day] || p.completed?.[day]) return false;
  const next = { ...(p.rest || {}) };
  if (rest) next[day] = true; else delete next[day];
  return writeData(KEY, { ...p, days: p.days || {}, rest: next });
}

export function practiceWeek(today = localDay(), data = readData(KEY, {})) {
  const d = new Date(`${today}T12:00:00`);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(d); date.setDate(d.getDate() + i);
    const day = localDay(date);
    const status = day > today ? 'future' : data.completed?.[day] ? 'complete' : data.days?.[day] > 0 ? 'active' : data.rest?.[day] ? 'rest' : 'empty';
    return { day, label: date.toLocaleDateString('en-GB', { weekday: 'short' }), status, today: day === today };
  });
}

// Consecutive practice days. An unfinished today doesn't break the streak.
export function getStreak() {
  const days = readData(KEY, {}).days || {};
  const d = new Date();
  let streak = 0;
  if (!(days[localDay(d)] > 0)) d.setDate(d.getDate() - 1);
  while (days[localDay(d)] > 0) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}
