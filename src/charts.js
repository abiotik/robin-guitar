import { readableRoot } from './theory.js';

// ─── Chord symbols ──────────────────────────────────────────────────────
// Reads a typed chord name (Dm7, Bb-7, Gø, C/E …) for Find a chord.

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
