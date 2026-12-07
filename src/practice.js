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
  writeData(KEY, { days: { ...(p.days || {}), [day]: 1 } });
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
