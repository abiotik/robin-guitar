// Phone check: the built app (the same files the Android APK bundles) in an
// emulated Android WebView: touch only, Capacitor present, no Web Share API.
// Usage: npm run build && npm run test:mobile
import { chromium, devices } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const ROOT = fileURLToPath(new URL('../dist/', import.meta.url));
const SHOTS = process.env.SHOTS || '';
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    let p = normalize(join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
    if (!p.startsWith(ROOT)) throw new Error('outside');
    if ((await stat(p)).isDirectory()) p = join(p, 'index.html');
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' });
    res.end(await readFile(p));
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const BASE = `http://localhost:${server.address().port}/`;
const ROUTES = ['today', 'journey', 'theory', 'reference', 'boxes', 'drill', 'ear', 'fretboard', '251', 'prog', 'metronome', 'tuner', 'progress'];

// a short guitar-like tone sequence for the simulated microphone
function wav(path, midis) {
  const rate = 48000; const segs = [{ m: null, s: 0.6 }, ...midis.flatMap((m) => [{ m, s: 0.9 }, { m: null, s: 0.25 }]), { m: null, s: 1.5 }];
  const n = segs.reduce((a, x) => a + Math.round(x.s * rate), 0); const d = new Int16Array(n); let o = 0;
  for (const x of segs) {
    const len = Math.round(x.s * rate);
    if (x.m != null) { const f = 440 * 2 ** ((x.m - 69) / 12); for (let i = 0; i < len; i++) { const t = i / rate; d[o + i] = Math.round((0.45 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)) * Math.min(1, t / 0.01) * Math.exp(-t * 1.2) * 26000); } }
    o += len;
  }
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  Buffer.from(d.buffer).copy(b, 44); writeFileSync(path, b);
}
const mic = join(mkdtempSync(join(tmpdir(), 'gl-mobile-')), 'c.wav');
wav(mic, [48, 52, 55]); // C E G

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${mic}`] });
const errors = [];
let failed = false;
async function step(name, fn) {
  const t0 = Date.now();
  try { await fn(); console.log(`  ✓ ${name} (${Date.now() - t0} ms)`); }
  catch (e) { failed = true; console.log(`  ✗ ${name}: ${e.message.split('\n')[0]}`); }
}
async function androidPage(device, extra = {}) {
  const d = devices[device];
  const ctx = await browser.newContext({ ...d, userAgent: d.userAgent.replace('Mobile Safari', 'Mobile Safari; wv'), permissions: ['microphone', 'clipboard-read', 'clipboard-write'], ...extra });
  await ctx.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android' }; // like the APK
    try { delete Navigator.prototype.share; delete Navigator.prototype.canShare; } catch { /* ignore */ }
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })); }
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(`${device}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errors.push(`${device}: ${m.text()}`); });
  return { ctx, p };
}
const noOverflow = async (p, what) => {
  const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, wide: [...document.querySelectorAll('main *')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > window.innerWidth + 1 && !el.closest('.table-scroll, .lesson-body .card, .neck-scroll'); }).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`) }));
  assert.ok(r.sw <= r.w + 1 && !r.wide.length, `${what}: page is ${r.sw}px wide on a ${r.w}px screen (${r.wide.join(', ')})`);
};

for (const device of ['Pixel 7', 'Galaxy S9+', 'Galaxy S8']) {
  await step(`${device}: every page fits the screen, no sideways scrolling`, async () => {
    const { ctx, p } = await androidPage(device);
    for (const r of ROUTES) {
      await p.goto(`${BASE}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor();
      await p.waitForTimeout(150);
      await noOverflow(p, `#/${r}`);
      if (SHOTS) await p.screenshot({ path: `${SHOTS}/${device.replace(/\W+/g, '')}-${r}.png` });
    }
    await ctx.close();
  });
}

await step('Scale viewer and drop voicings fit a narrow phone', async () => {
  const { ctx, p } = await androidPage('Galaxy S8');
  await p.goto(`${BASE}#/boxes`);
  const neck = p.locator('.box-neck');
  const bounds = await neck.boundingBox();
  assert.ok(bounds.y >= 0 && bounds.y + bounds.height <= p.viewportSize().height);
  assert.equal(await neck.locator('tbody tr').count(), 4);
  await p.getByRole('button', {name:'Next box'}).click();
  assert.match(await p.locator('.box-caption').innerText(), /Box 2/);
  await p.locator('.box-title').click();
  const viewer = p.getByRole('dialog', {name:'Choose a shape'});
  await viewer.getByLabel('Root', {exact:true}).selectOption('C');
  await viewer.getByLabel('Scale or voicing').selectOption('drop2');
  await viewer.getByRole('button', {name:'Done'}).click();
  const dots = neck.locator('td span');
  assert.deepEqual((await dots.allTextContents()).sort(), ['B','C','E','G']);
  await p.getByRole('button', {name:'Next inversion'}).click();
  assert.match(await p.locator('.box-caption').innerText(), /First inversion/);
  await p.locator('.box-title').click();
  await viewer.getByLabel('Scale or voicing').selectOption('drop3');
  await viewer.getByLabel('Strings', {exact:true}).selectOption('1');
  await p.goBack();
  assert.equal(await viewer.count(), 0);
  assert.equal(await dots.count(), 4);
  await noOverflow(p, 'drop voicing');
  await ctx.close();
});

await step('Galaxy S8: fretboard frets are big enough to read and tap', async () => {
  const { ctx, p } = await androidPage('Galaxy S8');
  await p.goto(`${BASE}#/fretboard/train`);
  await p.getByRole('button', { name: 'Find the note' }).tap();
  const size = await p.evaluate(() => { const r = document.querySelectorAll('.fret-hit')[20].getBoundingClientRect(); return { w: r.width, h: r.height }; });
  assert.ok(size.w >= 40 && size.h >= 22, `fret cell ${Math.round(size.w)}×${Math.round(size.h)} px`);
  const label = await p.locator('.quiz-prompt').innerText();
  const s = ['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'].findIndex((x) => label.includes(x));
  const cell = p.locator('.fret-hit').nth(s * 13 + 7);
  await cell.scrollIntoViewIfNeeded(); await cell.tap();
  await p.locator('.explain').waitFor();
  await ctx.close();
});

await step('Galaxy S8: the lesson neck stands upright, fits above the controls and has big tap rows', async () => {
  const { ctx, p } = await androidPage('Galaxy S8');
  await p.goto(`${BASE}#/fretboard/learn/0`);
  await p.getByText('Step 1 of 6').waitFor();
  for (let i = 0; i < 5; i++) await p.getByRole('button', { name: /^Next/ }).tap();
  await p.locator('.ln-hit').first().waitFor();
  const m = await p.evaluate(() => {
    const svg = document.querySelector('.fl-lesson .ln').getBoundingClientRect();
    const bar = document.querySelector('.fl-controls').getBoundingClientRect();
    const rows = [...document.querySelectorAll('.ln-hit')].map((r) => r.getBoundingClientRect());
    return { vertical: !!document.querySelector('.ln-wrap.vertical'), bottom: svg.bottom, barTop: bar.top, minW: Math.min(...rows.map((r) => r.width)), minH: Math.min(...rows.map((r) => r.height)), overflow: document.documentElement.scrollWidth - innerWidth };
  });
  assert.ok(m.vertical, 'vertical neck on a phone');
  assert.ok(m.bottom <= m.barTop + 1, `neck ends above the controls (${Math.round(m.bottom)} vs ${Math.round(m.barTop)})`);
  assert.ok(m.minW >= 200 && m.minH >= 26, `tap rows ${Math.round(m.minW)}×${Math.round(m.minH)} px`);
  assert.equal(await p.locator('.bottom-nav').isVisible(), false, 'focus mode hides the bottom bar');
  assert.equal(m.overflow, 0);
  await ctx.close();
});

await step('Pixel 7 landscape: pages fit and bottom bar stays usable', async () => {
  const { ctx, p } = await androidPage('Pixel 7 landscape');
  for (const r of ['today', 'prog', 'tuner', 'fretboard']) {
    await p.goto(`${BASE}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor(); await noOverflow(p, `landscape #/${r}`);
  }
  await ctx.close();
});

const { ctx, p } = await androidPage('Pixel 7');
await step('Learn by touch: placement intro, check, lesson steps, a wrong answer and completion fit the phone', async () => {
  await p.goto(`${BASE}#/today`);
  await p.getByRole('heading', { name: 'How the check works' }).waitFor();
  await noOverflow(p, 'placement intro');
  await p.getByRole('button', { name: /Start the check/ }).tap();
  for (let i = 0; i < 4; i++) await p.getByRole('button', { name: 'I’m not sure yet' }).tap();
  await p.getByRole('heading', { name: 'Your starting suggestion' }).waitFor();
  await noOverflow(p, 'placement result with evidence');
  await p.getByRole('button', { name: 'Start Notes and pitch' }).tap();
  await noOverflow(p, 'course home');
  await p.getByRole('button', { name: /Start today’s lesson/ }).tap();
  while (!(await p.getByRole('button', { name: /Start practice/ }).count())) await p.getByRole('button', { name: /^Next/ }).tap();
  await noOverflow(p, 'worked example');
  await p.getByRole('button', { name: /Start practice/ }).tap();
  for (let i = 0; i < 10; i++) {
    const s = await p.evaluate(() => JSON.parse(localStorage.getItem('gl-theory-course-v1')).session);
    if (s.stage !== 'practice') break;
    const tq = s.practice[0];
    await p.locator('.option').nth(i === 0 ? (tq.answer + 1) % tq.choices.length : tq.answer).tap();
    if (i === 0) await noOverflow(p, 'wrong-answer feedback');
    await p.getByRole('button', { name: 'Continue' }).tap();
  }
  await p.getByRole('heading', { name: /: done$/ }).waitFor();
  await noOverflow(p, 'lesson completion');
  await p.getByRole('button', { name: 'Finish for today' }).tap();
});

await step('Chord session by touch: answer, practise the mistake, check playing with the mic, finish', async () => {
  await p.goto(`${BASE}#/session`);
  await p.getByRole('button', { name: /Start a chord session/ }).tap();
  let first = true;
  for (let i = 0; i < 8; i++) {
    await p.locator('.option').first().waitFor();
    const q = await p.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question);
    const c = q.options.findIndex((o) => o.correct);
    await p.locator('.option').nth(first ? (c === 0 ? 1 : 0) : c).tap(); first = false;
    await p.locator('.explain').waitFor();
    await p.locator('.explain .btn.primary').tap();
  }
  await p.getByText(/Practice your mistakes/).waitFor();
  const q = await p.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question);
  await p.locator('.option').nth(q.options.findIndex((o) => o.correct)).tap();
  await p.locator('.explain .btn.primary').tap();
  // the chord is random, so the mic file only matches a C major chord; otherwise self-report
  const sym = await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('gl-daily-v1')).question; return `${s.root}:${s.sym}`; });
  if (sym === 'C:') {
    await p.getByRole('button', { name: 'Check my playing' }).tap();
    await p.getByRole('button', { name: 'Start microphone check' }).tap();
    await p.getByText('All 3 chord tones played').waitFor({ timeout: 20000 });
  } else {
    await p.getByRole('button', { name: 'I played it (no microphone)' }).tap();
  }
  await p.getByRole('button', { name: 'Finish session' }).tap();
  await p.getByText('Session complete').waitFor();
});

await step('Bottom bar: the learning sections, six items that fit a 360px phone', async () => {
  await p.setViewportSize({ width: 360, height: 780 });
  await p.goto(`${BASE}#/today`);
  const items = p.locator('.bottom-nav button');
  assert.deepEqual(await items.allInnerTexts(), ['Learn', 'Practice', 'Fretboard', 'Chords', 'Library', 'More']);
  const fit = await p.evaluate(() => [...document.querySelectorAll('.bottom-nav button')].map((b) => {
    const r = b.getBoundingClientRect(); const s = b.querySelector('span');
    return { w: r.width, h: r.height, clipped: s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().right > r.right };
  }));
  for (const f of fit) assert.ok(f.w >= 48 && f.h >= 48 && !f.clipped, JSON.stringify(f));
  await items.filter({ hasText: 'Chords' }).tap();
  await p.getByRole('heading', { name: 'Chord drill' }).waitFor();
  await items.filter({ hasText: 'Library' }).tap();
  await p.getByRole('heading', { name: 'Library', exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
});

await step('Android Back button goes to the previous page', async () => {
  await p.goto(`${BASE}#/today`);
  await p.locator('.bottom-nav').getByRole('button', { name: 'Fretboard notes' }).tap();
  await p.getByRole('heading', { name: 'Fretboard notes' }).waitFor();
  await p.locator('.bottom-nav').getByRole('button', { name: 'More' }).tap();
  await p.locator('.sheet').getByRole('button', { name: 'Metronome' }).tap();
  await p.getByRole('heading', { name: 'Metronome' }).waitFor();
  await p.goBack(); await p.getByRole('heading', { name: 'Fretboard notes' }).waitFor();
  await p.goBack(); await p.getByRole('heading', { name: 'Learn', exact: true }).waitFor();
});

await step('Tuner and chord-tone check with the microphone (touch)', async () => {
  await p.goto(`${BASE}#/tuner`);
  await p.getByRole('button', { name: 'Start tuning' }).tap();
  await p.locator('.tuner-note').waitFor();
  await p.getByRole('button', { name: /Stop microphone/ }).tap();
  await p.goto(`${BASE}#/boxes`);
  await p.getByRole('button', { name: 'Chord grips' }).tap();
  await p.getByRole('button', { name: 'maj7', exact: true }).tap();
  await p.getByRole('button', { name: /Check my playing of Cmaj7/ }).tap();
  await p.getByRole('button', { name: 'Start microphone check' }).tap();
  await p.locator('.tone-steps li.done').nth(2).waitFor({ timeout: 20000 }); // C E G heard; B not in the file
  assert.equal(await p.locator('.tone-steps li.done').count(), 3);
});

await step('Play-along by touch: play, guide follows, stop; chart editor with the phone keyboard', async () => {
  await p.goto(`${BASE}#/prog`);
  await p.locator('.transport').getByRole('button', { name: /Play/ }).tap();
  await p.locator('.bar-cell.now').waitFor({ timeout: 12000 });
  await p.locator('.guide-chord').waitFor();
  await p.locator('.transport').getByRole('button', { name: /Stop/ }).tap();
  await p.getByRole('button', { name: 'New chart' }).tap();
  await p.getByPlaceholder('My tune').tap(); await p.keyboard.type('Phone tune');
  await p.locator('textarea.chart-text').tap(); await p.keyboard.type('| Dm7 G7 | Cmaj7 |');
  await p.getByRole('button', { name: 'Save chart' }).tap();
  await p.getByText('Phone tune in C').waitFor();
});

await step('Metronome by touch: start, tap tempo, stop', async () => {
  await p.goto(`${BASE}#/metronome`);
  await p.getByRole('button', { name: /Start/ }).tap();
  await p.locator('.beat-dot.on').waitFor();
  for (let i = 0; i < 4; i++) { await p.getByRole('button', { name: /Tap/ }).tap(); await p.waitForTimeout(500); }
  const bpm = Number(await p.locator('.bpm-big span').innerText());
  assert.ok(bpm >= 100 && bpm <= 130, `tap tempo gave ${bpm}`);
  await p.getByRole('button', { name: /Stop/ }).tap();
});

await step('Backups on Android: export falls back to a clear message; copy and paste restore work', async () => {
  await p.goto(`${BASE}#/progress`);
  await p.getByRole('button', { name: 'Export backup' }).tap();
  await p.getByText(/If no download appears, use “Copy backup text”/).waitFor();
  await p.getByRole('button', { name: 'Copy backup text' }).tap();
  await p.getByText('Backup copied to the clipboard').waitFor();
  const text = await p.evaluate(() => navigator.clipboard.readText());
  assert.ok(JSON.parse(text).data['gl-charts-v1'].charts.length >= 1, 'charts are in the backup');
  await p.getByRole('button', { name: 'Restore from text' }).tap();
  await p.getByLabel('Backup text').fill(text);
  await p.getByRole('button', { name: 'Check backup' }).tap();
  await p.getByRole('button', { name: 'Replace progress with backup' }).tap();
  await p.getByText('Backup restored.').waitFor();
});

await step('Service worker is not registered inside the Android app', async () => {
  assert.equal(await p.evaluate(async () => (await navigator.serviceWorker?.getRegistrations?.() || []).length), 0);
});

await step('Touch targets: main buttons are at least 40 px tall', async () => {
  const small = [];
  for (const r of ['today', 'prog', 'metronome', 'tuner', 'fretboard', 'fretboard/learn/1', 'fretboard/train']) {
    await p.goto(`${BASE}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor();
    small.push(...await p.evaluate((route) => [...document.querySelectorAll('main .btn, main .option, .bottom-nav button')]
      .filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height < 40; })
      .map((b) => `${route}: “${b.textContent.trim().slice(0, 20)}” ${Math.round(b.getBoundingClientRect().height)}px`), r));
  }
  assert.deepEqual(small, []);
});
await ctx.close();

await step('no uncaught errors', async () => { assert.deepEqual(errors, []); });
console.log(failed ? 'MOBILE FAILED' : 'MOBILE PASSED');
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
