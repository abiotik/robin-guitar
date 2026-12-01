# Robin Guitar

A free, open-source guitar practice app by Tigran Tsaturyan. Robin teaches you the theory behind what you play: what each chord is made of, where every note sits on the neck, and how chords lead into each other. Ten minutes a day is enough.

**[Open Robin Guitar](https://abiotik.github.io/robin-guitar/)** · [Source on GitHub](https://github.com/abiotik/robin-guitar)

It runs in a browser, on desktop and on Android, and works offline. No account is needed and your progress stays on your device.

## Why learn the basics

Rock, pop, blues, folk, metal, worship, jazz: whatever you play, it is built from the same twelve notes and the same handful of chord types. Learning songs one shape at a time works until the song changes key, the chart shows a chord you have not seen, or you want to write your own part. Knowing the basics is what turns “I memorised this” into “I understand this”.

After a few weeks of daily practice you will be able to:

- **name any chord** on a chord chart and say which notes are in it,
- **find any note on the neck** quickly, on any string,
- **play the same song in any key**, because you think in chord numbers rather than fixed shapes,
- **hear where a progression is going** and follow along by ear,
- **read jazz chord symbols** such as Dm7, G7 and Cmaj9 without a lookup table.

## Start here: naming chords

The most important skill in the app is naming chords and understanding how they are built. Almost every song is a list of chord names, and every chord follows one rule.

1. Take a major scale. C major is C D E F G A B.
2. Stack every other note: 1, 3 and 5. C, E and G make **C major**.
3. Change one note to change the colour of the chord:

| Chord | Formula | In C |
|---|---|---|
| Major | 1 3 5 | C E G |
| Minor (m) | 1 ♭3 5 | C E♭ G |
| Diminished (dim) | 1 ♭3 ♭5 | C E♭ G♭ |
| Augmented (aug) | 1 3 ♯5 | C E G♯ |
| Major seventh (maj7) | 1 3 5 7 | C E G B |
| Dominant seventh (7) | 1 3 5 ♭7 | C E G B♭ |
| Minor seventh (m7) | 1 ♭3 5 ♭7 | C E♭ G B♭ |

The same formulas work from any root. When you know them, a chord name tells you exactly what to play, in any key and anywhere on the neck.

## Daily practice

Open **Today**. A switch at the top chooses between two daily routines.

**Theory course.** A short placement quiz (two to eight questions; choose *I’m not sure yet* when a question is new) suggests one of five courses. Each daily lesson explains one idea with a worked example you can hear, then gives a short drill. The questions are generated fresh each day and include a review of earlier lessons. A missed question comes back with different notes until it sticks.

| Course | You learn to |
|---|---|
| Notes and pitch | name notes, half and whole steps, sharps, flats and enharmonic names |
| Scales and intervals | count intervals, build any major scale and find scale degrees |
| How chords are built | spell major, minor, diminished and augmented triads, and the chords in a key |
| Sevenths and chord progressions | read seventh chords, follow a ii–V–I and use Roman numerals |
| Jazz harmony in context | follow guide tones and add 9ths, 11ths and 13ths |

Your placement also opens the matching levels in the **Journey**, so the chord and scale drills start at your level rather than at the beginning.

**Chord practice.** An eight-minute session: review questions, a short lesson on your next chord type, then one chord to play on the guitar with a backing track. The microphone checks that you played the right notes.

## Learn the fretboard string by string

Open **Fretboard notes** and follow the plan on that page:

1. **Low E string, the dots.** Learn the open string and the dotted frets 3, 5, 7, 9 and 12: E, G, A, B, C♯, E.
2. **A string, the dots**: A, C, D, E, F♯, A. These two strings hold the roots of the most common chord shapes.
3. **Low E and A, every fret.** Count one or two frets from the nearest dot.
4. **D, G and B strings**, one at a time, the same way.
5. **High E string.** It has the same note names as the low E string, so you already know it.

Tips that make it stick:

- Fret 12 is the open string again, one octave higher.
- E–F and B–C are one fret apart. Every other pair of neighbouring letters has a sharp or flat between them.
- From a note on the low E or A string, the same note is two strings and two frets higher.
- Then build chords on those roots. G is at fret 3 of the low E string: play an E-shape barre there for G major. C is at fret 3 of the A string: play an A-shape barre there for C major. Change the shape for minor or seventh chords.

## Also included

Ear training, scale and chord reference for every key, movable jazz chord shapes, play-along charts (blues, standards and your own) with a band in any key, a metronome, a chromatic tuner, practice streaks, and backup and restore. There are dark and light themes, solfège note names, a left-handed fretboard view, and keyboard shortcuts (`1`–`9` answer, `Enter` next, `Space` start/stop).

## Privacy

Robin needs no account and collects no analytics. Microphone input is analysed on your device and never recorded or uploaded. Progress is stored locally, so use **Progress → Export backup** before clearing browser data or switching devices.

## Development

Requires Node.js 20 or newer.

| Command | Purpose |
|---|---|
| `npm ci` | Install dependencies |
| `npm run dev` | Development server |
| `npm run build` | Web build in `dist/` |
| `npm test` | Unit checks. Every generated theory question is checked against an independent pitch calculation. Needs ffmpeg. |
| `npm run test:all` | Lint, unit, browser, mobile and accessibility tests (run `npx playwright install chromium` once) |
| `npm run app` / `npm run dist` | Desktop app / installers |
| `npm run android` | Copy the web build into the Android project |

Theory lives in `src/theory.js` (spelling, chords, scales), `src/theoryCourses.js` (courses and question generators) and `src/journey.js` (Journey levels). Pages are in `src/tabs/`.

**Chord charts** use one bar between pipes: `| Dm7 G7 | Cmaj7 | % |`. `/` repeats a chord for one beat and `%` repeats the bar.

**Releases.** Pushing to `main` deploys the web app to GitHub Pages. Pushing a tag such as `v4.2.0` builds desktop installers into a draft release.

## Contributing

Issues and pull requests are welcome. Run `npm run test:all` before opening a pull request. Music-theory corrections are especially valuable.

## Credits and license

Instrument samples: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments) by Nicholaus Brosowsky, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). See its [sample source information](https://github.com/nbrosowsky/tonejs-instruments/blob/master/sample-source-info.txt). Audio: [Tone.js](https://tonejs.github.io/). Icons: [Lucide](https://lucide.dev/).

Code: [MIT](LICENSE). Samples keep their own license. The included standards are educational arrangements; check their rights before redistributing them.
