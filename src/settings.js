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
};

export function loadSettings() {
  const saved = readData(KEY, null);
  if (saved) return { ...DEFAULT_SETTINGS, ...saved };
  // migrate the v3 solfège flag; people who already used v3 skip the welcome
  let solfege = false;
  let returning = false;
  try {
    solfege = localStorage.getItem('gl-solfege') === '1';
    returning = ['gl-journey-v1', 'gl-practice-v1', 'gl-stats-v1'].some((k) => localStorage.getItem(k) !== null);
  } catch { /* storage unavailable */ }
  return { ...DEFAULT_SETTINGS, solfege, welcomed: returning };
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
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#f6f4fb' : '#131019');
    };
    apply();
    media?.addEventListener?.('change', apply);
    return () => media?.removeEventListener?.('change', apply);
  }, [settings.theme]);
  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));
  return { settings, update };
}
