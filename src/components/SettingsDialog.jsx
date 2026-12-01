import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useSettings } from '../settings.js';
import { getToday, setGoalMin } from '../practice.js';
import Logo from './Logo.jsx';

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

function Seg({ value, options, onChange, label }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export default function SettingsDialog({ open, onClose, welcome }) {
  const { settings, update } = useSettings();
  const ref = useRef(null);
  const [goal, setGoal] = useState(() => String(getToday().goalMin));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { setGoal(String(getToday().goalMin)); d.showModal?.(); }
    if (!open && d.open) d.close();
  }, [open]);

  const commitGoal = () => {
    const n = Number(goal);
    if (Number.isFinite(n) && n >= 1) setGoal(String(setGoalMin(n)));
    else setGoal(String(getToday().goalMin));
  };

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} onCancel={onClose} aria-labelledby="settings-title"
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2 id="settings-title">{welcome ? <><Logo size={26} /> Welcome to Robin Guitar</> : 'Settings'}</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><X /></button>
        </div>

        {welcome && (
          <div className="welcome">
            <p>Your guitar journey, one small step at a time. Learn at your pace and play music you enjoy.</p>
            <ol>
              <li><b>Today</b> gives you a short daily session: review, one new step, then playing.</li>
              <li><b>Journey</b> is the full path from triads to 13th chords, scales and intervals.</li>
              <li><b>Play-along, Metronome and Tuner</b> are always one tap away.</li>
            </ol>
            <p className="muted small-text">Your progress stays on this device. Nothing is uploaded. Export a backup from Progress at any time.</p>
          </div>
        )}

        <div className="setting">
          <div><b>Theme</b><small>Follow the system, or choose one.</small></div>
          <Seg label="Theme" value={settings.theme} onChange={(v) => update({ theme: v })} options={[['system', 'System'], ['dark', 'Dark'], ['light', 'Light']]} />
        </div>
        <div className="setting">
          <div><b>Note names</b><small>Letters (C D E) or fixed-do solfège (Do Ré Mi).</small></div>
          <Seg label="Note names" value={settings.solfege} onChange={(v) => update({ solfege: v })} options={[[false, 'C D E'], [true, 'Do Ré Mi']]} />
        </div>
        <div className="setting">
          <div><b>Fretboard orientation</b><small>Mirror every neck diagram for left-handed players.</small></div>
          <Seg label="Fretboard orientation" value={settings.leftHanded} onChange={(v) => update({ leftHanded: v })} options={[[false, 'Right-handed'], [true, 'Left-handed']]} />
        </div>
        <div className="setting">
          <div><b>Daily goal</b><small>Minutes of practice that count toward your streak.</small></div>
          <label className="row tight">
            <input type="number" min="1" max="240" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={commitGoal}
              onKeyDown={(e) => { if (e.key === 'Enter') commitGoal(); }} aria-label="Daily goal in minutes" /> min
          </label>
        </div>

        <details className="shortcuts" open={!welcome}>
          <summary>Keyboard shortcuts</summary>
          <dl>
            <dt><kbd>1</kbd>–<kbd>9</kbd></dt><dd>Choose an answer</dd>
            <dt><kbd>Enter</kbd> / <kbd>Space</kbd></dt><dd>Next question</dd>
            <dt><kbd>R</kbd></dt><dd>Replay the sound</dd>
            <dt><kbd>Space</kbd></dt><dd>Start / stop the metronome or play-along</dd>
            <dt><kbd>T</kbd></dt><dd>Tap tempo (metronome)</dd>
          </dl>
        </details>

        <div className="dialog-foot">
          <span className="muted small-text">Made by Tigran Tsaturyan · Free for everyone · Version {VERSION}</span>
          <button className="btn primary" onClick={onClose}>{welcome ? 'Start practising' : 'Done'}</button>
        </div>
      </div>
    </dialog>
  );
}
