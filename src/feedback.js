// Optional sound feedback. Off unless the learner turns on
// "Sound on right answers" in Settings; silent whenever audio cannot start.
import { playCue } from './audio.js';

export const answerSoundOn = () => {
  try { return JSON.parse(localStorage.getItem('gl-settings-v1'))?.answerSound === true; } catch { return false; }
};

const cue = (kind) => { if (answerSoundOn()) playCue(kind).catch(() => {}); };
export const cueCorrect = () => cue('correct');
export const cueFinish = () => cue('finish');
