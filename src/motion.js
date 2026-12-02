// ─── Motion tokens ──────────────────────────────────────────────────────
// One place for every duration, spring and stagger, so motion feels the same
// everywhere. Springs are real damped-oscillator curves, sampled into the CSS
// `linear()` easing function: CSS transitions then move like springs and
// retarget smoothly when interrupted. Browsers without `linear()` fall back
// to the iOS sheet curve.

const IOS = 'cubic-bezier(0.32, 0.72, 0, 1)';

// Position of a unit spring released from 0 towards 1 (mass 1).
function springAt(t, stiffness, damping) {
  const w0 = Math.sqrt(stiffness);
  const zeta = damping / (2 * w0);
  if (zeta >= 1) return 1 - Math.exp(-w0 * t) * (1 + w0 * t); // critically damped
  const wd = w0 * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * w0 * t) * (Math.cos(wd * t) + ((zeta * w0) / wd) * Math.sin(wd * t));
}

// Sample a spring into { easing: 'linear(…)', duration: ms } until it rests.
export function spring({ stiffness, damping }) {
  let end = 0.1;
  while (end < 3 && !(Math.abs(1 - springAt(end, stiffness, damping)) < 0.001 && Math.abs(1 - springAt(end - 0.05, stiffness, damping)) < 0.002)) end += 0.01;
  const n = 40;
  const pts = Array.from({ length: n + 1 }, (_, i) => +springAt((end * i) / n, stiffness, damping).toFixed(4));
  pts[n] = 1;
  return { easing: `linear(${pts.join(', ')})`, duration: Math.round(end * 1000) };
}

// Large moves: critically damped, no visible bounce.
export const SETTLE = spring({ stiffness: 260, damping: 32.3 });
// Small pops (dots, labels): about 2–3% overshoot.
export const POP = spring({ stiffness: 320, damping: 26.8 });

export const MOTION = {
  stagger: 140, // between dots appearing in turn
  labelLag: 70, // a note name lands just after its dot
  sheen: 520, // light sweeping along a string
  pluck: 380, // the string's vibration
  arc: 520, // the octave arc drawing in
  ring: 320, // correct-answer ring
  shake: 260, // wrong-answer shake
  glide: 420, // the counting marker moving fret to fret
  fade: 160, // short crossfades (and all motion when reduced)
};

export const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const linearOk = () => typeof CSS !== 'undefined' && CSS.supports?.('transition-timing-function', 'linear(0, 1)');

// Publish the tokens as CSS custom properties (see styles.css).
export function installMotion(root = typeof document !== 'undefined' ? document.documentElement : null) {
  if (!root) return;
  const ok = linearOk();
  root.style.setProperty('--ease-settle', ok ? SETTLE.easing : IOS);
  root.style.setProperty('--dur-settle', `${ok ? SETTLE.duration : 420}ms`);
  root.style.setProperty('--ease-pop', ok ? POP.easing : IOS);
  root.style.setProperty('--dur-pop', `${ok ? POP.duration : 360}ms`);
  root.style.setProperty('--ease-ios', IOS);
  root.style.setProperty('--stagger', `${MOTION.stagger}ms`);
}

// Web Animations helper: runs only when motion is allowed and the element exists.
export function animate(el, keyframes, options) {
  if (!el?.animate || reducedMotion()) return null;
  try { return el.animate(keyframes, { fill: 'none', ...options }); } catch { return null; }
}

// A plucked string: a decaying sine across the string's direction.
export function pluckFrames(axis, amp = 2.2, cycles = 5) {
  const frames = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const v = amp * Math.exp(-4 * t) * Math.sin(2 * Math.PI * cycles * t);
    frames.push({ transform: axis === 'x' ? `translateX(${v.toFixed(2)}px)` : `translateY(${v.toFixed(2)}px)` });
  }
  return frames;
}
