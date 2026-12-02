import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useSettings, LOOKS } from '../settings.js';
import { getToday, setGoalMin } from '../practice.js';

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

function Seg({ value, options, onChange, label, className = '' }) {
  return (
    <div className={`seg ${className}`.trim()} role="radiogroup" aria-label={label}>
      {options.map(([v, text]) => (
        <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

export default function SettingsDialog({ open, onClose, onChooseCourse }) {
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
          <h2 id="settings-title">Settings</h2>
          <button className="icon-btn" aria-label="Close" onClick={onClose}><X /></button>
        </div>

        <div className="setting">
          <div><b>Look</b><small>Classic is the original design. The others are new visual worlds to compare.</small></div>
          <Seg label="Look" className="look-seg" value={LOOKS.includes(settings.look) ? settings.look : 'classic'} onChange={(v) => update({ look: v })}
            options={[['classic', 'Classic'], ['lead', 'Lead sheet'], ['strings', 'Six strings'], ['rosewood', 'Rosewood']]} />
        </div>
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

        <div className="setting">
          <div><b>Starting point</b><small>Explore courses or retake the level check. You can return to your current lesson.</small></div>
          <button className="btn" onClick={onChooseCourse}>Choose where to start</button>
        </div>

        <details className="shortcuts">
          <summary>Keyboard shortcuts</summary>
          <dl>
            <dt><kbd>1</kbd>–<kbd>9</kbd></dt><dd>Choose an answer</dd>
            <dt><kbd>Enter</kbd> / <kbd>Space</kbd> / <kbd>Page Down</kbd></dt><dd>Next question</dd>
            <dt><kbd>R</kbd></dt><dd>Replay the sound</dd>
            <dt><kbd>Space</kbd> / <kbd>Page Down</kbd></dt><dd>Start / stop the metronome or play-along (works with page-turner foot pedals)</dd>
            <dt><kbd>T</kbd></dt><dd>Tap tempo (metronome)</dd>
          </dl>
        </details>

        <div className="dialog-foot">
          <span className="muted small-text">Made by Tigran Tsaturyan · Free for everyone · Version {VERSION}</span>
          <button className="btn primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </dialog>
  );
}
