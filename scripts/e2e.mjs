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
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return; // ONLY="part of a step name" runs just that step
  const t0 = Date.now(); try { await fn(); results.push(`  ✓ ${name}`); console.log(`  ✓ ${name} (${Date.now() - t0} ms)`); }
  catch (e) { if (process.env.FAIL_SHOTS) await page.screenshot({ path: `${process.env.FAIL_SHOTS}/${results.length}.png`, fullPage: true }).catch(() => {}); results.push(`  ✗ ${name}: ${e.message.split("\n")[0]}`); console.log(`  ✗ ${name}: ${e.message.split("\n").slice(0,3).join(" | ")}`); process.exitCode = 1; }
}
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext/.test(m.text())) errors.push(m.text()); });
page.setDefaultTimeout(8000);

const profile = (pg = page) => pg.evaluate(() => JSON.parse(localStorage.getItem('gl-theory-course-v1')));
const { PLACEMENT } = await import('../src/theoryCourses.js');

await step('First launch: welcome screen only; "new to theory" and "choose what I know" open a course', async () => {
  await page.goto(BASE);
  // The first minute: E minor, one question, then the starting choices.
  await page.getByRole('heading', { name: 'Try one chord first' }).waitFor();
  assert.equal(await page.locator('.bottom-nav, .sidebar').count(), 0, 'no app navigation on the welcome screen');
  await page.getByRole('button', { name: '2', exact: true }).click();
  await page.getByText('Not quite. Count the dots marked 1.').waitFor();
  await page.getByRole('button', { name: '3', exact: true }).click();
  await page.getByText(/Yes, three/).waitFor();
  await page.getByRole('button', { name: /Find my first lesson/ }).click();
  await page.getByRole('heading', { name: 'Where should we start?' }).waitFor();
  await page.getByRole('button', { name: /I’m new to music theory/ }).click();
  await page.getByRole('heading', { name: 'Up next: The seven note letters' }).waitFor();
  assert.equal((await profile()).course, 0);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.getByRole('button', { name: 'Skip to the starting choices' }).click();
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
  await page.getByRole('button', { name: 'Skip to the starting choices' }).click();
  await page.getByRole('button', { name: /Find my starting point/ }).click();
  await page.getByText('Topic 1 of 5 · Note names · question 1 of up to 10').waitFor();
  await page.keyboard.press(String(PLACEMENT[0].answer + 1)); // keyboard answer
  await page.getByText('question 2 of up to 10').waitFor();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'I’m not sure yet' }).click();
  await page.getByRole('heading', { name: 'Your starting suggestion' }).waitFor();
  await page.getByRole('heading', { name: 'Notes and pitch', level: 2 }).waitFor();
  // Topics the check never reached share one row instead of repeating the same sentence.
  assert.equal(await page.getByText('Not checked', { exact: true }).count(), 1, 'unasked topics are grouped');
  await page.getByText('Seventh chords and progressions, Jazz harmony', { exact: true }).waitFor();
  await page.getByText(/these topics count as still to learn/).waitFor();
  await page.getByText('Partly known').waitFor();
  await page.getByRole('button', { name: 'Start Notes and pitch' }).click();
  await page.getByRole('heading', { name: 'Up next: The seven note letters' }).waitFor();
  // Practice recommends the drill for this course, never a different path.
  // Practice shows the same next step as Learn; the course card links to its drill.
  await page.getByText('See your course: Notes and pitch').click();
  await page.getByRole('button', { name: /Practise Half and whole steps by ear/ }).click();
  // The course card's drill button opens that drill directly.
  await page.locator('main').getByRole('button', { name: 'Practice', exact: true }).waitFor();
  await page.locator('.option').first().waitFor();
  await page.locator('main').getByRole('button', { name: 'Practice', exact: true }).click();
  await page.locator('.next-practice h2').getByText('Up next: The seven note letters').waitFor();
});

await step('Lesson by keyboard: steps, a wrong answer with named answers, retry after one more, completion', async () => {
  await page.goto(`${BASE}#/today`);
  await page.getByRole('button', { name: /Start today’s practice/ }).click();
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
  // No microphone step: practice goes straight to the summary.
  await page.getByRole('heading', { name: 'Lesson complete' }).waitFor();
  await page.getByText('Mistakes you corrected').waitFor();
  await page.getByText('Next lesson: Half steps and whole steps.').waitFor();
  assert.deepEqual((await profile()).finished, ['letters']);
  await page.getByRole('button', { name: 'Finish for today' }).click();
  await page.getByRole('heading', { name: 'Today’s practice is done' }).waitFor();
  await page.reload();
  await page.getByRole('heading', { name: 'Today’s practice is done' }).waitFor();
  await page.locator('.practice-week li.today.complete').waitFor(); // the week marks today's finished session
  // A finished day has no main action: more is offered as quiet links.
  assert.equal(await page.locator('.next-practice .btn.primary').count(), 0, 'no main button once today is done');
  await page.locator('.practice-more').getByRole('button', { name: 'Next lesson: Half steps and whole steps' }).waitFor();
  await page.getByText(/^See your course/).click();
  await page.locator('.lesson-rows li.done').getByText('Done').waitFor();
  await page.locator('.lesson-rows li.current').getByText('Up next').waitFor();
  // The hero card already says today's lesson is done, so the recap line has nothing to add on the first day.
  assert.equal(await page.locator('.recap-line').count(), 0, 'no Today line repeating the hero card');
});

await step('Returning the next day: warm-up on yesterday’s lesson, then the next lesson', async () => {
  // Yesterday, not years ago: a long gap counts as a break and gets the longer welcome-back review.
  await page.evaluate(() => { const y = new Date(); y.setDate(y.getDate() - 1); window.__y = y.toLocaleDateString('en-CA'); });
  await page.evaluate(() => { const Y = window.__y; const p = JSON.parse(localStorage.getItem('gl-theory-course-v1')); p.session.day = Y; p.lastDone = Y; p.history = p.history.map((h) => ({ ...h, day: Y })); p.mistakes = { letters: 1 }; localStorage.setItem('gl-theory-course-v1', JSON.stringify(p)); });
  await page.evaluate(() => { const Y = window.__y; const d = JSON.parse(localStorage.getItem('gl-practice-v1')); d.completed = { [Y]: Object.values(d.completed)[0] }; d.days = { [Y]: 1 }; localStorage.setItem('gl-practice-v1', JSON.stringify(d)); });
  await page.reload();
  await page.getByRole('heading', { name: 'Up next: Half steps and whole steps' }).waitFor();
  await page.getByText(/^See your course/).click();
  assert.match(await page.locator('.recap-line').innerText(), /^Yesterday: The seven note letters, \d of 4 right\. Today: Half steps and whole steps, about 5 minutes\.$/);
  await page.getByRole('button', { name: /Start today’s practice/ }).click();
  await page.getByText('Warm-up · review of The seven note letters').waitFor();
  await page.getByRole('heading', { name: 'Half steps and whole steps', level: 1 }).waitFor();
  await page.getByRole('button', { name: /Stop for now/ }).click();
  await page.getByRole('heading', { name: 'Continue: Half steps and whole steps' }).waitFor();
});

await step('Knowledgeable learner: retake, all right, then choose another course', async () => {
  await page.goto(`${BASE}#/today`);
  // A lesson left open earlier: stop for now so the daily home shows.
  await page.locator('.daily-home, .learn-pause').first().waitFor();
  if (await page.locator('.learn-pause').isVisible()) await page.locator('.learn-pause').click();
  await page.getByText(/^See your course/).click();
  await page.getByRole('button', { name: 'Retake the check' }).click();
  await page.getByRole('heading', { name: 'How the check works' }).waitFor(); // intro before the first question
  await page.getByRole('button', { name: /Start the check/ }).click();
  for (const q of PLACEMENT) await page.locator('.option', { hasText: q.choices[q.answer] }).first().click();
  await page.getByRole('heading', { name: 'Jazz harmony in context', level: 2 }).waitFor();
  assert.equal(await page.getByText('Known', { exact: true }).count(), 5);
  await page.getByRole('button', { name: 'Choose another course' }).click();
  await page.getByRole('button', { name: 'Start Sevenths and chord progressions' }).click();
  await page.getByRole('heading', { name: 'Up next: Read a seventh chord' }).waitFor();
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
  await page.getByText(/Practise your mistakes/).waitFor();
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
  await page.goto(`${BASE}#/today`);
  // A lesson left open earlier: stop for now so the daily home shows.
  await page.locator('.daily-home, .learn-pause').first().waitFor();
  if (await page.locator('.learn-pause').isVisible()) await page.locator('.learn-pause').click();
  await page.getByText(/^See your course/).click();
  await page.locator('.daily-course').getByRole('button', { name: /^Practise / }).click();
  await page.locator('.option').first().waitFor();
  for (let i = 0; i < 3; i++) {
    await page.locator('.option:enabled').first().waitFor();
    await page.keyboard.press('2');
    await page.locator('.explain').waitFor();
    await page.keyboard.press('Enter');
  }
  await page.locator('main').getByRole('button', { name: 'Practice', exact: true }).click();
  await page.getByRole('heading', { name: 'Practice', level: 1 }).waitFor();
});

await step('Find a chord: a typed name shows its shapes, sound and spelling', async () => {
  await page.goto(`${BASE}#/theory`);
  await page.getByRole('button', { name: /Find a chord/ }).click();
  await page.getByRole('heading', { name: 'Find a chord', level: 1 }).waitFor();
  await page.getByLabel('Chord name').fill('Bb7');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByRole('heading', { name: 'B♭7', level: 2 }).waitFor();
  const first = await page.locator('.finder-shape-nav p').innerText();
  await page.getByRole('button', { name: 'Next shape' }).click();
  assert.notEqual(await page.locator('.finder-shape-nav p').innerText(), first, 'the next shape shows');
  await page.getByLabel('Chord name').fill('Hm7');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await page.getByText('Try a name like').waitFor();
  await page.getByRole('heading', { name: 'B♭7', level: 2 }).waitFor(); // a typo keeps the last chord
  await page.reload();
  await page.getByRole('heading', { name: 'B♭7', level: 2 }).waitFor(); // remembered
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

await step('Ear training: answers open as soon as the sound starts, Replay stays; choices stay in the level', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { sessionStorage.setItem('robin-started', '1'); localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })); });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(`${BASE}#/ear`);
  await p.getByRole('heading', { name: 'Ear training', level: 1 }).waitFor();
  const opts = p.locator('.quiz-card .option');
  assert.equal(await opts.first().isDisabled(), true, 'answers wait for the first sound');
  await p.locator('.quiz-card').getByRole('button', { name: /^Play/ }).click();
  await p.locator('.quiz-card .option:not([disabled])').first().waitFor({ timeout: 15000 }); // first play loads the samples
  // A new learner hears only 2nds and 3rds, and every choice is one of them.
  for (const t of await opts.allInnerTexts()) assert.match(t, /(Minor|Major) (2nd|3rd)/, `choice outside the level: ${t}`);
  await opts.first().click();
  await p.locator('.explain').waitFor();
  // Next plays the new sound by itself (about 1.2 s long): the answers open while it plays.
  const t0 = Date.now();
  await p.getByRole('button', { name: /^Next/ }).click();
  await p.locator('.quiz-card .option:not([disabled])').first().waitFor({ timeout: 5000 });
  const opened = Date.now() - t0;
  assert.ok(opened < 1000, `answers opened after ${opened} ms, while the sound was still playing`);
  assert.ok(await p.locator('.quiz-card').getByRole('button', { name: /Replay/ }).isVisible(), 'Replay is there');
  await opts.nth(1).click();
  await p.locator('.explain').waitFor();
  await ctx.close();
});

await step('Fretboard: find-the-note mode accepts a click', async () => {
  await page.goto(`${BASE}#/fretboard`);
  await page.getByRole('button', { name: 'Find the note' }).click();
  const label = await page.locator('.quiz-prompt').innerText();
  assert.ok(['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'].some((s) => label.includes(s)), label);
  // Only the asked string takes taps: one 48-unit row of 13 cells (open string + 12 frets).
  assert.equal(await page.locator('.fret-hit').count(), 13);
  await page.locator('.fret-hit').nth(5).click();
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
  await p.locator('.more-sheet').getByRole('button', { name: 'Progress' }).tap();
  await p.getByRole('heading', { name: 'Progress', exact: true }).waitFor();
  // Every page stays reachable on a phone: the bottom bar, the More sheet,
  // the Practice tools and the Library links.
  const reach = new Set(['today', 'journey', 'theory', 'tuner']);
  const names = { Metronome: 'metronome', Progress: 'progress', 'Chord session': 'session', 'Chord drill': 'drill',
    'Ear training': 'ear', 'Fretboard notes': 'fretboard', 'ii–V–I': '251', 'Scales & chords': 'reference', 'Boxes & grips': 'boxes' };
  await p.locator('.bottom-nav').getByRole('button', { name: 'More' }).tap();
  for (const t of await p.locator('.more-sheet .nav button').allInnerTexts()) reach.add(names[t.trim()]);
  await p.keyboard.press('Escape');
  for (const hub of ['journey', 'theory']) {
    await p.goto(`${BASE}#/${hub}`); await p.locator('.tool-card').first().waitFor();
    for (const t of await p.locator('.tool-card b').allInnerTexts()) if (names[t.trim()]) reach.add(names[t.trim()]);
  }
  for (const id of ['today', 'journey', 'theory', 'progress', 'session', 'drill', 'ear', 'fretboard', '251', 'reference', 'boxes', 'metronome', 'tuner'])
    assert.ok(reach.has(id), `${id} is not reachable on a phone`);
  await p.locator('.bottom-nav').getByRole('button', { name: 'Practice' }).tap();
  await p.locator('.tool-card', { hasText: 'Ear training' }).tap();
  await p.getByRole('heading', { name: 'Ear training' }).waitFor();
  await phone.close();
});


// ─── v4.1 features ──────────────────────────────────────────────────────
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
  // The first frames are still settling; the steady reading must land near 20 flat.
  let cents = ''; let ok = false;
  for (let i = 0; i < 25 && !ok; i++) {
    cents = await p.locator('.tuner-cents').innerText();
    const n = Number(cents.match(/(\d+) cents/)?.[1]);
    ok = /flat/.test(cents) && n >= 12 && n <= 28;
    if (!ok) await p.waitForTimeout(200);
  }
  assert.ok(ok, `tuner says “${cents}”`);
  await b.close();
});

await step('Microphone with a real guitar recording: the tuner hears a low E', async () => {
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
  const { b, p } = await micPage(e2, 'tuner');
  await p.getByRole('button', { name: 'Start tuning' }).click();
  await p.locator('.tuner-note', { hasText: /^E/ }).waitFor();
  await b.close();
});

await step('Chord session: "I played it" finishes the playing step; nothing asks for the microphone', async () => {
  const day = new Date(); const today = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
  const session = { day: today, stage: 'play', index: 0, correct: 8, lessonId: 'maj', reviewId: 'maj', picked: null, played: false,
    question: { levelId: 'maj', root: 'C', sym: '', prompt: 'Spell C', options: [{ label: 'C E G', correct: true }], explanation: ['x'] } };
  const ctx = await browser.newContext();
  await ctx.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })); localStorage.setItem('gl-daily-v1', JSON.stringify(s)); } }, session);
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(`${BASE}#/session`);
  assert.ok(await p.getByRole('button', { name: 'Finish session' }).isDisabled(), 'finish needs playing first');
  assert.equal(await p.getByText(/microphone/i).count(), 0);
  await p.getByRole('button', { name: 'I played it' }).click();
  await p.getByRole('button', { name: 'Finish session' }).click();
  await p.getByText('Session complete').waitFor();
  assert.equal((await p.evaluate(() => JSON.parse(localStorage.getItem('gl-playing-v1'))))['C:'].count, 1);
  await ctx.close();
});
await step('Journey: a new path shows the open step and the next locked one; the rest opens on request', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })); });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(`${BASE}#/journey`);
  const more = p.getByRole('button', { name: /^Show the \d+ later steps$/ });
  await more.waitFor();
  assert.equal(await p.locator('.path .level-card').count(), 2, 'Major triads and the next locked step');
  assert.equal(await p.getByText('Mastery mix').count(), 0);
  await more.click();
  await p.getByText('Mastery mix').waitFor();
  assert.ok(await p.locator('.path .level-card').count() >= 18);
  await p.getByRole('button', { name: 'Show fewer steps' }).waitFor();
  await ctx.close();
});

await step('Solfège: string names, diagram labels and quiz answers use Do Ré Mi', async () => {
  const ctx = await browser.newContext();
  await ctx.addInitScript(() => { localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, solfege: true })); });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  await p.goto(`${BASE}#/fretboard`);
  assert.match(await p.locator('.quiz-prompt').innerText(), /string 6 · low Mi/);
  const labels = await p.locator('.fret-diagram').first().locator('text').evaluateAll((els) => els.map((e) => e.textContent));
  for (const n of ['Mi', 'La', 'Ré', 'Sol', 'Si']) assert.ok(labels.includes(n), `diagram string label ${n}`);
  assert.ok(!labels.includes('E'), 'no letter string names left');
  await p.getByRole('button', { name: 'Find the note' }).click();
  assert.match(await p.locator('.quiz-prompt').innerText(), /on string \d · (low |high )?(Mi|La|Ré|Sol|Si)/);
  await ctx.close();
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

await step('Ear training: no score for silent questions, four choices in either mode and in Practice', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  await p.route('**/assets/tone-*.js', r => r.abort());
  await p.goto(BASE + '#/ear');
  const choices = p.locator('.options .option');
  for (const mode of ['Intervals', 'Chord quality']) {
    await p.getByRole('button', { name: mode, exact: true }).click();
    await p.locator('.quiz-head button').click();
    await p.getByRole('alert').filter({ hasText: /Audio couldn’t start/ }).waitFor();
    await p.getByRole('button', { name: 'Dismiss message' }).click();
    assert.equal(await choices.count(), 4);
    assert.equal(await p.locator('.option:enabled').count(), 0);
    await p.keyboard.press('1');
    assert.equal(await p.evaluate(() => localStorage.getItem('gl-stats-v1')), null);
  }
  await p.goto(BASE + '#/journey');
  await p.getByRole('button', { name: 'Ear', exact: true }).click();
  await p.getByRole('button', { name: /Practise Minor 2nd/ }).click();
  await choices.first().waitFor();
  assert.equal(await choices.count(), 4);
  assert.equal(await p.locator('.option:enabled').count(), 0);
  await p.unroute('**/assets/tone-*.js');
  await p.reload();
  await p.getByRole('button', { name: /Practise Minor 2nd/ }).click();
  await p.locator('.option:enabled').first().waitFor();
  assert.equal(await p.locator('.option:enabled').count(), 4);
  await ctx.close();
});

await step('Settings: arrow keys, focus return and starting choices after a direct link', async () => {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  await p.goto(BASE + '#/chords');
  const open = p.getByRole('button', { name: 'Open settings' });
  await open.click(); await p.keyboard.press('Tab');
  const theme = p.getByRole('radiogroup', { name: 'Theme' });
  await theme.locator(':focus').waitFor();
  await p.keyboard.press('ArrowRight');
  assert.equal(await theme.locator(':focus').innerText(), 'Dark');
  assert.equal(await theme.locator('[tabindex="0"]').count(), 1);
  await p.keyboard.press('Escape');
  await p.locator('.page-settings:focus').waitFor();
  await open.click(); await p.getByRole('button', { name: 'Choose where to start' }).click();
  await p.getByRole('button', { name: 'Keep my starting point' }).click();
  await p.getByRole('heading', { name: 'Find a chord' }).waitFor();
  await open.click(); await p.getByRole('button', { name: 'Choose where to start' }).click();
  await p.getByRole('button', { name: /I’m new to music theory/ }).click();
  await p.getByRole('button', { name: /Start today/ }).click();
  await open.click(); await p.getByRole('button', { name: 'Choose where to start' }).click();
  await p.getByRole('button', { name: /Find my starting point/ }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
  await p.getByRole('button', { name: 'Keep my starting point' }).click();
  await p.getByText('New words').waitFor();
  await ctx.close();
});

await step('Progress: validate before confirmation and keep the text after cancellation', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  await p.goto(BASE + '#/progress');
  await p.getByRole('button', { name: 'Restore from text' }).click();
  const input = p.getByLabel('Backup text', { exact: true });
  const check = p.getByRole('button', { name: 'Check backup' });
  const backup = { app: 'Guitar Learner', version: 1, data: {} };
  await input.fill(JSON.stringify(backup)); await check.click();
  await p.getByText('Backup is missing practice data.').waitFor();
  assert.equal(await p.getByRole('dialog').count(), 0);
  for (const key of ['stats', 'journey', 'daily', 'playing', 'practice']) backup.data['gl-' + key + '-v1'] = {};
  await input.fill(JSON.stringify(backup)); await check.click();
  await p.getByRole('dialog').getByRole('button', { name: 'Cancel' }).waitFor();
  await p.goBack();
  await p.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await input.inputValue(), JSON.stringify(backup));
  await ctx.close();
});

await step('Practice stays usable with storage blocked, and damaged scores do not hide valid drills', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(5000);
  await p.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await p.goto(BASE + '#/journey');
  await p.getByRole('button', { name: 'Ear', exact: true }).click();
  await p.goto(BASE + '#/metronome'); await p.getByRole('button', { name: /^Start/ }).waitFor();
  await p.goto(BASE + '#/drill'); await p.locator('.option').first().click();
  await p.getByText(/only in memory/).waitFor();
  await p.goto(BASE + '#/progress'); await p.getByText('1 answered', { exact: true }).waitFor();
  const q = await ctx.newPage(); q.setDefaultTimeout(5000);
  await q.addInitScript(() => {
    localStorage.setItem('gl-journey-v1', JSON.stringify({ levels: { maj: null }, ach: null }));
    localStorage.setItem('gl-stats-v1', JSON.stringify({ spell: null, degree: { total: 5, correct: 4, streak: 0, best: 2 }, _days: 'bad' }));
  });
  await q.goto(BASE + '#/progress'); await q.getByText('5 answered', { exact: true }).waitFor();
  assert.doesNotMatch(await q.locator('main').innerText(), /NaN/);
  await ctx.close();
});

await step('Offline updates preserve unrelated caches and never return HTML for missing assets', async () => {
  const ctx = await browser.newContext({ reducedMotion: 'reduce' });
  const p = await ctx.newPage(); p.setDefaultTimeout(10000);
  await p.goto(BASE + '#/drill');
  await p.evaluate(async () => {
    await caches.open('unrelated');
    const stale = await caches.open('guitar-learner-old');
    await stale.put('./', new Response('stale'));
    await navigator.serviceWorker.register('./sw.js');
    await navigator.serviceWorker.ready;
  });
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  const names = await p.evaluate(() => caches.keys());
  assert.ok(names.includes('unrelated') && !names.includes('guitar-learner-old'));
  await ctx.setOffline(true);
  await p.reload(); await p.getByRole('heading', { name: 'Chord drill', exact: true }).waitFor();
  await p.goto(BASE + '#/ear'); await p.getByRole('heading', { name: 'Ear training', exact: true }).waitFor();
  assert.equal(await p.evaluate(() => fetch('./missing.js').then(() => false, () => true)), true);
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
  await p.getByRole('heading', { name: /couldn’t reopen today’s chord session/ }).waitFor();
  assert.ok(await p.locator('.sidebar').isVisible(), 'navigation still works');
  await p.getByRole('button', { name: 'End this chord session' }).click();
  await p.getByRole('button', { name: 'Cancel' }).click();
  assert.ok(await p.evaluate(() => localStorage.getItem('gl-daily-v1')), 'cancel keeps the session');
  await p.getByRole('button', { name: 'End this chord session' }).click();
  await p.getByRole('dialog').getByRole('button', { name: 'End session' }).click();
  await p.getByRole('button', { name: /Start a chord session/ }).waitFor();
  await ctx.close();
});

await step('Progress: week-by-week charts only after two weeks, readable at 375 and 1280 in both themes', async () => {
  const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
  const ago = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const profileWith = (history) => ({ version: 3, placement: { answers: [], done: true, source: 'self', known: [], intro: false }, course: 0, finished: ['letters'], stats: {}, mistakes: {}, session: null, lastDone: history.at(-1).day, nudge: '', history });
  const today = ago(0), lastWeek = ago(7);
  for (const [theme, width] of [['dark', 375], ['light', 375], ['dark', 1280], ['light', 1280]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(BASE);
    // One week of practice: a single quiet line, no chart.
    await p.evaluate(({ theme, today, prof }) => {
      localStorage.clear();
      localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, theme }));
      localStorage.setItem('gl-stats-v1', JSON.stringify({ _days: { [today]: 6 } }));
      localStorage.setItem('gl-theory-course-v1', JSON.stringify(prof));
    }, { theme, today, prof: profileWith([{ day: today, lessonId: 'letters', right: 3, total: 4 }]) });
    await p.goto(`${BASE}#/progress`); await p.reload();
    await p.getByRole('heading', { name: 'Progress', exact: true }).waitFor();
    await p.getByText('Week-by-week charts appear here once you’ve practised in two different weeks.').waitFor();
    assert.equal(await p.locator('.trend').count(), 0, 'no chart with one week');
    // Two weeks: both charts, with the numbers spoken.
    await p.evaluate(({ today, lastWeek, prof }) => {
      localStorage.setItem('gl-stats-v1', JSON.stringify({ _days: { [lastWeek]: 4, [today]: 6 } }));
      localStorage.setItem('gl-theory-course-v1', JSON.stringify(prof));
    }, { today, lastWeek, prof: profileWith([{ day: lastWeek, lessonId: 'letters', right: 1, total: 2 }, { day: today, lessonId: 'letters', right: 3, total: 4 }]) });
    await p.reload();
    await p.getByRole('heading', { name: 'Week by week' }).waitFor();
    assert.equal(await p.locator('.trend').count(), 2);
    const right = await p.getByRole('img', { name: /Right in finished lessons, week by week/ }).getAttribute('aria-label');
    assert.match(right, /50% right, 1 of 2; .*75% right, 3 of 4\.$/);
    const answered = await p.getByRole('img', { name: /Questions answered, week by week/ }).getAttribute('aria-label');
    assert.match(answered, /4 answered; .*6 answered\.$/);
    assert.equal(await p.getByText('6 this week. Lessons and drills.').count(), 1);
    // Nothing spills out of the card at this width.
    const overflow = await p.evaluate(() => [...document.querySelectorAll('.trend-bars')].some((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().right > document.documentElement.clientWidth));
    assert.equal(overflow, false, `charts fit at ${width}px`);
    await p.addScriptTag({ content: axe });
    const v = await p.evaluate(async () => (await window.axe.run(document.querySelector('[aria-labelledby="trends-title"]'), { runOnly: ['wcag2a', 'wcag2aa', 'wcag2aaa'] })).violations.map((x) => `${x.id} (${x.nodes[0].target.join(' ')})`));
    assert.deepEqual(v, [], `${theme} ${width}px`);
    assert.deepEqual(errs, []);
    await ctx.close();
  }
});

await step('Accessibility: no WCAG 2 A/AA violations on any page, dark and light', async () => {
  const axe = readFileSync(new URL('../node_modules/axe-core/axe.min.js', import.meta.url), 'utf8');
  const found = [];
  for (const theme of ['dark', 'light']) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript((t) => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true, theme: t })), theme);
    const p = await ctx.newPage();
    for (const r of ['today', 'journey', 'theory', 'reference', 'boxes', 'chords', 'session', 'drill', 'ear', 'fretboard', '251', 'metronome', 'tuner', 'progress']) {
      await p.goto(`${BASE}#/${r}`); await p.reload(); await p.getByRole('heading', { level: 1 }).waitFor();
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
      const v = await q.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa'] })).violations.map((x) => `${x.id} (${x.nodes[0].target.join(' ')}) ${x.nodes[0].any[0]?.message || ''}`));
      found.push(...v.map((x) => `${theme} ${where}: ${x}`));
    };
    await q.goto(`${BASE}#/today`); await q.getByRole('heading', { name: 'Try one chord first' }).waitFor(); await scan('first chord');
    await q.getByRole('button', { name: '3', exact: true }).click(); await scan('first chord answered');
    await q.getByRole('button', { name: /Find my first lesson/ }).click(); await q.getByRole('heading', { name: 'Where should we start?' }).waitFor(); await scan('welcome');
    await q.getByRole('button', { name: /Choose what I know/ }).click(); await q.getByRole('heading', { name: 'What do you already know?' }).waitFor(); await scan('topics');
    // Every Learn state: question, evidence, course home, lesson step, wrong-answer feedback, completion.
    await q.getByRole('button', { name: /Back/ }).click();
    await q.getByRole('button', { name: /Find my starting point/ }).click(); await q.getByText('question 1 of up to 10').waitFor(); await scan('placement question');
    for (let i = 0; i < 4; i++) await q.getByRole('button', { name: 'I’m not sure yet' }).click();
    await q.getByRole('heading', { name: 'Your starting suggestion' }).waitFor(); await q.getByText('See the questions').first().click(); await scan('placement evidence');
    await q.getByRole('button', { name: 'Start Notes and pitch' }).click(); await q.getByRole('heading', { name: /Up next/ }).waitFor(); await scan('course home');
    await q.getByRole('button', { name: /Start today’s practice/ }).click(); await q.getByText('New words').waitFor(); await scan('lesson step');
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
    await q.getByRole('heading', { name: 'Lesson complete' }).waitFor(); await scan('completion');
    await fresh.close();
  }
  assert.deepEqual(found, [], found.join('\n'));
});

await step('Start-up: the sound engine waits for the first tap; offline cache ignores Vary', async () => {
  const html = readFileSync('dist/index.html', 'utf8');
  assert.ok(!/modulepreload[^>]*tone-/.test(html), 'Tone.js is not preloaded by the page');
  assert.ok(/ignoreVary: true/.test(readFileSync('dist/sw.js', 'utf8')), 'the service worker matches cached files whatever their Vary header');
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.addInitScript(() => localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true })));
  const p = await ctx.newPage(); const files = []; const warnings = [];
  p.on('request', (r) => files.push(r.url())); p.on('console', (m) => { if (/AudioContext/.test(m.text())) warnings.push(m.text()); });
  await p.goto(`${BASE}#/today`); await p.getByRole('heading', { level: 1 }).waitFor(); await p.waitForTimeout(2500);
  assert.ok(!files.some((u) => /tone-/.test(u)), 'no Tone.js download before a tap');
  assert.deepEqual(warnings, [], 'no AudioContext warning at start-up');
  await p.locator('main').click({ position: { x: 5, y: 5 } }); // first tap warms the engine
  await p.waitForResponse((r) => /tone-/.test(r.url()), { timeout: 5000 });
  await ctx.close();
});

await step('Intro: full on the first launch (a tap skips it), a short one on later launches', async () => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  await p.goto(BASE);
  await p.locator('#startup-splash').click(); // a tap anywhere skips
  await p.locator('#startup-splash').waitFor({ state: 'detached' });
  await p.getByRole('heading', { name: 'Try one chord first' }).waitFor();
  const p2 = await ctx.newPage(); // a later launch: a new tab, same storage
  await p2.goto(BASE);
  const t0 = Date.now();
  await p2.locator('#startup-splash').waitFor({ state: 'detached', timeout: 4000 });
  assert.ok(Date.now() - t0 < 3500, 'the later-launch intro is short');
  await p2.reload(); // same session: straight in
  await p2.getByRole('heading', { level: 1 }).waitFor();
  assert.equal(await p2.locator('#startup-splash').count(), 0, 'no intro on a reload');
  await ctx.close();
});

await step('A first visit through a direct link opens that tool, not the welcome screen', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => sessionStorage.setItem('robin-started', '1')); // no intro
  const p = await ctx.newPage();
  await p.goto(`${BASE}#/tuner`);
  await p.getByRole('heading', { name: 'Tuner', level: 1 }).waitFor();
  await p.locator('.sidebar').getByRole('button', { name: 'Learn' }).click();
  await p.getByRole('heading', { name: 'Try one chord first' }).waitFor();
  await ctx.close();
});

await step('Old Play-along links and a saved Play-along page open Practice', async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    sessionStorage.setItem('robin-started', '1');
    if (sessionStorage.getItem('seeded')) return;
    sessionStorage.setItem('seeded', '1');
    localStorage.setItem('gl-settings-v1', JSON.stringify({ welcomed: true }));
    localStorage.setItem('gl-tab', 'prog'); // the last page in an older version
    localStorage.setItem('gl-prog-v1', JSON.stringify({ songId: 'piece:letter-walk', key: 'C', tempo: 90 }));
  });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`${BASE}#/prog`);
  await p.getByRole('heading', { name: 'Practice', level: 1 }).waitFor();
  assert.match(p.url(), /#\/journey$/);
  await p.goto(BASE); await p.reload();
  await p.getByRole('heading', { level: 1 }).waitFor();
  assert.notEqual(await p.evaluate(() => localStorage.getItem('gl-tab')), 'prog');
  assert.equal(await p.getByText('Play-along').count(), 0, 'no Play-along anywhere');
  assert.deepEqual(errs, []);
  await ctx.close();
});

await step('Settings on the web: no daily reminder (Android only) and no microphone play check', async () => {
  await page.goto(`${BASE}#/today`);
  await page.locator('.sidebar').getByRole('button', { name: 'Settings' }).click();
  await page.getByRole('radiogroup', { name: 'Fretboard orientation' }).waitFor();
  assert.equal(await page.getByText('Play check after lessons').count(), 0);
  assert.equal(await page.getByText('Daily reminder').count(), 0);
  await page.keyboard.press('Escape');
});

await step('Settings: sound on right answers starts off and stays on after a reload', async () => {
  await page.goto(`${BASE}#/today`);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('gl-settings-v1') || '{}'); delete s.answerSound; localStorage.setItem('gl-settings-v1', JSON.stringify({ ...s, welcomed: true })); });
  await page.reload();
  const open = async () => { await page.locator('.sidebar').getByRole('button', { name: 'Settings' }).click(); };
  await open();
  const group = page.getByRole('radiogroup', { name: 'Sound on right answers' });
  assert.equal(await group.getByRole('radio', { name: 'Off' }).getAttribute('aria-checked'), 'true', 'off by default');
  await group.getByRole('radio', { name: 'On' }).click();
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('gl-settings-v1')).answerSound), true);
  await page.reload();
  await open();
  assert.equal(await group.getByRole('radio', { name: 'On' }).getAttribute('aria-checked'), 'true', 'kept after reload');
  await group.getByRole('radio', { name: 'Off' }).click();
  await page.keyboard.press('Escape');
});

await step('Desktop: the phone settings icon stays hidden', async () => {
  await page.setViewportSize({ width: 1280, height: 800 });
  for (const r of ['today', 'tuner', 'metronome']) {
    await page.goto(`${BASE}#/${r}`); await page.getByRole('heading', { level: 1 }).waitFor();
    assert.equal(await page.locator('.page-settings').isVisible(), false, `#/${r}`);
  }
});

await step('no uncaught errors in the console', async () => { assert.deepEqual(errors, []); });

for (const b of micBrowsers) await b.close().catch(() => {});
console.log(process.exitCode ? "E2E FAILED" : "E2E PASSED");
await browser.close();
server.close();
