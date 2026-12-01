# Robin Guitar — free guitar theory software

Robin Guitar is a **free, open-source guitar theory app** for learning notes, scales, intervals, chord construction and jazz harmony. A short theory placement quiz recommends a starting course. Interactive lessons explain each concept before you practise it, and missed questions return with feedback.

Made by **Tigran Tsaturyan** for anyone who wants to understand the music they play.

**[Open Robin Guitar](https://abiotik.github.io/robin-guitar/)** · [Source on GitHub](https://github.com/abiotik/robin-guitar)

Robin runs in a browser and can be built for desktop and Android. Progress stays on your device. Once the web app has loaded its offline files, you can practise without a connection.

## Learn guitar theory online for free

Use Robin in your browser on a phone or computer. No account or subscription is required. The app includes beginner music theory, major and minor chords, seventh chords, chord progressions, ear training and fretboard note exercises.

Start with the theory placement questions, choose a recommended course and follow the daily lessons. You can also explore the reference pages and practice tools at your own pace.

[Read about the free guitar theory app](https://abiotik.github.io/robin-guitar/about.html).

## Getting started

1. Open **Today** and answer the first theory question. Choose **I’m not sure yet** for unfamiliar material. Placement takes two to eight questions and stops once it finds a topic to practise.
2. Robin suggests a course and explains why. Accept the suggestion or choose another course under **Explore all theory courses**.
3. Open **Start daily lesson** for a worked example and a two-question theory drill. Missed questions return with explanations. Come back to **Today** to continue where you stopped.

| Course | What you learn |
|---|---|
| Notes and pitch | Read note letters, sharps and flats. |
| Scales and intervals | Count intervals and identify degrees in a major scale. |
| How chords are built | Spell major and minor triads. |
| Sevenths and chord progressions | Read seventh chord symbols and follow a ii–V–I. |
| Jazz harmony in context | Trace guide tones and identify chord extensions. |

You can finish the theory path entirely on screen. The tuner, play-alongs and other instrument tools are available separately.

## What it does

| Area | Features |
|---|---|
| **Practice** | **Microphone check**: play each chord tone and the app confirms it hears the right notes. *Today*: theory placement and ten short lessons or an 8-minute jazz session (3 review questions, 5 questions on your next topic, then one chord on the guitar with a backing track). *Journey*: a gated path through triads → 13th chords, scales and modes, and intervals by ear, with checkpoints, speed rounds and achievements. Wrong answers explain exactly which degree went wrong. |
| **Learn** | Theory lessons with live, correctly spelled examples. Every scale and chord in every key. Scale boxes and movable jazz grips on the fretboard. |
| **Train** | Scale-degree and chord-spelling drills, interval and chord-quality ear training, fretboard notes (name the note, or find it on the neck), ii–V–I in major and minor. |
| **Play** | Play-along charts (jazz, Bird and minor blues, six standards, and **your own charts**) in any key with guitar or piano comping, walking bass and swing drums, count-in and live tempo. A **scale guide** shows what to play over each chord on the neck as the chart plays. Metronome with time signatures, subdivisions, tap tempo and a speed trainer. Chromatic tuner with alternate tunings. |
| **You** | Practice timer and streaks, progress charts, achievements, JSON backup and restore. |

Also: dark and light themes, solfège note names, a left-handed fretboard view, keyboard shortcuts (`1`–`9` answer, `Enter` next, `R` replay, `Space` start/stop), and installable offline web app support.

## Privacy

No account or analytics is required. Microphone input for the tuner and note checks is analysed on your device; the app does not record or upload it. Your progress is stored locally, so use **Progress → Export backup** before clearing browser data or moving to another device.

## Development

Requires Node.js 20 or newer.

| Command | Purpose |
|---|---|
| `npm ci` | Install the locked dependencies |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Production web build in `dist/` |
| `npm run lint` | ESLint (including React hook rules) |
| `npm test` | Unit checks: theory spelling, grips, chart parser, scale guide, note tracker, backups, practice time, pitch detection on every instrument sample (needs ffmpeg) |
| `npm run test:e2e` | Browser test of every main flow, a simulated microphone, and an accessibility audit (run `npx playwright install chromium` once) |
| `npm run test:all` | Lint, unit tests, build, browser and mobile tests |
| `npm run app` | Build and open the desktop app |
| `npm run dist` / `dist:win` / `dist:linux` | Desktop installers in `release/` |
| `npm run android` | Copy the web build into the Android project (then open `android/` in Android Studio) |

### Project layout

```
src/
  App.jsx            app shell: navigation, routing (#/page), settings
  theory.js          music theory engine: spelling, chords, scales, grips, transposition
  journey.js         curriculum, mastery, review scheduling, question generation
  audio.js           Tone.js engine: samples, backing band, metronome (tick-based timing)
  pitch.js, mic.js   pitch detection and microphone input
  tonecheck.js       note-by-note playing check (pure logic)
  charts.js          chord-chart text format, parser and storage
  guide.js           scale suggestion for each chord
  storage.js         local progress storage, backup and restore
  practice.js        practice timer and streaks
  tabs/              one file per page
  components/        shared UI (answers, fret diagrams, dialogs …)
scripts/             unit and end-to-end tests
electron/            desktop wrapper
android/             Capacitor Android project
```

### Writing a chart

```
| Dm7 G7 | Cmaj7 | % | A7b9 |
| Dm7 | G7 | C6 / A7 / | Dm7 G7 |
```

One bar between pipes (a new line also starts a bar), 1, 2 or 4 chords per bar, `/` repeats a chord for one beat, `%` repeats the bar. Common spellings work: `C-7`, `CΔ`, `Cø`, `Co7`. Alterations such as `C7b9` play as the nearest chord the app knows, and the editor says so.

### Releases

- **Web**: pushing to `main` deploys to GitHub Pages (`.github/workflows/pages.yml`). Enable it once under *Settings → Pages → Source: GitHub Actions*.
- **Desktop**: pushing a tag such as `v4.0.0` builds macOS, Windows and Linux installers into a draft release (`.github/workflows/release.yml`). Builds are unsigned, so macOS asks you to confirm the first launch (right-click → Open).

## Contributing

Issues and pull requests are welcome. Please run `npm test` and `npm run test:e2e` before opening a pull request. Music-theory corrections are especially valuable: every spelling is generated from `src/theory.js`, so one fix there fixes the whole app.

## Credits

- Instrument samples: [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), distributed by Nicholaus Brosowsky under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Its [sample source information](https://github.com/nbrosowsky/tonejs-instruments/blob/master/sample-source-info.txt) attributes electric guitar and bass to Karoryfer, nylon guitar to quartertone on Freesound, and piano to VSO2. The upstream collection says samples were edited for consistency. Drums and the metronome click are synthesized.
- Audio engine: [Tone.js](https://tonejs.github.io/). Icons: [Lucide](https://lucide.dev/).

## License

Code: [MIT](LICENSE). Samples keep their own license (see above). The included standard charts are educational arrangements; check their rights before redistributing or publishing them in your jurisdiction.
