import { readData, writeData } from './storage.js';
import { CHORD_BY_SYM, readableRoot } from './theory.js';

// ─── User chord charts ──────────────────────────────────────────────────
// Text format, one bar between pipes:   | Dm7 G7 | Cmaj7 | % |
//  • 1, 2 or 4 chords per bar (4 = one per beat). "/" repeats the previous
//    chord for one beat: "C / / G7" = three beats of C, one of G7.
//  • "%" repeats the previous bar.
//  • Line breaks also end a bar, so "Dm7 G7" on its own line is one bar.

export const MAX_CHART_TEXT = 4000;
export const MAX_BARS = 128;

// Accepted spellings for each chord quality the app can play.
const QUALITY = {
  '': '', maj: '', M: '', ma: '', Maj: '',
  m: 'm', '-': 'm', min: 'm', mi: 'm',
  dim: 'dim', o: 'dim', '°': 'dim',
  aug: 'aug', '+': 'aug',
  sus2: 'sus2', sus4: 'sus4', sus: 'sus4',
  maj7: 'maj7', M7: 'maj7', ma7: 'maj7', Maj7: 'maj7', 'Δ': 'maj7', 'Δ7': 'maj7', '^': 'maj7', '^7': 'maj7', j7: 'maj7',
  7: '7', dom7: '7',
  m7: 'm7', '-7': 'm7', min7: 'm7', mi7: 'm7',
  m7b5: 'm7b5', '-7b5': 'm7b5', min7b5: 'm7b5', mi7b5: 'm7b5', 'm7(b5)': 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5', h: 'm7b5', h7: 'm7b5',
  dim7: 'dim7', o7: 'dim7', '°7': 'dim7',
  mMaj7: 'mMaj7', mmaj7: 'mMaj7', mM7: 'mMaj7', 'm(maj7)': 'mMaj7', '-maj7': 'mMaj7', '-Δ': 'mMaj7', '-Δ7': 'mMaj7', 'mΔ7': 'mMaj7', 'm^7': 'mMaj7', '-^7': 'mMaj7', minmaj7: 'mMaj7',
  6: '6', maj6: '6', M6: '6',
  m6: 'm6', '-6': 'm6', min6: 'm6',
  9: '9', maj9: 'maj9', M9: 'maj9', 'Δ9': 'maj9', '^9': 'maj9',
  m9: 'm9', '-9': 'm9', min9: 'm9',
  11: '11', m11: 'm11', '-11': 'm11', min11: 'm11',
  13: '13',
};
const KEYS_BY_LENGTH = Object.keys(QUALITY).sort((a, b) => b.length - a.length);

// Parse one chord symbol. Returns { root, sym, note? } or { error }.
export function parseChord(token) {
  const t = token.trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  const m = t.match(/^([A-Ga-g])(#{1,2}|b{1,2}|)(.*)$/);
  if (!m) return { error: `“${token}” is not a chord (it must start with a note A–G).` };
  const root = readableRoot(m[1].toUpperCase() + m[2]);
  let rest = m[3];
  let note = '';
  const slash = rest.match(/^(.*)\/([A-Ga-g][#b]?)$/);
  if (slash) { rest = slash[1]; note = `bass note /${slash[2]} not played`; }
  if (Object.hasOwn(QUALITY, rest)) return { root, sym: QUALITY[rest], ...(note && { note }) };
  if (/^add\d+$/.test(rest)) return { root, sym: '', note: [`${token} played as ${root}`, note].filter(Boolean).join('; ') };
  // Longest known quality at the start; any extra alteration is simplified.
  const k = KEYS_BY_LENGTH.find((key) => key && rest.startsWith(key));
  if (k !== undefined && /^[\d(),#b+\-a-z^Δ]*$/i.test(rest.slice(k.length))) {
    const sym = QUALITY[k];
    return { root, sym, note: [`${token} played as ${root}${sym}`, note].filter(Boolean).join('; ') };
  }
  return { error: `“${token}”: unknown chord quality “${rest}”.` };
}

// Parse a whole chart. Returns { bars, errors: [{bar, message}], notes: [] }.
export function parseChart(text) {
  const errors = [];
  const notes = [];
  const bars = [];
  if (text.length > MAX_CHART_TEXT) return { bars, errors: [{ bar: 0, message: `Charts can be up to ${MAX_CHART_TEXT} characters.` }], notes };
  const segments = text.split(/[|\n]/).map((s) => s.trim());
  segments.forEach((seg) => {
    if (seg === '') return;
    const n = bars.length + 1;
    if (seg === '%') {
      if (!bars.length) errors.push({ bar: n, message: `Bar ${n}: “%” repeats the previous bar, but there is none.` });
      else bars.push(bars[bars.length - 1].map((c) => ({ ...c })));
      return;
    }
    const tokens = seg.split(/\s+/);
    const chords = [];
    for (const tok of tokens) {
      if (tok === '/' || tok === '.') {
        if (!chords.length) { errors.push({ bar: n, message: `Bar ${n}: “${tok}” repeats a chord, but the bar has none before it.` }); return; }
        chords.push({ ...chords[chords.length - 1] });
        continue;
      }
      const c = parseChord(tok);
      if (c.error) { errors.push({ bar: n, message: `Bar ${n}: ${c.error}` }); return; }
      if (c.note) notes.push(`Bar ${n}: ${c.note}.`);
      chords.push({ root: c.root, sym: c.sym });
    }
    if (![1, 2, 4].includes(chords.length)) {
      errors.push({ bar: n, message: `Bar ${n} has ${chords.length} chords. Use 1, 2 or 4 per bar (add “/” for extra beats).` });
      return;
    }
    // [A A B B] → [A B]; [A A A A] → [A]
    let out = chords;
    const same = (a, b) => a.root === b.root && a.sym === b.sym;
    if (out.length === 4 && same(out[0], out[1]) && same(out[2], out[3])) out = [out[0], out[2]];
    if (out.length === 2 && same(out[0], out[1])) out = [out[0]];
    bars.push(out);
  });
  if (bars.length > MAX_BARS) errors.push({ bar: MAX_BARS + 1, message: `Charts can have up to ${MAX_BARS} bars.` });
  if (!bars.length && !errors.length) errors.push({ bar: 0, message: 'Type at least one bar, for example: | Dm7 G7 | Cmaj7 |' });
  return { bars, errors, notes };
}

// Best guess of the key a chart is written in: the first major-type chord
// (maj7, 6, major triad), else the root of the last bar, else the first chord.
export function guessKey(bars) {
  const flat = bars.flat();
  if (!flat.length) return null;
  const tonic = flat.find((c) => ['', '6', 'maj7', 'maj9'].includes(c.sym));
  const k = (tonic || bars[bars.length - 1][0] || flat[0]).root;
  return /^[A-G][#b]?$/.test(k) ? k : null;
}

// Turn bars back into tidy chart text (used when copying a built-in tune).
export function chartText(bars, perLine = 4) {
  const sym = (c) => `${c.root}${c.sym}`;
  const cells = bars.map((b) => (b.length === 1 ? sym(b[0]) : b.map(sym).join(' ')));
  const lines = [];
  for (let i = 0; i < cells.length; i += perLine) lines.push(`| ${cells.slice(i, i + perLine).join(' | ')} |`);
  return lines.join('\n');
}

// ─── storage ─────────────────────────────────────────────────────────────
const KEY = 'gl-charts-v1';
export const loadCharts = () => {
  const d = readData(KEY, {});
  return Array.isArray(d.charts) ? d.charts.filter(validChart) : [];
};
export function validChart(c) {
  return c && typeof c === 'object' && typeof c.id === 'string' && c.id.length <= 40
    && typeof c.name === 'string' && c.name.length <= 80
    && typeof c.text === 'string' && c.text.length <= MAX_CHART_TEXT
    && typeof c.key === 'string' && /^[A-G][#b]?$/.test(c.key)
    && Number.isFinite(c.tempo) && c.tempo >= 40 && c.tempo <= 300;
}
export function saveChart(chart) {
  const charts = loadCharts();
  const i = charts.findIndex((c) => c.id === chart.id);
  const next = { ...chart, updated: new Date().toISOString() };
  if (i >= 0) charts[i] = next; else charts.push(next);
  writeData(KEY, { charts });
  return next;
}
export function deleteChart(id) {
  writeData(KEY, { charts: loadCharts().filter((c) => c.id !== id) });
}
export const newChartId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const isPlayableSym = (sym) => Object.hasOwn(CHORD_BY_SYM, sym);
