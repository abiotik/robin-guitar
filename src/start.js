// ─── Where a learner starts in the theory courses ───────────────────────
import { COURSES, INITIAL, THEORY_KEY, loadTheory, placementJourney, selfReportedAnswers } from './theoryCourses.js';
import { placeInJourney } from './journey.js';
import { readData, writeData } from './storage.js';

const plan = () => loadTheory(readData(THEORY_KEY, INITIAL));

// Open theory course `i` as if the placement check had recommended it.
export function startCourse(i) {
  placeInJourney(placementJourney(i));
  writeData(THEORY_KEY, { ...plan(), answers: selfReportedAnswers(i), course: i, lesson: null, queue: [] });
}

// First-launch choice from the welcome screen.
// { path: 'check' }: the placement questions.
// { path: 'topics', known }: known holds course indices; start at the first
// course not ticked (nothing ticked: the first course).
export function applyStart({ path, known = [] }) {
  if (path === 'check') {
    writeData(THEORY_KEY, { ...plan(), answers: [], course: null, lesson: null, queue: [] });
    return;
  }
  const first = COURSES.findIndex((_, i) => !known.includes(i));
  startCourse(first < 0 ? COURSES.length - 1 : first); // everything ticked: the last course
}
