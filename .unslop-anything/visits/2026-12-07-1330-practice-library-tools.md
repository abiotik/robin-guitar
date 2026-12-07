Dr. Unslopovich's diagnosis
Verdict: The lesson flow and the tuner were already sound; the gray slabs of floating choices and the 2,500 px Practice page were the weakest parts, and both are fixed.
Stack: React 18 + Vite 5 web app, shipped as Electron (Mac, Windows) and Capacitor (Android)
Reviewed: Learn lesson flow (steps, worked example, question, answer), Chord session, Chord drill, Ear training, Fretboard notes, ii–V–I, Library, Scales & chords, Boxes & grips, Metronome, Tuner, Practice; 375 px light and 1280 px dark, from the running production build. DOM probe on all pages at five widths (115 states).
Score: 22/24 Discharged -> 23/24 Discharged  Task path 4 · Truth 4 · Native fit 4 · States 4 · Access 3 · Specificity 3 -> 4
Performance: Not profiled in this pass.

Noticeable (fixed)
- src/styles.css (.seg with 5+ choices): roots, chord types, strings, beats and boxes floated as unbordered text in a gray slab, with uneven rows (5+1, 6+1, 4+2). Unselected choices did not look like buttons. -> A grid of bordered keys; six choices in one row, or 3 + 3 on a phone.
- src/tabs/Journey.jsx Path: every track listed all its locked steps, so Practice was about 2,500 px tall on a phone. -> Open steps plus the next locked one; "Show the N later steps" opens the rest. New e2e test.

Minor (fixed)
- src/tabs/Fretboard.jsx:163 "Next step" was a primary button next to the question. -> Secondary.
- src/styles.css .cadence: ii–V–I cards wrapped 2 + 1 on a phone. -> One row of three.
- src/tabs/EarTraining.jsx:41 "(played low → high)" in a bracket inside the question. -> A line under it.

Worth keeping
- The lesson flow: one idea per step, a playable worked example, numbered answers with keyboard keys, feedback that names both answers.
- The tuner: one dial, one action, reference strings.

Still open (ask first)
- src/App.jsx:221 sidebar tagline "jazz guitar · practice".

Not checked
- A real screen reader and real devices.

Tests: lint, unit, build, e2e (new: the Practice map collapse), mobile: all pass. Detector: clean. DOM probe: no failures in 115 states.

Specificity 3 -> 4
