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
  look: 'classic', // visual world: classic | lead | strings | rosewood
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

// Visual worlds. Classic is the design before the redesign.
export const LOOKS = ['classic', 'lead', 'strings', 'rosewood'];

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
      const root = document.documentElement;
      root.dataset.theme = light ? 'light' : 'dark';
      root.dataset.world = LOOKS.includes(settings.look) ? settings.look : 'classic';
      // The browser and status bar match the look's background.
      const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || (light ? '#f7f4eb' : '#14241e'));
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [settings.theme, settings.look]);
  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  return { settings, update };
}
