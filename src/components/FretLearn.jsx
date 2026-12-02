import React, { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Circle, CircleDot, RotateCcw, Dumbbell, GraduationCap, Shuffle } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { dn } from '../theory.js';
import { playChord, stopAll } from '../audio.js';
import { recordResult } from '../stats.js';
import { useHotkeys } from '../hooks.js';
import { MOTION, animate, reducedMotion } from '../motion.js';
import LearnNeck from './LearnNeck.jsx';
import {
  DOTS, LANDMARKS, ORDER, PASS_MARK, PRACTICE_SIZE, STRING_NAMES, STRING_NUMBERS,
  checkTargets, countDemo, fretsOf, halfStepPairs, loadFretProgress, markLearned, midiAt, nextString,
  noteAt, pcAt, practiceTargets, recordRound, saveFretProgress, saveUnitStep, stringState, unitSteps,
} from '../fretboard.js';

const PC_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const play = (s, f) => { playChord([midiAt(s, f)], 1.6).catch(() => {}); };
const vibrate = () => { try { navigator.vibrate?.(8); } catch { /* not available */ } };

function useNames() {
  const solfege = useContext(SolfegeContext);
  return (n) => dn(n, solfege);
}
// Lessons and practice run in a focus mode on phones: the bottom bar hides so
// the neck gets the room (Back and the browser/Android Back still work).
function useFocusMode() {
  useEffect(() => {
    document.body.classList.add('fl-focus');
    return () => document.body.classList.remove('fl-focus');
  }, []);
}
function useHeadingFocus(dep) {
  const ref = useRef(null);
  useEffect(() => { ref.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0); }, [dep]);
  return ref;
}

// ─── Fretboard home: Learn or Train ──────────────────────────────────────
export function FretHome({ go }) {
  const heading = useHeadingFocus('home');
  const [p] = useState(loadFretProgress);
  const next = nextString(p);
  // Resume a lesson in progress only on a string not yet learned (reviews
  // of learned strings don't take over the main button).
  const resume = p.unit && !stringState(p, p.unit.s).learned ? p.unit : null;
  const cta = resume ? { s: resume.s, label: `Continue: ${STRING_NAMES[resume.s]} string` }
    : next !== null ? { s: next, label: next === 0 ? 'Start with the low E string' : `Continue: ${STRING_NAMES[next]} string` } : null;
  return (
    <div className="fl-home">
      <h1 ref={heading} tabIndex={-1}>Fretboard notes</h1>
      <p className="sub">Know where every note lives, one string at a time.</p>
      <section className="card fl-choice">
        <div className="fl-choice-head"><GraduationCap aria-hidden="true" /><h2>Learn step by step</h2></div>
        <p className="muted">One short lesson per string, then a quick practice.</p>
        {cta ? <button className="btn primary fl-main" onClick={() => go(`learn/${cta.s}`)}>{cta.label} <ArrowRight aria-hidden="true" /></button>
          : <button className="btn primary fl-main" onClick={() => go('train')}>All strings learned: mix them in Train <ArrowRight aria-hidden="true" /></button>}
        <ol className="fl-strings">
          {ORDER.map((s) => {
            const st = stringState(p, s);
            const state = st.practised ? 'Practised' : st.learned ? 'Learned' : 'Not started';
            return (
              <li key={s} className={st.practised ? 'practised' : st.learned ? 'learned' : ''}>
                {st.practised ? <Check className="fl-icon" aria-hidden="true" /> : st.learned ? <CircleDot className="fl-icon" aria-hidden="true" /> : <Circle className="fl-icon" aria-hidden="true" />}
                <span className="fl-sname"><b>{cap(STRING_NAMES[s])}</b><small>String {STRING_NUMBERS[s]} · {state}{st.best ? ` · best ${st.best}/${PRACTICE_SIZE}` : ''}</small></span>
                <span className="fl-row-actions">
                  <button className="btn" onClick={() => go(`learn/${s}`)} aria-label={`${st.learned ? 'Review' : 'Learn'} the ${STRING_NAMES[s]} string`}>{st.learned ? 'Review' : 'Learn'}</button>
                  {st.learned && <button className="btn" onClick={() => go(`practice/${s}`)} aria-label={`Practise the ${STRING_NAMES[s]} string`}>Practise</button>}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="card fl-choice">
        <div className="fl-choice-head"><Shuffle aria-hidden="true" /><h2>Train</h2></div>
        <p className="muted">Name or find notes anywhere on the neck.</p>
        <button className="btn fl-main" onClick={() => go('train')}>Open Train <ArrowRight aria-hidden="true" /></button>
      </section>
    </div>
  );
}

// ─── one string's lesson ────────────────────────────────────────────────
// Each step sets a scene on the persistent neck, then runs a short timeline
// (sounds, glides, pulses). Changing step mid-timeline cancels pending
// events; transitions retarget from wherever they are.
const landmarkDots = (s, opts = {}) => Object.fromEntries((opts.frets || [0, ...DOTS]).map((f, i) => [`${s}-${f}`, { label: opts.n(noteAt(s, f)), tone: opts.tone || 'landmark', order: opts.order === false ? 0 : i }]));

export function FretLesson({ s, go }) {
  useFocusMode();
  const n = useNames();
  const steps = unitSteps(s);
  const [p, setP] = useState(loadFretProgress);
  const [step, setStep] = useState(() => (p.unit?.s === s ? p.unit.step : 0));
  const [t, setT] = useState(0); // timeline position within the step
  const [done, setDone] = useState(false);
  const [check, setCheck] = useState(() => ({ targets: checkTargets(s), i: 0, picked: null, right: 0 }));
  const [say, setSay] = useState('');
  const neck = useRef(null);
  const timers = useRef([]);
  const heading = useHeadingFocus(done ? 'done' : 'lesson');
  const cur = steps[step];
  const name = STRING_NAMES[s];
  const both = s === 5 ? [0, 5] : [s];

  const later = (ms, fn) => { timers.current.push(setTimeout(fn, reducedMotion() ? Math.min(ms, 60) : ms)); };
  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => () => { clear(); stopAll(); }, []);

  // Run the timeline for the current step (also used by Replay).
  const run = (replay = false) => {
    clear(); stopAll();
    if (replay) neck.current?.instant();
    setT(0);
    const id = cur.id;
    if (id === 'intro') {
      // Start after the neck has settled in (see .ln-wrap in styles.css).
      later(260, () => { both.forEach((x) => neck.current?.sheen(x)); });
      later(380, () => { both.forEach((x) => neck.current?.pluck(x)); play(s, 0); setT(1); });
      setSay(`${cap(name)} string. Played open: ${n(noteAt(s, 0))}.`);
    } else if (id === 'dots') {
      [0, ...DOTS].forEach((f, i) => later(120 + i * MOTION.stagger, () => play(s, f)));
      later(60, () => setT(1));
      setSay(`Landmarks on the ${name} string: ${DOTS.map((f) => `fret ${f} ${n(noteAt(s, f))}`).join(', ')}.`);
    } else if (id === 'octave') {
      later(60, () => setT(1));
      later(60 + MOTION.arc, () => { neck.current?.pulse([`${s}-0`, `${s}-12`]); play(s, 0); });
      later(60 + MOTION.arc + 380, () => play(s, 12));
      setSay(`Fret 12 is ${n(noteAt(s, 0))} again, one octave higher.`);
    } else if (id === 'count') {
      const d = countDemo(s);
      later(80, () => setT(1)); // marker on the landmark
      later(620, () => { setT(2); play(s, d.up); }); // glide up one fret
      later(1500, () => setT(3)); // back to the landmark
      later(2050, () => { setT(4); play(s, d.down); }); // glide down one fret
      later(2900, () => setT(5)); // marker away, both notes stay
      setSay(`From fret ${d.from}, ${n(noteAt(s, d.from))}: one fret up is ${n(noteAt(s, d.up))}, one fret down is ${n(noteAt(s, d.down))}.`);
    } else if (id === 'gap') {
      const pairs = halfStepPairs(s);
      later(60, () => setT(1));
      later(60 + 4 * MOTION.stagger, () => neck.current?.nudge(pairs.map(([a, b]) => [`${s}-${a}`, `${s}-${b}`])));
      setSay(`On this string ${n('E')} and ${n('F')} are at frets ${pairs[0].join(' and ')}; ${n('B')} and ${n('C')} at frets ${pairs[1].join(' and ')}.`);
    } else if (id === 'check') {
      setT(1);
      setSay('');
    }
  };
  useEffect(() => {
    run();
    const saved = saveUnitStep(loadFretProgress(), s, step); // resume here after an interruption
    saveFretProgress(saved);
    setP(saved);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, s]);

  // Scene for the current step and timeline position.
  const scene = (() => {
    const id = cur.id;
    if (id === 'intro') return { focus: both, dots: t >= 1 ? Object.assign({}, ...both.map((x) => ({ [`${x}-0`]: { label: n(noteAt(x, 0)), tone: 'landmark' } }))) : {} };
    if (id === 'dots') return { focus: both, dots: t >= 1 ? Object.assign({}, ...both.map((x) => landmarkDots(x, { n }))) : landmarkDots(s, { n, frets: [0] }) };
    if (id === 'octave') return { focus: both, arc: t >= 1 ? s : null, dots: { ...landmarkDots(s, { n, order: false }), ...(t >= 1 ? { [`${s}-12`]: { label: n(noteAt(s, 12)), tone: 'landmark', order: 2 } } : {}) } };
    if (id === 'count') {
      const d = countDemo(s);
      const base = landmarkDots(s, { n, tone: 'ghost', order: false, frets: LANDMARKS });
      base[`${s}-${d.from}`] = { label: n(noteAt(s, d.from)), tone: 'landmark' };
      if (t >= 2) base[`${s}-${d.up}`] = { label: n(noteAt(s, d.up)), tone: 'counted' };
      if (t >= 4) base[`${s}-${d.down}`] = { label: n(noteAt(s, d.down)), tone: 'counted' };
      const at = { 1: d.from, 2: d.up, 3: d.from, 4: d.down }[t];
      return { focus: [s], dots: base, marker: at !== undefined ? { s, f: at } : null };
    }
    if (id === 'gap') {
      const base = landmarkDots(s, { n, tone: 'ghost', order: false, frets: LANDMARKS });
      if (t >= 1) halfStepPairs(s).flat().forEach((f, i) => { base[`${s}-${f}`] = { label: n(noteAt(s, f)), tone: 'pair', order: i }; });
      return { focus: [s], dots: base };
    }
    // check: an empty neck; after a tap, show what happened
    const target = check.targets[check.i];
    const dots = {};
    if (check.picked !== null) {
      const ok = pcAt(s, check.picked) === target;
      if (!ok) {
        dots[`${s}-${check.picked}`] = { label: n(noteAt(s, check.picked)), tone: 'wrong' };
        fretsOf(s, target).forEach((f, i) => { dots[`${s}-${f}`] = { label: n(PC_NAMES[target]), tone: 'reveal', order: 1 + i }; });
      } else dots[`${s}-${check.picked}`] = { label: n(PC_NAMES[target]), tone: 'correct' };
    }
    return { focus: [s], dots, tap: check.picked === null ? s : null };
  })();

  const tapCheck = (f) => {
    if (check.picked !== null) return;
    const target = check.targets[check.i];
    const ok = pcAt(s, f) === target;
    setCheck((c) => ({ ...c, picked: f, right: c.right + (ok ? 1 : 0) }));
    play(s, f);
    if (ok) { neck.current?.ring(s, f); vibrate(); setSay(`Correct. That’s ${n(PC_NAMES[target])} at fret ${f}.`); }
    else { neck.current?.shake(); setSay(`Not quite. Fret ${f} is ${n(noteAt(s, f))}. ${n(PC_NAMES[target])} is at fret ${fretsOf(s, target).join(' and ')}.`); }
  };

  const finish = () => {
    clear(); stopAll();
    const next = markLearned(loadFretProgress(), s);
    saveFretProgress(next); setP(next); setDone(true);
  };
  const next = () => {
    if (cur.id === 'check') {
      if (check.picked === null) return;
      if (check.i < check.targets.length - 1) { setCheck((c) => ({ ...c, i: c.i + 1, picked: null })); setSay(''); return; }
      finish(); return;
    }
    if (step < steps.length - 1) setStep(step + 1);
  };
  const back = () => { if (step > 0) { setStep(step - 1); setCheck({ targets: checkTargets(s), i: 0, picked: null, right: 0 }); } };
  useHotkeys({ ArrowRight: next, PageDown: next, ArrowLeft: back, PageUp: back }, !done);

  if (done) return <LessonDone s={s} go={go} n={n} neckRef={neck} heading={heading} progress={p} />;

  const target = check.targets[check.i];
  const text = cur.id === 'check'
    ? (check.picked === null ? `Tap ${n(PC_NAMES[target])} on the ${name} string.`
      : pcAt(s, check.picked) === target ? `That’s ${n(PC_NAMES[target])}.` : `That’s ${n(noteAt(s, check.picked))}. ${n(PC_NAMES[target])} is highlighted.`)
    : cur.text(n);
  const lastCheck = cur.id === 'check' && check.i === check.targets.length - 1;
  return (
    <div className="fl-lesson">
      <div className="fl-top">
        <button className="btn ghost fl-back" onClick={() => go('')}><ArrowLeft aria-hidden="true" /> Fretboard</button>
        <p className="fl-progress" aria-hidden="true">{steps.map((st, i) => <span key={st.id} className={i < step ? 'done' : i === step ? 'now' : ''} />)}</p>
      </div>
      <h1 ref={heading} tabIndex={-1} className="fl-title">{cap(name)} string <span className="fl-step">{cur.id === 'check' ? `Check ${check.i + 1} of ${check.targets.length}` : `Step ${step + 1} of ${steps.length}`}</span></h1>
      <p className={`fl-text ${cur.id === 'check' && check.picked !== null ? (pcAt(s, check.picked) === target ? 'good' : 'bad') : ''}`} key={`${step}-${check.i}-${check.picked}`}>{text}</p>
      <LearnNeck ref={neck} {...scene} onTap={tapCheck} ariaLabel={`Fretboard, frets 0 to 12, ${name} string highlighted`} />
      <p className="visually-hidden" role="status" aria-live="polite">{say}</p>
      <div className="fl-controls">
        <button className="btn" onClick={back} disabled={step === 0} aria-label="Previous step"><ArrowLeft aria-hidden="true" /> Back</button>
        {cur.id !== 'check' && <button className="btn ghost" onClick={() => run(true)} aria-label="Replay this step"><RotateCcw aria-hidden="true" /> Replay</button>}
        {(cur.id !== 'check' || check.picked !== null) && (
          <button className="btn primary fl-next" onClick={next}>{lastCheck ? 'Finish' : 'Next'} <ArrowRight aria-hidden="true" /></button>
        )}
      </div>
    </div>
  );
}

// End of a string: its landmark notes fly from the neck into one row.
function LessonDone({ s, go, n, heading, progress }) {
  const row = useRef([]);
  const neck = useRef(null);
  const nxt = nextString(progress);
  const frets = LANDMARKS;
  useLayoutEffect(() => {
    if (reducedMotion()) return;
    frets.forEach((f, i) => {
      const from = neck.current?.dotRect(`${s}-${f}`); const el = row.current[i];
      if (!from || !el) return;
      const to = el.getBoundingClientRect();
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      animate(el, [{ transform: `translate(${dx}px, ${dy}px) scale(${from.width / to.width})`, opacity: 0.6 }, { transform: 'none', opacity: 1 }],
        { duration: 620, delay: i * 70, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'backwards' });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="fl-lesson fl-done">
      <div className="fl-top"><button className="btn ghost fl-back" onClick={() => go('')}><ArrowLeft aria-hidden="true" /> Fretboard</button></div>
      <h1 ref={heading} tabIndex={-1} className="fl-title"><Check aria-hidden="true" className="fl-done-icon" /> {cap(STRING_NAMES[s])} string learned</h1>
      <ol className="fl-row" aria-label={`Landmarks on the ${STRING_NAMES[s]} string`}>
        {frets.map((f, i) => <li key={f} ref={(el) => { row.current[i] = el; }}><b>{n(noteAt(s, f))}</b><small>{f === 0 ? 'open' : `fret ${f}`}</small></li>)}
      </ol>
      <div className="fl-done-neck" aria-hidden="true">
        <LearnNeck ref={neck} focus={[s]} dots={Object.fromEntries(frets.map((f) => [`${s}-${f}`, { label: n(noteAt(s, f)), tone: 'landmark' }]))} />
      </div>
      <div className="fl-controls">
        <button className="btn primary fl-next" onClick={() => go(`practice/${s}`)}><Dumbbell aria-hidden="true" /> Practise the {STRING_NAMES[s]} string</button>
        {nxt !== null && nxt !== s && <button className="btn" onClick={() => go(`learn/${nxt}`)}>Learn the {STRING_NAMES[nxt]} string</button>}
      </div>
    </div>
  );
}

// ─── practice one string: 10 taps, landmarks first ──────────────────────
export function FretPractice({ s, go }) {
  useFocusMode();
  const n = useNames();
  const [round, setRound] = useState(() => ({ targets: practiceTargets(s), i: 0, picked: null, right: 0, over: false }));
  const [p, setP] = useState(loadFretProgress);
  const [say, setSay] = useState('');
  const neck = useRef(null);
  const heading = useHeadingFocus(round.over ? 'over' : 'practice');
  const name = STRING_NAMES[s];
  const target = round.targets[round.i];
  useEffect(() => () => stopAll(), []);
  useEffect(() => {
    if (!round.over) neck.current?.sheen(s);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round.i]);

  const tap = (f) => {
    if (round.picked !== null) return;
    const ok = pcAt(s, f) === target;
    recordResult('fretboard-find', ok);
    setRound((r) => ({ ...r, picked: f, right: r.right + (ok ? 1 : 0) }));
    play(s, f);
    if (ok) { neck.current?.ring(s, f); vibrate(); setSay(`Correct. That’s ${n(PC_NAMES[target])}.`); }
    else { neck.current?.shake(); setSay(`Not quite. Fret ${f} is ${n(noteAt(s, f))}. ${n(PC_NAMES[target])} is at fret ${fretsOf(s, target).join(' and ')}.`); }
  };
  const next = () => {
    if (round.picked === null) return;
    if (round.i < round.targets.length - 1) { setRound((r) => ({ ...r, i: r.i + 1, picked: null })); setSay(''); return; }
    const updated = recordRound(loadFretProgress(), s, round.right);
    saveFretProgress(updated); setP(updated);
    setRound((r) => ({ ...r, over: true }));
  };
  const again = () => setRound({ targets: practiceTargets(s), i: 0, picked: null, right: 0, over: false });
  useHotkeys({ ArrowRight: next, PageDown: next, Enter: next }, !round.over && round.picked !== null);

  if (round.over) {
    const passed = round.right >= PASS_MARK;
    const nxt = nextString(p);
    return (
      <div className="fl-lesson fl-done">
        <div className="fl-top"><button className="btn ghost fl-back" onClick={() => go('')}><ArrowLeft aria-hidden="true" /> Fretboard</button></div>
        <h1 ref={heading} tabIndex={-1} className="fl-title">{passed ? <><Check aria-hidden="true" className="fl-done-icon" /> {cap(name)} string practised</> : `${cap(name)} string: keep going`}</h1>
        <p className="fl-score"><b>{round.right}</b> of {round.targets.length} right{passed ? '.' : `. Reach ${PASS_MARK} to mark it practised.`}</p>
        <div className="fl-controls">
          {passed && nxt !== null ? <>
            <button className="btn primary fl-next" onClick={() => go(`learn/${nxt}`)}>Learn the {STRING_NAMES[nxt]} string <ArrowRight aria-hidden="true" /></button>
            <button className="btn" onClick={again}><RotateCcw aria-hidden="true" /> Practise again</button>
          </> : passed ? <>
            <button className="btn primary fl-next" onClick={() => go('train')}>Mix all strings in Train <ArrowRight aria-hidden="true" /></button>
            <button className="btn" onClick={again}><RotateCcw aria-hidden="true" /> Practise again</button>
          </> : <>
            <button className="btn primary fl-next" onClick={again}><RotateCcw aria-hidden="true" /> Practise again</button>
            <button className="btn" onClick={() => go(`learn/${s}`)}>Review the lesson</button>
          </>}
        </div>
      </div>
    );
  }

  const ok = round.picked !== null && pcAt(s, round.picked) === target;
  const dots = {};
  if (round.picked !== null) {
    if (!ok) {
      dots[`${s}-${round.picked}`] = { label: n(noteAt(s, round.picked)), tone: 'wrong' };
      fretsOf(s, target).forEach((f, i) => { dots[`${s}-${f}`] = { label: n(PC_NAMES[target]), tone: 'reveal', order: 1 + i }; });
    } else dots[`${s}-${round.picked}`] = { label: n(PC_NAMES[target]), tone: 'correct' };
  }
  return (
    <div className="fl-lesson">
      <div className="fl-top">
        <button className="btn ghost fl-back" onClick={() => go('')}><ArrowLeft aria-hidden="true" /> Fretboard</button>
        <p className="fl-progress" aria-hidden="true">{round.targets.map((_, i) => <span key={i} className={i < round.i ? 'done' : i === round.i ? 'now' : ''} />)}</p>
      </div>
      <h1 ref={heading} tabIndex={-1} className="fl-title">Practise: {name} string <span className="fl-step">{round.i + 1} of {round.targets.length}</span></h1>
      <p className={`fl-text ${round.picked === null ? '' : ok ? 'good' : 'bad'}`} key={`${round.i}-${round.picked}`}>
        {round.picked === null ? `Tap ${n(PC_NAMES[target])}.` : ok ? `That’s ${n(PC_NAMES[target])}.` : `That’s ${n(noteAt(s, round.picked))}. ${n(PC_NAMES[target])} is highlighted.`}
      </p>
      <LearnNeck ref={neck} focus={[s]} dots={dots} tap={round.picked === null ? s : null} onTap={tap} ariaLabel={`Fretboard, ${name} string. Tap a fret.`} />
      <p className="visually-hidden" role="status" aria-live="polite">{say}</p>
      <div className="fl-controls">
        {round.picked !== null && <button className="btn primary fl-next" onClick={next} autoFocus>{round.i < round.targets.length - 1 ? 'Next' : 'See result'} <ArrowRight aria-hidden="true" /></button>}
      </div>
    </div>
  );
}
