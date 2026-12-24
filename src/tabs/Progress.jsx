import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Flame } from 'lucide-react';
import AchievementIcon from '../components/AchievementIcon.jsx';
import PracticeWeek, { PracticeRhythm } from '../components/PracticeWeek.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import TrendCharts from '../components/TrendCharts.jsx';

const RESET_SCOPES = {
  drills: { option: 'Drill scores only', title: 'Reset drill scores?', verb: 'Reset drill scores' },
  journey: { option: 'Theory course progress, Practice mastery & achievements', title: 'Reset your theory course, Practice mastery and achievements?', verb: 'Reset course and mastery' },
  practice: { option: 'Streak & playing history', title: 'Reset your streak and playing history?', verb: 'Reset streak and history' },
  all: { option: 'All progress', title: 'Reset all progress?', verb: 'Reset all progress' },
};
import { loadStats, DRILL_NAMES } from '../stats.js';
import { getStreak } from '../practice.js';
import { exportBackup, importBackup, validateBackup, resetProgress, readData, localDay } from '../storage.js';
import { endSession, loadProfile, lessonsKnown, lessonsOf, MASTERY, nextLessonId, saveProfile, startSession } from '../learner.js';
import { ALL_LESSONS, COURSES, lessonById } from '../theoryCourses.js';
import { ACHIEVEMENTS, loadJourney, LEVELS, SCALE_LEVELS, EAR_PATH, levelState, checkAchievements } from '../journey.js';

function StreakLine() {
  const streak = getStreak();
  return <p className="streak-line">
    {streak > 0 ? <><Flame aria-hidden="true" className="inline-icon" /> <b>{streak}-day streak.</b> </> : null}
    A day counts toward your streak once you answer one question in a lesson, a drill or Practice.
  </p>;
}

// Lesson answers live in the learner profile (first attempts per lesson).
function lessonTotals(p) {
  return Object.values(p.stats).reduce((a, x) => ({ correct: a.correct + x.right, total: a.total + x.total }), { correct: 0, total: 0 });
}

// Leads the page: where the learner is in the course, what is done, and
// what the next warm-ups will review.
function CourseCard({ p, onNavigate }) {
  const open = () => onNavigate?.('today');
  if (p.course === null) return <section className="card learn-hero" aria-labelledby="course-title">
    <h2 id="course-title">No course yet</h2>
    <p>Your course, finished lessons and what to review appear here once you choose a starting point in Learn.</p>
    <div className="learn-actions"><button className="btn primary" onClick={open}>Go to Learn <ArrowRight aria-hidden="true" /></button></div>
  </section>;
  const c = COURSES[p.course];
  const nextId = nextLessonId(p);
  const done = lessonsOf(p.course).filter((id) => p.finished.includes(id)).length;
  const known = lessonsKnown(p);
  // Lessons with misses not yet put right, then finished lessons answered
  // below 3 in 4 right first time.
  const missed = Object.entries(p.mistakes).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])
    .map(([id, n]) => ({ id, why: `${n} missed question${n === 1 ? '' : 's'} not yet put right` }));
  const shaky = p.finished.filter((id) => !missed.some((m) => m.id === id) && p.stats[id]?.total && p.stats[id].right / p.stats[id].total < MASTERY)
    .map((id) => ({ id, why: `${p.stats[id].right} of ${p.stats[id].total} right first time` }));
  const review = [...missed, ...shaky];
  // A lesson in progress keeps its place: review waits until it is done.
  const busy = p.session && p.session.stage !== 'done';
  const reviewNow = (id) => { saveProfile(startSession(endSession(p), id, { warmup: false })); open(); };
  return <section className="card learn-hero" aria-labelledby="course-title">
    <p className="learn-step">Course {p.course + 1} of {COURSES.length} · {c.title}</p>
    <h2 id="course-title">{nextId ? `Up next: lesson ${lessonById(nextId).lesson + 1} of ${c.lessons.length}, ${lessonById(nextId).title}` : `You finished ${c.title}`}</h2>
    <p>{done} of {c.lessons.length} lessons done in this course · {known.total} of {ALL_LESSONS.length} in all{known.placed ? `, ${known.placed} placed out` : ''}.</p>
    <h3 className="learn-sub">To review</h3>
    {review.length
      ? <><ul className="learn-list review-list">{review.map((r) => <li key={r.id}>
          <span><b>{lessonById(r.id).title}</b>: {r.why}</span>
          {!busy && <button className="btn small" onClick={() => reviewNow(r.id)}>Review {lessonById(r.id).title}</button>}
        </li>)}</ul>
        <p className="muted">{busy ? `Finish or continue ${lessonById(p.session.lessonId).title} in Learn first; then you can review from here.` : 'Warm-ups bring missed questions back first. Review opens a short lesson and practice on that topic.'}</p></>
      : <p className="muted">{p.finished.length ? 'Nothing to review: your finished lessons went well.' : 'Nothing yet. Lessons you find hard will show here.'}</p>}
    <div className="learn-actions"><button className="btn primary" onClick={open}>Go to Learn <ArrowRight aria-hidden="true" /></button></div>
  </section>;
}

function AchievementsCard() {
  const j = loadJourney();
  const earned = ACHIEVEMENTS.filter((a) => j.ach[a.id]).length;
  const allLevels = [...LEVELS, ...SCALE_LEVELS, ...EAR_PATH.filter(l=>l.kind==='level')];
  const doneLevels = allLevels.filter((l) => levelState(j, l.id).done).length;
  return (
    <div className="card">
      <details><summary><b>Achievements</b>{earned || doneLevels ? ` · ${earned} of ${ACHIEVEMENTS.length} earned · ${doneLevels} of ${allLevels.length} levels done` : ` · ${ACHIEVEMENTS.length} to earn`}</summary>
      <div className="ach-grid">
        {ACHIEVEMENTS.map((a) => {
          const date = j.ach[a.id];
          return (
            <div className={`ach ${date ? 'earned' : ''}`} key={a.id} title={date ? `Earned ${date}` : 'Locked'}>
              <AchievementIcon id={a.id} />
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

export default function ProgressTab({ onNavigate }) {
  const [stats, setStats] = useState(loadStats);
  const [, setRevision] = useState(0);
  useEffect(() => { checkAchievements(); }, []);
  useEffect(() => { const update = () => { setStats(loadStats()); setRevision(n=>n+1); }; window.addEventListener('gl-data-change', update); return () => window.removeEventListener('gl-data-change', update); }, []);

  const profile = loadProfile();
  const drills = Object.entries(stats).filter(([k, d]) => !k.startsWith('_') && d.total > 0);
  const totals = drills.reduce(
    (a, [, d]) => ({ correct: a.correct + d.correct, total: a.total + d.total }),
    lessonTotals(profile),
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
      <p className="sub">Your course, streak, achievements and accuracy.</p>
      <PracticeWeek showEmpty />
      <PracticeRhythm />
      <StreakLine />
      <CourseCard p={profile} onNavigate={onNavigate} />

      <AchievementsCard />
      <PlayingCard />

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Answers in lessons and drills</h3>
        {totals.total > 0 ? <>
          <div className="row" style={{ gap: 16 }}>
            <span className="chip accent">{totals.total} answered</span>
            <span className="chip amber">{Math.round((100 * totals.correct) / totals.total)}% overall</span>
          </div>
          <p className="muted small-text">Last 14 days</p>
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
        </> : <p className="muted">No answers yet. Daily counts appear here after your first lesson or drill question.</p>}
      </div>

      <TrendCharts days={days} history={profile.history} />

      <div className="card">
        <h3 style={{ marginTop: 0 }}>By drill</h3>
        {drills.length === 0
          ? <p className="muted">No drill answers yet. Fretboard notes, Ear training and the other drills appear here once you try them.</p>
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
  const data = Object.values(readData('gl-playing-v1', {})).filter(item => Number.isInteger(item?.count) && item.count > 0);
  const count = data.reduce((n, item) => n + item.count, 0);
  return <section className="plain-section"><h3>Playing practice</h3>{count ? <p><b>{count}</b> chords played · <b>{data.length}</b> different chords</p> : <p>No chords marked as played yet.</p>}<p className="muted small-text">This counts each time you choose “I played it” in Find a chord or a chord session.</p></section>;
}
function DataControls() {
  const [scope, setScope] = useState('drills');
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState('');
  const [backup, setBackup] = useState(null);
  const input = useRef(null);
  const download = async () => {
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
    try { await navigator.clipboard.writeText(exportBackup()); setMessage('Backup copied to the clipboard. Paste it somewhere safe.'); }
    catch { setMessage('Copy failed on this device. Use “Export backup” instead.'); }
  };
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const checkBackup = (text) => {
    setMessage('');
    if (!text.trim()) { setMessage('Paste your backup text first.'); return; }
    try { validateBackup(text); setBackup(text); }
    catch (error) { setMessage(error instanceof SyntaxError ? 'This backup is incomplete. Try another copy.' : error.message); }
  };
  const read = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5_000_000) { setMessage('Choose a backup smaller than 5 MB.'); return; }
    try { checkBackup(await file.text()); }
    catch { setMessage('Couldn’t read this file. Choose another backup or paste its text.'); }
  };
  const restore = () => {
    setBackup(null);
    try { importBackup(backup); setPasteOpen(false); setPasteText(''); setMessage('Backup restored.'); }
    catch { setMessage('Couldn’t restore this backup. Check your available storage and try again.'); }
  };
  const reset = () => {
    setConfirm(false);
    try { resetProgress(scope); setMessage('Selected progress reset.'); }
    catch { setMessage('Could not reset progress. Please try again.'); }
  };
  return <section className="plain-section"><h3>Backup & reset</h3>
    <p className="muted small-text">Progress is saved on this device only. Export a backup to keep a copy or to move to another device.</p>
    <div className="row"><button className="btn" onClick={download}>Export backup</button><button className="btn" onClick={copy}>Copy backup text</button><button className="btn" onClick={()=>input.current.click()}>Restore from file</button><button className="btn" onClick={()=>setPasteOpen(!pasteOpen)} aria-expanded={pasteOpen}>Restore from text</button><input ref={input} type="file" accept=".json,application/json" onChange={read} hidden /></div>
    {pasteOpen && <div className="paste-box">
      <label htmlFor="backup-text">Backup text</label>
      <textarea id="backup-text" value={pasteText} onChange={e => { setPasteText(e.target.value); setMessage(''); }} rows={4} />
      <button className="btn" onClick={() => checkBackup(pasteText)}>Check backup</button>
    </div>}
    {backup && <ConfirmDialog title="Replace your progress with this backup?" confirmLabel="Replace progress with backup" onConfirm={restore} onCancel={()=>setBackup(null)}><p>Restoring replaces your theory course progress, quiz scores, Practice mastery, practice history and daily sessions on this device. Export your current progress first if you want to keep it.</p></ConfirmDialog>}
    <div className="row" style={{marginTop:20}}><label>Reset <select value={scope} onChange={e=>{setScope(e.target.value);setConfirm(false);}}>{Object.entries(RESET_SCOPES).map(([k,v])=><option key={k} value={k}>{v.option}</option>)}</select></label><button className="btn" onClick={()=>setConfirm(true)}>Reset selected progress</button></div>
    {confirm && <ConfirmDialog title={RESET_SCOPES[scope].title} confirmLabel={RESET_SCOPES[scope].verb} onConfirm={reset} onCancel={()=>setConfirm(false)}><p>This deletes it from this device. Export a backup first if you want to restore it later.</p></ConfirmDialog>}
    {message && <p role="status" className="backup-message">{message}</p>}
  </section>;
}
