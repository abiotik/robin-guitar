import React, { useContext } from 'react';
import { SettingsContext } from '../settings.js';
import { dn } from '../theory.js';

// Horizontal fretboard diagram (high E on top, as a player looks down).
// dots: [{ string 0(lowE)..5(highE), fret, label, isRoot, dim, mark, spec, active }]
// mark: quiz marks, the same colours as the answer buttons: 'ask' (the note asked about,
// neutral ink), 'right' (green) and 'wrong' (red). They never use a chord-tone colour.
// active: the note sounding now, drawn with a ring.
// spec: the note's degree ('1', 'b3', '5', 'b7', '9'…). Root, 3rds, 5ths and 7ths
// get their fixed chord-tone colour; other degrees stay neutral.
// from/to: fret window to display. mutedStrings: indices drawn with a cross.
// Mirrors automatically when the left-handed setting is on.
// reveal: any key (for example root + type + shape). When set, the dots pop in two at a
// time from the lowest string up, and play again whenever the key changes. Skipped when
// the system asks for reduced motion (see .dot-in in styles.css).
const INLAYS = [3, 5, 7, 9, 15, 17, 19, 21];
const NAMES = ['low E', 'A', 'D', 'G', 'B', 'high E'];
export const REVEAL_STEP = 90; // ms between pairs: a six-note chord is in place in under half a second

// Delay (ms) for each dot: low strings first, two at a time, the way a chord is read and strummed.
export function revealDelays(dots) {
  const order = dots.map((d, i) => i).sort((a, b) => dots[a].string - dots[b].string || dots[a].fret - dots[b].fret);
  const delays = [];
  order.forEach((i, rank) => { delays[i] = Math.floor(rank / 2) * REVEAL_STEP; });
  return delays;
}

// Chord-tone colour for a degree spec: '1' → root, 'b3'/'3' → 3, 'b5'/'#5' → 5, 'bb7'/'b7'/'7' → 7.
const TONE = { 1: 'var(--tone-root)', 3: 'var(--tone-3)', 5: 'var(--tone-5)', 7: 'var(--tone-7)' };
const MARK = {
  ask: ['var(--text)', 'var(--bg)'],
  right: ['var(--green)', 'var(--red-contrast)'],
  wrong: ['var(--red)', 'var(--red-contrast)'],
};
function toneFill(d) {
  if (d.mark) return MARK[d.mark][0];
  if (d.spec != null) {
    const n = Number(String(d.spec).replace(/[^0-9]/g, ''));
    if (TONE[n]) return TONE[n];
  }
  if (d.isRoot) return TONE[1];
  return null;
}
const inkFor = (d, tone) => (d.mark ? MARK[d.mark][1] : tone ? 'var(--tone-ink)' : 'var(--text)');

// A drawn cross (muted string, wrong tap): a shape, not a text glyph.
function Cross({ x, y, size, color }) {
  return <path d={`M${x - size} ${y - size}L${x + size} ${y + size}M${x + size} ${y - size}L${x - size} ${y + size}`} stroke={color} strokeWidth="2" strokeLinecap="round" />;
}

export default function FretDiagram({
  dots, from = 0, to = 15, mutedStrings = [], stringLabels: labelsProp,
  fretWidth = 54, compact = false, label, onFretClick, hitString = null, reveal,
}) {
  const { settings } = useContext(SettingsContext);
  const lefty = !!settings?.leftHanded;
  // Open-string names follow the note-name setting (E or Mi).
  const stringLabels = labelsProp || ['E', 'A', 'D', 'G', 'B', 'E'].map((n) => dn(n, !!settings?.solfege));
  const showOpen = from === 0;
  const pad = { l: showOpen ? 50 : 30, r: 16, t: hitString == null ? 14 : 24, b: 34 }; // fret numbers sit clear of the bottom string's dots
  const rowH = compact ? 24 : 28;
  const nFrets = Math.max(1, to - from);
  const w = pad.l + nFrets * fretWidth + pad.r;
  const h = pad.t + 5 * rowH + pad.b;
  const stringY = (s) => pad.t + (5 - s) * rowH;
  const fretX = (f) => pad.l + (f - from) * fretWidth; // fret wire position
  const dotX = (f) => (f === 0 ? pad.l - 15 : fretX(f) - fretWidth / 2); // between wires
  const r = compact ? 11 : 12;
  const visible = dots.filter((d) => d.fret >= (showOpen ? 0 : from + 1) && d.fret <= to);
  const delays = reveal != null ? revealDelays(visible) : null;
  const X = (x) => (lefty ? w - x : x); // mirror horizontally for left-handed view
  // One active string gets a 48-unit tap row (48px at phone scale); all strings share the row height.
  const hitH = hitString == null ? rowH : 48;

  const desc = label || `Fretboard diagram, frets ${from}–${to}. ` + visible
    .filter((d) => !d.dim).slice(0, 24)
    .map((d) => `${NAMES[d.string]} string fret ${d.fret}${d.label ? ` (${d.label})` : ''}`).join('; ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="fret-diagram" style={{ maxWidth: w, minWidth: hitString == null ? undefined : w }} role="img" aria-label={desc}>
      {/* board */}
      <rect x={Math.min(X(pad.l), X(w - pad.r))} y={stringY(5) - 6} width={w - pad.l - pad.r} height={5 * rowH + 12} rx="4" fill="var(--board)" />
      {/* fret wires */}
      {Array.from({ length: nFrets + 1 }, (_, i) => {
        const f = from + i;
        const nut = f === 0;
        return <line key={f} x1={X(fretX(f))} y1={stringY(5) - 6} x2={X(fretX(f))} y2={stringY(0) + 6} stroke={nut ? 'var(--nut)' : 'var(--fret)'} strokeWidth={nut ? 6 : 2} />;
      })}
      {/* inlays */}
      {Array.from({ length: nFrets }, (_, i) => from + i + 1).filter((f) => INLAYS.includes(f) || f === 12 || f === 24).map((f) => (
        f % 12 === 0
          ? <g key={`in${f}`}><circle cx={X(dotX(f))} cy={(stringY(4) + stringY(3)) / 2} r="3.6" fill="var(--inlay)" /><circle cx={X(dotX(f))} cy={(stringY(2) + stringY(1)) / 2} r="3.6" fill="var(--inlay)" /></g>
          : <circle key={`in${f}`} cx={X(dotX(f))} cy={(stringY(2) + stringY(3)) / 2} r="3.6" fill="var(--inlay)" />
      ))}
      {/* the string a "find the note" question asks about: a band along the whole neck,
          so it stays visible when the string names have scrolled off a phone screen */}
      {hitString != null && <rect className="hit-band" x={Math.min(X(pad.l), X(w - pad.r))} y={stringY(hitString) - rowH / 2 + 2} width={w - pad.l - pad.r} height={rowH - 4} rx="3" />}
      {/* strings + labels */}
      {stringLabels.map((sl, s) => (
        <g key={s}>
          <line x1={X(pad.l - (showOpen ? 0 : 6))} y1={stringY(s)} x2={X(w - pad.r)} y2={stringY(s)} stroke={s === hitString ? 'var(--accent-strong)' : 'var(--string)'} strokeWidth={(0.9 + (5 - s) * 0.28) + (s === hitString ? 1.2 : 0)} />
          {mutedStrings.includes(s)
            ? <Cross x={X(10)} y={stringY(s)} size={5} color="var(--red)" /> /* muted string */
            : <text x={X(10)} y={stringY(s) + 4} fontSize="12" textAnchor="middle" fill="var(--muted)" fontWeight="600">{sl}</text>}
        </g>
      ))}
      {/* fret numbers */}
      {Array.from({ length: nFrets }, (_, i) => from + i + 1).map((f) => (
        <text key={`n${f}`} x={X(dotX(f))} y={h - 6} fontSize="12" fill="var(--muted)" textAnchor="middle"
          fontWeight={INLAYS.includes(f) || f === 12 ? 600 : 400}>{f}</text>
      ))}
      {/* clickable fret cells (quiz "find the note" mode) */}
      {onFretClick && (hitString == null ? [0, 1, 2, 3, 4, 5] : [hitString]).flatMap((s) => Array.from({ length: nFrets + (showOpen ? 1 : 0) }, (_, i) => {
        const f = showOpen ? i : from + 1 + i;
        // The open string ends at the nut, even on a mirrored neck.
        const end = fretX(f);
        const width = f === 0 ? 48 : fretWidth;
        return <rect key={`c${s}-${f}`} className="fret-hit" x={Math.min(X(end - width), X(end))} y={stringY(s) - hitH / 2} width={width} height={hitH}
          onClick={() => onFretClick(s, f)} />;
      }))}
      {/* note dots; with reveal, a new key remounts the group so the pop-in plays again */}
      <g key={reveal ?? 'dots'}>
      {visible.map((d, i) => {
        const tone = toneFill(d);
        return (
          <g key={i} opacity={d.dim && !d.active ? 0.22 : 1} className={delays ? 'dot-in' : undefined} style={delays ? { animationDelay: `${delays[i]}ms` } : undefined}>
            {d.active && <circle cx={X(dotX(d.fret))} cy={stringY(d.string)} r={r + 4.5} fill="none" stroke="var(--text)" strokeWidth="3" />}
            <circle cx={X(dotX(d.fret))} cy={stringY(d.string)} r={d.isRoot ? r + 0.8 : r}
              fill={tone || 'var(--dot)'} stroke={tone || 'var(--dot-stroke)'} strokeWidth="1.4" />
            {d.label === '✕' ? <Cross x={X(dotX(d.fret))} y={stringY(d.string)} size={5} color={inkFor(d, tone)} />
              : d.label && (
              <text x={X(dotX(d.fret))} y={stringY(d.string) + 3.8} fontSize="12" fontWeight="600" textAnchor="middle"
                fill={inkFor(d, tone)}>{d.label}</text>
            )}
          </g>
        );
      })}
      </g>
    </svg>
  );
}
