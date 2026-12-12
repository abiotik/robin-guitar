import { localDay } from './storage.js';

// ─── Week-by-week trends on Progress ────────────────────────────────────
// Built only from data the app already stores; nothing new is saved.
//  · answered: questions answered in lessons and drills per day
//    (gl-stats-v1 `_days`, the same counts as the 14-day chart).
//  · right / total: practice scores of finished lessons (learner profile
//    `history`, one entry per lesson and day, last 30 kept). Drills keep
//    running totals without dates, so they can't be split into weeks.
// Weeks start on Monday, like the practice week.
export const TREND_WEEKS = 8;
export const MIN_TREND_WEEKS = 2;

export function weekStart(day) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() - (d.getDay() + 6) % 7);
  return localDay(d);
}

const isDay = (day) => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day);
const count = (n) => (Number.isFinite(n) && n > 0 ? n : 0);

export function weeklyTrends({ days = {}, history = [] } = {}, today = localDay(), weeks = TREND_WEEKS) {
  const first = new Date(`${weekStart(today)}T12:00:00`);
  first.setDate(first.getDate() - 7 * (weeks - 1));
  const rows = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(first); d.setDate(first.getDate() + 7 * i);
    return { start: localDay(d), answered: 0, right: 0, total: 0, pct: null };
  });
  const byStart = new Map(rows.map((r) => [r.start, r]));
  for (const [day, n] of Object.entries(days && typeof days === 'object' ? days : {})) {
    if (!isDay(day) || day > today) continue;
    const row = byStart.get(weekStart(day));
    if (row) row.answered += count(n);
  }
  for (const h of Array.isArray(history) ? history : []) {
    if (!h || !isDay(h.day) || h.day > today) continue;
    const row = byStart.get(weekStart(h.day));
    const total = count(h.total);
    if (!row || !total) continue;
    row.total += total; row.right += Math.min(count(h.right), total);
  }
  for (const r of rows) if (r.total) r.pct = Math.round((100 * r.right) / r.total);
  const practised = rows.filter((r) => r.answered > 0 || r.total > 0).length;
  const scored = rows.filter((r) => r.total > 0).length;
  // Each chart needs at least two weeks of its own data to compare, so a
  // chart is never empty or a single bar.
  const showAnswered = rows.filter((r) => r.answered > 0).length >= MIN_TREND_WEEKS;
  const showAccuracy = scored >= MIN_TREND_WEEKS;
  return { weeks: rows, practised, showAnswered, showAccuracy, show: practised >= MIN_TREND_WEEKS && (showAnswered || showAccuracy) };
}
