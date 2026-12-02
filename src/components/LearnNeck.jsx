import React, { forwardRef, useContext, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { SettingsContext } from '../settings.js';
import { LAST_FRET } from '../fretboard.js';
import { MOTION, animate, pluckFrames } from '../motion.js';

// ─── The learning neck ──────────────────────────────────────────────────
// One persistent SVG for a whole lesson: dots, labels, the string glow, the
// octave arc and the counting marker are always in the DOM and only change
// state, so every change animates (transform and opacity only) and can be
// interrupted mid-way. Vertical on phones (nut at the top, like a chord
// chart), horizontal on wider screens. Mirrors for left-handed players.

const GAUGE = [3.4, 2.9, 2.4, 1.9, 1.5, 1.2];
const OPEN_LETTERS = ['E', 'A', 'D', 'G', 'B', 'E'];
const INLAYS = [3, 5, 7, 9];

function useVertical() {
  const q = '(max-width: 700px)';
  const [v, setV] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q);
    if (!m) return undefined;
    const on = () => setV(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return v;
}

// Geometry: `u` runs along the neck from the nut, `c` across the strings.
function geometry(vertical, lefty) {
  const len = vertical ? 520 : 1000; // nut → fret 12
  const open = vertical ? 46 : 74; // room for open-string notes
  const cross = 300; const margin = 38; const gap = (cross - margin * 2) / 5;
  // Frets shrink gently towards the body, like a real neck (softened so the
  // highest frets stay easy to tap).
  const r = vertical ? 0.975 : 0.955; const unit = len / ((1 - r ** LAST_FRET) / (1 - r));
  const wire = (f) => open + unit * ((1 - r ** f) / (1 - r));
  const mid = (f) => (f === 0 ? open / 2 : (wire(f - 1) + wire(f)) / 2);
  const total = open + len + 12;
  const cOf = (s) => {
    const k = vertical ? s : 5 - s; // vertical: low E on the left; horizontal: high E on top
    const c = margin + k * gap;
    return vertical && lefty ? cross - c : c;
  };
  const uFlip = (u) => (!vertical && lefty ? total - u : u);
  const xy = (u, c) => (vertical ? { x: c, y: uFlip(u) } : { x: uFlip(u), y: c });
  return {
    vertical, total, cross, gap, margin, open, wire, mid, cOf,
    at: (s, f) => xy(mid(f), cOf(s)),
    pt: (u, c) => xy(u, c),
    width: vertical ? cross : total, height: vertical ? total : cross,
    axis: vertical ? 'y' : 'x', // along the neck
    across: vertical ? 'x' : 'y',
  };
}

// dots: { 's-f': { label, tone, order } } · focus: strings to light ·
// arc: string index or null · marker: { s, f } or null · tap: string or null
const LearnNeck = forwardRef(function LearnNeck({ dots = {}, focus = [], arc = null, marker = null, tap = null, onTap, ariaLabel }, ref) {
  const { settings } = useContext(SettingsContext);
  const vertical = useVertical();
  const g = useMemo(() => geometry(vertical, !!settings?.leftHanded), [vertical, settings?.leftHanded]);
  const root = useRef(null);
  const strings = useRef([]);
  const sheens = useRef([]);
  const dotEls = useRef({});
  const labelEls = useRef({});
  const ring = useRef(null);
  const arcPath = useRef(null);
  const [arcLen, setArcLen] = useState(1000);
  const focusSet = new Set(focus);

  useLayoutEffect(() => { if (arcPath.current) setArcLen(arcPath.current.getTotalLength()); }, [g, arc]);

  // Signature moments, triggered by the lesson.
  useImperativeHandle(ref, () => ({
    pluck(s) {
      animate(strings.current[s], pluckFrames(g.across), { duration: MOTION.pluck, easing: 'linear' });
    },
    sheen(s) {
      const el = sheens.current[s];
      if (!el) return;
      const dir = (!g.vertical && settings?.leftHanded) ? -1 : 1;
      const from = dir > 0 ? -160 : g.total;
      const to = dir > 0 ? g.total : -160;
      const t = (v) => (g.vertical ? `translateY(${v}px)` : `translateX(${v}px)`);
      animate(el, [{ transform: t(from), opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0.9, offset: 0.75 }, { transform: t(to), opacity: 0 }],
        { duration: MOTION.sheen, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' });
    },
    pulse(keys) {
      keys.forEach((k, i) => animate(dotEls.current[k], [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
        { duration: 420, delay: i * 90, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }));
    },
    nudge(pairs) {
      pairs.forEach(([a, b], i) => {
        const t = (v) => (g.axis === 'y' ? `translateY(${v}px)` : `translateX(${v}px)`);
        const sign = (g.axis === 'x' && settings?.leftHanded) ? -1 : 1;
        [[a, 1], [b, -1]].forEach(([k, d]) => animate(labelEls.current[k], [{ transform: t(0) }, { transform: t(4 * d * sign) }, { transform: t(0) }],
          { duration: 520, delay: 200 + i * 260, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' }));
      });
    },
    ring(s, f) {
      const el = ring.current;
      if (!el) return;
      const p = g.at(s, f);
      el.setAttribute('transform', `translate(${p.x} ${p.y})`);
      animate(el.firstChild, [{ transform: 'scale(0.7)', opacity: 0.85 }, { transform: 'scale(2.1)', opacity: 0 }], { duration: MOTION.ring + 160, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
    },
    shake() {
      const t = (v) => `translateX(${v}px)`;
      animate(root.current, [0, -6, 6, -4, 4, 0].map((v) => ({ transform: t(v) })), { duration: MOTION.shake, easing: 'ease-out' });
    },
    dotRect(key) { return dotEls.current[key]?.getBoundingClientRect() || null; },
    // Replay: jump to the start state without animating, then animate again.
    instant() {
      const el = root.current?.ownerSVGElement;
      if (!el) return;
      el.classList.add('ln-instant');
      // After React commits the start state: flush styles (so it applies with
      // no transition), then allow transitions again.
      setTimeout(() => { void el.getBoundingClientRect(); getComputedStyle(el).opacity; el.classList.remove('ln-instant'); }, 0);
    },
  }), [g, settings?.leftHanded]);

  const strMid = (s) => ({ a: g.pt(g.open, g.cOf(s)), b: g.pt(g.open + (g.total - g.open - 12), g.cOf(s)) });
  const arcD = useMemo(() => {
    if (arc === null) return '';
    const a = g.at(arc, 0); const b = g.at(arc, 12);
    const bow = g.gap * 0.95 * (g.vertical ? (arc >= 3 ? -1 : 1) : (arc >= 3 ? 1 : -1));
    if (g.vertical) return `M ${a.x} ${a.y} C ${a.x + bow * 1.4} ${a.y + 140}, ${b.x + bow * 1.4} ${b.y - 140}, ${b.x} ${b.y}`;
    return `M ${a.x} ${a.y} C ${a.x + 180} ${a.y + bow * 1.4}, ${b.x - 180} ${b.y + bow * 1.4}, ${b.x} ${b.y}`;
  }, [arc, g]);

  const allDots = [];
  for (let s = 0; s < 6; s++) for (let f = 0; f <= LAST_FRET; f++) allDots.push([s, f]);
  const tapFrets = Array.from({ length: LAST_FRET + 1 }, (_, f) => f);

  return (
    <div className={`ln-wrap ${g.vertical ? 'vertical' : 'horizontal'} ${focus.some((x) => x === 2 || x === 3) ? 'mid-focus' : ''}`}>
      <svg viewBox={`0 0 ${g.width} ${g.height}`} className="ln" role={tap !== null ? 'group' : 'img'} aria-label={ariaLabel} preserveAspectRatio="xMidYMin meet">
        <defs>
          <linearGradient id="ln-sheen" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={g.vertical ? 0 : 160} y2={g.vertical ? 160 : 0}>
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g ref={root} className="ln-root">
          {/* board */}
          {(() => {
            const a = g.pt(g.open, 0); const b = g.pt(g.total - 12, g.cross);
            return <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} rx="10" className="ln-board" />;
          })()}
          {/* inlays */}
          {[...INLAYS, 12].map((f) => {
            const u = g.mid(f);
            const cs = f === 12 ? [g.cOf(1) + (g.cOf(2) - g.cOf(1)) / 2, g.cOf(3) + (g.cOf(4) - g.cOf(3)) / 2] : [g.cross / 2];
            return cs.map((c) => { const p = g.pt(u, c); return <circle key={`${f}-${c}`} cx={p.x} cy={p.y} r="7" className="ln-inlay" />; });
          })}
          {/* fret wires and nut */}
          {tapFrets.map((f) => {
            const a = g.pt(g.wire(f), g.margin - 18); const b = g.pt(g.wire(f), g.cross - g.margin + 18);
            return <line key={f} x1={a.x} y1={a.y} x2={b.x} y2={b.y} className={f === 0 ? 'ln-nut' : 'ln-fret'} />;
          })}
          {/* fret numbers */}
          {[...INLAYS, 12].map((f) => {
            const p = g.pt(g.mid(f), g.vertical ? 13 : g.cross - 8);
            return <text key={f} x={p.x} y={p.y + (g.vertical ? 4 : 0)} className="ln-fretnum" textAnchor="middle">{f}</text>;
          })}
          {/* strings */}
          {[0, 1, 2, 3, 4, 5].map((s) => {
            const { a, b } = strMid(s);
            const on = focusSet.has(s); const dim = focus.length > 0 && !on;
            const lab = g.pt(g.open / 2, g.cOf(s));
            return (
              <g key={s} data-s={s} className={`ln-string ${on ? 'on' : ''} ${dim ? 'dim' : ''}`}>
                <g ref={(el) => { strings.current[s] = el; }} className="ln-vib">
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={GAUGE[s]} className="ln-wire" />
                  <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={GAUGE[s] + 3} className="ln-glow" />
                  <line ref={(el) => { sheens.current[s] = el; }} className="ln-sheen"
                    x1={g.vertical ? a.x : 0} y1={g.vertical ? 0 : a.y} x2={g.vertical ? a.x : 160} y2={g.vertical ? 160 : a.y}
                    stroke="url(#ln-sheen)" strokeWidth={GAUGE[s] + 2.5} strokeLinecap="round" />
                </g>
                <text x={lab.x} y={lab.y + 5} textAnchor="middle" className="ln-open">{OPEN_LETTERS[s]}</text>
              </g>
            );
          })}
          {/* octave arc */}
          <path ref={arcPath} d={arcD || 'M0 0'} className={`ln-arc ${arc !== null ? 'on' : ''}`}
            style={{ strokeDasharray: arcLen, strokeDashoffset: arc !== null ? 0 : arcLen }} />
          {/* note dots */}
          {allDots.map(([s, f]) => {
            const key = `${s}-${f}`; const d = dots[key]; const p = g.at(s, f);
            const delay = d ? (d.order || 0) * MOTION.stagger : 0;
            return (
              <g key={key} data-s={s} transform={`translate(${p.x} ${p.y})`} className={`ln-dot ${d ? 'on' : ''} ${d?.tone || ''}`} aria-hidden="true">
                <g ref={(el) => { dotEls.current[key] = el; }} className="ln-pop" style={{ transitionDelay: `${delay}ms` }}>
                  <circle r="15" className="ln-dot-bg" />
                  <g ref={(el) => { labelEls.current[key] = el; }} className="ln-label" style={{ transitionDelay: `${delay + MOTION.labelLag}ms` }}>
                    <text y="5" textAnchor="middle">{d?.label || ''}</text>
                  </g>
                </g>
              </g>
            );
          })}
          {/* counting marker */}
          {(() => {
            const p = marker ? g.at(marker.s, marker.f) : g.at(0, 0);
            return <g className={`ln-marker ${marker ? 'on' : ''}`} style={{ transform: `translate(${p.x}px, ${p.y}px)` }}><circle r="21" /></g>;
          })()}
          <g ref={ring} className="ln-ring"><circle r="17" /></g>
        </g>
        {/* tap targets: whole fret rows, only on the active string */}
        {tap !== null && tapFrets.map((f) => {
          const u0 = f === 0 ? 0 : g.wire(f - 1); const u1 = g.wire(f);
          const a = g.pt(u0, 0); const b = g.pt(u1, g.cross);
          const name = f === 0 ? 'Open string' : `Fret ${f}`;
          return <rect key={f} className="ln-hit" x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)}
            role="button" tabIndex={0} aria-label={name}
            onClick={() => onTap?.(f)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap?.(f); } }} />;
        })}
      </svg>
    </div>
  );
});

export default LearnNeck;
