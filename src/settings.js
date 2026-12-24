import { createContext, useContext, useEffect, useState } from 'react';
import { readData } from './storage.js';

// ─── App-wide preferences (not progress — never part of backups) ────────
const KEY = 'gl-settings-v1';
export const DEFAULT_SETTINGS = {
  theme: 'system', // 'system' | 'dark' | 'light'
  solfege: false, // Do Ré Mi note names
  leftHanded: false, // mirror every fretboard diagram
  a4: 440, // tuner reference pitch
  welcomed: false, // first-run welcome shown
  singleKeys: true, // one-key shortcuts (1–9, R, T, + and -); WCAG 2.1.4 lets people turn them off
  weeklyGoal: 4, // flexible active days per week; independent of the consecutive-day streak
  reminder: { on: false, time: '19:00' }, // Android daily reminder (reminder.js)
  answerSound: false, // soft tone on right answers and a short phrase on finishing (feedback.js)
};

// Saved learning progress means this person already chose a starting point
// (4.2 and earlier never set `welcomed`), so they skip the welcome screen.
function hasProgress() {
  const filled = (key) => { const v = readData(key, null); return v && typeof v === 'object' && Object.keys(v).length > 0; };
  const theory = readData('gl-theory-course-v1', null);
  return ['gl-journey-v1', 'gl-daily-v1', 'gl-stats-v1', 'gl-foundations-v1'].some(filled)
    || !!(theory && ((theory.answers && theory.answers.length) || (theory.placement && (theory.placement.done || theory.placement.answers?.length))
      || theory.course != null || (theory.finished && theory.finished.length)));
}

export function loadSettings() {
  const saved = readData(KEY, null);
  if (saved) {
    const s = { ...DEFAULT_SETTINGS, ...saved };
    for (const key of ['solfege', 'leftHanded', 'welcomed', 'singleKeys', 'answerSound']) {
      if (typeof s[key] !== 'boolean') s[key] = DEFAULT_SETTINGS[key];
    }
    if (!['light', 'dark', 'system'].includes(s.theme)) s.theme = DEFAULT_SETTINGS.theme;
    if (!Number.isInteger(s.weeklyGoal) || s.weeklyGoal < 1 || s.weeklyGoal > 7) s.weeklyGoal = DEFAULT_SETTINGS.weeklyGoal;
    if (!Number.isFinite(s.a4) || s.a4 < 415 || s.a4 > 466) s.a4 = DEFAULT_SETTINGS.a4;
    if (!s.reminder || typeof s.reminder.on !== 'boolean' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.reminder.time)) s.reminder = DEFAULT_SETTINGS.reminder;
    return s.welcomed || !hasProgress() ? s : { ...s, welcomed: true };
  }
  // migrate the v3 solfège flag; people who already used v3 skip the welcome
  let solfege = false;
  let returning = false;
  try {
    solfege = localStorage.getItem('gl-solfege') === '1';
    returning = ['gl-journey-v1', 'gl-practice-v1', 'gl-stats-v1'].some((k) => localStorage.getItem(k) !== null);
  } catch { /* storage unavailable */ }
  return { ...DEFAULT_SETTINGS, solfege, welcomed: returning || hasProgress() };
}

export const SettingsContext = createContext({ settings: DEFAULT_SETTINGS, update: () => {} });
export const useSettings = () => useContext(SettingsContext);

export function useSettingsState() {
  const [settings, setSettings] = useState(loadSettings);
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* quota: settings stay in memory */ }
  }, [settings]);
  useEffect(() => {
    const media = window.matchMedia?.('(prefers-color-scheme: light)');
    const apply = () => {
      const light = settings.theme === 'light' || (settings.theme === 'system' && media?.matches);
      document.documentElement.dataset.theme = light ? 'light' : 'dark';
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f7f4eb' : '#14241e');
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [settings.theme]);
  // With single-key shortcuts off, the number hints on answers hide too.
  useEffect(() => { document.documentElement.dataset.singleKeys = settings.singleKeys === false ? 'off' : 'on'; }, [settings.singleKeys]);
  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  return { settings, update };
}
