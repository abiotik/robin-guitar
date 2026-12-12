import React, { useEffect, useState } from 'react';
import { Check, Minus } from 'lucide-react';
import { localDay, readData } from '../storage.js';
import { practiceWeek, setRestDay } from '../practice.js';
import { useDataVersion } from '../hooks.js';
import { useSettings } from '../settings.js';

export function usePracticeDay() {
  const [day, setDay] = useState(localDay);
  useEffect(() => {
    let timer;
    const refresh = () => {
      setDay(localDay()); clearTimeout(timer);
      const next = new Date(); next.setHours(24, 0, 0, 50);
      timer = setTimeout(refresh, next.getTime() - Date.now());
    };
    refresh(); window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { clearTimeout(timer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  return day;
}

export default function PracticeWeek({ onManage, showEmpty = false }) {
  useDataVersion();
  const today = usePracticeDay();
  const { settings } = useSettings();
  const goal = Math.min(7, Math.max(1, Number(settings.weeklyGoal) || 4));
  const data = readData('gl-practice-v1', {});
  const week = practiceWeek(today, data);
  const count = week.filter(d => ['active', 'complete'].includes(d.status)).length;
  const hasHistory = Object.keys(data.days || {}).length || Object.keys(data.rest || {}).length;
  if (!hasHistory && !showEmpty) return <p className="daily-first">Your first practice starts here. A few days a week is a good beginning.</p>;
  const names = { active: 'Practised', complete: 'Session complete', rest: 'Rest day', future: 'Ahead', empty: 'No practice recorded' };
  return <section className="practice-week" aria-label="This week’s practice">
    <div className="week-heading"><span>{count ? `${count} of ${goal} practice days this week` : `Aim for ${goal} practice days this week`}</span></div>
    <ol className="week-days">{week.map(d => <li key={d.day} className={`${d.status}${d.today ? ' today' : ''}`} aria-label={`${d.label}, ${d.day}: ${names[d.status]}${d.today ? ', today' : ''}`}>
      <span aria-hidden="true">{d.label}</span><span className="week-mark" aria-hidden="true">{d.status === 'complete' ? <Check /> : d.status === 'rest' ? <Minus /> : d.status === 'active' ? <span className="week-dot" /> : null}</span>
    </li>)}</ol>
    <p className="week-key"><span><Check aria-hidden="true" /> Session complete</span><span><span className="week-key-dot" aria-hidden="true" /> Practised</span><span><Minus aria-hidden="true" /> Rest</span>{onManage && <button className="btn link-btn week-manage" onClick={onManage}>Change rhythm</button>}</p>
  </section>;
}

export function PracticeRhythm() {
  useDataVersion();
  const today = usePracticeDay();
  const { settings, update } = useSettings();
  const data = readData('gl-practice-v1', {});
  const active = data.days?.[today] > 0 || !!data.completed?.[today];
  const rest = !!data.rest?.[today] && !active;
  return <section className="plain-section rhythm-settings" aria-labelledby="rhythm-title">
    <h2 id="rhythm-title">Your practice rhythm</h2>
    <p>Choose how many days fit your week. Rest days leave your lessons and learning progress intact.</p>
    <label className="row">Practice days per week <select value={settings.weeklyGoal || 4} onChange={e => update({ weeklyGoal: Number(e.target.value) })}>{[1,2,3,4,5,6,7].map(n => <option key={n} value={n}>{n} {n === 1 ? 'day' : 'days'}</option>)}</select></label>
    {!active && <button className="btn" onClick={() => setRestDay(today, !rest)}>{rest ? 'Remove today’s rest day' : 'Make today a rest day'}</button>}
    <p className="muted small-text">{rest ? 'Today is a rest day. You can still practise if you feel like it. ' : ''}A rest day does not count as practice or extend your consecutive-day streak. Your weekly goal gives you room to take days off.</p>
  </section>;
}
