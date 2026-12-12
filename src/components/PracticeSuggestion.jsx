import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Play, Square } from 'lucide-react';
import { nextPractice } from '../practicePlan.js';
import { loadProfile } from '../learner.js';
import { loadJourney } from '../journey.js';
import { readData } from '../storage.js';
import { useDataVersion } from '../hooks.js';
import { usePracticeDay } from './PracticeWeek.jsx';
import { useSettings } from '../settings.js';
import { lessonById } from '../theoryCourses.js';
import { noteLabels, LESSON_INFO } from '../curriculum.js';
import { solfegeText } from '../theory.js';
import { playChord, playMelodic, stopAll } from '../audio.js';

export function usePracticePlan(profile) {
  const version = useDataVersion();
  const day = usePracticeDay();
  return useMemo(() => nextPractice(profile || loadProfile(day), loadJourney(), {
    today: day, completed: readData('gl-practice-v1', {}).completed || {},
  }), [profile, version, day]); // eslint-disable-line react-hooks/exhaustive-deps -- version: saved data changed
}

export function LessonPreview({ lessonId }) {
  const { settings } = useSettings();
  const lesson = lessonById(lessonId);
  const notes = lesson?.notes || [];
  const labels = lesson ? noteLabels(lesson).map(s => solfegeText(s, settings.solfege)) : [];
  const [active, setActive] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState('');
  const timers = useRef([]);
  const request = useRef(0);
  const stop = () => { request.current++; timers.current.forEach(clearTimeout); timers.current = []; stopAll(); setActive(-1); setPlaying(false); };
  useEffect(() => {
    setActive(-1); setPlaying(false);
    const req = request, pending = timers;
    return () => { req.current++; pending.current.forEach(clearTimeout); stopAll(); };
  }, [lessonId]);
  if (!notes.length) return <div className="lesson-preview example-preview"><p>{solfegeText(lesson?.example || '', settings.solfege)}</p></div>;
  const hear = async () => {
    if (playing) { stop(); return; }
    stop(); setError(''); setPlaying(true);
    const token = request.current;
    const ok = lesson.chord ? await playChord(notes) : await playMelodic(notes, 0.48, 0.42);
    if (token !== request.current) return;
    if (!ok) { setPlaying(false); setError('Could not play the example. Try again.'); return; }
    if (lesson.chord) setActive(-2);
    else notes.forEach((_, i) => timers.current.push(setTimeout(() => setActive(i), i * 480)));
    timers.current.push(setTimeout(() => { setPlaying(false); setActive(-1); }, lesson.chord ? 2300 : notes.length * 480));
  };
  return <div className="lesson-preview">
    <div className={`preview-notes${notes.length > 5 ? ' many' : ''}`} role="img" aria-label={`Example notes: ${labels.join(', ')}`}>
      {labels.map((label, i) => <span key={i} className={`preview-note${active === i || active === -2 ? ' sounding' : ''}`} aria-hidden="true">{label}</span>)}
    </div>
    <p className="preview-caption">{lesson.chord ? 'Hear how these notes sound together.' : 'Hear the notes in order.'}</p>
    <button className="btn preview-play" onClick={hear}>{playing ? <Square aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? 'Stop example' : 'Hear the example'}</button>
    {error && <p role="status" className="small-text">{error}</p>}
  </div>;
}

export default function PracticeSuggestion({ plan, onAction, preview = false, onSummary }) {
  const { settings } = useSettings();
  const nt = text => solfegeText(text, settings.solfege);
  const done = plan.kind === 'complete';
  return <section className={`next-practice${preview ? ' daily-focus' : ''}${done ? ' practice-finished' : ''}`} aria-labelledby="next-practice-title">
    <div className="practice-copy">
      <p className="practice-context">{done ? <><Check aria-hidden="true" /> Enough for today</> : plan.kind === 'resume' ? 'Pick up where you stopped' : 'Your next practice'}</p>
      <h2 id="next-practice-title">{nt(plan.title)}</h2>
      {preview && plan.lessonId && <p className="practice-outcome">{nt(LESSON_INFO[plan.lessonId].outcome)}</p>}
      <p className="practice-reason">{nt(plan.reason)}</p>
      {!done && <div className="practice-start">
        {['lesson', 'resume'].includes(plan.kind) && <p className="muted small-text">{plan.kind === 'resume' ? 'Continue at your own pace.' : 'About 5 minutes. Stop whenever you need.'}</p>}
        <button className="btn primary daily-start" onClick={() => onAction(plan)}><Play aria-hidden="true" />{plan.label}</button>
      </div>}
      {done && <div className="row practice-optional">
        {onSummary && <button className="btn" onClick={onSummary}>See today’s summary</button>}
        {plan.extra && <button className="btn ghost" onClick={() => onAction(plan.extra)}>Optional: {plan.extra.title}</button>}
      </div>}
    </div>
    {preview && plan.lessonId && <LessonPreview lessonId={plan.lessonId} />}
    {preview && done && <div className="daily-done-mark" aria-hidden="true"><Check /></div>}
  </section>;
}
