import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ClipboardCheck, ListChecks, Play, Sprout } from 'lucide-react';
import Logo from './Logo.jsx';
import ConfirmDialog from './ConfirmDialog.jsx';
import { loadProfile } from '../learner.js';
import FretDiagram from './FretDiagram.jsx';
import { COURSES } from '../theoryCourses.js';
import { playChord, stopAll } from '../audio.js';

// The first minute: one real, tiny win before any choices. E minor uses two
// fingers; its dots show degrees, and one question makes the learner read them.
const EM = { frets: [0, 2, 2, 0, 0, 0], degs: ['1', '5', '1', 'b3', '5', '1'], midis: [40, 47, 52, 55, 59, 64] };
const EM_DOTS = EM.frets.map((fret, string) => ({ string, fret, spec: EM.degs[string], isRoot: EM.degs[string] === '1', label: EM.degs[string].replace('b', '♭') }));
const ROOT_COUNT = EM.degs.filter((d) => d === '1').length;

// Topics for "Choose what I know": the theory courses, in learning order.
export const TOPICS = [
  { title: COURSES[0].title, know: 'you know which letter comes after G, and what ♯ and ♭ do.' },
  { title: COURSES[1].title, know: 'you can tell that C to E is a third and build a major scale.' },
  { title: COURSES[2].title, know: 'you can spell C major as C, E, G and turn it into C minor.' },
  { title: COURSES[3].title, know: 'you can read Cmaj7, C7 and Dm7 and follow a ii–V–I.' },
  { title: COURSES[4].title, know: 'you can find the guide tones of G7 and say what the 9 in C9 adds.' },
];

// First launch: one full screen, no app navigation. onChoose receives
// { path: 'check' } or { path: 'topics', known: [topic indices] }.
export default function Welcome({ onChoose, onCancel }) {
  const [step, setStep] = useState(onCancel ? 'choose' : 'try');
  const [confirmCheck, setConfirmCheck] = useState(false);
  const check = () => {
    const { session } = loadProfile();
    if (session && session.stage !== 'done') setConfirmCheck(true);
    else onChoose({ path: 'check' });
  };
  const [picked, setPicked] = useState(null);
  useEffect(() => () => stopAll(), []);
  const [known, setKnown] = useState([]);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0); }, [step]);

  const start = TOPICS.findIndex((_, i) => !known.includes(i));
  const startTitle = start < 0 ? TOPICS[TOPICS.length - 1].title : TOPICS[start].title;
  const toggle = (i) => setKnown((k) => (k.includes(i) ? k.filter((x) => x !== i) : [...k, i]));

  return <main className="welcome">
    <div className={`welcome-inner welcome-${step}-step`}>
      <p className="welcome-brand"><Logo size={32} /> Robin Guitar</p>
      {step === 'try' ? <>
        <h1 ref={heading} tabIndex={-1}>Try one chord first</h1>
        <p className="sub">E minor uses two fingers, one on the A string and one on the D string. Look for the dots marked 1. They show the root, the note that gives the chord its name.</p>
        <div className="welcome-try">
          <FretDiagram dots={EM_DOTS} from={0} to={4} fretWidth={64} reveal="em"
            label="E minor: low E open (1), A string fret 2 (5), D string fret 2 (1), G open (♭3), B open (5), high E open (1)." />
          <button className="btn" onClick={() => playChord(EM.midis, 2.4)}><Play aria-hidden="true" /> Hear it</button>
        </div>
        <fieldset className="welcome-question">
          <legend>How many times does the root, E, appear in this chord?</legend>
          <div className="welcome-answers">
            {[1, 2, 3].map((n) => <button key={n} className={`btn${picked === n ? (n === ROOT_COUNT ? ' right' : ' wrong') : ''}`}
              aria-pressed={picked === n} disabled={picked === ROOT_COUNT} onClick={() => setPicked(n)}>{n}</button>)}
          </div>
        </fieldset>
        <p className="welcome-feedback" role="status">
          {picked === ROOT_COUNT ? <><Check aria-hidden="true" /> Yes, three. You found E on both E strings and on the D string.</>
            : picked ? 'Not quite. Count the dots marked 1.' : ''}
        </p>
        <div className="welcome-nav">
          {picked === ROOT_COUNT
            ? <button key="next" className="btn primary" onClick={() => setStep('choose')}>Find my first lesson <ArrowRight aria-hidden="true" /></button>
            : <button key="skip" className="btn ghost" onClick={() => setStep('choose')}>Skip to the starting choices</button>}
        </div>
      </> : step === 'choose' ? <>
        <h1 ref={heading} tabIndex={-1}>Where should we start?</h1>
        <p className="sub">Choose a starting point for your daily lessons. You can change it later in Settings.</p>
        <div className="welcome-choices">
          <button className="welcome-choice primary" onClick={check}>
            <ClipboardCheck aria-hidden="true" />
            <span><b>Find my starting point</b><small>Up to 10 short questions across five topics, about 3 minutes. “I’m not sure yet” is always an option.</small></span>
            <ArrowRight aria-hidden="true" />
          </button>
          <button className="welcome-choice" onClick={() => setStep('topics')}>
            <ListChecks aria-hidden="true" />
            <span><b>Choose what I know</b><small>Tick the topics you’ve already learned.</small></span>
            <ArrowRight aria-hidden="true" />
          </button>
          <button className="welcome-choice" onClick={() => onChoose({ path: 'topics', known: [] })}>
            <Sprout aria-hidden="true" />
            <span><b>I’m new to music theory</b><small>Start from the first course: note names and how pitch works.</small></span>
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
        {onCancel && <button className="btn ghost welcome-cancel" onClick={onCancel}>Keep my starting point</button>}
        {confirmCheck && <ConfirmDialog title="End your current lesson?" confirmLabel="End lesson and start check"
          onCancel={() => setConfirmCheck(false)} onConfirm={() => onChoose({ path: 'check' })}>
          <p>Starting the check ends your unfinished lesson. Your finished lessons and scores stay.</p>
        </ConfirmDialog>}
      </> : <>
        <h1 ref={heading} tabIndex={-1}>What do you already know?</h1>
        <p className="sub">Tick each topic you’re comfortable with. You’ll start at the first one you leave unticked.</p>
        <fieldset className="welcome-topics">
          <legend className="visually-hidden">Topics you know</legend>
          {TOPICS.map((t, i) => <label key={t.title} className={known.includes(i) ? 'on' : ''}>
            <input type="checkbox" checked={known.includes(i)} onChange={() => toggle(i)} />
            <span><b>{t.title}</b><small>You know this if {t.know}</small></span>
          </label>)}
        </fieldset>
        <div className="welcome-nav">
          <button className="btn ghost" onClick={() => setStep('choose')}><ArrowLeft aria-hidden="true" /> Back</button>
          <button className="btn primary" onClick={() => onChoose({ path: 'topics', known })}>Start with {startTitle} <ArrowRight aria-hidden="true" /></button>
        </div>
      </>}
    </div>
  </main>;
}
