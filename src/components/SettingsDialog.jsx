import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useSettings } from '../settings.js';
import { DEFAULT_REMINDER, applyReminder, reminderSupported } from '../reminder.js';
import { playCue } from '../audio.js';
import { Capacitor } from '@capacitor/core';

// The phone app has no metronome, so its shortcuts are not listed there.
const METRONOME = !Capacitor.isNativePlatform();

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';

function Seg({ value, options, onChange, label }) {
  const selected = Math.max(0, options.findIndex(([v]) => v === value));
  const move = (event, i) => {
    const n = options.length;
    const keys = { ArrowLeft: (i + n - 1) % n, ArrowUp: (i + n - 1) % n,
      ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, Home: 0, End: n - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    const next = keys[event.key];
    event.currentTarget.parentElement.children[next].focus();
    if (next !== selected) onChange(options[next][0]);
  };
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, text], i) => (
        <button key={String(v)} role="radio" tabIndex={i === selected ? 0 : -1} onKeyDown={e => move(e, i)} aria-checked={value === v} className={value === v ? 'active' : ''} onClick={() => onChange(v)}>{text}</button>
      ))}
    </div>
  );
}

// Daily reminder (Android only): off by default; the notification permission
// is asked for only when it is turned on.
export function ReminderSetting() {
  const { settings, update } = useSettings();
  const r = { ...DEFAULT_REMINDER, ...settings.reminder };
  const [msg, setMsg] = useState('');
  const apply = async (next) => {
    setMsg('');
    const res = await applyReminder(next);
    if (next.on && !res.ok) { update({ reminder: { ...next, on: false } }); setMsg('Notifications are off for Robin Guitar. Allow them in Android settings, then turn the reminder on again.'); return; }
    update({ reminder: next });
  };
  return <div className="setting">
    <div><b>Daily reminder</b><small>One notification at this time, only on days you haven’t practised yet.</small></div>
    <div className="row tight reminder-controls">
      <Seg label="Daily reminder" value={r.on} onChange={(on) => apply({ ...r, on })} options={[[false, 'Off'], [true, 'On']]} />
      {r.on && <label className="row tight">Time <input type="time" value={r.time} required onChange={(e) => e.target.value && apply({ ...r, time: e.target.value })} /></label>}
    </div>
    {msg && <p role="status" className="small-text">{msg}</p>}
  </div>;
}

export default function SettingsDialog({ open, onClose, onStart }) {
  const { settings, update } = useSettings();
  const ref = useRef(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) { d.showModal?.(); d.scrollTop = 0; }
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} className="dialog settings-dialog" onClose={onClose} onCancel={onClose} aria-labelledby="settings-title"
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2 id="settings-title">Settings</h2>
          <button className="icon-btn" aria-label="Close settings" data-tip="Close settings" onClick={onClose}><X aria-hidden="true" /></button>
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
          <div><b>Sound on right answers</b><small>A soft tone when you get one right, and a short rising phrase when you finish a lesson.</small></div>
          <Seg label="Sound on right answers" value={settings.answerSound === true}
            onChange={(v) => { update({ answerSound: v }); if (v) playCue('correct').catch(() => {}); }} options={[[false, 'Off'], [true, 'On']]} />
        </div>
        {reminderSupported() && <ReminderSetting />}
        <div className="setting">
          <div><b>Starting point</b><small>Take the level check again or pick what you know. Finished lessons and scores stay.</small></div>
          <button className="btn" onClick={onStart}>Choose where to start</button>
        </div>

        <div className="setting">
          <div><b>One-press shortcuts</b><small>Number keys answer, R replays{METRONOME ? ', T taps the tempo' : ''}. Turn them off if you use speech input or press keys by accident. Space, Enter and Page Down still work.</small></div>
          <Seg label="One-press shortcuts" value={settings.singleKeys !== false} onChange={(v) => update({ singleKeys: v })} options={[[true, 'On'], [false, 'Off']]} />
        </div>
        <details className="shortcuts">
          <summary>Keyboard shortcuts</summary>
          <dl>
            <dt><kbd>1</kbd>–<kbd>9</kbd></dt><dd>Choose an answer</dd>
            <dt><kbd>Enter</kbd> / <kbd>Space</kbd> / <kbd>Page Down</kbd></dt><dd>Next question</dd>
            <dt><kbd>R</kbd></dt><dd>Replay the sound</dd>
            {METRONOME && <>
              <dt><kbd>Space</kbd> / <kbd>Page Down</kbd></dt><dd>Start / stop the metronome (works with page-turner foot pedals)</dd>
              <dt><kbd>T</kbd></dt><dd>Tap tempo (metronome)</dd>
            </>}
          </dl>
        </details>

        <div className="setting">
          <div><b>About Robin Guitar</b><small>Who makes it, and how your progress stays on this device.</small></div>
          <a className="btn" href="./about.html">Open</a>
        </div>

        <div className="dialog-foot">
          <span className="muted small-text">Made by Tigran Tsaturyan. Free for everyone. Version {VERSION}.</span>
          <button className="btn primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </dialog>
  );
}
