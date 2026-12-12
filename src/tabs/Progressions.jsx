import React, { useState, useContext, useEffect, useMemo, useRef } from 'react';
import { Play, Square, Repeat, Guitar, Piano, Drum, AudioWaveform, Plus, Minus, Pencil, CopyPlus, Compass, SlidersHorizontal } from 'lucide-react';
import { SolfegeContext } from '../App.jsx';
import { ROOTS, jazzBlues, birdBlues, minorBlues, STANDARDS, dchord, dn, rnLabel, transposeBars } from '../theory.js';
import { playProgression, stopAll, setBpm } from '../audio.js';
import { guideAt } from '../guide.js';
import { PHONE_QUERY, focusedByPointer, useDataVersion, useHotkeys, usePhone, useTransportRunning } from '../hooks.js';
import { loadCharts, parseChart, saveChart, deleteChart, newChartId, chartText } from '../charts.js';
import ChartEditor from '../components/ChartEditor.jsx';
import ScaleGuide from '../components/ScaleGuide.jsx';
import Sheet from '../components/Sheet.jsx';
import { PIECES, peekQueuedPiece, clearQueuedPiece } from '../pieces.js';

const FORMS = [
  { id: 'blues', name: 'Jazz Blues', gen: jazzBlues, blurb: 'The 12-bar with ii–Vs and the ♯IV°7 passing chord.' },
  { id: 'bird', name: 'Bird Blues', gen: birdBlues, blurb: "Parker's “Blues for Alice” changes: a 12-bar rebuilt from descending ii–Vs." },
  { id: 'minor', name: 'Minor Blues', gen: minorBlues, blurb: 'i7–iv7 with the ♭VI7–V7 cadence in bars 9–10.' },
];
const BUILT_IN = [
  ...FORMS.map((f) => ({ ...f, id: `form:${f.id}`, kind: 'form', defaultKey: 'F', tempo: 120 })),
  ...STANDARDS.map((s) => ({ ...s, id: `std:${s.name}`, kind: 'standard', defaultKey: s.root, blurb: `Original key: ${s.key}.` })),
  ...PIECES.map((p) => ({ ...p, id: `piece:${p.id}`, kind: 'piece', defaultKey: p.root, blurb: p.why })),
];
const PREF_KEY = 'gl-prog-v1';
const readPrefs = () => { try { return JSON.parse(localStorage.getItem(PREF_KEY)) || {}; } catch { return {}; } };
// A piece opened from a finished course starts in its own key and tempo, with the guide on.
function startPrefs() {
  const piece = BUILT_IN.find((x) => x.id === peekQueuedPiece());
  return piece ? { ...readPrefs(), songId: piece.id, key: piece.defaultKey, tempo: piece.tempo, guide: true } : readPrefs();
}
// Keys offered in the key menu: the 13 common keys, plus a chart's own key if it is unusual.
const keyList = (extra) => (extra && !ROOTS.includes(extra) ? [...ROOTS, extra] : ROOTS);

export default function ProgressionsTab() {
  const solfege = useContext(SolfegeContext);
  const dataVersion = useDataVersion();
  const charts = useMemo(() => loadCharts(), [dataVersion]); // eslint-disable-line react-hooks/exhaustive-deps
  const prefs = useRef(null);
  if (!prefs.current) prefs.current = startPrefs();

  const songs = useMemo(() => [
    ...BUILT_IN,
    ...charts.map((c) => ({ id: `user:${c.id}`, kind: 'user', chart: c, name: c.name, defaultKey: c.key, tempo: c.tempo, blurb: 'Your chart.' })),
  ], [charts]);
  const [songId, setSongId] = useState(() => (typeof prefs.current.songId === 'string' ? prefs.current.songId : BUILT_IN[0].id));
  const song = songs.find((s) => s.id === songId) || songs[0];
  const [key, setKey] = useState(() => prefs.current.key || song.defaultKey);
  const [tempo, setTempo] = useState(() => prefs.current.tempo || song.tempo);
  const [loop, setLoop] = useState(prefs.current.loop ?? true);
  const [countIn, setCountIn] = useState(prefs.current.countIn ?? true);
  const [comp, setComp] = useState(prefs.current.comp || 'guitar');
  const [drums, setDrums] = useState(prefs.current.drums ?? true);
  const [bassOn, setBassOn] = useState(prefs.current.bass ?? true);
  const [guideOn, setGuideOn] = useState(prefs.current.guide ?? true);
  const [now, setNow] = useState(null); // { bar, chord } while playing
  const [sel, setSel] = useState({ bar: 0, chord: 0 }); // chosen bar while stopped
  const [count, setCount] = useState(null);
  const [chorus, setChorus] = useState(0);
  const [editing, setEditing] = useState(null); // chart being edited
  const [optionsOpen, setOptionsOpen] = useState(false); // phones: tune, key and band sheet
  // The compact phone layout, also on a phone held sideways (short screens).
  const phone = usePhone(`${PHONE_QUERY}, (max-height: 500px)`);
  const playing = useTransportRunning();
  const mounted = useRef(true);
  const lastBar = useRef(-1);

  useEffect(() => () => { mounted.current = false; stopAll(); }, []);
  useEffect(() => { clearQueuedPiece(); }, []);
  useEffect(() => {
    try { localStorage.setItem(PREF_KEY, JSON.stringify({ songId, key, tempo, loop, countIn, comp, drums, bass: bassOn, guide: guideOn })); } catch { /* ignore */ }
  }, [songId, key, tempo, loop, countIn, comp, drums, bassOn, guideOn]);
  useEffect(() => { if (!playing) { setNow(null); setCount(null); } }, [playing]);

  const parsed = useMemo(() => (song.kind === 'user' ? parseChart(song.chart.text) : null), [song]);
  const sourceBars = song.kind === 'form' ? song.gen(key) : song.kind === 'user' ? parsed.bars : song.bars;
  const sourceKey = song.kind === 'user' ? song.chart.key : song.kind === 'form' ? key : song.root;
  const bars = useMemo(() => (song.kind === 'form' ? sourceBars : transposeBars(sourceBars, sourceKey, key)), [song, key, sourceBars, sourceKey]);
  const chartError = parsed?.errors.length ? parsed.errors[0].message : '';
  const pos = now || sel;
  const safePos = bars[pos.bar] ? pos : { bar: 0, chord: 0 };

  const stop = () => stopAll();
  const start = (patch = {}) => {
    if (!bars.length || chartError) return;
    const o = { loop, comp, drums, bass: bassOn, countIn, ...patch };
    lastBar.current = -1; setChorus(0);
    playProgression(bars, tempo, {
      loop: o.loop, comp: o.comp, drums: o.drums, bass: o.bass, countIn: o.countIn ? 1 : 0,
      onCount: (n) => { if (mounted.current) setCount(n); },
      onBar: (i) => {
        if (!mounted.current) return;
        if (i < lastBar.current) setChorus((c) => c + 1);
        lastBar.current = i; setCount(null);
      },
      onChord: (bar, chord) => { if (mounted.current) setNow({ bar, chord }); },
      onDone: () => { if (mounted.current) setNow(null); },
    }).catch(() => { if (mounted.current) setNow(null); });
  };
  const restartIfPlaying = (patch) => { if (playing) start(patch); };
  const selectSong = (id) => {
    stop();
    const s = songs.find((x) => x.id === id); if (!s) return;
    setSongId(id); setKey(s.defaultKey); setTempo(s.tempo); setSel({ bar: 0, chord: 0 });
  };
  const changeTempo = (v) => { setTempo(v); if (playing) setBpm(v); };

  const openNew = () => { stop(); setOptionsOpen(false); setEditing({ id: newChartId(), name: '', text: '', key: 'C', tempo: 120, isNew: true }); };
  const openEdit = () => { stop(); setOptionsOpen(false); setEditing({ ...song.chart }); };
  const copyToMine = () => {
    stop(); setOptionsOpen(false);
    setEditing({ id: newChartId(), name: `${song.name} (my copy)`, text: chartText(bars), key: /^[A-G][#b]?$/.test(key) ? key : 'C', tempo, isNew: true });
  };
  const onSave = (chart) => {
    const clean = { ...chart };
    delete clean.isNew;
    const saved = saveChart(clean);
    setEditing(null);
    setSongId(`user:${saved.id}`); setKey(saved.key); setTempo(saved.tempo); setSel({ bar: 0, chord: 0 });
  };
  const onDelete = (id) => { deleteChart(id); setEditing(null); selectSong(BUILT_IN[0].id); };

  useHotkeys({
    ' ': () => (playing ? stop() : start()),
    PageDown: () => (playing ? stop() : start()), // foot pedal
    ArrowUp: () => changeTempo(Math.min(300, tempo + 2)),
    ArrowDown: () => changeTempo(Math.max(40, tempo - 2)),
  }, !editing && !optionsOpen);

  const keys = keyList(song.kind === 'user' ? song.chart.key : null);
  const title = `${song.name} in ${dn(key, solfege)}`;

  const toolbar = (
    <div className="toolbar">
      <label className="row tight">Tune
        <select value={song.id} onChange={(e) => selectSong(e.target.value)}>
          <optgroup label="Blues forms">{BUILT_IN.filter((s) => s.kind === 'form').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          <optgroup label="Standards">{BUILT_IN.filter((s) => s.kind === 'standard').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          <optgroup label="Use what you learned">{BUILT_IN.filter((s) => s.kind === 'piece').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>
          {charts.length > 0 && <optgroup label="My charts">{songs.filter((s) => s.kind === 'user').map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>}
        </select>
      </label>
      <label className="row tight">Key
        <select value={key} onChange={(e) => { stop(); setKey(e.target.value); }}>
          {keys.map((r) => <option key={r} value={r}>{dn(r, solfege)}{r === song.defaultKey && song.kind !== 'form' ? ' (original)' : ''}</option>)}
        </select>
      </label>
      <div className="row tight">
        {song.kind === 'user'
          ? <button className="btn small" onClick={openEdit}><Pencil /> Edit chart</button>
          : <button className="btn small" onClick={copyToMine} title="Copy this tune to your charts and edit it"><CopyPlus /> Copy to my charts</button>}
        <button className="btn small" onClick={openNew}><Plus /> New chart</button>
      </div>
    </div>
  );
  const tempoSlider = <input type="range" min="40" max="300" value={tempo} aria-label="Tempo" onChange={(e) => changeTempo(Number(e.target.value))} />;
  const transport = (
    <div className="transport">
      {!playing
        ? <button className="btn primary big" disabled={!!chartError || !bars.length} onClick={() => start()}><Play /> Play <kbd className="kbd-hint">Space</kbd></button>
        : <button className="btn big" onClick={stop}><Square /> Stop <kbd className="kbd-hint">Space</kbd></button>}
      <div className="tempo-control">
        {/* −/+ for exact steps; phones keep only these in the pinned bar and the slider in the sheet. */}
        <button className="btn tempo-step" aria-label="5 bpm slower" onClick={() => changeTempo(Math.max(40, tempo - 5))}><Minus aria-hidden="true" /></button>
        <span><b>{tempo}</b> bpm</span>
        <button className="btn tempo-step" aria-label="5 bpm faster" onClick={() => changeTempo(Math.min(300, tempo + 5))}><Plus aria-hidden="true" /></button>
        {tempoSlider}
      </div>
    </div>
  );
  const chartHead = <>
    <div className="row chart-title">
      <span className="chart-name">{title}</span>
      <span className="chip">{bars.length} bars</span>
      {chorus > 0 && <span className="chip accent">chorus {chorus + 1}</span>}
      {count && <span className="chip amber count-in" aria-live="assertive">count-in {count}</span>}
      {phone && <button className="btn small chart-options" aria-haspopup="dialog" onClick={() => setOptionsOpen(true)}><SlidersHorizontal /> Tune, key and band</button>}
    </div>
    {phone
      ? (!playing && bars.length > 0 && <p className="muted small-text">Tap a bar to see what to play over it.</p>)
      : <p className="muted small-text">{song.blurb}{!playing && bars.length > 0 ? ' Tap or click a bar to see what to play over it. With a keyboard, press Enter again to step through a bar’s chords.' : ''}</p>}
    {song.kind === 'piece' && <p className="piece-try"><b>Try this:</b> {song.try}</p>}
    {chartError && <p className="banner warn" role="alert">This chart has an error: {chartError} Edit the chart to fix it.</p>}
  </>;
  const grid = (
    <div className="chart-grid">
      {bars.map((bar, i) => {
        const isNow = now?.bar === i;
        const isSel = !now && sel.bar === i;
        return (
          <div className={`bar-cell ${isNow ? 'now' : ''} ${isSel ? 'sel' : ''} ${bar.length > 1 ? 'split' : ''}`} key={i}
            role="button" tabIndex={0}
            // The spoken name starts with what the cell shows: its number and chords.
            aria-label={`${i + 1} ${bar.map((c) => dchord(c.root, c.sym, solfege)).join(' ')}, bar ${i + 1}${isSel && bar.length > 1 ? `, showing ${dchord(bar[sel.chord]?.root, bar[sel.chord]?.sym, solfege)}` : ''}`}
            onClick={() => setSel({ bar: i, chord: 0 })}
            onKeyDown={(e) => {
              // Enter, or Space after tabbing here, chooses the bar; pressing again steps
              // through its chords. After a tap or click, Space stays the Play/Stop shortcut.
              if (e.key !== 'Enter' && !(e.key === ' ' && !focusedByPointer(e.currentTarget))) return;
              e.preventDefault();
              setSel(isSel && bar.length > 1 ? { bar: i, chord: (sel.chord + 1) % bar.length } : { bar: i, chord: 0 });
            }}>
            <span className="bar-num">{i + 1}</span>
            <div className="chords">
              {bar.map((c, j) => (
                // unslop-anything-ignore clickable-div -- pointer shortcut; Enter on the bar steps through its chords
                <span key={j} className={(isNow && now.chord === j) || (isSel && sel.chord === j && bar.length > 1) ? 'cur' : ''}
                  onClick={(e) => { e.stopPropagation(); setSel({ bar: i, chord: j }); }}>{dchord(c.root, c.sym, solfege)}</span>
              ))}
            </div>
            {song.kind === 'form' && <div className="rn">{bar.map((c) => rnLabel(c.deg, c.sym)).join('  ')}</div>}
          </div>
        );
      })}
    </div>
  );
  // The tapped bar's guide, right under the chart (and in the phone's pinned
  // bar), so the learner does not scroll to the Scale guide card to read it.
  const selGuide = !playing && guideOn && bars.length > 0 ? guideAt(bars, safePos.bar, safePos.chord) : null;
  const guideRef = useRef(null);
  const guideLine = selGuide && (
    <p className="guide-line" aria-live="polite">
      <span><b>Bar {safePos.bar + 1} · {dchord(selGuide.chord.root, selGuide.chord.sym, solfege)}:</b> {dn(selGuide.chord.root, solfege)} {selGuide.scale}
        <span className="muted"> · next {dchord(selGuide.next.root, selGuide.next.sym, solfege)}</span></span>
      <button className="btn ghost small" onClick={() => guideRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Show on the neck</button>
    </p>
  );
  const band = <>
    <div className="row band">
      <div className="seg" aria-label="Comping instrument">
        <button className={comp === 'guitar' ? 'active' : ''} aria-pressed={comp === 'guitar'} onClick={() => { setComp('guitar'); restartIfPlaying({ comp: 'guitar' }); }}><Guitar /> Guitar</button>
        <button className={comp === 'piano' ? 'active' : ''} aria-pressed={comp === 'piano'} onClick={() => { setComp('piano'); restartIfPlaying({ comp: 'piano' }); }}><Piano /> Piano</button>
      </div>
      <button className={`btn toggle ${drums ? 'on' : ''}`} aria-pressed={drums} onClick={() => { setDrums(!drums); restartIfPlaying({ drums: !drums }); }}><Drum /> Drums</button>
      <button className={`btn toggle ${bassOn ? 'on' : ''}`} aria-pressed={bassOn} onClick={() => { setBassOn(!bassOn); restartIfPlaying({ bass: !bassOn }); }}><AudioWaveform /> Walking bass</button>
      <button className={`btn toggle ${loop ? 'on' : ''}`} aria-pressed={loop} onClick={() => { setLoop(!loop); restartIfPlaying({ loop: !loop }); }}><Repeat /> Loop</button>
      <button className={`btn toggle ${countIn ? 'on' : ''}`} aria-pressed={countIn} onClick={() => setCountIn(!countIn)}>Count-in</button>
      <button className={`btn toggle ${guideOn ? 'on' : ''}`} aria-pressed={guideOn} onClick={() => setGuideOn(!guideOn)}><Compass /> Scale guide</button>
    </div>
    <p className="muted small-text">Tempo changes apply immediately. Band changes restart the chart.</p>
  </>;

  const guideBlock = <div ref={guideRef} className="guide-anchor"><ScaleGuide bars={bars} bar={safePos.bar} chord={safePos.chord} solfege={solfege} /></div>;
  return (
    <div>
      <h1>Play-along</h1>
      <p className="sub">Play over a chart with a band, in any key. Add your own charts.</p>

      {editing ? (
        <ChartEditor key={editing.id} chart={editing} solfege={solfege} onSave={onSave} onCancel={() => setEditing(null)} onDelete={onDelete} />
      ) : phone ? (
        // Phones: the chart first, Play and tempo pinned above the bottom bar,
        // and tune, key, chart editing and band options in a sheet.
        <>
          <div className="card">{chartHead}{grid}{guideLine}</div>
          <Sheet open={optionsOpen} title="Tune, key and band" onClose={() => setOptionsOpen(false)}>
            {toolbar}
            <label className="sheet-tempo"><span>Tempo <b>{tempo}</b> bpm</span>{tempoSlider}</label>
            <h3 className="learn-sub">Band</h3>
            {band}
            <button className="btn primary sheet-done" onClick={() => setOptionsOpen(false)}>Done</button>
          </Sheet>
        </>
      ) : (
        // Desktop: the chart and the scale guide side by side on wide screens.
        <div className={guideOn && bars.length > 0 ? 'prog-split' : undefined}>
          <div className="card">
            {toolbar}
            {transport}
            {chartHead}
            {grid}
            {guideLine}
            {band}
          </div>
          {guideOn && bars.length > 0 && guideBlock}
        </div>
      )}

      {!editing && phone && guideOn && bars.length > 0 && guideBlock}

      {/* While the band plays, the current and next chord and Stop stay on screen. */}
      {!editing && (playing || phone) && (() => {
        const cur = now && bars[now.bar]?.[now.chord];
        const nb = now ? (now.chord + 1 < bars[now.bar].length ? now.bar : (now.bar + 1) % bars.length) : 0;
        const nc = now && now.chord + 1 < bars[now.bar].length ? now.chord + 1 : 0;
        const nxt = bars[nb]?.[nc];
        const cells = <>
          <div className="now-cell"><span className="muted">{cur ? `Bar ${now.bar + 1}` : 'Count-in'}</span><b className="now-chord">{cur ? dchord(cur.root, cur.sym, solfege) : count || '…'}</b></div>
          <div className="now-cell"><span className="muted">Next</span><b>{nxt ? dchord(nxt.root, nxt.sym, solfege) : ''}</b></div>
        </>;
        if (phone) return <div className="now-bar pinned-transport">{playing && <div className="now-row">{cells}</div>}{transport}</div>;
        return (
          <div className="now-bar">
            {cells}
            <button className="btn big" onClick={stop}><Square /> Stop</button>
          </div>
        );
      })()}
    </div>
  );
}
