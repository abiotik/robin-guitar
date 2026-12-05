import React, { useMemo, useState } from 'react';
import { Save, X, Trash2, Copy } from 'lucide-react';
import { parseChart, guessKey, MAX_CHART_TEXT } from '../charts.js';
import { DRILL_ROOTS, dchord, dn } from '../theory.js';

const EXAMPLE = '| Dm7 G7 | Cmaj7 | % | A7 |\n| Dm7 | G7 | C6 / A7 / | Dm7 G7 |';

// Edit a chord chart as text with a live preview and clear error messages.
export default function ChartEditor({ chart, onSave, onCancel, onDelete, solfege }) {
  const [name, setName] = useState(chart.name);
  const [text, setText] = useState(chart.text);
  const [key, setKey] = useState(chart.key);
  const [keyTouched, setKeyTouched] = useState(!!chart.text);
  const [tempo, setTempo] = useState(String(chart.tempo));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const parsed = useMemo(() => parseChart(text), [text]);
  const guessed = guessKey(parsed.bars);
  const effectiveKey = !keyTouched && guessed ? guessed : key;
  const tempoN = Number(tempo);
  const tempoOk = Number.isFinite(tempoN) && tempoN >= 40 && tempoN <= 300;
  const canSave = name.trim() && !parsed.errors.length && parsed.bars.length && tempoOk;

  const save = () => {
    if (!canSave) return;
    onSave({ ...chart, name: name.trim().slice(0, 80), text, key: effectiveKey, tempo: Math.round(tempoN) });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`${name}\n${text}`); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };

  return (
    <section className="card chart-editor" aria-label="Chart editor">
      <div className="row spread">
        <h2 className="h-inline">{chart.isNew ? 'New chart' : 'Edit chart'}</h2>
        <button className="icon-btn" aria-label="Close editor" data-tip="Close editor" onClick={onCancel}><X aria-hidden="true" /></button>
      </div>
      <div className="editor-fields">
        <label className="field"><span>Name</span>
          <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="My tune" />
        </label>
        <label className="field"><span>Written in</span>
          <select value={effectiveKey} onChange={(e) => { setKey(e.target.value); setKeyTouched(true); }}>
            {DRILL_ROOTS.map((r) => <option key={r} value={r}>{dn(r, solfege)}</option>)}
          </select>
        </label>
        <label className="field"><span>Tempo</span>
          <input type="number" min="40" max="300" value={tempo} onChange={(e) => setTempo(e.target.value)} aria-invalid={!tempoOk} />
        </label>
      </div>
      <label className="field"><span>Chords</span>
        <textarea className="chart-text" value={text} rows={6} maxLength={MAX_CHART_TEXT} spellCheck={false}
          onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} aria-describedby="chart-help chart-errors" />
      </label>
      <details id="chart-help" className="chart-help">
        <summary>How to write a chart</summary>
        <ul>
          <li>Put each bar between pipes: <code>| Dm7 G7 | Cmaj7 |</code>. A new line also starts a new bar.</li>
          <li>Use 1, 2 or 4 chords per bar. <code>/</code> repeats the previous chord for one beat: <code>| C / / G7 |</code>.</li>
          <li><code>%</code> repeats the previous bar.</li>
          <li>Chords: C, Cm, Cdim, Caug, Csus2, Csus4, Cmaj7 (CΔ), C7, Cm7 (C-7), Cm7b5 (Cø), Cdim7 (Co7), CmMaj7, C6, Cm6, C9, Cmaj9, Cm9, C11, Cm11, C13. Other alterations (C7b9, C7alt) play as the nearest chord.</li>
        </ul>
      </details>
      <div id="chart-errors" aria-live="polite">
        {parsed.errors.length > 0 && <ul className="chart-errors">{parsed.errors.slice(0, 6).map((e, i) => <li key={i}>{e.message}</li>)}</ul>}
        {!parsed.errors.length && parsed.notes.length > 0 && <ul className="chart-notes">{parsed.notes.slice(0, 6).map((n, i) => <li key={i}>{n}</li>)}</ul>}
      </div>
      {parsed.bars.length > 0 && (
        <div className="chart-grid preview" aria-label="Preview">
          {parsed.bars.map((bar, i) => (
            <div className="bar-cell" key={i}><span className="bar-num">{i + 1}</span>
              <div className="chords">{bar.map((c, j) => <span key={j}>{dchord(c.root, c.sym, solfege)}</span>)}</div>
            </div>
          ))}
        </div>
      )}
      <div className="row">
        <button className="btn primary" disabled={!canSave} onClick={save}><Save /> Save chart</button>
        <button className="btn" onClick={onCancel}>Cancel</button>
        <button className="btn ghost" onClick={copy}><Copy /> {copied ? 'Copied' : 'Copy as text'}</button>
        {!chart.isNew && (confirmDelete
          ? <><span className="muted small-text">Delete “{chart.name}”?</span><button className="btn danger" onClick={() => onDelete(chart.id)}><Trash2 /> Delete</button><button className="btn" onClick={() => setConfirmDelete(false)}>Keep</button></>
          : <button className="btn ghost danger-text" onClick={() => setConfirmDelete(true)}><Trash2 /> Delete chart</button>)}
      </div>
      {!name.trim() && <p className="muted small-text">Give the chart a name to save it.</p>}
    </section>
  );
}
