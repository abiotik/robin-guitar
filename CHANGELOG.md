# Changelog

## Unreleased

### Looks and design cleanup
- **Settings → Look:** Classic (the original, and the default) plus three new looks. Each follows the light or dark system setting.
  - **Lead sheet:** black ink on paper, like a jazz chart, with staff lines under titles, lessons boxed by bar lines and the current lesson circled in red pencil.
  - **Six strings:** each string has its own colour on the neck, the note dots and a six-line stripe under the header.
  - **Rosewood:** dark wood with pearl text and dots (maple in light theme), condensed headings and course progress drawn as inlays on a small neck.
- **Navigation:** the desktop sidebar lists Fretboard notes and Chord drill, matching the phone's bottom bar. Fretboard in the sidebar or bottom bar now returns to the fretboard home from Train or a lesson.
- **Cleanup in every look:**
  - Real icons replace emoji and text symbols, including the achievement icons.
  - The small labels above headings are gone.
  - The practice ring is now a plain meter, and blur effects are removed.
  - Reduced motion fades instead of switching all feedback off.
- **Tests:** an accessibility scan (WCAG 2 A/AA) of each new look in dark and light.

### Fretboard: Learn and Train
- **Fretboard home:** Fretboard notes now opens with two choices, **Learn step by step** and **Train**, and shows each string's progress: not started, learned or practised (with your best score).
- **Learn:** one lesson per string, in this order: low E, A, D, G, B, high E. Each lesson has four to six steps with one sentence each:
  1. The open note.
  2. The dot-fret landmarks.
  3. Fret 12 as the octave.
  4. Counting one fret from a landmark.
  5. E–F and B–C with no note between.
  6. A three-tap check.
  The high E lesson is shorter, since its notes match the low E. Lessons resume after an interruption. Back, Next and Replay stay in one place, and the ← → and Page Up/Page Down keys work too.
- **Practise a string:** after each lesson, a ten-tap round on that string, landmarks first. Eight right marks it practised and suggests the next string.
- **Train:** the existing Name the note / Find the note quizzes, without the long plan and tips.
- **Motion:**
  - One persistent animated neck: vertical on phones, horizontal on desktop, mirrored for left-handed players.
  - Spring curves computed from damped-oscillator physics (`src/motion.js`), animating transform and opacity only, so they can be interrupted.
  - Each lesson's moments: a light sheen and a pluck on the string, staggered note pops with sound, a drawn octave arc, a gliding counting marker, a ring for a right tap, a gentle shake for a wrong one, and notes flying into a summary row.
  - Reduced motion uses short crossfades.
- **Phones:** lessons run in a focus mode without the bottom bar. Each fret row is a full-width tap target.
- **Saved progress:** stored in `gl-fret-learn-v1`, included in backups (older backups still restore) and cleared with "Practice mastery" resets. Your place in the 4.2 fretboard plan carries over.

### One learning path
- **Learn is the one home:** the welcome screen, the placement check, the course path and today's lesson all live there. Practice and the Library follow the same course, using one learner profile.
- **Placement check:**
  - An introduction explains what Robin teaches and how the check works.
  - Up to 10 questions across five topics, with two new jazz harmony questions. "I'm not sure yet" is always available.
  - The check stops early after two topics in a row are new.
  - The result is a starting suggestion that shows what each topic's answers showed. Unasked topics are marked "not checked", never known.
  - You can choose another course or retake the check.
- **Courses:** each course lists its outcomes and what it builds on. Lessons show Done, Up next or Later, with a one-line outcome.
- **Daily lesson:**
  - A warm-up on past mistakes.
  - The lesson in short steps, with new words explained first and a worked example with playable, highlighted notes.
  - Practice in new keys.
  - A completion screen with what you learned, corrected mistakes, what comes next, and "Finish for today" or "Continue learning".
  - Interrupted lessons resume exactly; "Stop for now" keeps your place.
- **Mistake feedback** (all quizzes): your answer and the correct answer are labelled in words, the explanation says what went wrong, and the button says Continue. A missed question returns as a similar one after one more, and repeated misses come back in later warm-ups.
- **Adjusting suggestions:** if you answer nearly everything right first time, Learn suggests moving on to the next course. If a course is a struggle, it suggests reviewing the one before.
- **Practice (was Journey):**
  - It opens with the drill for your course instead of its own next step.
  - Chord session (the old Today "Chord practice"), Chord drill, Fretboard, Ear training and ii–V–I are practice tools, each with the course it builds on.
- **Library (was Theory):** the theory chapters plus Scales & chords and Boxes & grips. Lessons link to the matching chapter.
- **Navigation:** the sidebar is Learn, Practice, Library and Progress, plus Tools (Play-along, Metronome, Tuner). The phone bar is Learn, Practice, Fretboard, Chords, Library and More.
- **Readability:** muted text now meets 7:1 contrast in the light theme, and answer feedback uses readable green and red labels. Learning screens use 48px buttons.
- **Saved progress:** 4.2 progress (placement answers, course, finished lessons and an unfinished drill) moves into the new profile automatically. Older backups still restore.

### Hands on the guitar
- The screen stays on while a backing track, the metronome or play-along is running, while the microphone listens (tuner and note checks), and while a "Put it on the guitar" card is open. Android uses a small native plugin; the desktop app now allows the screen wake lock.
- After you answer, the Continue / Next button scrolls into view above the bottom bar, so you no longer scroll to reach it.
- Space starts and stops the metronome and play-along even after you tap another button such as +5. A button reached with Tab still answers Space itself. Page Down also starts and stops, and moves to the next question once you have answered, for page-turner foot pedals.
- Keyboard shortcuts no longer act behind the open More sheet.

## 4.2.0

### Theory course
- Five courses now have four lessons each (20 lessons). New lessons: half and whole steps, enharmonic names, building a major scale, thirds/fourths/fifths, diminished and augmented triads, chords in a major key, minor seventh and half-diminished chords, Roman numerals, guide tones, and 11ths and 13ths.
- Daily drills are generated from the theory engine: four new questions on today's lesson plus a review of finished lessons. Questions change every day. A missed question returns as a similar question with different notes.
- Every generated question is checked in the tests against an independent pitch-class calculation (8,000 questions per run). This found and fixed a choice pair that sounded the same (C♯ and D♭ offered together).
- Each course opens with a short "why this matters" introduction. The chords course explains how chord names work.
- Progress from 4.1 (two lessons per course) carries over, including backups.

### Placement and Journey
- The placement result opens the matching Journey levels (for example, placing into Sevenths opens Major 7th chords), and the Journey suggests that level next.
- Finishing a course opens its Journey level. Each course has a "Practise in the Journey" link.

### Today
- A Theory course / Chord practice switch is always visible at the top of Today. The chord session is no longer hidden behind a link.

### Fretboard notes
- A string-by-string learning plan: the dotted frets on the low E and A strings first, then every fret, then one string at a time.
- New "Open + dot frets" range, a landmark diagram for the selected string, and memory tips (fret 12, E–F and B–C, octave shape, building barre chords on the roots).
- Wrong answers explain how to count from the nearest dot.

### Docs and CI
- Shorter README that explains why the basics matter in any genre, what daily practice improves, how chords are named, and how to learn the fretboard.
- CI runs lint, unit, browser, mobile and desktop audio tests.

## 4.1.1

### New (from the review session)
- Today: missed questions come back at the end ("Practice your mistakes") until they are answered correctly. Journey sessions repeat a missed question once.
- Journey opens on "Your next step"; the full path is one click away.

### Bugs fixed (found while testing 4.1 on phone and desktop)
- Journey: when every level was done, the page showed no levels and hid the Mastery mix speed round.
- A backup with a damaged "mistakes" list passed the check and then made the app open to a blank page. Backups now validate that list, and any page error shows a recovery screen instead of a blank app.
- Journey ear track: a repeated (missed) interval did not play its sound again.
- Fretboard on small phones: the neck shrank to about 23 px per fret, too small to read or tap. It now keeps a readable size and scrolls sideways, centred on the marked fret.

### Testing
- New phone test (`npm run test:mobile`): the same files the Android app bundles, in an emulated Android WebView on three screen sizes and in landscape, with touch input, the Back button, a simulated microphone, backups without a share sheet, and touch-target sizes.
- The packaged desktop app was started and driven end to end.

## 4.1.0

### New
- **Microphone check for playing.** In "Put it on the guitar" (Today, Journey) and on the chord-grips page, the app listens while you play each chord tone and ticks it off. Any octave counts. Practice checked this way is stored as verified. The check ignores the app's own reference note and stops the backing track, so the speaker can never pass it.
- **Scale guide in Play-along.** For the current chord (or a bar you click): a scale that contains every chord tone, an alternative colour, and the arpeggio, on the neck in any 5-fret position. Dominant chords look ahead: a V7 that resolves to a minor chord gets Phrygian dominant. Three scales added: Lydian dominant, Altered, Diminished (whole-half).
- **Chord-chart editor.** Write your own tunes as text, with a live preview and clear error messages; play them in any key with the band and the scale guide; copy any built-in tune to edit it. Charts are included in backups and are never removed by a progress reset.
- Walking bass supports one chord per beat.

### Bugs fixed
- Bird Blues in G♭ and other flat keys showed double-flat chord roots (B𝄫m7 E𝄫7). Chart roots now use readable names (Am7 D7).
- Number fields (tuner A4, speed trainer, rhythm tempo) jumped back while typing, so values such as 442 could not be entered.
- The desktop audio test failed because the "playing" state was read 50 ms before the transport started.
- Count-in counted down (4 3 2 1); it now counts 1 2 3 4.
- Accessibility: fixed every WCAG 2 AA issue found by an automated audit (text contrast in the light theme and on locked items, unlabeled selects, a wrong ARIA role).
- People upgrading from 3.x no longer see the first-run welcome.
- The tuner's reference tones now follow the A4 calibration.

### Testing
- ESLint with React hook rules runs in CI.
- Unit tests for the chart parser (every chord quality, errors, limits, round trips for every tune in every key), the scale guide (every chord type × 14 roots: the scale must contain every chord tone), the note tracker, walking bass, chart backups.
- Every instrument sample is decoded and pitch-checked against the note it is mapped to (this test finds the 3.3 nylon-sample error).
- Browser tests with a simulated microphone (synthetic tones and real guitar recordings): tuner reading, chord-tone check, wrong-note rejection, and the full Today flow.
- Automated accessibility audit of all 13 pages in both themes.
- Desktop (Electron) audio test runs in CI.

## 4.0.0 — public release

### Bugs fixed (found in a full audit of 3.3.0)

**Audio**
- Play-along played at the wrong tempo on the first play after any tempo change. The chart was scheduled in seconds at the old tempo and then stretched by the new one, so the real tempo was new² / old (60 bpm after 120 played at 30 bpm; 180 after 60 played at 540). All rhythm is now scheduled in Transport ticks, so tempo is exact and can change live.
- The nylon-guitar sample named `D5.mp3` actually sounds D♯5 (622 Hz). Ear-training notes around C♯5–D♯5 were a semitone sharp, which made some intervals one semitone wider than the answer. The file is now mapped to D♯5.
- Stop and page changes did not cancel notes already queued by scale and arpeggio playback. Later notes are now queued so Stop cancels them.

**Microphone**
- Fretboard: the microphone switched off on every new question (the component was re-created per question).
- Starting the single-note check stopped the Today backing track while the page still said "playing".
- The note check rejected the right note in a different octave (a root is often played on another string). Any octave now counts.

**Layout**
- Fretboard quiz neck had a fixed 612 px width: on phones the marked fret could be off screen.
- Open-string dots covered the string names; dots above the last shown fret were drawn outside the diagram.
- Pages kept the previous page's scroll position.
- Duplicate CSS rules gave answer buttons different grids on different pages.

**Data and progress**
- The practice timer wrote to storage and broadcast a data change every second, so the Progress page re-rendered every second and the goal field lost focus every 30 s. Time is now buffered and saved every 15 s and when the app is hidden or closed.
- The daily-goal field could not be cleared to type a new number (it jumped back to 8).
- Practice-time achievements were only checked when the Journey page was open.
- Backup export used a blob download, which does nothing in the Android WebView. Export now uses the share sheet on phones, and "Copy backup text" / "Restore from text" work everywhere.

**Teaching content**
- Today's session showed a generic explanation for wrong answers. It now shows the same mistake diagnosis as the Journey.
- Scale diagnosis was wrong for scales with two forms of one degree (Blues ♭5 + 5, Bebop ♭7 + 7, ♯5 + 5).
- "𝄫7" questions said "flatten it" instead of "flatten twice".
- ii–V–I quiz could offer the same cadence spelled in the enharmonic key (F♯ vs G♭) as a "wrong" answer.
- Switching solfège did not update the question already on screen.
- Personal references ("your C chart") removed from lessons.

**Build**
- The Electron app shipped every runtime package, including the Capacitor Android build folders, inside the app. All packages are now dev dependencies because Vite already bundles them.

### New
- Grouped navigation (Practice · Learn · Train · Play · You), phone bottom bar and "More" sheet, URL routing with working Back button, last page restored on launch.
- Settings and first-run welcome: theme (system/dark/light), note names, left-handed fretboards, daily goal, shortcut list.
- Light theme.
- Keyboard shortcuts everywhere: `1`–`9` answer, `Enter`/`Space` next, `R` replay, `Space` start/stop, `T` tap tempo, arrow keys for tempo.
- Tuner: needle, cents, median smoothing, alternate tunings, A4 calibration, reference tones.
- Metronome: 2–7 beats per bar, tap tempo, speed trainer, bar counter.
- Play-along: every tune in any key (standards transpose with correct spelling), count-in, live tempo, chorus counter, settings remembered.
- ii–V–I: minor ii–V–i.
- Fretboard: "find the note" mode, string filter, fret ranges.
- Installable offline web app (manifest + service worker), GitHub Pages deploy, desktop release workflow for macOS, Windows and Linux.
- Tests: regression checks for every fix above and a browser end-to-end test of each main flow.
