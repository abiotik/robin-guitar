import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ClipboardCheck, ListChecks, Sprout } from 'lucide-react';
import Logo from './Logo.jsx';
import { COURSES } from '../theoryCourses.js';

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
export default function Welcome({ onChoose }) {
  const [step, setStep] = useState('choose');
  const [known, setKnown] = useState([]);
  const heading = useRef(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); window.scrollTo?.(0, 0); }, [step]);

  const start = TOPICS.findIndex((_, i) => !known.includes(i));
  const startTitle = start < 0 ? TOPICS[TOPICS.length - 1].title : TOPICS[start].title;
  const toggle = (i) => setKnown((k) => (k.includes(i) ? k.filter((x) => x !== i) : [...k, i]));

  return <div className="welcome">
    <div className="welcome-inner">
      <p className="welcome-brand"><Logo size={32} /> Robin Guitar</p>
      {step === 'choose' ? <>
        <h1 ref={heading} tabIndex={-1}>Where should we start?</h1>
        <p className="sub">Robin teaches the music theory behind what you play: note names, intervals, scales, chords and harmony, in short daily lessons. Choose how to find your first course. You can change it later.</p>
        <div className="welcome-choices">
          <button className="welcome-choice primary" onClick={() => onChoose({ path: 'check' })}>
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
  </div>;
}
