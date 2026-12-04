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
  catch (e) {
    // First line, plus what Playwright was waiting for, so failures are easy to find.
    const lines = e.message.split("\n"); const waiting = lines.find((l) => /waiting for/.test(l));
    const msg = lines[0] + (waiting ? ` (${waiting.trim()})` : '');
    results.push(`  ✗ ${name}: ${msg}`); console.log(`  ✗ ${name}: ${msg}`); process.exitCode = 1;
  }
}
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errors.push(m.text()); });
page.setDefaultTimeout(8000);

const profile = (pg = page) => pg.evaluate(() => JSON.parse(localStorage.getItem('gl-theory-course-v1')));
const { PLACEMENT } = await import('../src/theoryCourses.js');

await step('Both About links open Learn and resolve to the desktop entry file', async () => {
  const aboutFile = new URL('../dist/about.html', import.meta.url);
  for (const name of ['Start learning guitar theory', 'Open Robin Guitar']) {
    await page.goto(new URL('about.html', BASE).href);
    const link = page.getByRole('link', { name, exact: true });
    const target = await link.getAttribute('href');
    assert.equal(new URL(target, aboutFile).href, new URL('index.html#/today', aboutFile).href);
    await link.click();
    await page.getByRole('heading', { name: 'Where should we start?' }).waitFor();
  }
});

await step('First launch: welcome screen only; "new to theory" and "choose what I know" open a course', async () => {
  await page.goto(BASE);
  await page.getByRole('heading', { name: 'Where should we start?' }).waitFor();
  assert.equal(await page.locator('.bottom-nav, .sidebar').count(), 0, 'no app navigation on the welcome screen');
  await page.getByRole('button', { name: /I’m new to music theory/ }).click();
  await page.getByRole('heading', { name: 'Up next: The seven note letters' }).waitFor();
  assert.equal((await profile()).course, 0);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: /Choose what I know/ }).click();
  await page.getByText('Notes and pitch', { exact: true }).click();
  await page.getByText('Scales and intervals', { exact: true }).click();
  await page.getByRole('button', { name: 'Start with How chords are built' }).click();
  await page.getByRole('heading', { name: 'Up next: Build a major triad' }).waitFor();
  assert.equal((await profile()).course, 2);
  await page.evaluate(() => localStorage.clear());
});

await step('Uncertain learner: the check stops early, explains its evidence, and Practice follows the course', async () => {
  await page.goto(BASE);
  await page.getByRole('button', { name: /Find my starting point/ }).click();
  await page.getByText('Topic 1 of 5 · Note names · question 1 of up to 10').waitFor();
  await page.keyboard.press(String(PLACEMENT[0].answer + 1)); // keyboard answer
  await page.getByText('question 2 of up to 10').waitFor();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'I’m not sure yet' }).click();
  await page.getByRole('heading', { name: 'Your starting suggestion' }).waitFor();
  await page.getByRole('heading', { name: 'Notes and pitch', level: 2 }).waitFor();
  assert.equal(await page.getByText('Not checked', { exact: true }).count(), 2, 'unasked topics are shown as not checked');
  await page.getByText('Partly known').waitFor();
  await page.getByRole('button', { name: 'Start Notes and pitch' }).click();
  await page.getByRole('heading', { name: 'Up next: The seven note letters' }).waitFor();
  // Practice recommends the drill for this course, never a different path.
  await page.getByRole('button', { name: /Practise Half and whole steps by ear/ }).click();
  await page.getByText('For your course, Notes and pitch').waitFor();
  await page.getByRole('heading', { name: 'Half and whole steps by ear' }).waitFor();
});

await step('Lesson by keyboard: steps, a wrong answer with named answers, retry after one more, completion', async () => {
  await page.goto(`${BASE}#/today`);
  await page.getByRole('button', { name: /Start today’s lesson/ }).click();
  await page.getByText('New words').waitFor();
  for (let i = 0; i < 4 && !(await page.getByRole('button', { name: /Start practice/ }).count()); i++) await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Play A' }).first().waitFor(); // playable worked example
  await page.getByRole('button', { name: /Start practice/ }).click();
  let q = (await profile()).session.practice[0];
  const wrong = (q.answer + 1) % q.choices.length;
  await page.keyboard.press(String(wrong + 1));
  await page.getByText('Not quite.').waitFor();
  await page.getByText(`You chose ${q.choices[wrong]}. The correct answer is ${q.choices[q.answer]}.`).waitFor();
  await page.locator('.option.wrong').getByText('Your answer').waitFor();
  await page.locator('.option.correct').getByText('Correct answer').waitFor();
  await page.getByText('We’ll come back to a similar question after one more.').waitFor();
  assert.match(await page.evaluate(() => document.activeElement.innerText.trim()), /^Continue/, 'focus moves to Continue');
  await page.keyboard.press('Enter');
  let p = await profile();
  assert.ok(p.session.practice[1].retry, 'the missed question returns after one more');
  // Interrupted: reload mid-session and carry on from the same question.
  await page.reload();
  await page.getByText('Practice · ').waitFor();
  for (let i = 0; i < 10; i++) {
    p = await profile();
    if (p.session.stage !== 'practice') break;
    q = p.session.practice[0];
    if (q.retry) await page.getByText('A similar question to one you missed').waitFor();
    await page.keyboard.press(String(q.answer + 1));
    await page.getByText('Correct.').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.getByRole('heading', { name: /: done$/ }).waitFor();
  await page.getByText('Mistakes you corrected').waitFor();
  await page.getByText('Next lesson: Half steps and whole steps.').waitFor();
  assert.deepEqual((await profile()).finished, ['letters']);
  await page.getByRole('button', { name: 'Finish for today' }).click();
  await page.getByRole('heading', { name: 'Today’s lesson is done' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Today’s lesson is done' }).waitFor();
  await page.locator('.lesson-rows li.done').getByText('Done').waitFor();
  await page.locator('.lesson-rows li.current').getByText('Up next').waitFor();
});

await step('Returning the next day: warm-up on yesterday’s lesson, then the next lesson', async () => {
  await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('gl-theory-course-v1')); p.session.day = '2020-01-01'; p.lastDone = '2020-01-01'; p.mistakes = { letters: 1 }; localStorage.setItem('gl-theory-course-v1', JSON.stringify(p)); });
  await page.reload();
  await page.getByRole('heading', { name: 'Up next: Half steps and whole steps' }).waitFor();
  await page.getByRole('button', { name: /Start today’s lesson/ }).click();
  await page.getByText('Warm-up · review of The seven note letters').waitFor();
  await page.getByRole('heading', { name: 'Half steps and whole steps', level: 1 }).waitFor();
  await page.getByRole('button', { name: /Stop for now/ }).click();
  await page.getByRole('heading', { name: 'Continue: Half steps and whole steps' }).waitFor();
});

await step('Course selection and a cancelled retake preserve the saved lesson and placement', async () => {
  const saved = await profile();
  await page.getByRole('button', { name: 'Choose another course' }).click();
  await page.getByRole('button', { name: 'Keep this course' }).click();
  assert.deepEqual(await profile(), saved);
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Choose where to start' }).click();
  await page.getByRole('button', { name: 'Retake the check' }).click();
  await page.getByRole('button', { name: /Start the check/ }).click();
  await page.getByRole('button', { name: 'I’m not sure yet' }).click();
  assert.deepEqual(await profile(), saved);
  await page.getByRole('button', { name: 'Cancel and return to Learn' }).click();
  await page.getByText('Warm-up · review of The seven note letters').waitFor();
  await page.getByRole('button', { name: /Stop for now/ }).click();
  assert.deepEqual(await profile(), saved);
});

await step('Knowledgeable learner: retake, all right, then choose another course', async () => {
  await page.goto(`${BASE}#/today`);
  await page.getByRole('button', { name: 'Retake the check' }).click();
  await page.getByRole('heading', { name: 'How the check works' }).waitFor(); // intro before the first question
  await page.getByRole('button', { name: /Start the check/ }).click();
  for (const q of PLACEMENT) await page.locator('.option', { hasText: q.choices[q.answer] }).first().click();
  await page.getByRole('heading', { name: 'Jazz harmony in context', level: 2 }).waitFor();
  assert.equal(await page.getByText('Known', { exact: true }).count(), 5);
  await page.getByRole('button', { name: 'Choose another course' }).click();
  const beforeSwitch = await profile();
  const change = page.getByRole('button', { name: 'Start Sevenths and chord progressions' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await change.click();
  assert.deepEqual(await profile(), beforeSwitch);
  page.once('dialog', (dialog) => dialog.accept());
  await change.click();
  await page.getByRole('heading', { name: 'Up next: Read a seventh chord' }).waitFor();
  assert.deepEqual((await profile()).placement.answers, PLACEMENT.map((q) => q.answer));
  const placed = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-journey-v1')).placed);
  assert.deepEqual(placed, { ear: 'ear-M2', scales: 'sc-major', chords: 'maj7' });
  assert.deepEqual((await profile()).finished, ['letters'], 'finished lessons are kept');
});

await step('Older progress: a 4.2 plan with an unfinished drill opens in Learn and resumes', async () => {
  const { generate, makeRng } = await import('../src/theoryCourses.js');
  const r = makeRng('old');
  const v2 = { version: 2, answers: [1, 2, null, null], course: 1, lesson: 0, queue: [generate('count-interval', r), generate('count-interval', r)], size: 2, finished: ['letters'] };
  await page.evaluate((v) => localStorage.setItem('gl-theory-course-v1', JSON.stringify(v)), v2);
  await page.reload();
  await page.getByRole('heading', { name: 'Count an interval', level: 1 }).waitFor();
  await page.getByText('Practice · 2 new questions left').waitFor();
  await page.locator('.option').first().waitFor();
});

await step('Chord session (Practice): full session with keyboard', async () => {
  await page.goto(`${BASE}#/session`);
  await page.getByRole('button', { name: /Start a chord session/ }).click();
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

await step('Chord session: missed question returns until answered correctly', async () => {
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

await step('Practice: the drill for the course answers and advances', async () => {
  await page.goto(`${BASE}#/journey`);
  await page.getByRole('heading', { name: 'Practice', level: 1 }).waitFor();
  await page.locator('.next-step .btn.primary').click();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('2');
    await page.locator('.explain').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.getByRole('button', { name: 'Path' }).click();
  await page.getByRole('heading', { name: 'Practice', level: 1 }).waitFor();
});

await step('Hash routing: Back returns to the previous page', async () => {
  await page.goto(`${BASE}#/theory`);
  await page.getByRole('button', { name: 'Metronome' }).first().click();
  await page.getByRole('heading', { name: 'Metronome' }).waitFor();
  await page.goBack();
  await page.getByRole('heading', { name: 'Library', level: 1 }).waitFor();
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

const FRET_PCS = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'B♭', 'B'];
const fretOfTarget = async (pg, open) => {
  const n = (await pg.locator('.fl-text').innerText()).match(/Tap (\S+?)[ .]/)[1];
  return (FRET_PCS.indexOf(n) - open + 12) % 12;
};

await step('Fretboard home: Learn step by step or Train, with progress for each string', async () => {
  await page.goto(`${BASE}#/fretboard`);
  await page.evaluate(() => { localStorage.removeItem('gl-fret-learn-v1'); localStorage.removeItem('gl-fret-plan'); });
  await page.reload();
  await page.getByRole('heading', { name: 'Fretboard notes', level: 1 }).waitFor();
  await page.getByRole('heading', { name: 'Learn step by step' }).waitFor();
  assert.equal(await page.locator('.fl-strings li').count(), 6);
  assert.equal(await page.getByText('Not started').count(), 6);
  await page.getByRole('button', { name: 'Open Train' }).waitFor();
  assert.equal(await page.locator('main details').count(), 0, 'no collapsible walls of text');
});

await step('Fretboard lesson by keyboard: low E, one sentence per step, resume, check, finish', async () => {
  await page.getByRole('button', { name: /Start with the low E string/ }).click();
  assert.match(page.url(), /#\/fretboard\/learn\/0$/);
  await page.getByText('This is the low E string. Played open, it’s E.').waitFor();
  await page.getByText('Step 1 of 6').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.getByText('Step 2 of 6').waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('.ln-dot.on')].map((d) => d.textContent).join(' ') === 'E G A B C♯');
  await page.keyboard.press('ArrowRight');
  await page.getByText('Fret 12 is E again, one octave higher.').waitFor();
  await page.locator('.ln-arc.on').waitFor();
  // Interrupted: reload and continue on the same step.
  await page.reload();
  await page.getByText('Step 3 of 6').waitFor();
  await page.keyboard.press('ArrowRight');
  await page.getByText('Every other note is one fret from a landmark.').waitFor();
  await page.getByRole('button', { name: 'Replay this step' }).click();
  await page.keyboard.press('ArrowRight');
  await page.getByText('E–F and B–C sit side by side, with no note between.').waitFor();
  await page.waitForFunction(() => ['E', 'F', 'B', 'C'].every((n) => [...document.querySelectorAll('.ln-dot.on.pair')].some((d) => d.textContent === n)));
  await page.keyboard.press('ArrowRight');
  // Check 1: answer with the keyboard on the tap targets.
  let f = await fretOfTarget(page, 4);
  await page.locator('.ln-hit').nth(f).focus();
  await page.keyboard.press('Enter');
  await page.getByText(/^That’s /).waitFor();
  assert.match(await page.locator('[role=status]').last().innerText(), /^Correct\./);
  await page.getByRole('button', { name: /^Next/ }).click();
  // Check 2: a wrong tap names what was tapped and reveals the answer.
  f = await fretOfTarget(page, 4);
  await page.locator('.ln-hit').nth((f + 1) % 12).click();
  await page.locator('.fl-text.bad').getByText(/is highlighted\./).waitFor();
  assert.match(await page.locator('[role=status]').last().innerText(), /^Not quite\. Fret \d+ is .+ is at fret/);
  assert.equal(await page.locator('.ln-dot.on.reveal').count() >= 1, true);
  await page.getByRole('button', { name: /^Next/ }).click();
  f = await fretOfTarget(page, 4);
  await page.locator('.ln-hit').nth(f).click();
  await page.getByRole('button', { name: /^Finish/ }).click();
  await page.getByRole('heading', { name: /Low E string learned/ }).waitFor();
  assert.equal(await page.locator('.fl-row li b').allInnerTexts().then((x) => x.join(' ')), 'E G A B C♯ E');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gl-fret-learn-v1')));
  assert.equal(saved.strings[0].learned, true); assert.equal(saved.unit, null);
});

await step('Fretboard practice: ten taps on the learned string, pass mark, then the next string', async () => {
  await page.getByRole('button', { name: /Practise the low E string/ }).click();
  assert.match(page.url(), /#\/fretboard\/practice\/0$/);
  for (let i = 0; i < 10; i++) {
    await page.getByText(`${i + 1} of 10`).waitFor();
    const f = await fretOfTarget(page, 4);
    await page.locator('.ln-hit').nth(i === 0 ? (f + 1) % 12 : f).click(); // one miss
    await page.getByRole('button', { name: /^(Next|See result)/ }).click();
  }
  await page.getByRole('heading', { name: /Low E string practised/ }).waitFor();
  await page.getByText('9 of 10 right.').waitFor();
  await page.getByRole('button', { name: /Learn the A string/ }).click();
  await page.getByText('This is the A string. Played open, it’s A.').waitFor();
  await page.goBack();
  assert.match(page.url(), /#\/fretboard\/practice\/0$/, 'Back returns to the previous fretboard page');
  await page.goto(`${BASE}#/fretboard`);
  await page.locator('.fl-strings li.practised').getByText(/Practised · best 9\/10/).waitFor();
  await page.getByRole('button', { name: /Continue: A string/ }).waitFor();
});

await step('Fretboard Train: name the note and find the note', async () => {
  await page.goto(`${BASE}#/fretboard/train`);
  await page.getByRole('heading', { name: 'Train', level: 1 }).waitFor();
  assert.match(await page.locator('.quiz-prompt').innerText(), /What note is on string .+, fret \d+\?/);
  await page.locator('.option').first().click();
  await page.locator('.explain').getByText(/open string|dot landmark|Count from/).waitFor();
  await page.getByRole('button', { name: 'Find the note' }).click();
  const label = await page.locator('.quiz-prompt').innerText();
  const stringIdx = ['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'].findIndex((x) => label.includes(x));
  assert.ok(stringIdx >= 0, label);
  await page.locator('.fret-hit').nth(stringIdx * 13 + 5).click();
  await page.locator('.explain').waitFor();
  await page.getByRole('button', { name: 'Fretboard' }).first().click();
  await page.getByRole('heading', { name: 'Fretboard notes', level: 1 }).waitFor();
});

await step('Fretboard with reduced motion: same lesson, crossfades only', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })));
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}#/fretboard/learn/2`);
  await p.getByText('This is the D string. Played open, it’s D.').waitFor();
  await p.keyboard.press('ArrowRight');
  await p.waitForFunction(() => [...document.querySelectorAll('.ln-dot.on')].map((d) => d.textContent).join(' ') === 'D F G A B');
  const t = await p.evaluate(() => { const cs = getComputedStyle(document.querySelector('.ln-pop')); return `${cs.transitionProperty} ${cs.transitionDuration}`; });
  assert.equal(t, 'opacity 0.12s', 'only a short crossfade');
  await ctx.close();
});

await step('Settings: light theme and left-handed fretboards', async () => {
  await page.goto(`${BASE}#/boxes`);
  const before = await page.locator('.box-neck thead th[aria-label]').first().getAttribute('aria-label');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('radio', { name: 'Light' }).click();
  await page.getByRole('radio', { name: 'Left-handed' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'light');
  const after = await page.locator('.box-neck thead th[aria-label]').first().getAttribute('aria-label');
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
  await p.getByText('All 4 chord tones played').waitFor({ timeout: 20000 });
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
  const SAMPLES = fileURLToPath(new URL('../public/samples/guitar/', import.meta.url));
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
  await p.getByText('All 4 chord tones played').waitFor({ timeout: 25000 });
  await b.close();
});

await step('Chord session: microphone check finishes the playing step', async () => {
  // Start at the "Play" stage with a known chord (C major: C, E, G).
  const file = join(tmp, 'c.wav');
  wav(file, [{ midi: null, sec: 0.6 }, ...[48, 52, 55].flatMap((m) => [{ midi: m, sec: 0.9 }, { midi: null, sec: 0.25 }]), { midi: null, sec: 1.5 }]);
  const day = new Date(); const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const session = { day: today, stage: 'play', index: 0, correct: 8, lessonId: 'maj', reviewId: 'maj', picked: null, played: false,
    question: { levelId: 'maj', root: 'C', sym: '', prompt: 'Spell C', options: [{ label: 'C E G', correct: true }], explanation: ['x'] } };
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${file}`] });
  micBrowsers.push(b);
  const ctx = await b.newContext();
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, })); localStorage.setItem('gl-daily-v1', JSON.stringify(s)); } }, session);
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}#/session`);
  assert.ok(await p.getByRole('button', { name: 'Finish session' }).isDisabled(), 'finish needs playing first');
  await p.getByRole('button', { name: 'Check my playing' }).click();
  await p.getByRole('button', { name: 'Start microphone check' }).click();
  await p.getByText('All 3 chord tones played').waitFor({ timeout: 20000 });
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
    localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, }));
    localStorage.setItem('gl-daily-v1', JSON.stringify({ day, stage: 'learn', index: 0, correct: 0, lessonId: 'maj', reviewId: 'maj', picked: null, question: { prompt: 'x' } }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(`${BASE}#/session`);
  await p.getByRole('heading', { name: 'This page could not open' }).waitFor();
  assert.ok(await p.locator('.sidebar').isVisible(), 'navigation still works');
  await p.getByRole('button', { name: 'End this chord session' }).click();
  await p.getByRole('button', { name: /Start a chord session/ }).waitFor();
  await ctx.close();
});

await step('Accessibility: no WCAG 2 A/AA violations on any page, dark and light', async () => {
  const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
  const found = [];
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((t) => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, theme: t })), theme);
    const p = await ctx.newPage();
    for (const r of ['today', 'journey', 'theory', 'reference', 'boxes', 'drill', 'ear', 'fretboard', 'fretboard/learn/0', 'fretboard/practice/1', 'fretboard/train', '251', 'prog', 'metronome', 'tuner', 'progress']) {
      await p.goto(`${BASE}#/${r}`); await p.reload(); await p.getByRole('heading', { level: 1 }).waitFor();
      // Let entrance animations finish so contrast is measured on the final state.
      await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
      await p.waitForTimeout(150);
      await p.addScriptTag({ content: axe });
      const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} (${x.nodes[0].target.join(' ')})`));
      found.push(...v.map((x) => `${theme} #/${r}: ${x}`));
    }
    await ctx.close();
    // The welcome screen and the topic picker.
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
    // Every Learn state: question, evidence, course home, lesson step, wrong-answer feedback, completion.
    await q.getByRole('button', { name: /Back/ }).click();
    await q.getByRole('button', { name: /Find my starting point/ }).click(); await q.getByText('question 1 of up to 10').waitFor(); await scan('placement question');
    for (let i = 0; i < 4; i++) await q.getByRole('button', { name: 'I’m not sure yet' }).click();
    await q.getByRole('heading', { name: 'Your starting suggestion' }).waitFor(); await q.getByText('See the questions').first().click(); await scan('placement evidence');
    await q.getByRole('button', { name: 'Start Notes and pitch' }).click(); await q.getByRole('heading', { name: /Up next/ }).waitFor(); await scan('course home');
    await q.getByRole('button', { name: /Start today’s lesson/ }).click(); await q.getByText('New words').waitFor(); await scan('lesson step');
    while (!(await q.getByRole('button', { name: /Start practice/ }).count())) await q.getByRole('button', { name: /^Next/ }).click();
    await scan('worked example');
    await q.getByRole('button', { name: /Start practice/ }).click();
    for (let i = 0; i < 10; i++) {
      const s = await q.evaluate(() => JSON.parse(localStorage.getItem('gl-theory-course-v1')).session);
      if (s.stage !== 'practice') break;
      const x = s.practice[0];
      await q.locator('.option').nth(i === 0 ? (x.answer + 1) % x.choices.length : x.answer).click();
      if (i === 0) { await q.getByText('Not quite.').waitFor(); await scan('wrong-answer feedback'); }
      await q.getByRole('button', { name: /^Continue/ }).click();
    }
    await q.getByRole('heading', { name: /: done$/ }).waitFor(); await scan('completion');
    await fresh.close();
  }
  assert.deepEqual(found, [], found.join('\n'));
});

await step('A web update waits for the open app to close and the Learn screen reopens offline', async () => {
  const web = await browser.newContext();
  try {
    const tab = await web.newPage();
    await tab.goto(BASE);
    await tab.evaluate(() => navigator.serviceWorker.register('./sw.js'));
    await tab.waitForFunction(() => !!navigator.serviceWorker.controller);
    await tab.getByRole('button', { name: /Choose what I know/ }).click();
    const topic = tab.getByRole('checkbox').first();
    await topic.check();
    await tab.evaluate(() => navigator.serviceWorker.register('./sw.js?next-build'));
    await tab.waitForFunction(async () => {
      const registration = await navigator.serviceWorker.getRegistration();
      return registration?.waiting?.state === 'installed';
    }, null, { timeout: 10000 });
    assert.equal(await topic.isChecked(), true);
    assert.equal(await tab.evaluate(() => new URL(navigator.serviceWorker.controller.scriptURL).search), '');
    await tab.getByRole('button', { name: /^Start with/ }).click();
    await tab.getByRole('button', { name: /Start today’s lesson/ }).click();
    const saved = await profile(tab);
    await tab.close();
    const reopened = await web.newPage();
    await web.setOffline(true);
    await reopened.goto(BASE);
    await reopened.getByRole('button', { name: /Stop for now/ }).waitFor();
    await reopened.waitForFunction(() => navigator.serviceWorker.controller?.scriptURL.endsWith('?next-build'));
    assert.deepEqual(await profile(reopened), saved);
  } finally {
    await web.close();
  }
});

await step('Accessibility: the three new looks pass WCAG 2 A/AA in dark and light', async () => {
  const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
  const found = [];
  for (const look of ['lead', 'strings', 'rosewood']) {
    for (const theme of ['dark', 'light']) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
      await ctx.addInitScript(([t, l]) => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, theme: t, look: l })), [theme, look]);
      const p = await ctx.newPage();
      for (const r of ['today', 'journey', 'theory', 'progress', 'fretboard', 'fretboard/learn/1', 'prog', 'metronome', 'tuner']) {
        await p.goto(`${BASE}#/${r}`); await p.reload(); await p.getByRole('heading', { level: 1 }).waitFor();
        await p.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || a.effect?.getComputedTiming().iterations === Infinity));
        await p.waitForTimeout(150);
        assert.equal(await p.evaluate(() => document.documentElement.dataset.world), look);
        await p.addScriptTag({ content: axe });
        const v = await p.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} (${x.nodes[0].target.join(' ')})`));
        found.push(...v.map((x) => `${look} ${theme} #/${r}: ${x}`));
      }
      await ctx.close();
    }
  }
  assert.deepEqual(found, [], found.join('\n'));
});

await step('no uncaught errors in the console', async () => { assert.deepEqual(errors, []); });

for (const b of micBrowsers) await b.close().catch(() => {});
console.log(process.exitCode ? "E2E FAILED" : "E2E PASSED");
await browser.close();
server.close();
