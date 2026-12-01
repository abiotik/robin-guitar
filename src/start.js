// ─── First-launch choices from the welcome screen ───────────────────────
import { COURSES } from './theoryCourses.js';
import { chooseCourse, loadProfile, restartPlacement, saveProfile, selfPlacement } from './learner.js';

// { path: 'check' }: the placement check (the welcome screen already
// explained it, so its intro is skipped).
// { path: 'topics', known }: known holds course indices; start at the first
// course not ticked (nothing ticked: the first course; everything: the last).
export function applyStart({ path, known = [] }) {
  const p = loadProfile();
  if (path === 'check') { saveProfile(restartPlacement(p, { intro: true })); return; }
  const first = COURSES.findIndex((_, i) => !known.includes(i));
  saveProfile(chooseCourse(selfPlacement(p, known), first < 0 ? COURSES.length - 1 : first));
}
