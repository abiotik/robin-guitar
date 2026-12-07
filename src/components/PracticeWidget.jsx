import React, { useEffect, useState } from 'react';
import { Pause, Play, Flame, Check } from 'lucide-react';
import { getToday, getStreak, fmt, timerState, setTimerPaused, startPracticeTimer } from '../practice.js';

// Daily practice ring. Time counts while you use the app or while the
// metronome / backing track plays. Display only — the timer itself is a
// single module-level loop, so several widgets never double-count.
export default function PracticeWidget() {
  const [, setTick] = useState(0);
  useEffect(() => {
    startPracticeTimer();
    const on = () => setTick((n) => n + 1);
    window.addEventListener('gl-practice-tick', on);
    window.addEventListener('gl-data-change', on);
    return () => { window.removeEventListener('gl-practice-tick', on); window.removeEventListener('gl-data-change', on); };
  }, []);
  const today = getToday();
  const streak = getStreak();
  const { paused, counting } = timerState();
  const done = today.seconds >= today.goalSec;
  const frac = Math.min(1, today.seconds / today.goalSec);
  const R = 16.5;
  const C = 2 * Math.PI * R;
  const status = paused ? 'Timer paused' : counting ? 'Counting' : 'Waiting for activity';

  return (
    <div className={`practice-widget ${done ? 'done' : ''}`} title="Counts while you use the app or play along with the metronome or a backing track">
      <svg viewBox="0 0 44 44" className="ring" aria-hidden="true">
        <circle cx="22" cy="22" r={R} fill="none" stroke="var(--border)" strokeWidth="5" />
        <circle cx="22" cy="22" r={R} fill="none" stroke={done ? 'var(--green)' : 'var(--accent)'} strokeWidth="5" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - frac)} transform="rotate(-90 22 22)" style={{ transition: 'stroke-dashoffset 0.4s' }} />
      </svg>
      <div className="pw-text">
        <b>{fmt(today.seconds)} <span className="pw-goal">/ {today.goalMin} min</span></b>
        <small className={`pw-status ${paused || !counting ? 'off' : ''}`}>{done ? <><Check aria-hidden="true" className="inline-icon" /> Goal met</> : status}</small>
        {streak > 0 && <small className="pw-streak"><Flame aria-hidden="true" style={{ width: 12, height: 12, verticalAlign: '-2px' }} /> {streak}-day streak</small>}
      </div>
      <button className="icon-btn" onClick={() => setTimerPaused(!paused)} aria-label={paused ? 'Resume practice timer' : 'Pause practice timer'} data-tip={paused ? 'Resume practice timer' : 'Pause practice timer'} data-tip-pos="top">
        {paused ? <Play /> : <Pause />}
      </button>
    </div>
  );
}
