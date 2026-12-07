# Chart

Stack: React 18 + Vite 5 web app; Electron 33 for Mac and Windows; Capacitor 8 for Android
Platforms: phones (portrait and landscape), tablets, desktop web, Mac, Windows, Android
Visits: on

## Top tasks
1. Take today's theory lesson (Learn, `#/today`)
2. Practise with drills, ear training and the fretboard (Practice and Library)
3. Play over a chart with the band, and tune the guitar (Play-along `#/prog`, Tuner `#/tuner`)

## Users and context
Guitarists learning jazz theory at home, with the guitar on the lap and the phone or laptop on a stand or desk. Hands are often on the instrument, so Space and a page-turner foot pedal start and stop the band and the metronome.

## Brand
- Color: accent #93381a (light) and #f29468 (dark), the robin's red-brown from the logo; text tone of the accent #792e15 / #f7bda1
- Type: the system UI stack (San Francisco, Segoe UI, Roboto); monospace only for formulas
- Keep: the Robin logo and name; the warm neutral ground; Lucide icons only; the rules in `.ux-profile.md` (WCAG 2.1 AAA, 48 px targets, no emoji, no eyebrows)
- Style: none

## Accepted
- template-punctuation in theory examples (theoryCourses.js, TwoFiveOne.jsx, Theory.jsx): the middle dots separate notes, chords and chord qualities in musical examples; they are notation, not meta. Claude review, 2026-12-07.
- status-dot on `.tone-swatch`: a legend swatch, each one beside its degree and note name. Claude review, 2026-12-07.
- welcome-back on `.welcome`: the class names the first-run screen; there is no "Welcome back" copy. Claude review, 2026-12-07.
- clickable-div on the More sheet backdrop and the sheet itself: a tap outside closes the sheet, and Escape, Android Back and the More button do the same from a keyboard. Claude review, 2026-12-07.
- clickable-div on the chord names inside a Play-along bar: a pointer shortcut; the bar itself is a keyboard button that steps through its chords. Claude review, 2026-12-07.

## Off limits
- `index.html` and `android/`: the owner's own uncommitted changes.
