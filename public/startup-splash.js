// Runs alongside the app bundle and tears down on handoff.
(() => {
const layer = document.getElementById('startup-splash');
const root = document.getElementById('root');
// The full intro plays on the first launch only. Later launches play a short
// version: the last moment, the arrow in the target and the name (about 1.5 s).
// A reload in the same session opens the app straight away. A visible
// "Skip intro" button ends either version early.
let shortIntro = false;
try {
  if (sessionStorage.getItem('robin-started')) { layer.remove(); return; }
  // Returning users (saved settings from before this flag) count as having seen it.
  shortIntro = !!(localStorage.getItem('robin-intro-seen') || localStorage.getItem('gl-settings-v1'));
  sessionStorage.setItem('robin-started', '1');
  localStorage.setItem('robin-intro-seen', '1');
} catch { /* Storage is optional. */ }
const NS = 'http://www.w3.org/2000/svg';
const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const clamp = (v) => Math.min(1, Math.max(0, v));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const svg = layer.querySelector('svg');
const phoneViewport = matchMedia('(max-width:700px) and (orientation:portrait)');
let wide, VX, VY;
function sizeScene() {
  wide = !phoneViewport.matches;
  VX = wide ? 240 : 90;
  VY = wide ? 128 : 150;
  svg.setAttribute('viewBox', wide ? '0 0 480 270' : '0 0 180 320');
}
sizeScene();

// ── Scene 1: the archer alone ──────────────────────────────────────────
const s1 = el('g', {}, svg);
const robin = el('g', {}, s1);
el('path', { d: 'M-27-1c5-18 20-25 33-20 9 3 14 10 15 19l10 4-10 4c-3 16-15 25-29 24-12-1-20-11-19-31Z', fill: '#5b4a3a' }, robin);
el('path', { d: 'M-23 8c4 14 15 21 25 20 9-1 15-7 18-15-12 3-25-2-32-13-3 4-7 7-11 8Z', fill: '#d75a43' }, robin);
el('circle', { cx: 9, cy: -9, r: 2.8, fill: '#f8f1df' }, robin); el('circle', { cx: 9.6, cy: -9, r: 1.4, fill: '#1f1d1a' }, robin);
el('path', { d:'M-15 0Q-26 5-39-5L-30 10Q-19 16-7 9Q0 5 1-2Q-6 2-15 0Z', fill:'#453324' }, robin);
el('path', { d:'M-23 5Q-14 10-5 4', fill:'none',stroke:'#967758','stroke-width':1 }, robin);
el('path', { d: 'M-10 30l-3 9M0 30l2 9', stroke: '#8a5a2c', 'stroke-width': 2, 'stroke-linecap': 'round' }, robin);
el('path', { d: 'M30-32Q52 0 30 32', fill: 'none', stroke: '#173d32', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, robin);
const bowString = el('path', { stroke: '#1f1d1a', 'stroke-width': 1, fill: 'none', class: 'splash-ink' }, robin);
const sideArrow = el('g', {}, s1);
el('line', { x1: -30, y1: 0, x2: 0, y2: 0, stroke: '#3e2814', 'stroke-width': 1.8, class: 'splash-ink' }, sideArrow);
el('path', { d: 'M2 0l-7-3.6v7.2Z', fill: '#173d32' }, sideArrow);
el('path', { d: 'M-29-3.4h6l5 3.4h-8Z', fill: '#d75a43' }, sideArrow);
el('path', { d: 'M-29 3.4h6l5-3.4h-8Z', fill: '#93381a' }, sideArrow);
el('path', { d: 'M-30 0h2', stroke: '#27614d', 'stroke-width': 2.2 }, sideArrow);
const whoosh = el('g', { stroke: '#8a5a2c', 'stroke-width': 1, 'stroke-linecap': 'round', opacity: 0 }, s1);
for (let i = 0; i < 3; i++) el('line', { x1: 0, y1: -4 + i * 4, x2: -22 - i * 6, y2: -4 + i * 4 }, whoosh);

// ── Scene 2: behind the arrow ──────────────────────────────────────────
const s2 = el('g', { opacity: 0 }, svg);
const rays = el('g', { stroke: '#c8cacf', 'stroke-width': 1, 'stroke-linecap': 'round' }, s2);
const RAYS = Array.from({ length: 22 }, (_, i) => ({ a: i * (Math.PI * 2 / 22) + (i % 2) * 0.09, o: (i * 0.37) % 1, line: el('line', {}, rays) }));
const world = el('g', {}, s2); // guitar + target, centred on (0, 0) = soundhole centre
const guitar = el('g', {}, world);
// Classical/dreadnought proportions, soundhole centre at (0, 0): body 330 long,
// upper bout 190 wide, waist 160, lower bout 250; the soundhole sits a third of
// the way down, the bridge two thirds.
const BODY = 'M0-106C45-106 92-85 95-33C97 0 78 20 80 43C82 70 125 85 125 135C125 190 75 224 0 224C-75 224-125 190-125 135C-125 85-82 70-80 43C-78 20-97 0-95-33C-92-85-45-106 0-106Z';
el('path', { d: BODY, fill: '#6b4423' }, guitar); // binding
el('path', { d: BODY, fill: '#e2b77f', transform: 'scale(0.965) translate(0 2)' }, guitar); // spruce top
// A few interrupted grain lines keep the spruce legible at close range.
const grain = el('g', {fill:'none',stroke:'#aa7847','stroke-width':0.9,opacity:0.42,'stroke-linecap':'round'},guitar);
for (const d of ['M-65-68q-4 47-2 91m1 42q3 50 0 104','M-59 92q2 44 0 71','M70-57q3 38 0 66m0 87q-2 42 1 76','M96 119q3 23-1 43','M-91 114q-3 20 0 41']) el('path',{d},grain);
// Neck, scaled like a real guitar: the 12th fret meets the body (y = -106), so
// the nut is half a scale length above it and the saddle the same distance below.
const NUT = -327, SADDLE = 115, SCALE = SADDLE - NUT; // 442 units = full scale length
const fretY = (n) => NUT + SCALE * (1 - Math.pow(2, -n / 12));
const halfW = (y) => 8 + 3.4 * (y - NUT) / (-58 - NUT); // fretboard: 16 wide at the nut, 22.8 at its end
// Solid paddle headstock with three compact chrome machine heads per side.
const head = el('g', {transform:`translate(0 ${NUT})`}, guitar);
el('path',{d:'M-9 0Q-10-6-16-11L-19-56Q-20-60-16-62L13-67Q17-68 18-63L16-12Q10-6 9 0Z',fill:'#382c29'},head);
const postY = row => -16 - row * 17;
const postX = row => 10 + row;
for (let row = 0; row < 3; row++) {
  for (const side of [-1,1]) {
    const machine = el('g',{transform:`translate(0 ${postY(row)}) scale(${side} 1)`},head);
    // The worm shaft emerges from behind the headstock and enters the flat key.
    el('path',{d:'M16-1.5h7v3h-7Z', fill:'#777e84'},machine);
    el('path',{d:'M22-4.1l6-1.2q2-.3 2 1.7v7q0 1.8-2 1.6l-6-1.2Z',fill:'#aab0b6',stroke:'#50565d','stroke-width':1},machine);
    el('path',{d:'M23-3.2l5-.9',stroke:'#f7fafc','stroke-width':1.2},machine);
    el('circle',{cx:postX(row),cy:0,r:3.3,fill:'#aab0b6',stroke:'#5e666c','stroke-width':0.7},machine);
    el('circle',{cx:postX(row),cy:0,r:1.5,fill:'#4e545a'},machine);
  }
}
el('path', { d: `M-9 ${NUT}L9 ${NUT}L11.6 -112L-11.6 -112Z`, fill: '#6b4423' }, guitar); // neck
el('path', { d: `M${-halfW(NUT)} ${NUT}L${halfW(NUT)} ${NUT}L${halfW(-58)} -58L${-halfW(-58)} -58Z`, fill: '#2b1c10' }, guitar); // fretboard
const frets = el('g', { stroke: '#b9b2a6', 'stroke-width': 1.2 }, guitar);
for (let n = 1; n <= 24; n++) { const y = fretY(n); if (y > -61) break; el('line', { x1: -halfW(y), y1: y, x2: halfW(y), y2: y }, frets); }
for (const n of [5, 7, 9]) el('circle', { cx: 0, cy: (fretY(n - 1) + fretY(n)) / 2, r: 1.6, fill: '#d8d1c6' }, guitar); // position dots
el('circle', { cx: -4, cy: (fretY(11) + fretY(12)) / 2, r: 1.6, fill: '#d8d1c6' }, guitar); el('circle', { cx: 4, cy: (fretY(11) + fretY(12)) / 2, r: 1.6, fill: '#d8d1c6' }, guitar);
el('rect', { x: -9, y: NUT - 2, width: 18, height: 3.5, fill: '#efe7d6' }, guitar); // nut
// rosette rings around the soundhole
el('circle', { r: 46 + 8, fill: 'none', stroke: '#6b4423', 'stroke-width': 2 }, guitar);
el('circle', { r: 46 + 4.5, fill: 'none', stroke: '#2f5a49', 'stroke-width': 2.5 }, guitar);
// bridge with saddle
el('path', { d: 'M-38 108Q-43 118-38 128L38 128Q43 118 38 108Z', fill: '#3a2615' }, guitar);
el('rect', { x: -15, y: SADDLE - 1.5, width: 30, height: 2.6, rx: 1, fill: '#efe7d6' }, guitar);
// strings: from the pegs' posts to the nut, then fanning slightly to the saddle, always inside the fretboard
const strings = el('g', { stroke: '#efe7d6', 'stroke-width': 0.8, fill: 'none' }, guitar);
const stringGeometry = [];
for (let i = 0; i < 6; i++) {
  const xn = -6 + i * 2.4, xs = -12 + i * 4.8, side = i < 3 ? -1 : 1, k = i < 3 ? i : 5 - i;
  const fixed = `M${side * postX(k)} ${NUT + postY(k)}L${xn} ${NUT}`;
  const path = el('path', {}, strings);
  stringGeometry.push({fixed, xn, xs, path});
  el('circle',{cx:xs,cy:SADDLE+6,r:1.6,fill:'#cfb995'},guitar);
}
const R = 46; const tgt = el('g', {}, world); const ringG = el('g', {}, tgt); const wedges = [];
KEYS.forEach((k, i) => {
  const a0 = (i - 0.5) * Math.PI / 6, a1 = (i + 0.5) * Math.PI / 6, r0 = R * 0.72, r1 = R;
  const P = (r, a) => `${r * Math.sin(a)} ${-r * Math.cos(a)}`;
  wedges.push(el('path', { d: `M${P(r1, a0)}A${r1} ${r1} 0 0 1 ${P(r1, a1)}L${P(r0, a1)}A${r0} ${r0} 0 0 0 ${P(r0, a0)}Z`, fill: i % 2 ? '#efe4cc' : '#f8f1df', stroke: '#173d32', 'stroke-width': 0.7 }, ringG));
  const t = el('text', { x: R * 0.86 * Math.sin(i * Math.PI / 6), y: -R * 0.86 * Math.cos(i * Math.PI / 6), class: 'splash-note', 'font-size': 6.6 }, ringG); t.textContent = k;
});
el('circle', { r: R * 0.72, fill: '#d75a43' }, tgt); el('circle', { r: R * 0.5, fill: '#f8f1df' }, tgt);
el('circle', { r: R * 0.3, fill: '#27614d' }, tgt); el('circle', { r: R * 0.1, fill: '#d75a43' }, tgt);
const ripple = el('circle', { fill: 'none', stroke: '#93381a', 'stroke-width': 1.5, opacity: 0 }, world);
// Both views share a tip and a tip-to-nock length in guitar coordinates.
const arrow = el('g', {}, world);
const embeddedLength = R * 0.52;
const rearLength = Math.hypot(9, 35);
const rearAngle = Math.atan2(35, 9) * 180 / Math.PI;
const stuck = el('g', { opacity: 0, transform: 'scale(' + (1 / 46.5) + ')' }, arrow);
el('path',{d:'M0 0H46',stroke:'#49311e','stroke-width':2.4,'stroke-linecap':'round'},stuck);
el('path',{d:'M31 0l7-4h7l-5 4Z',fill:'#d75a43'},stuck);
el('path',{d:'M31 0l7 3.6h7l-5-3.6Z',fill:'#93381a'},stuck);
el('path',{d:'M44 0h2.5',stroke:'#27614d','stroke-width':2.8},stuck);

// Local origin is the tip. The oblique rear view keeps a visible length of shaft.
const rear = el('g', { transform: `rotate(${-rearAngle}) scale(${1 / rearLength})` }, arrow);
el('path',{d:'M0 0L3 5l-3-1-2 2Z',fill:'#173d32'},rear);
el('path',{d:'M0 2L10.5 35l-3.3 1Z',fill:'#513720'},rear);
const vanes = ['#9e422b','#d76548','#b85234'].map(fill => el('path',{fill,stroke:'#813d29','stroke-width':0.45,'stroke-linejoin':'round'},rear));
el('ellipse',{cx:9,cy:35,rx:2.6,ry:2.1,fill:'#27614d',stroke:'#173d32','stroke-width':0.7},rear);
el('path',{d:'M7.8 35h2.4',stroke:'#f8f1df','stroke-width':0.7},rear);
const word = el('text', { x: VX, y: 290, class: 'splash-word', opacity: 0 }, svg); word.textContent = 'Robin Guitar';

const DUR = 3.0;
function render(t) {
  // Scene 1: draw (0–0.55), release and whip (0.55–0.8)
  const draw = easeOut(seg(t, 0.05, 0.55)), loose = t >= 0.55;
  const rx = wide ? 195 : 62, ry = VY;
  robin.setAttribute('transform', `translate(${rx} ${ry}) scale(1.05)`);
  bowString.setAttribute('d', `M30-32L${30 - (loose ? 0 : 18 * draw)} 0L30 32`);
  const fly = easeIn(seg(t, 0.55, 0.8));
  const ax = rx + (30 - 18 * draw + 30) * 1.05 + fly * 160;
  sideArrow.setAttribute('transform', `translate(${ax} ${ry}) scale(1.05)`);
  whoosh.setAttribute('transform', `translate(${rx + 30 + fly * 160} ${ry})`); whoosh.setAttribute('opacity', loose && t < 0.8 ? 1 : 0);
  const whip = easeIn(seg(t, 0.62, 0.82));
  s1.setAttribute('transform', `translate(${-whip * 140} 0)`); s1.setAttribute('opacity', 1 - seg(t, 0.68, 0.82));

  // Scene 2: approach (0.8–1.85), the arrow goes in (1.85–2.05), pull back (2.15–2.75)
  s2.setAttribute('opacity', seg(t, 0.72, 0.86));
  const ap = seg(t, 0.8, 1.85);
  let scale = 0.03 + 1.6 * Math.pow(ap, 3.2); // perspective: slow far away, fast close up
  const back = easeInOut(seg(t, 2.13, 2.82));
  scale = scale * (1 - back) + (wide ? 0.37 : 0.39) * back;
  const wy = VY + back * (wide ? 39 : 29);
  const wx = VX - (wide ? back * 91 : 0);
  const hit = seg(t, 2.02, 2.36);
  const shake = hit > 0 && hit < 1 ? Math.sin(hit * 34) * 3 * (1 - hit) : 0;
  world.setAttribute('transform', `translate(${wx + shake} ${wy}) rotate(${-7 * back}) scale(${scale})`);
  stringGeometry.forEach(({path, fixed, xn, xs}, i) => {
    const vibration = Math.sin(hit * 45) * (1 - hit) * (2.8 - i * 0.3);
    path.setAttribute('d', `${fixed}Q${(xn + xs) / 2 + vibration} ${(NUT + SADDLE) / 2} ${xs} ${SADDLE}`);
  });
  ripple.setAttribute('r', R * (0.12 + 0.9 * hit)); ripple.setAttribute('opacity', hit > 0 && hit < 1 ? 1 - hit : 0);

  // speed streaks: radial lines flowing outwards from the target
  const speed = t > 0.8 && t < 1.95 ? 0.35 + ap * 0.9 : 0;
  rays.setAttribute('opacity', speed ? Math.min(1, 0.4 + ap) * (1 - seg(t, 1.8, 1.95)) : 0);
  for (const r of RAYS) {
    const ph = (r.o + t * (0.8 + ap * 3.5)) % 1, d0 = 30 + ph * 190, d1 = d0 + 14 + ph * 40;
    r.line.setAttribute('x1', VX + Math.cos(r.a) * d0); r.line.setAttribute('y1', VY + Math.sin(r.a) * d0);
    r.line.setAttribute('x2', VX + Math.cos(r.a) * d1); r.line.setAttribute('y2', VY + Math.sin(r.a) * d1);
  }

  const arrival = easeInOut(seg(t, 1.83, 2.02));
  const remaining = 1 - arrival;
  // In flight the camera follows the nock. At contact the guitar alone sets its size.
  const length = remaining * rearLength / scale + arrival * embeddedLength;
  const angle = remaining * rearAngle + arrival * 44;
  arrow.setAttribute('transform', `translate(${3 * remaining / scale} ${11 * remaining / scale}) rotate(${angle}) scale(${length})`);
  rear.setAttribute('opacity', remaining);
  stuck.setAttribute('opacity', arrival);
  // Foreshorten each feather around the same shaft. Limit roll to a quarter turn.
  vanes.forEach((v, i) => {
    const angle = i * 2 * Math.PI / 3 + 0.2 + ap * 1.25;
    const x = Math.cos(angle) * 9, y = Math.sin(angle) * 4;
    v.setAttribute('d', `M4.6 17.8L${6 + x} ${23 + y}L${8.4 + x} ${31 + y}Q${8 + x * 0.4} ${30 + y} 8.6 33Z`);
  });

  word.setAttribute('x',wide ? 317 : VX);
  word.setAttribute('y',wide ? 148 : 292);
  word.style.fontSize = wide ? '35px' : '22px';
  word.setAttribute('opacity', easeOut(seg(t, 2.5, 2.95)));
}


const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const SHORT_FROM = 2.1; // seconds into the intro where the short version starts
const started = performance.now() - (shortIntro ? SHORT_FROM * 1000 : 0);
const endHoldMs = 800;
let holdTimer = 0;
let frame = 0;
let finished = reduced.matches;
const observer = new MutationObserver(handoff);
const fallback = setTimeout(close, 12000);
function close() {
  cancelAnimationFrame(frame);
  clearTimeout(fallback);
  clearTimeout(holdTimer);
  observer.disconnect();
  phoneViewport.removeEventListener('change', resize);
  reduced.removeEventListener('change', motionChange);
  root.inert = false;
  layer.remove();
}
function handoff() {
  if (finished && !root.querySelector('.app-loading')) close();
}
function skip() {
  finished = true;
  cancelAnimationFrame(frame);
  render(DUR);
  handoff();
}
function resize() {
  sizeScene();
  render(finished ? DUR : Math.min(DUR, (performance.now() - started) / 1000));
}
function motionChange(event) { if (event.matches) skip(); }
function tick(now) {
  const t = Math.min(DUR, (now - started) / 1000);
  render(t);
  if (t < DUR) frame = requestAnimationFrame(tick);
  else {
    holdTimer = setTimeout(() => {
      finished = true;
      handoff();
    }, endHoldMs);
  }
}
phoneViewport.addEventListener('change', resize);
reduced.addEventListener('change', motionChange);
observer.observe(root, {childList:true});
layer.onclick = skip; // a tap anywhere also skips
const skipButton = layer.querySelector('.splash-skip');
render(finished ? DUR : shortIntro ? SHORT_FROM : 0);
layer.hidden = false;
root.inert = true;
if (!finished) frame = requestAnimationFrame(tick);
else if (skipButton) skipButton.hidden = true; // reduced motion: nothing to skip
skipButton?.focus({ preventScroll: true });
handoff();
})();
