import { CHORD_BY_SYM, DRILL_ROOTS } from './theory.js';
import { COURSE_KEY, validCourse } from './foundations.js';
import { THEORY_KEY } from './theoryCourses.js';
import { migrateProfile } from './profile.js';
const CHORD_LEVEL_IDS = new Set(['maj','min','dim','aug','sus','maj7','dom7','m7','half','six','nine','eleven','thirteen']);
export const DATA_KEYS = ['gl-stats-v1', 'gl-journey-v1', 'gl-practice-v1', 'gl-daily-v1', 'gl-playing-v1'];
// Your own chord charts: included in backups, never cleared by progress resets.
// Optional in a backup so backups made before 4.1 still restore.
export const CHARTS_KEY = 'gl-charts-v1';
const CHART_TEXT_MAX = 4000;
export const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function readData(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback; }
  catch { return fallback; }
}
export function writeData(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); window.dispatchEvent(new Event('gl-data-change')); return true; }
  catch { window.dispatchEvent(new Event('gl-storage-error')); return false; }
}
export function exportBackup() {
  return JSON.stringify({ app: 'Guitar Learner', version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries([...DATA_KEYS, CHARTS_KEY, COURSE_KEY, THEORY_KEY].map(key => [key, readData(key, {})])) }, null, 2);
}
// A stored daily-session question (also used for the "practice your mistakes" list).
function validQuestion(q) {
  return validObject(q) && CHORD_LEVEL_IDS.has(q.levelId) && DRILL_ROOTS.includes(q.root) && Object.hasOwn(CHORD_BY_SYM, q.sym)
    && typeof q.prompt === 'string' && Array.isArray(q.options) && q.options.length > 0 && q.options.length <= 12
    && q.options.filter(o => validObject(o) && o.correct === true).length === 1
    && q.options.every(o => validObject(o) && typeof o.label === 'string' && typeof o.correct === 'boolean')
    && Array.isArray(q.explanation) && q.explanation.every(line => typeof line === 'string')
    && (q.explanations === undefined || (Array.isArray(q.explanations) && q.explanations.length === q.options.length && q.explanations.every(list => Array.isArray(list) && list.every(line => typeof line === 'string'))));
}
function validObject(value) { return value && typeof value === 'object' && !Array.isArray(value); }
function checkTree(value, depth = 0) {
  if (depth > 12) throw new Error('Backup is too complex.');
  if (typeof value === 'number' && (!Number.isFinite(value) || value < 0)) throw new Error('Backup contains invalid scores.');
  if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {
    if (['__proto__', 'constructor', 'prototype'].includes(key)) throw new Error('Invalid backup field.');
    checkTree(child, depth + 1);
  }
}
export function importBackup(text) {
  if (text.length > 5_000_000) throw new Error('Backup must be smaller than 5 MB.');
  const backup = JSON.parse(text);
  if (backup.app !== 'Guitar Learner' || backup.version !== 1 || !validObject(backup.data)) throw new Error('Choose a Guitar Learner backup.');
  checkTree(backup.data);
  for (const key of DATA_KEYS) {
    const data = backup.data[key];
    if (!validObject(data)) throw new Error('Backup is missing practice data.');
    if (key === 'gl-stats-v1') for (const [id, scores] of Object.entries(data)) {
      if (!validObject(scores)) throw new Error('Invalid drill scores.');
      if (id === '_days') { if (Object.values(scores).some(n => !Number.isFinite(n) || n < 0)) throw new Error('Invalid daily scores.'); }
      else if (['total', 'correct', 'streak', 'best'].some(k => !Number.isFinite(scores[k]) || scores[k] < 0) || scores.correct > scores.total) throw new Error('Invalid drill scores.');
    }
    if (key === 'gl-journey-v1' && Object.keys(data).length) {
      if (!validObject(data.levels) || !validObject(data.speed) || !validObject(data.ach)) throw new Error('Invalid Journey data.');
      if (data.placed !== undefined && (!validObject(data.placed) || Object.entries(data.placed).some(([track, id]) => !['chords', 'scales', 'ear'].includes(track) || typeof id !== 'string' || id.length > 40))) throw new Error('Invalid Journey data.');
      for (const state of Object.values(data.levels)) if (!validObject(state) || ['points','correct','total'].some(k => !Number.isFinite(state[k])) || state.points > 10 || state.correct > state.total || typeof state.done !== 'boolean') throw new Error('Invalid mastery scores.');
      if (Object.values(data.ach).some(value => typeof value !== 'string')) throw new Error('Invalid achievements.');
      if (Object.values(data.speed).some(n => !Number.isFinite(n))) throw new Error('Invalid speed scores.');
    }
    if (key === 'gl-playing-v1') for (const item of Object.values(data)) {
      if (!validObject(item) || !Number.isInteger(item.count) || item.count < 0 || typeof item.date !== 'string' || (item.verified !== undefined && (!Number.isInteger(item.verified) || item.verified < 0 || item.verified > item.count))) throw new Error('Invalid playing history.');
    }
    if (key === 'gl-daily-v1' && Object.keys(data).length) {
      const q = data.question;
      if (data.mistakes !== undefined && (!Array.isArray(data.mistakes) || data.mistakes.length > 8 || data.mistakes.some(m => !validQuestion(m)))) throw new Error('Invalid daily session.');
      // target (4.2.7): the one chord the session plays at the end. Older sessions have none.
      if (data.target !== undefined && (!validObject(data.target) || !DRILL_ROOTS.includes(data.target.root) || !Object.hasOwn(CHORD_BY_SYM, data.target.sym))) throw new Error('Invalid daily session.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.day) || !['review','learn','retry','play','done'].includes(data.stage) || !Number.isInteger(data.index) || data.index < 0 || data.index > 4 || !Number.isInteger(data.correct) || data.correct > 8 || !CHORD_LEVEL_IDS.has(data.lessonId) || !CHORD_LEVEL_IDS.has(data.reviewId) || !validObject(q) || !CHORD_LEVEL_IDS.has(q.levelId) || !DRILL_ROOTS.includes(q.root) || !Object.hasOwn(CHORD_BY_SYM, q.sym) || typeof q.prompt !== 'string' || !Array.isArray(q.options) || !q.options.length || q.options.length > 12 || q.options.filter(o => o.correct === true).length !== 1 || q.options.some(o => typeof o.label !== 'string' || typeof o.correct !== 'boolean') || !Array.isArray(q.explanation) || q.explanation.some(line => typeof line !== 'string') || (q.explanations !== undefined && (!Array.isArray(q.explanations) || q.explanations.length !== q.options.length || q.explanations.some(list => !Array.isArray(list) || list.some(line => typeof line !== 'string')))) || !(data.picked === null || (Number.isInteger(data.picked) && data.picked < q.options.length))) throw new Error('Invalid daily session.');
    }
    if (key === 'gl-practice-v1' && Object.keys(data).length && (!validObject(data.days) || Object.values(data.days).some(n => !Number.isFinite(n) || n < 0) || (data.goalMin !== undefined && (!Number.isFinite(data.goalMin) || data.goalMin < 1 || data.goalMin > 240)))) throw new Error('Invalid practice history.');
    if (key === 'gl-practice-v1') {
      const date = /^\d{4}-\d{2}-\d{2}$/;
      if (data.rest !== undefined && (!validObject(data.rest) || Object.entries(data.rest).some(([day, value]) => !date.test(day) || value !== true))) throw new Error('Invalid rest days.');
      if (data.completed !== undefined && (!validObject(data.completed) || Object.entries(data.completed).some(([day, item]) => !date.test(day) || !validObject(item) || typeof item.id !== 'string' || item.id.length > 100 || typeof item.title !== 'string' || item.title.length > 150))) throw new Error('Invalid completed sessions.');
    }
  }
  const charts = backup.data[CHARTS_KEY];
  if (charts !== undefined) {
    if (!validObject(charts) || (charts.charts !== undefined && (!Array.isArray(charts.charts) || charts.charts.length > 500 || charts.charts.some(c => !validObject(c) || typeof c.id !== 'string' || c.id.length > 40 || typeof c.name !== 'string' || c.name.length > 80 || typeof c.text !== 'string' || c.text.length > CHART_TEXT_MAX || typeof c.key !== 'string' || !/^[A-G][#b]?$/.test(c.key) || !Number.isFinite(c.tempo) || c.tempo < 40 || c.tempo > 300)))) throw new Error('Invalid chord charts.');
  }
  const keys = charts === undefined ? [...DATA_KEYS] : [...DATA_KEYS, CHARTS_KEY];
  const course = backup.data[COURSE_KEY];
  if (course !== undefined) {
    if (!validObject(course) || (Object.keys(course).length && !validCourse(course))) throw new Error('Invalid beginner lessons.');
    keys.push(COURSE_KEY);
  }
  const theory = backup.data[THEORY_KEY];
  if (theory !== undefined) {
    // Version 3 learner profiles, and 4.2-and-earlier theory plans (migrated on load).
    if (!validObject(theory) || (Object.keys(theory).length && !migrateProfile(theory, localDay()))) throw new Error('Invalid theory course.');
    keys.push(THEORY_KEY);
  }
  const previous = keys.map(key => [key, localStorage.getItem(key)]);
  try { for (const key of keys) localStorage.setItem(key, JSON.stringify(backup.data[key])); }
  catch {
    for (const [key, value] of previous) { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); }
    throw new Error('Could not restore backup. Existing progress was kept.');
  }
  window.dispatchEvent(new Event('gl-data-change'));
}
export function resetProgress(scope) {
  const keys = { drills: ['gl-stats-v1'], journey: ['gl-journey-v1', COURSE_KEY, THEORY_KEY], practice: ['gl-practice-v1','gl-daily-v1','gl-playing-v1'], all: [...DATA_KEYS, COURSE_KEY, THEORY_KEY] }[scope];
  if (!keys) return;
  keys.forEach(key => localStorage.removeItem(key));
  window.dispatchEvent(new Event('gl-data-change'));
}
// upgrade: the same practice was self-reported first, then checked by microphone
export function recordPlaying(root, sym, { verified = false, upgrade = false } = {}) {
  const data = readData('gl-playing-v1', {});
  const id = `${root}:${sym}`;
  const prev = data[id] || { count: 0 };
  const count = upgrade && prev.count > 0 ? prev.count : prev.count + 1;
  data[id] = { count, date: localDay(), verified: Math.min(count, (prev.verified || 0) + (verified ? 1 : 0)) };
  writeData('gl-playing-v1', data);
}
