// ─── Where a learner starts, and moving between Guitar basics and theory ──
import { COURSE_KEY, LESSONS, START, loadBasics } from './foundations.js';
import { INITIAL, THEORY_KEY, loadTheory, placementJourney, selfReportedAnswers } from './theoryCourses.js';
import { placeInJourney } from './journey.js';
import { readData, writeData } from './storage.js';

const basics = () => loadBasics(readData(COURSE_KEY, null));
const plan = () => loadTheory(readData(THEORY_KEY, INITIAL));

export const basicsActive = () => basics().active === true;

// Show Guitar basics in Today's theory track.
export function startBasics() { writeData(COURSE_KEY, { ...basics(), active: true, stage: 'home', card: 0 }); }

// Show the theory courses in Today's theory track instead.
export function leaveBasics() { writeData(COURSE_KEY, { ...basics(), active: false, stage: 'home', card: 0 }); }

// Open theory course `i` as if the placement check had recommended it.
export function startCourse(i) {
  placeInJourney(placementJourney(i));
  writeData(THEORY_KEY, { ...plan(), answers: selfReportedAnswers(i), course: i, lesson: null, queue: [] });
  leaveBasics();
}

// First-launch choice from the welcome screen.
// { path: 'check' }: the placement questions.
// { path: 'topics', known }: known holds topic indices (0 = Guitar basics,
// 1–5 = theory courses); start at the first topic not ticked.
export function applyStart({ path, known = [] }) {
  if (path === 'check') {
    writeData(THEORY_KEY, { ...plan(), answers: [], course: null, lesson: null, queue: [] });
    leaveBasics();
    return;
  }
  const first = [0, 1, 2, 3, 4, 5].find((i) => !known.includes(i));
  if (first === 0) { startBasics(); return; }
  if (known.includes(0)) writeData(COURSE_KEY, { ...START, completed: LESSONS.length, index: LESSONS.length - 1 });
  startCourse(first === undefined ? 4 : first - 1); // everything ticked: the last course
}
