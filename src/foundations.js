// Older backups may contain progress from the retired ten-lesson playing course.
export const COURSE_KEY = 'gl-foundations-v1';
export function validCourse(s) {
  return s && Number.isInteger(s.completed) && s.completed >= 0 && s.completed <= 10
    && Number.isInteger(s.index) && s.index >= 0 && s.index < 10 && s.index <= s.completed
    && ['home', 'learn', 'check', 'drill', 'done'].includes(s.stage)
    && (s.stage !== 'done' || s.index < s.completed)
    && (s.review === null || (Number.isInteger(s.review) && s.review >= 0 && s.review < s.completed))
    && typeof s.struggled === 'boolean' && (s.lastDay === '' || /^\d{4}-\d{2}-\d{2}$/.test(s.lastDay));
}
