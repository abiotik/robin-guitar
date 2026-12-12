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
const ROUTES = ['today', 'journey', 'theory', 'reference', 'boxes', 'chords', 'drill', 'ear', 'fretboard', '251', 'prog', 'metronome', 'tuner', 'progress'];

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
  const r = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, wide: [...document.querySelectorAll('main *')].filter((el) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > window.innerWidth + 1 && !el.closest('.table-scroll, .lesson-body .card, .neck-scroll, .lesson-list'); }).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`) }));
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

await step('Galaxy S8: fretboard frets are big enough to read and tap', async () => {
  const { ctx, p } = await androidPage('Galaxy S8');
  await p.goto(`${BASE}#/fretboard`);
  await p.getByRole('button', { name: 'Find the note' }).tap();
  const size = await p.evaluate(() => { const r = document.querySelectorAll('.fret-hit')[7].getBoundingClientRect(); return { w: r.width, h: r.height }; });
  assert.ok(size.w >= 44 && size.h >= 44, `fret cell ${Math.round(size.w)}×${Math.round(size.h)} px`);
  const label = await p.locator('.quiz-prompt').innerText();
  assert.ok(['6 · low E', '5 · A', '4 · D', '3 · G', '2 · B', '1 · high E'].some((x) => label.includes(x)), label);
  // The asked string is marked along the whole neck, the neck says it scrolls, and no zero scores show yet.
  assert.equal(await p.locator('.find-board .hit-band').count(), 1);
  await p.locator('.quiz-card .neck-hint').waitFor();
  assert.equal(await p.locator('.quiz-card .statline').count(), 0, 'streak 0 · best 0 before the first answer');
  const cell = p.locator('.fret-hit').nth(7);
  await cell.scrollIntoViewIfNeeded(); await cell.tap();
  await p.locator('.explain').waitFor();
  await ctx.close();
});

await step('Galaxy S8: a right or wrong note answer keeps its box size; the result is a corner tick or cross', async () => {
  const { ctx, p } = await androidPage('Galaxy S8');
  for (const right of [true, false]) {
    await p.goto(`${BASE}#/fretboard`); await p.reload();
    const text = await p.locator('.quiz-prompt').innerText();
    const [, s, f] = text.match(/string (\d).*fret (\d+)/);
    const pc = ({ 6: 4, 5: 9, 4: 2, 3: 7, 2: 11, 1: 4 }[s] + Number(f)) % 12;
    const opt = p.locator('.options .option').nth(right ? pc : (pc + 1) % 12);
    const before = await opt.boundingBox();
    await opt.tap();
    await p.locator('.explain').waitFor();
    const after = await opt.boundingBox();
    assert.ok(Math.abs(after.height - before.height) < 1, `answer box grew from ${before.height} to ${after.height} px`);
    const spill = await p.locator('.options .option').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
    assert.equal(spill, 0, 'text runs out of an answer box');
    await p.locator(right ? '.option.correct .opt-badge' : '.option.wrong .opt-badge').waitFor();
  }
  await ctx.close();
});

await step('Pixel 7 landscape: pages fit and bottom bar stays usable', async () => {
  const { ctx, p } = await androidPage('Pixel 7 landscape');
  for (const r of ['today', 'prog', 'tuner', 'fretboard']) {
    await p.goto(`${BASE}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor(); await noOverflow(p, `landscape #/${r}`);
  }
  // Sideways on a stand: an 80px icon rail, the title near the top, Start next to the tempo.
  const rail = await p.evaluate(() => document.querySelector('.sidebar').getBoundingClientRect().width);
  assert.ok(rail <= 96, `sidebar is a rail in landscape (${rail}px)`);
  await p.goto(`${BASE}#/metronome`);
  const top = await p.getByRole('button', { name: /^Start/ }).evaluate((b) => b.getBoundingClientRect().bottom);
  assert.ok(top <= (await p.evaluate(() => window.innerHeight)), `Metronome Start is on the first screen (${Math.round(top)}px)`);
  await ctx.close();
});

await step('Segmented controls: 8px between segments (.ux-profile.md)', async () => {
  const { ctx, p } = await androidPage('Pixel 7');
  for (const r of ROUTES) {
    await p.goto(`${BASE}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor();
    const gap = await p.evaluate(() => { let min = 99; for (const s of document.querySelectorAll('.seg')) { const bs = [...s.children].map((e) => e.getBoundingClientRect()).filter((x) => x.width > 0); for (let i = 1; i < bs.length; i++) if (Math.abs(bs[i].top - bs[i - 1].top) < 2) min = Math.min(min, bs[i].left - bs[i - 1].right); } return min; });
    assert.ok(gap >= 7.5, `#/${r}: segments ${gap}px apart`);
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
  await p.getByRole('button', { name: /Start today’s practice/ }).tap();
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
  await p.getByRole('button', { name: 'Skip' }).tap(); // optional play step
  await p.getByRole('heading', { name: 'Lesson complete' }).waitFor();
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
  await p.getByText(/Practise your mistakes/).waitFor();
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

await step('Bottom bar: the learning hubs and the tuner, five items that fit a 360px phone', async () => {
  await p.setViewportSize({ width: 360, height: 780 });
  await p.goto(`${BASE}#/today`);
  const items = p.locator('.bottom-nav button');
  assert.deepEqual(await items.allInnerTexts(), ['Learn', 'Practice', 'Library', 'Tuner', 'More']);
  const fit = await p.evaluate(() => [...document.querySelectorAll('.bottom-nav button')].map((b) => {
    const r = b.getBoundingClientRect(); const s = b.querySelector('span');
    return { w: r.width, h: r.height, clipped: s.scrollWidth > s.clientWidth + 1 || s.getBoundingClientRect().right > r.right };
  }));
  for (const f of fit) assert.ok(f.w >= 48 && f.h >= 48 && !f.clipped, JSON.stringify(f));
  // The five items share the full width evenly: no empty slot at the right edge.
  const spread = await p.evaluate(() => { const bs = [...document.querySelectorAll('.bottom-nav button')].map((b) => b.getBoundingClientRect()); return { right: bs.at(-1).right, widths: bs.map((r) => Math.round(r.width)) }; });
  assert.ok(spread.right > 360 - 12, `the last item ends at ${Math.round(spread.right)} px of 360`);
  assert.ok(Math.max(...spread.widths) - Math.min(...spread.widths) <= 1, `uneven items ${spread.widths}`);
  await items.filter({ hasText: 'Tuner' }).tap();
  await p.getByRole('heading', { name: 'Tuner' }).waitFor();
  // Play-along and the metronome lead the More sheet.
  await items.filter({ hasText: 'More' }).tap();
  const sheetItems = await p.locator('.more-sheet .nav button').allInnerTexts();
  assert.deepEqual(sheetItems.slice(0, 2), ['Play-along', 'Metronome']);
  for (const inBar of ['Learn', 'Practice', 'Library', 'Tuner']) assert.ok(!sheetItems.includes(inBar), `the sheet repeats ${inBar} from the bottom bar`);
  // Pages that Practice and Library already link to are not repeated either.
  for (const linked of ['Chord session', 'Chord drill', 'Ear training', 'Fretboard notes', 'ii–V–I', 'Scales & chords', 'Boxes & grips']) assert.ok(!sheetItems.includes(linked), `the sheet repeats ${linked}`);
  await p.keyboard.press('Escape');
  await items.filter({ hasText: 'Library' }).tap();
  await p.getByRole('heading', { name: 'Library', exact: true }).waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
});

await step('Android Back button goes to the previous page', async () => {
  await p.goto(`${BASE}#/today`);
  await p.locator('.bottom-nav').getByRole('button', { name: 'Library' }).tap();
  await p.getByRole('heading', { name: 'Library', exact: true }).waitFor();
  await p.locator('.bottom-nav').getByRole('button', { name: 'More' }).tap();
  await p.locator('.more-sheet').getByRole('button', { name: 'Metronome' }).tap();
  await p.getByRole('heading', { name: 'Metronome' }).waitFor();
  await p.goBack(); await p.getByRole('heading', { name: 'Library', exact: true }).waitFor();
  await p.goBack(); await p.getByRole('heading', { name: 'Learn', exact: true }).waitFor();
  // Back with the More sheet open closes the sheet and keeps the page.
  await p.locator('.bottom-nav').getByRole('button', { name: 'More' }).tap();
  await p.locator('.more-sheet').waitFor();
  await p.goBack();
  await p.locator('.more-sheet').waitFor({ state: 'hidden' }); // the Sheet dialog stays in the page, closed
  await p.getByRole('heading', { name: 'Learn', exact: true }).waitFor();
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
  // Phones: chart editing and band options live in a sheet; Play and tempo stay pinned.
  await p.getByRole('button', { name: 'Tune, key and band' }).tap();
  await p.getByRole('dialog', { name: 'Tune, key and band' }).getByRole('button', { name: 'New chart' }).tap();
  await p.getByPlaceholder('My tune').tap(); await p.keyboard.type('Phone tune');
  await p.locator('textarea.chart-text').tap(); await p.keyboard.type('| Dm7 G7 | Cmaj7 |');
  await p.getByRole('button', { name: 'Save chart' }).tap();
  await p.getByText('Phone tune in C').waitFor();
});

await step('Key sheet: Boxes & grips and Scales & chords open on one Key button, the grid sits in a sheet', async () => {
  for (const [route, from, to] of [['boxes', 'A', 'D'], ['reference', 'C', 'G']]) {
    await p.goto(`${BASE}#/${route}`);
    assert.equal(await p.locator('main .key-grid').count(), 0, `${route}: no key grid on the page`);
    await p.getByRole('button', { name: `Key: ${from}` }).tap();
    const sheet = p.getByRole('dialog', { name: 'Choose a key' });
    await sheet.getByRole('button', { name: to, exact: true }).tap();
    await sheet.waitFor({ state: 'hidden' });
    await p.getByRole('button', { name: `Key: ${to}` }).waitFor();
  }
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

await step('Touch targets: every control is at least 48 × 48 px (.ux-profile.md)', async () => {
  const small = [];
  for (const r of ROUTES) {
    await p.goto(`${BASE}#/${r}`); await p.getByRole('heading', { level: 1 }).waitFor();
    small.push(...await p.evaluate((route) => [...document.querySelectorAll('button, select, input:not([type=range]):not([type=checkbox]):not([type=file]), summary, [role=button]')]
      .filter((b) => { const r = b.getBoundingClientRect(); return r.width > 0 && !b.closest('.skip-link') && (r.height < 48 || r.width < 48); })
      .map((b) => `${route}: “${(b.textContent || b.getAttribute('aria-label') || '').trim().slice(0, 20)}” ${Math.round(b.getBoundingClientRect().width)}×${Math.round(b.getBoundingClientRect().height)}px`), r));
  }
  assert.deepEqual(small, []);
});
await ctx.close();

await step('Daily reminder (Android): off by default, asks once when turned on, follows the time, opens Learn from the notification', async () => {
  const { ctx, p } = await androidPage('Galaxy S8');
  // A stand-in for ReminderPlugin.java behind the Capacitor bridge: records calls and answers like the plugin.
  await ctx.addInitScript(() => {
    window.androidBridge = { postMessage() {} };
    const calls = []; window.__reminderCalls = calls;
    window.Capacitor.PluginHeaders = [{ name: 'Reminder', methods: ['schedule', 'cancel', 'update', 'takeLaunch'].map((name) => ({ name, rtype: 'promise' })) }];
    window.Capacitor.nativePromise = (plugin, method, options) => {
      if (plugin !== 'Reminder') return Promise.reject(new Error('not implemented'));
      calls.push({ method, ...options });
      if (method === 'schedule') return Promise.resolve({ granted: localStorage.getItem('deny') !== '1' });
      if (method === 'takeLaunch') return Promise.resolve({ openLearn: localStorage.getItem('fromReminder') === '1' });
      return Promise.resolve({});
    };
  });
  const calls = () => p.evaluate(() => window.__reminderCalls);
  await p.goto(`${BASE}#/today`); await p.getByRole('heading', { level: 1 }).waitFor();
  await p.getByRole('button', { name: /settings/i }).first().tap();
  const off = p.getByRole('radiogroup', { name: 'Daily reminder' }).getByRole('radio', { name: 'Off' });
  assert.equal(await off.getAttribute('aria-checked'), 'true', 'off by default');
  assert.ok(!(await calls()).some((c) => c.method === 'schedule'), 'nothing scheduled before it is turned on');
  await p.getByRole('radiogroup', { name: 'Daily reminder' }).getByRole('radio', { name: 'On' }).tap();
  const sched = (await calls()).filter((c) => c.method === 'schedule').at(-1);
  assert.equal(sched.hour, 19); assert.equal(sched.minute, 0); assert.match(sched.text, /^Today’s lesson: .+ \(5 min\)\.$|^Time for a few minutes of practice\.$/);
  await p.getByLabel('Time').fill('07:30');
  const again = (await calls()).filter((c) => c.method === 'schedule').at(-1);
  assert.equal(again.hour, 7); assert.equal(again.minute, 30);
  const box = await p.getByLabel('Time').boundingBox(); assert.ok(box.height >= 48, `time field is ${box.height}px tall`);
  await p.getByRole('radiogroup', { name: 'Daily reminder' }).getByRole('radio', { name: 'Off' }).tap();
  assert.equal((await calls()).at(-1).method, 'cancel');
  // Permission refused: the switch goes back to Off and says where to allow it.
  await p.evaluate(() => localStorage.setItem('deny', '1'));
  await p.getByRole('radiogroup', { name: 'Daily reminder' }).getByRole('radio', { name: 'On' }).tap();
  await p.getByText(/Notifications are off for Robin Guitar/).waitFor();
  assert.equal(await off.getAttribute('aria-checked'), 'true');
  // Opened from the notification: the app goes to Learn.
  await p.evaluate(() => { localStorage.setItem('fromReminder', '1'); localStorage.setItem('gl-tab', 'tuner'); });
  await p.goto(`${BASE}#/tuner`); await p.reload();
  await p.waitForFunction(() => location.hash === '#/today');
  await p.getByRole('heading', { name: 'Find your starting point' }).waitFor(); // Learn, before a course is chosen
  await ctx.close();
});

await step('no uncaught errors', async () => { if (errors.length) console.log(errors.join('\n')); assert.deepEqual(errors, []); });
console.log(failed ? 'MOBILE FAILED' : 'MOBILE PASSED');
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
