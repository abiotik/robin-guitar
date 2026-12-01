// End-to-end check of the built web app in a real browser.
// Usage: npm run build && npm run test:e2e   (needs `npx playwright install chromium` once)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../dist/', import.meta.url));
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

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const errors = [];
const results = [];
async function step(name, fn) {
  const t0 = Date.now(); try { await fn(); results.push(`  ✓ ${name}`); console.log(`  ✓ ${name} (${Date.now() - t0} ms)`); }
  catch (e) { results.push(`  ✗ ${name}: ${e.message.split("\n")[0]}`); console.log(`  ✗ ${name}: ${e.message.split("\n")[0]}`); process.exitCode = 1; }
}
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errors.push(m.text()); });
page.setDefaultTimeout(8000);

await step('First launch: welcome screen only, then Guitar basics as one-idea cards', async () => {
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'Where should we start?' }).waitFor();
  assert.equal(await page.locator('.bottom-nav, .sidebar').count(), 0, 'no app navigation on the welcome screen');
  await page.getByRole('button', { name: /I’ve never played/ }).click();
  await page.getByRole('heading', { name: 'Guitar basics' }).waitFor();
  await page.getByRole('button', { name: /Start the first lesson/ }).click();
  await page.getByText('Lesson 1 of 10 · Step 1 of 6').waitFor();
  await page.keyboard.press('ArrowRight'); // a foot pedal or arrow key turns the card
  await page.getByText('Step 2 of 6').waitFor();
  await page.locator('.basics-card .fret-diagram').waitFor();
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: /^Next/ }).click();
  await page.getByRole('heading', { name: 'How do you play an open string?' }).waitFor();
  await page.getByRole('button', { name: /Pluck it without pressing/ }).click();
  await page.getByRole('button', { name: /Try it on the guitar/ }).click();
  await page.getByRole('button', { name: /I played it/ }).click();
  await page.getByRole('heading', { name: 'Next: Keep a steady beat' }).waitFor();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-foundations-v1')));
  assert.equal(saved.completed, 1);
  assert.equal(saved.active, true);
  // Back to a clean first launch for the placement path below.
  await page.evaluate(() => localStorage.clear());
});

await step('Theory course: placement, generated daily drill with retry, Journey link and the Today switch', async () => {
  await page.goto(BASE);
  const button = name => page.getByRole('button', { name, exact: true });
  const plan = () => page.evaluate(() => JSON.parse(localStorage.getItem('gl-theory-course-v1')));
  await page.getByRole('button', { name: /Take a 2-minute check/ }).click();
  await button('I’m not sure yet').click();
  await page.reload();
  await page.getByRole('heading', { name: /What does the ♭/ }).waitFor();
  await button('I’m not sure yet').click();
  await page.getByRole('heading', { name: 'Notes and pitch' }).waitFor();
  await page.getByText('Half and whole steps by ear').first().waitFor();
  await button('Choose this course').click();
  await page.getByText('Why notes and pitch matters').waitFor();
  assert.ok(await page.locator('details.course-intro').evaluate(d => d.open), 'intro is open before the first lesson');
  await button('Start daily lesson').click();
  await page.getByRole('heading', { name: 'The seven note letters' }).waitFor();
  await button('Try the daily drill').click();
  let p = await plan();
  assert.equal(p.queue.length, 4, 'four new questions and no review yet');
  assert.ok(p.queue.every(q => q.lesson === 'letters'));
  // miss the first question on purpose: it returns as a similar question
  await button(p.queue[0].choices[(p.queue[0].answer + 1) % 3]).click();
  await page.getByText('Let’s work it out').waitFor();
  await button('Practise it again').click();
  p = await plan();
  assert.equal(p.queue.length, 4);
  assert.ok(p.queue.at(-1).retry && p.queue.at(-1).lesson === 'letters');
  await page.reload();
  for (let i = 0; i < 10; i++) {
    p = await plan();
    if (!p.queue.length) break;
    if (p.queue[0].retry) await page.getByText(/A similar question/).waitFor();
    await button(p.queue[0].choices[p.queue[0].answer]).click();
    await page.getByText('Correct', { exact: true }).waitFor();
    await page.getByRole('button', { name: /Next question|Finish daily drill/ }).click();
  }
  await page.getByRole('heading', { name: 'Half steps and whole steps' }).waitFor();
  p = await plan();
  assert.deepEqual(p.finished, ['letters']);
  // the course links to the matching Journey level
  await button('Practise Half and whole steps by ear in the Journey').click();
  await page.getByText('From your theory course').waitFor();
  await page.getByRole('heading', { name: 'Major 2nd', level: 2 }).waitFor();
  await page.goto(`${BASE}#/today`);
  await button('Retake placement').click();
  const { COURSES } = await import('../src/theoryCourses.js');
  for (const q of COURSES.flatMap(c => c.placement || [])) await button(q.choices[q.answer]).click();
  await page.getByRole('heading', { name: 'Jazz harmony in context' }).waitFor();
  await button('Choose this course').click();
  await page.getByRole('heading', { name: 'Hear a chord resolve' }).waitFor();
  const placed = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-journey-v1')).placed);
  assert.deepEqual(placed, { ear: 'ear-M2', scales: 'sc-major', chords: 'nine' });
  await page.getByText('Explore all theory courses').click();
  await button('Open Notes and pitch').click();
  await page.getByRole('heading', { name: 'Half steps and whole steps' }).waitFor();
  await button('Repeat The seven note letters').waitFor();
  // Journey's chord path now starts at the placed level
  await page.goto(`${BASE}#/journey`);
  await page.getByRole('button', { name: 'Chords', exact: true }).click();
  await page.getByRole('heading', { name: '9th chords', level: 2 }).waitFor();
  // the Today switch is always visible
  await page.goto(`${BASE}#/today`);
  await button('Chord practice').click();
  await page.getByRole('heading', { name: 'Your practice', level: 1 }).waitFor();
  await button('Theory course').click();
  await page.getByRole('heading', { name: 'Notes and pitch', level: 1 }).waitFor();
  await button('Chord practice').click();
});

await step('Today: full session with keyboard', async () => {
  await page.goto(`${BASE}#/today`);
  await page.getByRole('button', { name: /Start today|Start learning/ }).click();
  for (let i = 0; i < 8; i++) {
    await page.locator('.option').first().waitFor();
    const correct = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question.options.findIndex((o) => o.correct));
    await page.keyboard.press(String(correct + 1));
    await page.locator('.explain').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.getByRole('button', { name: 'I played it' }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
  await page.getByText('Session complete').waitFor();
});

await step('Today: missed question returns until answered correctly', async () => {
  await page.getByRole('button', { name: 'Another session' }).click();
  let missed;
  for (let i = 0; i < 8; i++) {
    await page.locator('.option').first().waitFor();
    const q = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question);
    const correct = q.options.findIndex(o => o.correct);
    if (i === 0) missed = q.prompt;
    await page.locator('.option').nth(i === 0 ? (correct === 0 ? 1 : 0) : correct).click();
    await page.locator('.explain').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.getByText(/Practice your mistakes/).waitFor();
  assert.equal(await page.locator('.quiz-prompt').innerText(), missed);
  let q = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question);
  let correct = q.options.findIndex(o => o.correct);
  await page.locator('.option').nth(correct === 0 ? 1 : 0).click();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.quiz-prompt').innerText(), missed);
  q = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question);
  correct = q.options.findIndex(o => o.correct);
  await page.locator('.option').nth(correct).click();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'I played it' }).waitFor();
  await page.getByRole('button', { name: 'I played it' }).click();
  await page.getByRole('button', { name: 'Finish session' }).click();
});

await step('Today: wrong answers explain the mistake', async () => {
  await page.getByRole('button', { name: 'Another session' }).click();
  const opts = page.locator('.option');
  await opts.first().waitFor();
  const n = await opts.count();
  for (let i = 0; i < n; i++) {
    // pick an option that is wrong: read the stored session to find it
    const correctIdx = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-daily-v1')).question.options.findIndex((o) => o.correct));
    const wrong = correctIdx === 0 ? 1 : 0;
    await opts.nth(wrong).click();
    break;
  }
  await page.getByText('Not quite').waitFor();
  assert.ok((await page.locator('.explain li').count()) >= 1);
});

await step('Journey: mastery session answers and advances', async () => {
  await page.goto(`${BASE}#/journey`);
  await page.getByRole('button', { name: 'Continue learning' }).click();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('2');
    await page.locator('.explain').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.getByRole('button', { name: 'Path' }).click();
  await page.getByRole('heading', { name: 'Journey' }).waitFor();
});

await step('Hash routing: Back returns to the previous page', async () => {
  await page.goto(`${BASE}#/theory`);
  await page.getByRole('button', { name: 'Metronome' }).first().click();
  await page.getByRole('heading', { name: 'Metronome' }).waitFor();
  await page.goBack();
  await page.getByRole('heading', { name: 'Theory' }).waitFor();
});

await step('Metronome: Space starts and stops, beats light up', async () => {
  await page.goto(`${BASE}#/metronome`);
  await page.getByRole('heading', { name: 'Metronome' }).click();
  await page.keyboard.press(' ');
  await page.locator('.beat-dot.on').waitFor();
  await page.keyboard.press(' ');
  await page.getByRole('button', { name: /Start/ }).waitFor();
});

await step('Play-along: count-in then the bar highlight moves', async () => {
  await page.goto(`${BASE}#/prog`);
  await page.locator('.transport').getByRole('button', { name: /Play/ }).click();
  await page.locator('.bar-cell.now').waitFor({ timeout: 10000 });
  await page.locator('.transport').getByRole('button', { name: /Stop/ }).click();
  await page.waitForFunction(() => !document.querySelector('.bar-cell.now'));
});

await step('Play-along: tempo is exact on the first play after a tempo change', async () => {
  // v3 played the first chart after any tempo change at bpm²/previous bpm.
  await page.goto(`${BASE}#/prog`);
  await page.getByLabel('Tempo').focus();
  await page.keyboard.press('End'); // 300 bpm → one bar = 0.8 s
  await page.getByRole('button', { name: 'Count-in' }).click(); // count-in off
  await page.locator('.transport').getByRole('button', { name: /Play/ }).click();
  const gap = await page.evaluate(() => new Promise((resolve) => {
    const seen = [];
    const obs = new MutationObserver(() => {
      const now = document.querySelector('.bar-cell.now');
      const idx = now ? [...document.querySelectorAll('.bar-cell')].indexOf(now) : -1;
      if (idx >= 0 && seen[seen.length - 1]?.idx !== idx) seen.push({ idx, t: performance.now() });
      if (seen.length === 4) { obs.disconnect(); resolve((seen[3].t - seen[1].t) / 2); }
    });
    obs.observe(document.querySelector('.chart-grid'), { subtree: true, attributes: true });
  }));
  await page.locator('.transport').getByRole('button', { name: /Stop/ }).click();
  assert.ok(Math.abs(gap - 800) < 100, `bar length ${Math.round(gap)} ms, expected ≈800 ms`);
  await page.getByRole('button', { name: 'Count-in' }).click();
});

await step('Fretboard: string-by-string plan, landmarks and hints', async () => {
  await page.goto(`${BASE}#/fretboard`);
  await page.getByRole('heading', { name: 'Learn the neck string by string' }).waitFor();
  await page.getByText('Step 1 of 8').waitFor();
  await page.getByText(/All steps/).click();
  assert.equal(await page.getByRole('button', { name: '1. Low E string: the dots' }).getAttribute('aria-pressed'), 'true', 'new learners start on the low E dots');
  await page.getByText(/Landmarks on the low E string:.*3 G · 5 A · 7 B · 9 C♯ \/ D♭ · 12 E/).waitFor();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByText('Step 2 of 8').waitFor();
  await page.getByText(/Landmarks on the A string:.*3 C · 5 D · 7 E · 9 F♯ \/ G♭ · 12 A/).waitFor();
  const prompt = await page.locator('.quiz-prompt').innerText();
  assert.match(prompt, /string 5 · A, fret (0|3|5|7|9|12)\?/, 'dot-fret questions only');
  await page.locator('.option').first().click();
  await page.locator('.explain').getByText(/open string|dot landmark/).waitFor();
  await page.reload();
  await page.getByText('Step 2 of 8').waitFor();
  await page.getByText('How to remember the neck').click();
  await page.getByText(/E-shape barre/).waitFor();
  await page.getByText(/All steps/).click();
  await page.getByRole('button', { name: '8. All strings' }).click();
  await page.getByText('Step 8 of 8').waitFor();
});

await step('Fretboard: answering, then Next step shows a fresh question for the new step', async () => {
  await page.goto(`${BASE}#/fretboard`);
  await page.evaluate(() => localStorage.removeItem('gl-fret-plan'));
  await page.reload();
  await page.getByText('Step 1 of 8').waitFor();
  assert.match(await page.locator('.quiz-prompt').innerText(), /string 6 · low E/, 'step 1 asks about the low E string');
  await page.locator('.option').first().click();
  await page.locator('.explain').waitFor();
  await page.getByText(/All steps/).click();
  await page.getByRole('button', { name: 'Next step' }).click();
  await page.getByText('Step 2 of 8').waitFor();
  assert.match(await page.locator('.quiz-prompt').innerText(), /string 5 · A, fret (0|3|5|7|9|12)\?/, 'the answered low-E question is replaced by an A-string dot question');
  assert.equal(await page.locator('.explain').count(), 0, 'the previous answer and its explanation are cleared');
});

await step('Fretboard: find-the-note mode accepts a click', async () => {
  await page.goto(`${BASE}#/fretboard`);
  await page.getByRole('button', { name: 'Find the note' }).click();
  const label = await page.locator('.quiz-prompt').innerText();
  const stringIdx = ['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'].findIndex((s) => label.includes(s));
  assert.ok(stringIdx >= 0, label);
  await page.locator('.fret-hit').nth(stringIdx * 13 + 5).click();
  await page.locator('.explain').waitFor();
});

await step('Settings: light theme and left-handed fretboards', async () => {
  await page.goto(`${BASE}#/boxes`);
  const before = await page.locator('.fret-diagram text').first().getAttribute('x');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('radio', { name: 'Light' }).click();
  await page.getByRole('radio', { name: 'Left-handed' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  const after = await page.locator('.fret-diagram text').first().getAttribute('x');
  assert.notEqual(before, after, 'diagram mirrored');
});

await step('Progress: backup round-trip through “Restore from text”', async () => {
  await page.goto(`${BASE}#/progress`);
  const text = await page.evaluate(() => JSON.stringify({ app: 'Guitar Learner', version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(['gl-stats-v1', 'gl-journey-v1', 'gl-practice-v1', 'gl-daily-v1', 'gl-playing-v1'].map((k) => [k, JSON.parse(localStorage.getItem(k) || '{}')])) }));
  await page.getByRole('button', { name: 'Restore from text' }).click();
  await page.getByLabel('Backup text').fill(text);
  await page.getByRole('button', { name: 'Check backup' }).click();
  await page.getByRole('button', { name: 'Replace progress with backup' }).click();
  await page.getByText('Backup restored.').waitFor();
});

await step('Phone layout: bottom navigation and More sheet', async () => {
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const p = await phone.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(BASE);
  await p.evaluate(() => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })));
  await p.reload();
  await p.locator('.bottom-nav').getByRole('button', { name: 'More' }).tap();
  await p.locator('.sheet').getByRole('button', { name: 'Ear training' }).tap();
  await p.getByRole('heading', { name: 'Ear training' }).waitFor();
  await phone.close();
});


// ─── v4.1 features ──────────────────────────────────────────────────────
await step('Chart editor: errors, save, play with the scale guide, edit, delete', async () => {
  await page.evaluate(() => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })));
  await page.goto(`${BASE}#/prog`); await page.reload();
  await page.getByRole('button', { name: 'New chart' }).click();
  await page.getByPlaceholder('My tune').fill('Test changes');
  const text = page.locator('textarea.chart-text');
  await text.fill('| Dm7 G7 | Cmaj7 X | ');
  await page.locator('.chart-errors').getByText(/Bar 2/).waitFor();
  assert.ok(await page.getByRole('button', { name: 'Save chart' }).isDisabled(), 'cannot save with errors');
  await text.fill('| Dm7 G7 | Cmaj7 | % | A7b9 |');
  await page.locator('.chart-notes').getByText(/A7b9 played as A7/).waitFor();
  assert.equal(await page.locator('.chart-grid.preview .bar-cell').count(), 4);
  await page.getByRole('button', { name: 'Save chart' }).click();
  await page.getByText('Test changes in C').waitFor();
  // scale guide follows the selected bar
  await page.locator('.chart-grid .bar-cell').nth(3).click();
  await page.locator('.guide-chord', { hasText: 'A7' }).waitFor();
  await page.locator('.guide-scale', { hasText: 'Phrygian Dominant' }).waitFor(); // A7 resolves to Dm7 (bar 1 on repeat)
  await page.locator('.chart-grid .bar-cell').nth(0).locator('.chords span').nth(1).click();
  await page.locator('.guide-chord', { hasText: 'G7' }).waitFor();
  // transpose and play; the guide follows playback
  await page.getByLabel('Key').selectOption('Bb');
  await page.locator('.chart-grid .bar-cell').first().getByText('Cm7').waitFor();
  await page.getByRole('button', { name: 'Count-in' }).click();
  await page.locator('.transport').getByRole('button', { name: /Play/ }).click();
  await page.locator('.bar-cell.now').waitFor({ timeout: 10000 });
  await page.locator('.guide-chord', { hasText: /Cm7|F7|B♭maj7|G7/ }).waitFor();
  await page.locator('.transport').getByRole('button', { name: /Stop/ }).click();
  await page.getByRole('button', { name: 'Count-in' }).click();
  // edit + delete
  await page.getByRole('button', { name: 'Edit chart' }).click();
  await page.getByRole('button', { name: 'Delete chart' }).click();
  await page.getByRole('button', { name: /^Delete$/ }).click();
  await page.getByText('Jazz Blues in F').waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gl-charts-v1')).charts.length), 0);
});

await step('Chart editor: copy a standard to my charts keeps every chord', async () => {
  await page.getByLabel('Tune').selectOption({ label: 'Autumn Leaves' });
  await page.getByLabel('Key').selectOption('Eb');
  const before = await page.locator('.chart-grid .bar-cell .chords').allInnerTexts();
  await page.getByRole('button', { name: 'Copy to my charts' }).click();
  await page.getByRole('button', { name: 'Save chart' }).click();
  await page.getByText('Autumn Leaves (my copy) in E♭').waitFor();
  const after = await page.locator('.chart-grid .bar-cell .chords').allInnerTexts();
  assert.deepEqual(after, before);
  await page.getByRole('button', { name: 'Edit chart' }).click();
  await page.getByRole('button', { name: 'Delete chart' }).click();
  await page.getByRole('button', { name: /^Delete$/ }).click();
});

await step('Number fields accept typed values (tuner A4 = 442)', async () => {
  await page.goto(`${BASE}#/tuner`);
  const a4 = page.getByLabel('Reference A4 in hertz');
  await a4.fill('442'); await a4.press('Enter');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gl-settings-v1')).a4), 442);
  await a4.fill('999'); await a4.press('Enter');
  assert.equal(await a4.inputValue(), '466', 'clamped to range');
  await page.getByRole('button', { name: 'Reset to 440' }).click();
});

// Simulated microphone: Chrome plays a WAV file as the microphone input.
function wav(path, segments, rate = 48000) {
  // segments: [{ midi, cents, sec }] (midi null = silence); guitar-like tone with harmonics and decay
  const total = segments.reduce((n, s) => n + Math.round(s.sec * rate), 0);
  const data = new Int16Array(total);
  let o = 0;
  for (const seg of segments) {
    const n = Math.round(seg.sec * rate);
    if (seg.midi != null) {
      const f = 440 * 2 ** ((seg.midi - 69 + (seg.cents || 0) / 100) / 12);
      for (let i = 0; i < n; i++) {
        const t = i / rate; const env = Math.min(1, t / 0.01) * Math.exp(-t * 1.2);
        const v = 0.45 * Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t) + 0.12 * Math.sin(6 * Math.PI * f * t);
        data[o + i] = Math.round(v * env * 32767 * 0.8);
      }
    }
    o += n;
  }
  const buf = Buffer.alloc(44 + data.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + data.length * 2, 4); buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22); buf.writeUInt32LE(rate, 24);
  buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36);
  buf.writeUInt32LE(data.length * 2, 40); Buffer.from(data.buffer).copy(buf, 44);
  writeFileSync(path, buf);
}
const micBrowsers = [];
async function micPage(file, route) {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}`] });
  micBrowsers.push(b);
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  // settings exist before the first load, so no welcome dialog and no reload needed
  await ctx.addInitScript(() => { if (!localStorage.getItem('gl-settings-v1')) localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })); });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errors.push(m.text()); });
  p.setDefaultTimeout(10000);
  await p.goto(`${BASE}#/${route}`);
  await p.getByRole('heading', { level: 1 }).waitFor();
  return { b, p };
}
const tmp = mkdtempSync(join(tmpdir(), 'gl-mic-'));

await step('Microphone: tuner reads a low E played 20 cents flat', async () => {
  const file = join(tmp, 'e2.wav'); wav(file, [{ midi: 40, cents: -20, sec: 3 }]);
  const { b, p } = await micPage(file, 'tuner');
  await p.getByRole('button', { name: 'Start tuning' }).click();
  await p.locator('.tuner-note', { hasText: 'E' }).waitFor();
  const cents = await p.locator('.tuner-cents').innerText();
  const n = Number(cents.match(/(\d+) cents/)?.[1]);
  assert.ok(/flat/.test(cents) && n >= 12 && n <= 28, `tuner says “${cents}”`);
  await b.close();
});

await step('Microphone: chord-tone check hears C, E♭, G, B♭ for Cm7', async () => {
  const notes = [48, 51, 55, 58].flatMap((m) => [{ midi: m, sec: 0.9 }, { midi: null, sec: 0.25 }]);
  const file = join(tmp, 'cm7.wav'); wav(file, [{ midi: null, sec: 0.6 }, ...notes, { midi: null, sec: 1.5 }]);
  const { b, p } = await micPage(file, 'boxes');
  await p.getByRole('button', { name: 'Chord grips' }).click();
  await p.getByRole('button', { name: /Check my playing of Cm7/ }).click();
  await p.getByRole('button', { name: 'Start microphone check' }).click();
  await p.getByText('All 4 chord tones played ✓').waitFor({ timeout: 20000 });
  assert.equal(await p.locator('.tone-steps li.done').count(), 4);
  const played = await p.evaluate(() => JSON.parse(localStorage.getItem('gl-playing-v1'))['C:m7']);
  assert.equal(played.verified, 1);
  await b.close();
});

await step('Microphone: a wrong note does not pass the check', async () => {
  const file = join(tmp, 'wrong.wav'); wav(file, [{ midi: 49, sec: 2.5 }, { midi: null, sec: 0.5 }]); // C♯ instead of C
  const { b, p } = await micPage(file, 'boxes');
  await p.getByRole('button', { name: 'Chord grips' }).click();
  await p.getByRole('button', { name: /Check my playing of Cm7/ }).click();
  await p.getByRole('button', { name: 'Start microphone check' }).click();
  await p.getByText(/Heard C♯ — not C yet/).waitFor();
  await p.waitForTimeout(1500);
  assert.equal(await p.locator('.tone-steps li.done').count(), 0);
  await b.close();
});

await step('Microphone with real guitar recordings: tuner and Cdim7 chord-tone check', async () => {
  let ffmpeg = true; try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { ffmpeg = false; }
  if (!ffmpeg) { console.log('    (skipped: ffmpeg not installed)'); return; }
  const SAMPLES = new URL('../public/samples/guitar/', import.meta.url).pathname;
  const toWav = (inputs, out) => {
    // each sample: 1.1 s of the recording, then 0.3 s of silence
    const args = ['-v', 'quiet', '-y'];
    inputs.forEach((f) => args.push('-i', SAMPLES + f));
    const parts = inputs.map((_, i) => `[${i}:a]atrim=0:1.1,apad=pad_dur=0.3,aformat=sample_rates=48000:channel_layouts=mono[a${i}]`).join(';');
    args.push('-filter_complex', `${parts};${inputs.map((_, i) => `[a${i}]`).join('')}concat=n=${inputs.length}:v=0:a=1[out]`, '-map', '[out]', out);
    execFileSync('ffmpeg', args);
  };
  const e2 = join(tmp, 'real-e2.wav'); toWav(['E2.mp3', 'E2.mp3'], e2);
  let { b, p } = await micPage(e2, 'tuner');
  await p.getByRole('button', { name: 'Start tuning' }).click();
  await p.locator('.tuner-note', { hasText: /^E/ }).waitFor();
  await b.close();
  const dim = join(tmp, 'real-cdim7.wav'); toWav(['C3.mp3', 'Ds3.mp3', 'Fs3.mp3', 'A3.mp3', 'C3.mp3'], dim);
  ({ b, p } = await micPage(dim, 'boxes'));
  await p.getByRole('button', { name: 'Chord grips' }).click();
  await p.getByRole('button', { name: 'dim7', exact: true }).click();
  await p.getByRole('button', { name: /Check my playing of Cdim7/ }).click();
  await p.getByRole('button', { name: 'Start microphone check' }).click();
  await p.getByText('All 4 chord tones played ✓').waitFor({ timeout: 25000 });
  await b.close();
});

await step('Today: microphone check finishes the playing step', async () => {
  // Start at the "Play" stage with a known chord (C major: C, E, G).
  const file = join(tmp, 'c.wav');
  wav(file, [{ midi: null, sec: 0.6 }, ...[48, 52, 55].flatMap((m) => [{ midi: m, sec: 0.9 }, { midi: null, sec: 0.25 }]), { midi: null, sec: 1.5 }]);
  const day = new Date(); const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const session = { day: today, stage: 'play', index: 0, correct: 8, lessonId: 'maj', reviewId: 'maj', picked: null, played: false,
    question: { levelId: 'maj', root: 'C', sym: '', prompt: 'Spell C', options: [{ label: 'C E G', correct: true }], explanation: ['x'] } };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}`] });
  micBrowsers.push(b);
  const ctx = await b.newContext();
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, practiceTrack: 'jazz-tools' })); localStorage.setItem('gl-daily-v1', JSON.stringify(s)); } }, session);
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}#/today`);
  assert.ok(await p.getByRole('button', { name: 'Finish session' }).isDisabled(), 'finish needs playing first');
  await p.getByRole('button', { name: 'Check my playing' }).click();
  await p.getByRole('button', { name: 'Start microphone check' }).click();
  await p.getByText('All 3 chord tones played ✓').waitFor({ timeout: 20000 });
  await p.getByRole('button', { name: 'Finish session' }).click();
  await p.getByText('Session complete').waitFor();
  assert.equal((await p.evaluate(() => JSON.parse(localStorage.getItem('gl-playing-v1'))))['C:'].verified, 1);
  await b.close();
});

await step('Journey: a finished path still shows every level and the Mastery mix', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    const levels = {};
    for (const id of ['maj','min','cp-majmin','dim','aug','sus','cp-triads','maj7','dom7','m7','half','cp-sevenths','six','nine','eleven','thirteen','cp-final']) levels[id] = { points: 10, done: true, correct: 10, total: 10, best: 8 };
    localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true }));
    localStorage.setItem('gl-journey-v1', JSON.stringify({ levels, run: 0, bestRun: 0, speed: {}, ach: {} }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(`${BASE}#/journey`);
  await p.getByRole('button', { name: /Speed round/ }).waitFor();
  assert.ok(await p.locator('.level-card:visible').count() >= 17);
  await ctx.close();
});

await step('A broken saved session shows a recovery screen instead of a blank app', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => {
    if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
    const d = new Date(); const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, practiceTrack: 'jazz-tools' }));
    localStorage.setItem('gl-daily-v1', JSON.stringify({ day, stage: 'learn', index: 0, correct: 0, lessonId: 'maj', reviewId: 'maj', picked: null, question: { prompt: 'x' } }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(`${BASE}#/today`);
  await p.getByRole('heading', { name: 'This page could not open' }).waitFor();
  assert.ok(await p.locator('.sidebar').isVisible(), 'navigation still works');
  await p.getByRole('button', { name: 'End today’s session' }).click();
  await p.getByRole('button', { name: /Start today|Start learning/ }).waitFor();
  await ctx.close();
});

await step('Accessibility: no WCAG 2 A/AA violations on any page, dark and light', async () => {
  const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
  const found = [];
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((t) => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, theme: t })), theme);
    const p = await ctx.newPage();
    for (const r of ['today', 'journey', 'theory', 'reference', 'boxes', 'drill', 'ear', 'fretboard', '251', 'prog', 'metronome', 'tuner', 'progress']) {
      await p.goto(`${BASE}#/${r}`); await p.reload(); await p.getByRole('heading', { level: 1 }).waitFor();
      await p.addScriptTag({ content: axe });
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} (${x.nodes[0].target.join(' ')})`));
      found.push(...v.map((x) => `${theme} #/${r}: ${x}`));
    }
    await ctx.close();
    // The welcome screen, the topic picker and a Guitar basics chord card.
    const fresh = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await fresh.addInitScript((t) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: false, theme: t })); } }, theme);
    const q = await fresh.newPage();
    const scan = async (where) => {
      await q.addScriptTag({ content: axe });
      const v = await q.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} (${x.nodes[0].target.join(' ')})`));
      found.push(...v.map((x) => `${theme} ${where}: ${x}`));
    };
    await q.goto(`${BASE}#/today`); await q.getByRole('heading', { name: 'Where should we start?' }).waitFor(); await scan('welcome');
    await q.getByRole('button', { name: /Choose what I know/ }).click(); await q.getByRole('heading', { name: 'What do you already know?' }).waitFor(); await scan('topics');
    await q.evaluate((t) => {
      localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, theme: t }));
      localStorage.setItem('gl-foundations-v1', JSON.stringify({ completed: 4, index: 4, stage: 'learn', card: 1, lastDay: '', review: null, struggled: false, active: true }));
    }, theme);
    await q.reload(); await q.getByRole('heading', { name: 'Play your first chord' }).waitFor(); await scan('basics chord card');
    await fresh.close();
  }
  assert.deepEqual(found, []);
});

await step('no uncaught errors in the console', async () => { assert.deepEqual(errors, []); });

for (const b of micBrowsers) await b.close().catch(() => {});
console.log(process.exitCode ? "E2E FAILED" : "E2E PASSED");
await browser.close();
server.close();
