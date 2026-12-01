import { readData, writeData, localDay } from './storage.js';
// ─── Daily practice time tracking ───────────────────────────────────────
const KEY = 'gl-practice-v1';
export const DEFAULT_GOAL_MIN = 8;
const IDLE_MS = 90_000; // count while the app saw input in the last 90 s
const FLUSH_MS = 15_000; // persist at most every 15 s (and when hidden/closed)

const dayKey = localDay;
export const todayKey = () => localDay();

// Seconds counted but not yet written to storage.
let pending = 0;
let pendingDay = null;

export function loadPractice() {
  const p = readData(KEY, {});
  const out = { ...p, days: { ...(p.days || {}) }, goalMin: p.goalMin || DEFAULT_GOAL_MIN };
  if (pending && pendingDay) out.days[pendingDay] = (out.days[pendingDay] || 0) + pending;
  return out;
}

function flush() {
  if (!pending || !pendingDay) return;
  const p = readData(KEY, {});
  const days = { ...(p.days || {}) };
  days[pendingDay] = (days[pendingDay] || 0) + pending;
  pending = 0;
  writeData(KEY, { ...p, days, goalMin: p.goalMin || DEFAULT_GOAL_MIN });
}

export function addPracticeSeconds(s = 1) {
  const k = todayKey();
  if (pendingDay && pendingDay !== k) flush(); // day rolled over
  pendingDay = k;
  pending += s;
  return loadPractice().days[k];
}

export function setGoalMin(min) {
  flush();
  const p = loadPractice();
  p.goalMin = Math.max(1, Math.min(240, Math.round(min) || DEFAULT_GOAL_MIN));
  writeData(KEY, { days: p.days, goalMin: p.goalMin });
  return p.goalMin;
}

export function getToday() {
  const p = loadPractice();
  return { seconds: p.days[todayKey()] || 0, goalMin: p.goalMin, goalSec: p.goalMin * 60 };
}

export function getHistory(n = 14) {
  const p = loadPractice();
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push({ key: dayKey(d), label: d.getDate(), weekday: d.toLocaleDateString(undefined, { weekday: 'narrow' }), seconds: p.days[dayKey(d)] || 0 });
  }
  return out;
}

// Consecutive days at or above the goal. Today only breaks the streak once
// it's over — an unfinished today doesn't count against you yet.
export function getStreak() {
  const p = loadPractice();
  const goalSec = p.goalMin * 60;
  const d = new Date();
  let streak = 0;
  if ((p.days[dayKey(d)] || 0) < goalSec) d.setDate(d.getDate() - 1);
  while ((p.days[dayKey(d)] || 0) >= goalSec) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export const fmt = (sec) =>
  `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

// ─── The one practice timer (started once by the app shell) ─────────────
let started = false;
let paused = readData('gl-timer-v1', {}).paused || false;
let counting = false;
let transportRunning = false; // mirrored from audio.js events (no audio import here)
export const timerState = () => ({ paused, counting });
export function setTimerPaused(next) {
  paused = !!next;
  writeData('gl-timer-v1', { paused });
  window.dispatchEvent(new Event('gl-practice-tick'));
}

export function startPracticeTimer() {
  if (started) return;
  started = true;
  let lastInput = Date.now();
  let lastFlush = Date.now();
  const bump = () => { lastInput = Date.now(); };
  window.addEventListener('gl-audio-state', (e) => { transportRunning = !!e.detail?.running; });
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((e) => window.addEventListener(e, bump, { passive: true }));
  setInterval(() => {
    const visible = document.visibilityState === 'visible';
    counting = !paused && ((visible && Date.now() - lastInput < IDLE_MS) || transportRunning);
    if (counting) addPracticeSeconds(1);
    if (Date.now() - lastFlush > FLUSH_MS) { flush(); lastFlush = Date.now(); }
    window.dispatchEvent(new Event('gl-practice-tick'));
  }, 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
}
export const flushPractice = flush;
