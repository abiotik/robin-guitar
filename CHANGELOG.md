# Changelog

## Unreleased

## 4.3.3

### Android app without the metronome
- The Android app no longer has a metronome either. Progress takes its place in the bottom bar, and the More button is gone because nothing else was left in it.
- Old tuner and metronome links in the app open Learn. Settings no longer lists the metronome's keyboard shortcuts there.
- The web and desktop versions keep the metronome and the tuner.

## 4.3.2

### Android app without the tuner
- The Android app no longer has a tuner. The metronome takes its place in the bottom bar, and old tuner links open the metronome.
- The Android app no longer asks for microphone access. Its About page says so.
- The web and desktop versions keep the tuner.

## 4.3.1

### Second screenshot review
- Fret numbers sit clear of the note dots on every neck. After you answer in Fretboard notes, the neck shows the note in place of the question mark.
- On a sideways phone, every sidebar destination fits on screen, and the Fretboard notes neck is larger with answers in three columns.
- Button sets no longer leave one choice alone on a row: chord types, the twelve keys, chord and scale notes, and three or four answers.
- Settings has a clearer close button and an About row. Its footer takes less room on a short screen.
- Days ahead in the week tracker and the quiet metronome beats have stronger outlines. The subdivision notes are larger.
- Tempo steps and Tap share one row on a phone, and the metronome labels line up.
- Shorter, plainer wording in feedback, the finished-for-today card, ear training and the first lesson. Fretboard notes no longer names the answer twice.
- The settings tooltip on phones opens to the side, so it never covers the page intro.

### Sound, settings and backups
- Ear training and the Ear track wait for sound to start before accepting answers. Silent questions cannot change your score, and switching modes cancels pending playback.
- Starting choices now work when you open Settings from a direct link. You can go back without changing anything. Starting a new check asks before ending your current lesson.
- If a saved lesson has lost its current question, Robin keeps the rest of your course and scores.
- Use the arrow keys to change a setting. Backup checks happen before the replacement prompt, and cancelling keeps pasted text for corrections.

### Accessibility and privacy
- Screen readers can identify the note list in Find a chord. The neck respects reduced motion, and About has larger, higher-contrast links.
- About and the Mac permission prompt explain that only the tuner uses the microphone.

### Lessons and drills on a stand
- Learn opens with the next lesson above the weekly tracker. On a sideways phone the first chord sits beside its question, and lesson steps leave more room for answers.
- On phones, Next stays in place while the explanation scrolls clear of it. The fretboard has a full 48 px tap area for the open string and every fret, including on a mirrored neck.
- Ear training keeps its four choices together on tablets. Scales & chords keeps the chosen chord in view on a sideways phone.

### Offline use and saved progress
- Practice and Metronome open when storage is blocked. Unsaved answers stay available for backup until the page closes. A damaged score no longer hides the other drills.
- Robin checks a saved chord session before resuming it. Ending a session asks for confirmation. A page that fails to load offers a reload without blaming your saved progress.
- Web updates leave other apps’ offline files alone. A missing script or sound no longer gets a copy of the home page.

## 4.3.0

### Coming back after a break
- After 7 or more days away, Learn says "Welcome back · it's been 9 days" and explains that 4 quick review questions come first. The warm-up then asks 4 questions (instead of up to 2), starting with the lessons you did just before the break, since the new lesson builds on them. A missed one comes back as a similar question, as before. Review questions are labelled "Welcome back · review of …".
- Short gaps are unchanged, and "keep going" after today's lesson still skips the warm-up. Older saved lessons load as before.

### Scales & chords on a phone
- The chosen chord (name, notes and Play chord) stays pinned at the top of the Chords card while you scroll its buttons, so tapping 13 at the bottom shows C13's notes on the same screen. The key picker sits under the title instead of in a card of its own.

## 4.2.9

### Fretboard notes on a phone held sideways
- The neck and the question sit on the left and all twelve answers on the right (4 across, 3 down), so you can answer without scrolling. The step and the Name/Find switch share one line above. Upright phones and computers look the same as before.

### One look for quiz marks
- On the fretboard, the note being asked about is now a plain dark (light in dark mode) dot with a question mark, the right answer is green and a wrong tap is red, the same colours as the answer buttons. They used to borrow the chord colours (the "?" and a wrong tap looked like a 7th, the right answer like a root), which could be read as music theory. Chord diagrams keep their colours.

### Tidy-up
- Removed about 60 style rules left over from Play-along and the old microphone steps, and the Play-along mention in the design rules.
- A right or wrong answer now draws its thicker edge inside the box, so the box never changes size when it's marked (this could nudge a tight note answer by 2 px on small phones).

### Learn and Practice: one clear next step
- **Learn:** the daily card says "Today · about 5 minutes" above the lesson name, and on a phone the musical example now sits between the task and its Start button. "Change rhythm" is a quiet link instead of a boxed button.
- **Done for today:** once today's lesson is finished, the card has no main button. "See today's summary" stays, and the next lesson and a drill are offered as quiet links under "If you want to keep going". The separate wide "Continue learning" button is gone.
- **Practice:** the suggestion card is the only main button. Level buttons in the drill tracks are ordinary buttons (the highlighted level keeps its outline), under "Or choose a drill track".

### Progress: week by week
- Two small bar charts for the last 8 weeks (Monday to Sunday): **Right in finished lessons** (the percentage of practice answers right in lessons finished that week) and **Questions answered** (lessons and drills).
- They're built only from what the app already saves: the daily answer counts and the scores of your last 30 finished lessons. Nothing new is stored. The app doesn't keep practice minutes or dated drill scores, so those aren't charted.
- The charts appear once you've practised in two different weeks. Each chart also needs two weeks of its own data. Until then, Progress shows one short line (or nothing at all before your first answer). A week without finished lessons shows a dash, not 0%.
- Every number is written above its bar, and screen readers hear the whole series. The charts use the theme colours, so they work in light and dark, and they fit on a 375px phone.

### Sound on right answers (off by default)
- **Settings › Sound on right answers:** Off or On. When it's on, a right answer plays a soft two-note tone, and finishing a lesson, a Practice level or the chord session plays a short rising phrase. Turning it on plays the tone once so you know what it sounds like.
- The sounds are made with the app's own audio engine (no sound files) on a quiet voice of their own, so Stop and other playback don't cut them off. If audio can't start, nothing plays. Older saved settings load with the sound off.

### Ear training fixes
- Interval answers come only from the intervals you're practising: always the 4 closest to the one played (all of them if your set has fewer than 4). A new learner no longer sees a 4th, tritone or 5th next to a major 3rd, so nothing can be guessed by elimination.
- You can answer while the sound is still playing. **Replay** is still there.

### Play-along removed
- The Play-along page, its chord-chart editor and the "Use it on your guitar" card at the end of a course are gone. Old links to Play-along open Practice, and its saved settings are ignored. Chord charts you saved earlier stay in your backups.

### Daily reminder (Android app, off by default)
- **Settings › Daily reminder:** Off or On, and a time (7:00 PM by default). Android asks for notification permission only when you turn it on. If you refuse, the switch goes back to Off and says where to allow notifications.
- You get one notification a day, and none on a day you've already practised. It says "Today’s lesson: Half steps and whole steps (5 min)." Tapping it opens Learn.
- `ReminderPlugin.java` and `ReminderReceiver.java` sit next to `KeepAwakePlugin.java`. They use an inexact daily alarm (no exact-alarm permission), a "Practice reminder" notification channel, and re-arm the alarm after a restart or an app update. The manifest adds POST_NOTIFICATIONS and RECEIVE_BOOT_COMPLETED. Nothing is added to npm or Gradle.
- The web and desktop apps have no reminder (it would need a push server, or the app left running), and Settings doesn't show it there.

### Lessons end with "Play it on your guitar"
- After Practice, a lesson offers an optional step of about 30 seconds: play the lesson's notes (up to 4, any octave) while the microphone listens. Each note lights up when it's heard, a bar counts down, and a fret diagram shows one place to play each note. **Hear them** plays the notes first. **Skip** is always there.
- The lesson already counts as finished before this step, and "You can now…" still depends only on the practice answers. Lesson complete adds "On your guitar: 3 of 4 notes."
- What it plays: the example notes for 17 lessons, the chord roots for "Chords in a major key" and "Follow a ii–V–I", and nothing for Roman numerals. The steps show Play from the start whenever there's a play step.
- Settings: **Play check after lessons** (on by default). It's hidden when the browser can't use a microphone, and in that case lessons have no play step.
- It uses the existing note tracker and microphone code, with no new audio code. An e2e test plays A, B, C, D into a fake microphone.

### Learn: Yesterday / Today
- A line under the Learn title picks up where you left off: "Yesterday: The seven note letters, 3 of 4 right. Today: Half steps and whole steps, about 5 minutes." It names the weekday for a lesson earlier in the week, and once today's lesson is finished it says "Today: …, done. Next: …". There is no line on the first day, and it never counts missed days.
- The learner profile keeps a short history (up to 30 finished lessons, one per lesson and day). Older profiles without it fall back to the last finished lesson, and backups validate it.

### Difficulty and polish
- **Ear training and the Chord drill start at your level.** With **Your level** (the default) the choices follow your finished lessons: 2 in the first course, 3 in the second and 4 after that. Intervals go from half and whole steps to thirds, fourths and fifths. Chord qualities go from major and minor to all four triads, then the four seventh chords. The Chord drill uses common keys and never offers double sharps or flats. **All** brings back every interval, quality, key and chord type, and the choice is remembered.
- **Brand line:** "jazz guitar · practice" is now "guitar theory · practice".
- **Practice:** the button on the "For your course" card says **Start**. Screen readers hear "Start: Half and whole steps by ear".
- **More sheet (phones):** lists only Play-along, Metronome and Progress. The practice tools open from Practice and the reference pages from Library, and a test checks that every page can still be reached on a phone.
- Metronome checkboxes: already 48 px tall with the whole row tappable, so no change.

### Phone layout: the thing you practise comes first
- **Boxes & grips and Scales & chords:** on phones the root grid is one **Key: A** button that opens the keys in a sheet, so the page opens on the diagram. Wide screens keep the grid.
- **Fretboard notes and Ear training:** on phones the intro line is hidden, the header is tighter and note answers sit four to a row, so the question and every answer fit on one 390 × 720 screen without scrolling.
- **Play-along on phones:** the chart comes first. Play and tempo are pinned above the bottom bar (with the current and next chord while playing). Tune, key, chart editing and band options move into a **Tune, key and band** sheet.
- New shared bottom sheet (native modal dialog: focus stays inside, Escape and Back close it).

### Trust: progress and lesson results say what really happened
- **Progress counts lesson answers.** "No answers yet" no longer shows after a finished lesson. Answers already saved in lessons count too; from now on they also appear on the daily chart.
- **Progress leads with the course:** the current course, the next lesson, lessons done in the course and in all, and the lessons to review (misses not yet put right, and finished lessons answered below 3 in 4 right first time), with a button to Learn.
- **Lesson complete:** "You can now…" needs at least 3 of 4 practice questions on the new lesson right first time (warm-up and retries don't count). Below that it says "You’ve practised how to…" and offers **Try 3 more** beside Finish for today. Sessions saved before this update are judged on all their answers.
- **Beginners:** after "I’m new to music theory", Learn says "You started at the beginning, as someone new to music theory." and no longer offers "See what your answers showed".
- **Lesson steps:** only steps that happen are shown, from the start. A first lesson shows Lesson › Practice and stays that way; a Warm-up step appears only when the session has warm-up questions. Learn’s "About 5 minutes" line mentions a warm-up only when there will be one.

### Bug sweep
- **Library, chapter 5 on a phone:** the table of diatonic chords pushed the whole page 104 px wider than the screen. The chapter now keeps the page width and the table scrolls inside its card.
- **Solfège:** string names follow the note-name setting everywhere: "string 6 · low Mi" in Fretboard notes, the string picker, the landmark lines and the string labels on every neck diagram.
- **Speed round:** the timer uses a drawn icon instead of the ⏱ character.
- Find the note no longer adds a ▸ character to the string name; the band along the neck marks the string.
- Checked with a crawler that pressed every button, chose every option and tried empty, zero, negative and huge numbers on all 14 pages, on a phone and a desktop: no script errors, no error screens.

### Bottom bar and the fretboard on a phone
- **Bottom bar:** the five items share the full width again. The bar still had six columns from an earlier layout, so an empty slot sat at the right edge. While the More sheet is open, only More is highlighted.
- **Fretboard notes, Find the note:** the asked string is marked along the whole neck with a band and an accent string, so it stays visible after the string names scroll off a phone screen. The edges of the neck fade where frets are hidden, and a line says to swipe. "Streak 0 · best 0" no longer shows before the first answer.

### Answer boxes
- **Fretboard notes and Ear training:** after an answer, the result is a tick or a cross in the corner of the box, and the words stay for screen readers. Before, "Your answer · correct" ran out of the narrow note boxes and made the box taller.
- Note answer boxes on a wide screen are wide enough for "G♯ / A♭" on one line.

### Choice grids and the Practice map
- **Choices with five or more options** (keys, chord types, strings, beats per bar, neck boxes) are a grid of bordered keys instead of loose text in a gray slab. Six options sit in one row, or in two rows of three on a phone (E A D / G B e).
- **Practice:** each track shows the open steps and the next locked one. "Show the 16 later steps" opens the full map. On a phone the page is about a third as long.
- **ii–V–I:** the three chord cards sit in one row, read left to right.
- **Fretboard notes:** "Next step" is a secondary button, so answering the question stays the main action.
- **Ear training:** "Played low note first, then high." is a line under the question instead of a small bracket inside it.

### No practice timer
- **The practice timer is gone:** no ring in the sidebar or the More sheet, no daily goal in Settings or Progress, no minutes chart, and no "x of 8 min today" on the chord session. The three time achievements (1, 5 and 10 hours) are removed.
- **Streaks count practice days:** a day counts once you answer one question in a lesson, a drill, a Practice level or a chord session. Days recorded by the old timer still count. Progress says how the streak works.
- Backups without the old daily goal restore.

### Main screens
- **Segmented controls** with up to four choices stay on one row of equal segments; a long label wraps inside its segment. Before, a segment such as "Ear · intervals" dropped to a second row on phones. The ear track is now called "Ear".
- **Band toggles on Play-along** (Drums, Walking bass, Loop, Count-in, Scale guide): "on" has a tinted fill and an accent border, "off" is a plain outline. Before, the gray "off" looked pressed.
- **Screen readers hear which segment is chosen:** 25 segmented buttons (roots, chord types, modes, meters, the guide mode and others) now report their pressed state.
- **More sheet:** lists only the pages the bottom bar doesn't have (Play-along, Metronome, the practice tools, the Library pages and Progress).

### Unslop review (unslop-anything 3.5.0)
- **Play-along by keyboard:** Enter, or Space after tabbing to a bar, chooses the bar. Pressing again steps through the bar's chords, so the second chord of a two-chord bar (for example F7 in bar 4 of the Jazz Blues) is now reachable without a mouse. The bar's name says which chord it shows. After a tap or click, Space stays the Play/Stop shortcut.
- **Practice timer:** when nothing has happened for 90 seconds the widget says "Waiting for activity" instead of "Idle — paused", which read like the Pause button had been pressed.
- **Achievements:** the two speed achievements use a gauge and a fast-forward icon instead of the stock rocket and lightning bolt.
- **Settings:** the footer is written as sentences instead of words joined with middle dots.
- `.unslop-anything/chart.md` records the app's top tasks, its brand and the detector findings that stay on purpose (each marked in the code with a reason). The visit report is in `.unslop-anything/visits/`.

### Faster start, reliable offline
- **Start-up is about twice as fast on a mid-range phone** (first screen in about 1.2 s instead of 2.2 s, measured with a 4× slower CPU and a slow 4G network):
  - The sound engine (Tone.js, about 260 KB) loads on the first tap instead of at start.
  - Each page except Learn is its own file. The other pages are fetched while the phone is idle, so moving between them stays instant.
  - No more "AudioContext was not allowed to start" warnings at start.
- **Offline:** the service worker matches cached files whatever their `Vary` header. Some hosts send `Vary: Origin`, and the app's own scripts then missed the cache, so the app could not start without a connection. Tested with the server stopped.
- A page that is still loading shows "Loading this page…" after 300 ms (nothing before, to avoid a flash).

### Guitar on the lap, phone on the stand
- **Tablets and phones held sideways (701–1000 px):** the sidebar is an 80 px icon rail with short labels, so pages keep their width and the title starts at the top.
- **Short screens:** page subtitles are hidden, and the tuner shows its dial beside the reading and the Start button, so both fit on a phone held sideways.
- **Metronome:** Start and Stop sit next to the tempo, above the settings, on every screen size.
- **Segmented controls:** 8 px between segments, as `.ux-profile.md` asks for adjacent targets. Root pickers wrap to five per row on phones.
- **Fret diagrams:** muted strings and a wrong tap are drawn crosses, not a text glyph.
- **Spacing:** the remaining inline spacing values use the 4 px scale.
- **Fixed:** the phone settings icon appeared above page titles on desktop.

### Forms, feedback and wording
- **Chart editor:** errors appear after you leave a field or press Save, never while you type. Save is always enabled; when something is missing it says what and moves to that field. Name and tempo errors are written out, and the chords box turns red when it has an error.
- **Practice drills:** wrong-answer feedback reads the same as in the chord session ("Not quite. Here is what happened:"). The next button says "Next question"; the last checkpoint question says "Finish checkpoint".
- **Names:** the drill's back button says "Practice" (the hub's name) instead of "Path". Verbs use "Practise" and nouns "Practice" throughout ("Practise · 0 of 10", "Practise your mistakes").
- **Chord session:** a one-line subtitle, so the question starts higher.

### Phone navigation
- **Bottom bar:** Learn, Practice, Library, Tuner and More. Fretboard notes and the Chord drill open from Practice. Play-along, Metronome and Tuner lead the More sheet, so the tools used with the guitar in hand are one tap away.
- **No brand bar:** pages start at the top of the screen with their title. Settings is an icon beside the title. Each phone page gains about 60 px of content.

### Design review, second pass
- **Practice paths:** locked steps are one-line rows without descriptions, so the open step stands out. The Practice page is about 750 px shorter on a phone.
- **Level descriptions** are plain formulas instead of slogans ("A major triad with the 3rd lowered: 1, ♭3, 5" instead of "the colour turns dark"), for chords, scales, intervals and checkpoints.
- **Placement result:** topics the check never reached share one row instead of repeating the same sentence three times.
- **Lessons:** "Stop for now" is a quiet text action instead of a third button. On phones, Back and Next stack with the main action on top, so labels never wrap.
- **Tool pages:** one-line subtitles on Tuner, Metronome, Play-along and Fretboard notes.
- **Details:** text selection and the text cursor use the app colours; tempo, cents and timers use fixed-width digits so they do not jitter.

### Mobile design pass (UX audit against `.ux-profile.md`)
- **Contrast (WCAG AAA):** every text colour reaches 7:1 on every surface in both themes. The accent, ochre, green and red each have a text tone; primary buttons keep the brand rust. Fret wires, inlay dots and control borders reach 3:1. A unit test checks the theme colours.
- **Tap targets:** every control is at least 48 × 48 px: buttons, segmented controls, menus, inputs, the settings icon, collapsible rows, chapter tabs and metronome steppers. In Find the note, the asked string has a 48 px tap row. A phone test checks every page.
- **Type:** one scale (12, 14, 16, 20, 24, 28 and 56 px), body text 16 px, no text below 12 px, and three weights (400, 500, 600).
- **Spacing and motion:** spacing in 4 px steps, card padding 24 px, animation durations of 100–300 ms. Progress bars no longer animate width.
- **No decoration on data:** metadata such as "12 bars", "Step 1 of 8" and streaks are plain text, not pills. Uppercase eyebrow labels are gone. Emoji are replaced by Lucide icons (achievements, checkpoints), and ✓ glyphs by a check icon. Exclamation marks are removed from praise.
- **No zero values before data:** drill streak and best appear after the first answer. Progress shows one line instead of zeros for playing practice and achievements.
- **Phone chrome:** the header and bottom bar are opaque; the blur is removed.
- **Bugs fixed:**
  - Progress scrolled sideways on phones (a long reset menu).
  - Android Back left the More sheet open on top of a new page. Back now closes the sheet or Settings first.
  - The idle tuner showed the needle on the green "in tune" mark.
- **Play-along:** while the band plays, a bar pinned to the bottom shows the current chord, the next chord and Stop.
- **Fretboard notes:** the step bar and the drill come first, and the plan, strings, frets and tips follow. The answers are now on the first screen. The string buttons read E A D G B e, like the tuner.
- **Ear training:** answers sit two per row on phones, so all twelve fit.
- **Boxes & grips:** the full neck scrolls sideways at a readable size and centres on the chosen box.
- **Library:** theory chapters scroll in one row instead of wrapping into a block.
- **Sounds:** "Loading guitar sounds…" appears while samples download (after 150 ms).
- **Resets and restores** use a confirmation dialog that names what will be deleted, with a red action button and Cancel focused by default.
- **Icon buttons** have a tooltip on hover and keyboard focus, and verb-first names ("Open settings").
- **Copy:** page subtitles say what to do instead of advertising, and Ear training no longer mentions a keyboard key.
- Metronome beat lights are larger (40 px) so they read from a music stand.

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
