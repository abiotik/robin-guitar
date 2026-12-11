import { Capacitor, registerPlugin } from '@capacitor/core';
import { loadProfile, nextLessonId } from './learner.js';
import { lessonById } from './theoryCourses.js';
import { readData } from './storage.js';

// ─── Optional daily practice reminder (Android app only) ────────────────
// Off by default. ReminderPlugin.java keeps one inexact daily alarm and skips
// the notification on days with practice. The web and desktop apps have no
// reliable way to notify later, so Settings shows the option only on Android.
const native = Capacitor.getPlatform() === 'android' ? registerPlugin('Reminder') : null;
export const reminderSupported = () => !!native;
export const DEFAULT_REMINDER = { on: false, time: '19:00' };

// What the notification says, and the last day that counted as practice.
export function reminderInfo() {
  const p = loadProfile();
  const next = p.course !== null && nextLessonId(p);
  const text = next ? `Today’s lesson: ${lessonById(next).title} (5 min).` : 'Time for a few minutes of practice.';
  const days = Object.keys(readData('gl-practice-v1', {}).days || {}).sort();
  return { text, lastDay: days.at(-1) || '' };
}

// Turn the reminder on (asks for the notification permission) or off.
// Resolves { ok }: false when Android refused the permission.
export async function applyReminder({ on, time }) {
  if (!native) return { ok: false };
  try {
    if (!on) { await native.cancel(); return { ok: true }; }
    const [hour, minute] = time.split(':').map(Number);
    const r = await native.schedule({ hour, minute, ...reminderInfo() });
    return { ok: r?.granted !== false };
  } catch { return { ok: false }; }
}
// Keep the notification text and the last practice day current.
export function syncReminder() {
  if (native) native.update(reminderInfo()).catch(() => {});
}
// True once after the app was opened by tapping the reminder.
export async function openedFromReminder() {
  if (!native) return false;
  try { return !!(await native.takeLaunch())?.openLearn; } catch { return false; }
}
