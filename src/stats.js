import { readData, writeData, localDay } from './storage.js';
import { markPracticeDay } from './practice.js';
// ─── Progress persistence (localStorage) ────────────────────────────────
const KEY = 'gl-stats-v1';

export function loadStats() {
  const stats = readData(KEY, {});
  for (const [id, row] of Object.entries(stats)) {
    if (id === '_days') {
      stats._days = Object.fromEntries(Object.entries(row || {}).filter(([, n]) => Number.isFinite(n) && n >= 0));
    } else if (!row || !['total', 'correct', 'streak', 'best'].every(k => Number.isFinite(row[k]) && row[k] >= 0)
      || row.correct > row.total) delete stats[id];
  }
  return stats;
}

// Which drill stats are worth showing: no "streak 0 · best 0 · 0%".
// A streak counts from 2 in a row, the best only once it beats the current
// streak, and accuracy only once there are enough answers to mean something.
export const STREAK_FROM = 2;
export const ACCURACY_FROM = 5;
export function statChips({ correct = 0, total = 0, streak = 0, best = 0 } = {}) {
  return {
    streak: streak >= STREAK_FROM ? streak : null,
    best: best >= STREAK_FROM && best > streak ? best : null,
    accuracy: total >= ACCURACY_FROM ? Math.round((100 * correct) / total) : null,
    total,
  };
}

export function recordResult(drillId, correct) {
  const s = loadStats();
  const d = s[drillId] || { correct: 0, total: 0, streak: 0, best: 0 };
  d.total += 1;
  if (correct) {
    d.correct += 1;
    d.streak += 1;
    d.best = Math.max(d.best, d.streak);
  } else {
    d.streak = 0;
  }
  s[drillId] = d;
  const days = s._days || {};
  const today = localDay();
  days[today] = (days[today] || 0) + 1;
  s._days = days;
  writeData(KEY, s);
  markPracticeDay();
  return { ...d };
}

export const DRILL_NAMES = {
  degree: 'Scale degrees',
  spell: 'Chord spelling',
  'ear-interval': 'Ear: intervals',
  'ear-chord': 'Ear: chord quality',
  fretboard: 'Fretboard: name the note',
  'fretboard-find': 'Fretboard: find the note',
  251: 'ii–V–I keys',
};

// A lesson answer (Learn) counts on the daily chart and toward the streak.
// Its score lives in the learner profile, so it is not a drill row here.
export function recordLessonAnswer() {
  const s = loadStats();
  const today = localDay();
  s._days = { ...(s._days || {}), [today]: ((s._days || {})[today] || 0) + 1 };
  writeData(KEY, s);
  markPracticeDay();
}
