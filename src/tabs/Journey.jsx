import React, { useCallback, useState, useEffect, useRef, useContext } from 'react';
import { Lock, CheckCircle2, Play, Zap, Trophy, ArrowLeft, Volume2, Flame, Ear, Music2, ListMusic, Flag, Target, Guitar, Repeat, Timer } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import {
  LEVELS, CHORD_PATH, EAR_PATH, SCALE_PATH, SCALE_LEVELS, PASS_POINTS, CP_QUESTIONS, CP_PASS,
  loadJourney, levelState, pathUnlocked, recordAnswer, recordCheckpoint, recordSpeed,
  makeQuestion, makeCheckpointQuestion, makeEarQuestion, makeEarCheckpointQuestion,
  makeScaleQuestion, makeScaleCheckpointQuestion, makeRootDeck, checkAchievements,
} from '../journey.js';
import { getStreak } from '../practice.js';
import { chordMidis, scaleMidis, SCALES } from '../theory.js';
import PlayOnGuitar from '../components/PlayOnGuitar.jsx';
import { playChord, playMelodic, stopAll } from '../audio.js';
import { cueFinish } from '../feedback.js';
import Options, { NextButton } from '../components/Options.jsx';
import { COURSES } from '../theoryCourses.js';
import { chooseCourse, endSession, loadProfile, saveProfile } from '../learner.js';
import PracticeSuggestion, { usePracticePlan } from '../components/PracticeSuggestion.jsx';
import { beginPlannedLesson } from '../practicePlan.js';
import { useFocusOnChange, useHotkeys } from '../hooks.js';
import AchievementIcon from '../components/AchievementIcon.jsx';

const SPEED_SECONDS = 60;
const playInterval = (midis) => { stopAll(); return playMelodic(midis, 0.62, 0.58, 'nylon'); }; // a replay stops the last sound
const SC_D = Object.fromEntries(SCALES.map((sc) => [sc.name, sc.d]));
const playScale = (q) => playMelodic(scaleMidis(q.root, SC_D[q.name]), 0.24, 0.22);

const TRACKS = {
  chords: {
    label: 'Chords',
    path: CHORD_PATH,
    makeQ: (lvl, solfege, reviews, draw) => makeQuestion(lvl, solfege, reviews, draw),
    makeCpQ: (cp, solfege, draw) => makeCheckpointQuestion(cp, solfege, draw),
    reviewPool: (lvl, j) => LEVELS.filter((l) => l.id !== lvl.id && levelState(j, l.id).done),
    reveal: (q) => playChord(chordMidis(q.root, q.sym), 2),
    hearLabel: 'Hear it',
    autoplay: false,
  },
  scales: {
    label: 'Scales',
    path: SCALE_PATH,
    makeQ: (lvl, solfege, reviews, draw) => makeScaleQuestion(lvl, solfege, reviews, draw),
    makeCpQ: (cp, solfege, draw) => makeScaleCheckpointQuestion(cp, solfege, draw),
    reviewPool: (lvl, j) => SCALE_LEVELS.filter((l) => l.id !== lvl.id && levelState(j, l.id).done),
    reveal: (q) => playScale(q),
    hearLabel: 'Hear the scale',
    autoplay: false,
  },
  ear: {
    label: 'Ear',
    path: EAR_PATH,
    makeQ: (lvl) => makeEarQuestion(lvl),
    makeCpQ: (cp) => makeEarCheckpointQuestion(cp),
    reviewPool: () => [],
    reveal: null,
    hearLabel: 'Hear it again',
    autoplay: true,
  },
};

// Practice tools beyond the drill tracks, with the course they build on.
const TOOLS = [
  { id: 'session', icon: Music2, title: 'Chord session', text: 'Review, learn one chord type and play it with a backing track.', after: 2 },
  { id: 'drill', icon: Target, title: 'Chord drill', text: 'Spell chords and name scale degrees in every key.', after: 2 },
  { id: 'fretboard', icon: Guitar, title: 'Fretboard notes', text: 'Find any note on the neck, string by string.', after: 0 },
  { id: 'ear', icon: Ear, title: 'Ear training', text: 'Hear intervals and chord qualities.', after: 1 },
  { id: '251', icon: Repeat, title: 'ii–V–I', text: 'Play the progression in every key.', after: 3 },
];

export default function JourneyTab({ onNavigate }) {
  const solfege = useContext(SolfegeContext);
  const [track, setTrack] = useState(() => {
    try {
      const t = localStorage.getItem('gl-track');
      return Object.hasOwn(TRACKS, t) ? t : 'chords';
    } catch { return 'chords'; }
  });
  // "Next up" in Learn can send the learner straight into one drill-track level.
  const [view, setView] = useState(() => {
    let guided = null;
    try { guided = JSON.parse(sessionStorage.getItem('gl-guided-track') || 'null'); sessionStorage.removeItem('gl-guided-track'); } catch { /* ignore */ }
    const path = guided && guided.track === track && TRACKS[track].path;
    const idx = path ? path.findIndex((x) => x.id === guided.level) : -1;
    if (idx < 0 || !pathUnlocked(loadJourney(), path, idx)) return { mode: 'path' };
    return { mode: path[idx].kind === 'checkpoint' ? 'checkpoint' : 'session', item: path[idx] };
  });
  const plan = usePracticePlan();
  // A theory course can send the learner to one Journey level.
  const [focus] = useState(() => {
    try { return localStorage.getItem('gl-journey-focus'); } catch { return null; }
  });
  useEffect(() => { try { localStorage.removeItem('gl-journey-focus'); } catch { /* optional */ } }, []);
  const [toasts, setToasts] = useState([]);
  const [, force] = useState(0);
  const refresh = () => force((n) => n + 1);
  const cfg = TRACKS[track];

  const timers = useRef([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const toast = (list) => {
    if (!list.length) return;
    setToasts((t) => [...t, ...list]);
    timers.current.push(setTimeout(() => setToasts((t) => t.slice(list.length)), 4200));
  };

  useEffect(() => { toast(checkAchievements()); }, []);
  const pickTrack = (t) => {
    setTrack(t); setView({ mode: 'path' });
    try { localStorage.setItem('gl-track', t); } catch { /* keep this choice in memory */ }
  };
  const exit = () => { setView({ mode: 'path' }); refresh(); };
  const act = (a) => {
    if (a.kind === 'track') {
      const item = TRACKS[a.track].path.find((x) => x.id === a.level);
      if (item) { pickTrack(a.track); setView({ mode: item.kind === 'checkpoint' ? 'checkpoint' : 'session', item }); }
      return;
    }
    const p = loadProfile();
    if (a.kind === 'lesson') saveProfile(beginPlannedLesson(p, a));
    else if (a.kind === 'course') saveProfile(chooseCourse(endSession(p), a.course));
    onNavigate(a.route || 'today');
  };

  return (
    <div>
      {view.mode === 'path' && (
        <>
          <h1>Practice</h1>
          <p className="sub">Short drills that turn what you learn into quick recall.</p>
          <Header />
          <PracticeSuggestion plan={plan} onAction={act} />
          <h2 className="h-inline drill-tracks-title">Or choose a drill track</h2>
          <div className="seg" style={{ marginBottom: 16 }}>
            {Object.entries(TRACKS).map(([id, t]) => (
              <button key={id} className={track === id ? 'active' : ''} aria-pressed={track === id} onClick={() => pickTrack(id)}>
                {id === 'chords' && <Music2 style={{ width: 14, height: 14, marginRight: 4, verticalAlign: '-2px' }} />}
                {id === 'scales' && <ListMusic style={{ width: 14, height: 14, marginRight: 4, verticalAlign: '-2px' }} />}
                {id === 'ear' && <Ear style={{ width: 14, height: 14, marginRight: 4, verticalAlign: '-2px' }} />}
                {t.label}
              </button>
            ))}
          </div>
          <Path cfg={cfg} track={track} focus={focus} onStart={(item, mode) => setView({ mode, item })} />
          <section className="practice-tools" aria-labelledby="tools-title">
            <h2 id="tools-title" className="h-inline">More practice tools</h2>
            <p className="muted small-text">Ear training intervals and Chord drill spellings also count toward the Ear and Chords tracks above.</p>
            <div className="tool-grid">{TOOLS.map((t) => {
              const Icon = t.icon;
              return <button key={t.id} className="tool-card" onClick={() => onNavigate(t.id)}>
                <Icon aria-hidden="true" /><span><b>{t.title}</b><small>{t.text}</small><small className="tool-after">Best after “{COURSES[t.after].title}”</small></span>
              </button>;
            })}</div>
          </section>
        </>
      )}
      {view.mode === 'session' && <MasterySession cfg={cfg} solfege={solfege} lvl={view.item} onExit={exit} onToast={toast} />}
      {view.mode === 'checkpoint' && <CheckpointRun cfg={cfg} solfege={solfege} cp={view.item} onExit={exit} onToast={toast} />}
      {view.mode === 'speed' && <Speed cfg={cfg} solfege={solfege} lvl={view.item} onExit={exit} onToast={toast} />}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((a, i) => (
          <div className="toast" key={`${a.id}${i}`}>
            <AchievementIcon id={a.id} className="toast-icon" />
            <div><b>{a.name}</b><small>{a.desc}</small></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// The drill that matches the learner's current theory course (learner.js),
// so Practice never suggests a different next step from Learn.
function Header() {
  const streak = getStreak();
  if (streak < 1) return null;
  return (
    <div className="row" style={{ marginBottom: 16, gap: 12 }}>
      <span className="chip accent"><Flame aria-hidden="true" style={{ width: 13, height: 13, verticalAlign: '-2px' }} /> {streak}-day streak</span>
    </div>
  );
}

// ─── path ────────────────────────────────────────────────────────────────
function Path({ cfg, track, focus, onStart }) {
  const j = loadJourney();
  const path = cfg.path;
  const doneCount = path.filter((p) => levelState(j, p.id).done).length;
  const focusIdx = focus ? path.findIndex((p) => p.id === focus) : -1;
  const focused = focusIdx >= 0 && pathUnlocked(j, path, focusIdx) ? path[focusIdx] : null;
  const nextStep = focused;
  const allLevelsDone = track === 'chords' && LEVELS.every((l) => levelState(j, l.id).done);
  // Show the open steps and the next locked one; the rest of the map waits behind a button.
  const [showAll, setShowAll] = useState(false);
  const firstLocked = path.findIndex((_, i) => !pathUnlocked(j, path, i));
  const shown = showAll || firstLocked < 0 ? path : path.slice(0, firstLocked + 1);
  const later = path.length - shown.length + (track === 'chords' && !allLevelsDone ? 1 : 0);

  return (
    <div>
      {doneCount > 0 && (
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="chip amber">{doneCount}/{path.length} steps</span>
        </div>
      )}
      <details className="path-details" open>
      <summary>{cfg.label} track{nextStep ? ` · ${nextStep.name} is highlighted` : ''}</summary>
      <div className="path">
        {shown.map((item, i) => {
          const s = levelState(j, item.id);
          const unlocked = pathUnlocked(j, path, i);
          const state = s.done ? 'done' : unlocked ? 'active' : 'locked';
          const isCp = item.kind === 'checkpoint';
          return (
            <div className={`level-card ${state} ${isCp ? 'checkpoint' : ''}`} key={item.id}>
              <div className="level-head">
                <span className="level-num">{isCp ? <Flag style={{ width: 13, height: 13 }} /> : path.slice(0, i + 1).filter((p) => p.kind === 'level').length}</span>
                <div className="level-title">
                  <b>{item.name}</b>
                  <small>{item.blurb}</small>
                </div>
                {state === 'done' && <CheckCircle2 className="level-check" />}
                {state === 'locked' && <Lock className="level-lock" />}
              </div>
              {state !== 'locked' && (
                <>
                  {!isCp && (
                    <div className="mastery">
                      <div className="mastery-fill" style={{ width: `${(100 * s.points) / PASS_POINTS}%` }} />
                    </div>
                  )}
                  <div className="row" style={{ marginTop: 8, gap: 8 }}>
                    {isCp ? (
                      <button className="btn small" onClick={() => onStart(item, 'checkpoint')}
                        aria-label={`${s.done ? `Retake ${item.name}, best ${s.best || 0} of ${CP_QUESTIONS}` : `Take ${item.name}: ${CP_QUESTIONS} questions, pass ${CP_PASS}`}`}>
                        <Flag aria-hidden="true" /> {s.done ? `Retake · best ${s.best || 0}/${CP_QUESTIONS}` : `Take checkpoint (${CP_QUESTIONS} questions, pass ${CP_PASS})`}
                      </button>
                    ) : (
                      <>
                        <button className="btn small" onClick={() => onStart(item, 'session')}
                          aria-label={s.done ? `Review ${item.name}` : `Practise ${item.name}, ${s.points} of ${PASS_POINTS}`}>
                          <Play aria-hidden="true" /> {s.done ? 'Review' : `Practise · ${s.points} of ${PASS_POINTS}`}
                        </button>
                        {s.done && (
                          <button className="btn small" onClick={() => onStart(item, 'speed')}
                            aria-label={`Speed: ${item.name}${j.speed[item.id] ? `, best ${j.speed[item.id]}` : ''}`}>
                            <Zap aria-hidden="true" /> Speed{j.speed[item.id] ? ` · best ${j.speed[item.id]}` : ''}
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          );
        })}

        {track === 'chords' && (allLevelsDone || shown.length === path.length) && (
          <div className={`level-card ${allLevelsDone ? 'active mix' : 'locked'}`}>
            <div className="level-head">
              <span className="level-num"><Trophy style={{ width: 15, height: 15 }} /></span>
              <div className="level-title">
                <b>Mastery mix</b>
                <small>Everything from major triads to 13ths, against the clock.</small>
              </div>
              {!allLevelsDone && <Lock className="level-lock" />}
            </div>
            {allLevelsDone && (
              <div className="row" style={{ marginTop: 8 }}>
                <button className="btn small" onClick={() => onStart({ id: 'mix', name: 'Mastery mix', syms: LEVELS.flatMap((l) => l.syms) }, 'speed')}>
                  <Zap /> Speed round{loadJourney().speed.mix ? ` · best ${loadJourney().speed.mix}` : ''}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
      {firstLocked >= 0 && (later > 0 || showAll) && (
        <button className="btn path-more" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Show fewer steps' : `Show the ${later} later steps`}
        </button>
      )}
      </details>
    </div>
  );
}

// ─── mastery session (all tracks) ────────────────────────────────────────
// Unlock only the question whose sound actually started. A replay supersedes
// a pending autoplay, and switching tracks cancels both.
function useEarPlayback(q, active, delay = 350) {
  const [heard, setHeard] = useState(null);
  const attempt = useRef(0);
  const timer = useRef(null);
  const replay = useCallback(async () => {
    clearTimeout(timer.current);
    const id = ++attempt.current;
    const ok = await playInterval(q.midis);
    if (ok && id === attempt.current) setHeard(q);
  }, [q]);
  useEffect(() => {
    if (!active) return undefined;
    const sequence = attempt;
    const scheduled = setTimeout(replay, delay);
    timer.current = scheduled;
    return () => { clearTimeout(scheduled); sequence.current += 1; stopAll(); };
  }, [active, delay, replay]);
  return { replay, locked: active && heard !== q };
}

function MasterySession({ cfg, solfege, lvl, onExit, onToast }) {
  const deck = useRef(makeRootDeck());
  const reviews = cfg.reviewPool(lvl, loadJourney());
  const makeQ = () => cfg.makeQ(lvl, solfege, reviews, deck.current);
  const [q, setQ] = useState(makeQ);
  const [picked, setPicked] = useState(null);
  const [points, setPoints] = useState(() => levelState(loadJourney(), lvl.id).points);
  const [done, setDone] = useState(() => levelState(loadJourney(), lvl.id).done);
  const [celebrate, setCelebrate] = useState(false);
  const [retry, setRetry] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const promptRef = useFocusOnChange(q);

  const { replay, locked } = useEarPlayback(q, cfg.autoplay);
  const answer = (opt) => {
    if (picked) return;
    setPicked(opt);
    if (!opt.correct) setRetry(q);
    else if (retrying) setRetry(null);
    const res = recordAnswer(q.levelId || lvl.id, opt.correct);
    setPoints(levelState(loadJourney(), lvl.id).points);
    if (res.justCompleted && (q.levelId || lvl.id) === lvl.id) { setDone(true); setCelebrate(true); setTimeout(cueFinish, 350); }
    onToast(checkAchievements());
    if (cfg.reveal) cfg.reveal(q);
  };

  // A missed question comes back until it is answered correctly. A new object
  // makes React treat it as a new question, so ear questions play again.
  const next = () => {
    setPicked(null); setCelebrate(false);
    if (retry && !retrying) { setQ({ ...retry }); setRetrying(true); }
    else if (retrying && !picked.correct) { setQ({ ...retry }); }
    else { setRetrying(false); setQ(makeQ()); }
  };
  const hear = () => (cfg.autoplay ? replay() : cfg.reveal(q));
  useHotkeys({ r: () => { if (cfg.autoplay || picked) hear(); } });

  return (
    <div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn small" onClick={onExit}><ArrowLeft aria-hidden="true" /> Practice</button>
        <b>{lvl.name}</b>
        {done && <span className="chip">completed — reviewing</span>}
      </div>
      {!done && (
        <div className="mastery big">
          <div className="mastery-fill" style={{ width: `${(100 * points) / PASS_POINTS}%` }} />
          <span className="mastery-label">{points} / {PASS_POINTS}</span>
        </div>
      )}
      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ marginBottom: 12 }}>
          {q.isReview && <span className="chip">review</span>}
          {retrying && <span className="chip">Let’s try that again</span>}
          <h2 style={{ margin: 0 }} ref={promptRef}>{q.prompt}</h2>
          {cfg.autoplay && <button className="btn small" onClick={hear}><Volume2 /> Replay</button>}
        </div>
        <QOptions locked={locked} q={q} picked={picked} onPick={answer} onNext={next} />
        {picked && (
          <Explain q={q} picked={picked} onNext={next}
            extra={
              <>
                {cfg.autoplay && !picked.correct && picked.st !== undefined && picked.st !== q.st ? <>
                  <button className="btn small" onClick={() => playInterval([q.root, q.root + picked.st])}><Volume2 aria-hidden="true" /> Hear yours</button>
                  <button className="btn small" onClick={hear}><Volume2 aria-hidden="true" /> Hear correct answer</button>
                </> : <button className="btn small" onClick={hear}><Volume2 /> {cfg.hearLabel}</button>}
              </>
            }
          />
        )}
        {celebrate && (
          <div className="celebrate">
            <Trophy aria-hidden="true" className="inline-icon" /> <b>{lvl.name} complete.</b> The next step is open, and this level joins your review rotation.
          </div>
        )}
      </div>
      {picked && q.sym !== undefined && <details className="card"><summary>Practise this chord on the guitar</summary><PlayOnGuitar root={q.root} sym={q.sym} /></details>}
    </div>
  );
}

// ─── checkpoint run: fixed 8 questions, pass with 7 ─────────────────────
function CheckpointRun({ cfg, solfege, cp, onExit, onToast }) {
  const deck = useRef(makeRootDeck());
  const makeQ = () => cfg.makeCpQ(cp, solfege, deck.current);
  const [qNum, setQNum] = useState(1);
  const [q, setQ] = useState(makeQ);
  const [picked, setPicked] = useState(null);
  const [correct, setCorrect] = useState(0);
  const [result, setResult] = useState(null);
  const promptRef = useFocusOnChange(q);

  const { replay, locked } = useEarPlayback(q, cfg.autoplay && !result);
  const answer = (opt) => {
    if (picked) return;
    setPicked(opt);
    if (opt.correct) setCorrect((c) => c + 1);
    if (cfg.reveal) cfg.reveal(q);
  };

  const next = () => {
    if (qNum >= CP_QUESTIONS) {
      const res = recordCheckpoint(cp.id, correct, CP_QUESTIONS);
      setResult(res);
      onToast(checkAchievements());
      return;
    }
    setQNum((n) => n + 1);
    setPicked(null);
    setQ(makeQ());
  };

  const restart = () => { setQNum(1); setCorrect(0); setPicked(null); setResult(null); setQ(makeQ()); };
  useHotkeys({ r: () => { if (cfg.autoplay) replay(); else if (picked) cfg.reveal(q); } }, !result);

  if (result) {
    return (
      <div>
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="btn small" onClick={onExit}><ArrowLeft aria-hidden="true" /> Practice</button>
          <b><Flag aria-hidden="true" className="inline-icon" /> {cp.name}</b>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <h2>{result.passed ? 'Checkpoint passed' : 'Not this time'}</h2>
          <p className="big-number">{correct} / {CP_QUESTIONS}</p>
          <p className="muted">
            {result.passed
              ? correct === CP_QUESTIONS ? 'Perfect run — flawless.' : `Passed with ${correct} of ${CP_QUESTIONS} — the path continues.`
              : `You need ${CP_PASS} to pass. Every miss came with its explanation — one more run.`}
          </p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            {!result.passed && <button className="btn primary" onClick={restart}><Play /> Try again</button>}
            <button className="btn" onClick={onExit}>Back to path</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn small" onClick={onExit}><ArrowLeft aria-hidden="true" /> Practice</button>
        <b><Flag aria-hidden="true" className="inline-icon" /> {cp.name}</b>
        <span className="chip accent">Q {qNum}/{CP_QUESTIONS}</span>
        <span className="chip amber">{correct} correct</span>
      </div>
      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <h2 style={{ margin: 0 }} ref={promptRef}>{q.prompt}</h2>
          {cfg.autoplay && <button className="btn small" onClick={replay}><Volume2 /> Replay</button>}
        </div>
        <QOptions locked={locked} q={q} picked={picked} onPick={answer} onNext={next} />
        {picked && (
          <Explain q={q} picked={picked} onNext={next}
            nextLabel={qNum >= CP_QUESTIONS ? 'Finish checkpoint' : 'Next question'}
            extra={
              <button className="btn small" onClick={() => (cfg.autoplay ? replay() : cfg.reveal(q))}>
                <Volume2 /> {cfg.hearLabel}
              </button>
            }
          />
        )}
      </div>
    </div>
  );
}

// ─── speed round (all tracks) ────────────────────────────────────────────
function Speed({ cfg, solfege, lvl, onExit, onToast }) {
  const deck = useRef(makeRootDeck());
  const makeQ = () => cfg.makeQ(lvl, solfege, [], deck.current);
  const [q, setQ] = useState(makeQ);
  const [left, setLeft] = useState(SPEED_SECONDS);
  const [score, setScore] = useState(0);
  const [misses, setMisses] = useState(0);
  const [flash, setFlash] = useState('');
  const [over, setOver] = useState(null);
  const scoreRef = useRef(0);

  const { replay, locked } = useEarPlayback(q, cfg.autoplay && !over, 0);
  // Keep fractional seconds across questions so quick taps cannot reset the clock.
  const remaining = useRef(SPEED_SECONDS * 1000);
  useEffect(() => {
    if (over) { remaining.current = SPEED_SECONDS * 1000; return undefined; }
    if (locked) return undefined;
    const end = performance.now() + remaining.current;
    const tick = () => setLeft(Math.max(0, Math.ceil((end - performance.now()) / 1000)));
    const t = setInterval(tick, 100);
    return () => { clearInterval(t); remaining.current = Math.max(0, end - performance.now()); };
  }, [over, locked]);
  useHotkeys({ r: () => { if (cfg.autoplay && !over) replay(); } });

  useEffect(() => {
    if (left <= 0 && !over) {
      const res = recordSpeed(lvl.id, scoreRef.current);
      setOver(res);
      onToast(checkAchievements());
    }
    // runs once when the clock reaches 0; onToast is a new function each parent render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, over]);

  const answer = (opt) => {
    if (over || left <= 0) return;
    if (opt.correct) { scoreRef.current += 1; setScore(scoreRef.current); setFlash('right'); }
    else { setMisses((m) => m + 1); setFlash('wrong'); }
    setTimeout(() => setFlash(''), 180);
    setQ(makeQ());
  };

  return (
    <div>
      <div className="row" style={{ marginBottom: 12 }}>
        <button className="btn small" onClick={onExit}><ArrowLeft aria-hidden="true" /> Practice</button>
        <b style={{ fontSize: 15 }}><Zap style={{ width: 15, height: 15, verticalAlign: '-2px' }} /> Speed · {lvl.name}</b>
      </div>
      {!over ? (
        <div className={`card speed-card ${flash}`}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="chip accent" style={{ fontSize: 14 }}><Timer aria-hidden="true" className="inline-icon" /> {left}s</span>
            <span className="chip amber" style={{ fontSize: 14 }}>{score} correct</span>
          </div>
          <div className="row" style={{ margin: '16px 0' }}>
            <h2 style={{ margin: 0 }}>{q.prompt}</h2>
            {cfg.autoplay && <button className="btn small" onClick={replay}><Volume2 /> Replay</button>}
          </div>
          <QOptions locked={locked} q={q} picked={null} onPick={answer} />
        </div>
      ) : (
        <div className="card" style={{ textAlign: 'center' }}>
          <h2>Time is up</h2>
          <p className="big-number">{score}</p>
          <p className="muted">{misses} missed · best: {over.best}{over.isBest && score > 0 ? '. That is a new record.' : ''}</p>
          <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
            <button className="btn primary" onClick={() => { scoreRef.current = 0; setScore(0); setMisses(0); setLeft(SPEED_SECONDS); setOver(null); setQ(makeQ()); }}>
              <Play /> Again
            </button>
            <button className="btn" onClick={onExit}>Back to path</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── shared bits ─────────────────────────────────────────────────────────
function QOptions({ q, picked, onPick, onNext, locked }) {
  const idx = picked ? q.options.indexOf(picked) : null;
  return <Options locked={locked} options={q.options} picked={idx} onPick={(i) => onPick(q.options[i])} onNext={onNext} layout="wide" />;
}

function Explain({ q, picked, onNext, extra, nextLabel = 'Next question' }) {
  return (
    <div className={`explain ${picked.correct ? 'good' : 'bad'}`} role="status">
      <b>{picked.correct ? 'Right.' : 'Not quite. Here is what happened:'}</b>
      <ul>
        {q.explain(picked).map((line, i) => <li key={i}>{line}</li>)}
      </ul>
      <div className="row">
        {extra}
        <NextButton onClick={onNext}>{nextLabel}</NextButton>
      </div>
    </div>
  );
}
