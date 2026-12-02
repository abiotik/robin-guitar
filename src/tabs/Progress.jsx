import AchievementIcon from '../components/AchievementIcon.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import { loadStats, DRILL_NAMES } from '../stats.js';
import { getHistory, getToday, getStreak, setGoalMin, fmt, flushPractice } from '../practice.js';
import { exportBackup, importBackup, resetProgress, readData, localDay } from '../storage.js';
import { ACHIEVEMENTS, loadJourney, LEVELS, SCALE_LEVELS, EAR_PATH, levelState, checkAchievements } from '../journey.js';

function AchievementsCard() {
  const j = loadJourney();
  const earned = Object.keys(j.ach).length;
  const allLevels = [...LEVELS, ...SCALE_LEVELS, ...EAR_PATH.filter(l=>l.kind==='level')];
  const doneLevels = allLevels.filter((l) => levelState(j, l.id).done).length;
  return (
    <div className="card">
      <details><summary><b>Achievements</b> · {earned} / {ACHIEVEMENTS.length} earned · {doneLevels}/{allLevels.length} levels</summary>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const date = j.ach[a.id];
          return (
            <div className={`ach ${date ? 'earned' : ''}`} key={a.id} title={date ? `Earned ${date}` : 'Locked'}>
              <span className="ach-icon"><AchievementIcon id={a.id} /></span>
              <b>{a.name}</b>
              <small>{a.desc}</small>
              {date && <small className="ach-date">{date}</small>}
            </div>
          );
        })}
      </div>
      </details>
    </div>
  );
}

function PracticeCard() {
  const [goalText, setGoalText] = useState(() => String(getToday().goalMin));
  const today = getToday();
  const goalMin = today.goalMin;
  useEffect(() => { setGoalText(String(goalMin)); }, [goalMin]);
  const commitGoal = () => { const n = Number(goalText); setGoalText(String(n >= 1 ? setGoalMin(n) : goalMin)); };
  const streak = getStreak();
  const hist = getHistory(14);
  const goalSec = goalMin * 60;
  const scale = Math.max(goalSec * 1.3, ...hist.map((d) => d.seconds));

  return (
    <div className="card">
      <h3 style={{ marginTop: 0 }}>Daily practice</h3>
      <div className="row" style={{ gap: 14 }}>
        {today.seconds > 0 && (
          <span className={`chip ${today.seconds >= goalSec ? '' : 'accent'}`}
            style={today.seconds >= goalSec ? { background: 'var(--green-dim)', color: 'var(--green)', borderColor: 'transparent' } : undefined}>
            {today.seconds >= goalSec ? `today ${fmt(today.seconds)} · goal met` : `today ${fmt(today.seconds)} · ${fmt(goalSec - today.seconds)} to go`}
          </span>
        )}
        {streak > 0 && <span className="chip"><Flame aria-hidden="true" style={{ width: 13, height: 13 }} /> {streak}-day streak</span>}
        <span className="muted" style={{ marginLeft: 'auto', fontSize: 13 }}>
          <label>Goal{' '}
          <input
            type="number" min="1" max="240" value={goalText}
            onChange={(e) => setGoalText(e.target.value)} onBlur={commitGoal}
            onKeyDown={(e) => { if (e.key === 'Enter') commitGoal(); }}
            style={{ width: 64 }}
          />{' '}
          min/day</label>
        </span>
      </div>

      <h3>Practice minutes · last 14 days</h3>
      {hist.some((d) => d.seconds > 0) ? <>
        <div className="day-bars minutes">
          <div className="goal-line" style={{ bottom: `${(100 * goalSec) / scale}%` }} />
          {hist.map((d) => (
            <div key={d.key} className="day-bar" title={`${d.key}: ${fmt(d.seconds)}`}>
              <div
                className="fill"
                style={{
                  height: `${(100 * d.seconds) / scale}%`,
                  background: d.seconds >= goalSec ? 'var(--green)' : undefined,
                }}
              />
            </div>
          ))}
        </div>
        <div className="day-labels">
          {hist.map((d) => <span key={d.key}>{d.label}</span>)}
        </div>
      </> : <p className="muted">No practice time yet. Minutes appear here once you start practising.</p>}
      <p className="muted small-text" style={{ marginBottom: 0 }}>
        Time counts while you use the visible app or play along with audio. Pause or resume the timer whenever you need.
        {hist.some((d) => d.seconds > 0) ? ` The dashed line is your ${goalMin}-minute goal.` : ''}
      </p>
    </div>
  );
}

export default function ProgressTab() {
  const [stats, setStats] = useState(loadStats);
  const [revision, setRevision] = useState(0);
  useEffect(() => { checkAchievements(); }, []);
  useEffect(() => { const update = () => { setStats(loadStats()); setRevision(n=>n+1); }; window.addEventListener('gl-data-change', update); return () => window.removeEventListener('gl-data-change', update); }, []);

  const drills = Object.entries(stats).filter(([k]) => !k.startsWith('_'));
  const totals = drills.reduce(
    (a, [, d]) => ({ correct: a.correct + d.correct, total: a.total + d.total }),
    { correct: 0, total: 0 },
  );

  const days = stats._days || {};
  const last14 = Array.from({ length: 14 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - i));
    const key = localDay(d);
    return { key, label: d.getDate(), n: days[key] || 0 };
  });
  const maxDay = Math.max(1, ...last14.map((d) => d.n));

  return (
    <div>
      <h1>Progress</h1>
      <p className="sub">Practice time, streaks, achievements and drill accuracy.</p>

      <PracticeCard revision={revision} />
      <AchievementsCard />
      <PlayingCard />

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Answers · last 14 days</h3>
        {totals.total > 0 ? <>
          <div className="row" style={{ gap: 14 }}>
            <span className="chip accent">{totals.total} answered</span>
            <span className="chip amber">{Math.round((100 * totals.correct) / totals.total)}% overall</span>
          </div>
          <div className="day-bars">
            {last14.map((d) => (
              <div key={d.key} className="day-bar" title={`${d.key}: ${d.n}`}>
                <div className="fill" style={{ height: `${(100 * d.n) / maxDay}%` }} />
              </div>
            ))}
          </div>
          <div className="day-labels">
            {last14.map((d) => <span key={d.key}>{d.label}</span>)}
          </div>
        </> : <p className="muted">No answers yet. Daily answer counts appear here after your first quiz.</p>}
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>By drill</h3>
        {drills.length === 0
          ? <p className="muted">No answers yet — run a few questions in any drill tab and they'll show up here.</p>
          : (
            <div className="table-scroll"><table>
              <thead>
                <tr><th>Drill</th><th>Answered</th><th>Accuracy</th><th>Streak</th><th>Best streak</th></tr>
              </thead>
              <tbody>
                {drills.map(([id, d]) => (
                  <tr key={id}>
                    <td><b>{DRILL_NAMES[id] || id}</b></td>
                    <td>{d.total}</td>
                    <td>{Math.round((100 * d.correct) / d.total)}%</td>
                    <td>{d.streak}</td>
                    <td>{d.best}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
      </div>

      <DataControls />
    </div>
  );
}

function PlayingCard() {
  const data = readData('gl-playing-v1', {});
  const count = Object.values(data).reduce((n, item) => n + (item.count || 0), 0);
  const verified = Object.values(data).reduce((n, item) => n + (item.verified || 0), 0);
  return <section className="plain-section"><h3>Playing practice</h3><p><b>{count}</b> chords played · <b>{verified}</b> checked by microphone · <b>{Object.keys(data).length}</b> different chords</p><p className="muted small-text">Quiz scores measure recognition. This records hands-on practice from “Put it on the guitar”.</p></section>;
}
function DataControls() {
  const [scope, setScope] = useState('drills');
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  const [backup, setBackup] = useState(null);
  const input = useRef(null);
  const download = async () => {
    flushPractice();
    const text = exportBackup();
    const name = `guitar-learner-backup-${localDay()}.json`;
    try {
      const file = new File([text], name, { type: 'application/json' });
      // Android WebView and phones: the share sheet saves files reliably
      if (navigator.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        await navigator.share({ files: [file], title: 'Guitar Learner backup' });
        setMessage('Backup shared.'); return;
      }
    } catch (e) { if (e?.name === 'AbortError') return; }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage('Backup file created. If no download appears, use “Copy backup text” and paste it into a note or email.');
  };
  const copy = async () => {
    flushPractice();
    try { await navigator.clipboard.writeText(exportBackup()); setMessage('Backup copied to the clipboard. Paste it somewhere safe.'); }
    catch { setMessage('Copy failed on this device. Use “Export backup” instead.'); }
  };
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const read = async e => {
    const file=e.target.files[0]; setBackup(null); setMessage('');
    if(!file) return;
    if(file.size>5_000_000){setMessage('Choose a backup smaller than 5 MB.');return;}
    try { const text=await file.text(); const data=JSON.parse(text); if(data.app!=='Guitar Learner' || data.version!==1)throw new Error('Choose a Guitar Learner backup.'); setBackup(text); }
    catch(error){setMessage(error.message);}
    e.target.value='';
  };
  const restore=()=>{try{importBackup(backup);setBackup(null);setMessage('Backup restored.');}catch(error){setMessage(error.message);}};
  const reset=()=>{try{resetProgress(scope);setConfirm(false);setMessage('Selected progress reset.');}catch{setMessage('Could not reset progress. Please try again.');}};
  return <section className="plain-section"><h3>Backup & reset</h3>
    <p className="muted small-text">Progress is saved on this device only. Export a backup to keep a copy or to move to another device.</p>
    <div className="row"><button className="btn" onClick={download}>Export backup</button><button className="btn" onClick={copy}>Copy backup text</button><button className="btn" onClick={()=>input.current.click()}>Restore from file</button><button className="btn" onClick={()=>setPasteOpen(!pasteOpen)} aria-expanded={pasteOpen}>Restore from text</button><input ref={input} type="file" accept=".json,application/json" onChange={read} hidden /></div>
    {pasteOpen && <div className="paste-box"><textarea value={pasteText} onChange={e=>setPasteText(e.target.value)} placeholder="Paste the backup text here" rows={4} aria-label="Backup text" /><button className="btn" disabled={!pasteText.trim()} onClick={()=>{setMessage('');try{const d=JSON.parse(pasteText);if(d.app!=='Guitar Learner'||d.version!==1)throw new Error('This is not a Guitar Learner backup.');setBackup(pasteText);setPasteOpen(false);setPasteText('');}catch(e){setMessage(e instanceof SyntaxError?'The text is not a valid backup.':e.message);}}}>Check backup</button></div>}
    {backup && <div className="explain"><p>Restoring replaces your theory course progress, quiz scores, Practice mastery, practice history and daily sessions with the selected backup. Export your current progress first if you want to keep it.</p><div className="row"><button className="btn primary" onClick={restore}>Replace progress with backup</button><button className="btn" onClick={()=>setBackup(null)}>Cancel restore</button></div></div>}
    <div className="row" style={{marginTop:18}}><label>Reset <select value={scope} onChange={e=>{setScope(e.target.value);setConfirm(false);}}><option value="drills">Drill scores only</option><option value="journey">Theory course progress, Practice mastery & achievements</option><option value="practice">Practice time & playing history</option><option value="all">All progress</option></select></label><button className="btn" onClick={()=>setConfirm(true)}>Reset selected progress</button></div>
    {confirm && <div className="explain"><p>This clears the selected history on this device. Export a backup if you want to restore it later.</p><div className="row"><button className="btn" onClick={reset}>Confirm reset</button><button className="btn" onClick={()=>setConfirm(false)}>Cancel</button></div></div>}
    {message && <p role="status">{message}</p>}
  </section>;
}
