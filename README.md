# Robin Guitar

**Free, open-source guitar theory practice, made by Tigran Tsaturyan.**

A few minutes of practice each day can add up to a much stronger understanding of your guitar. Robin’s fretboard quiz, note-naming exercises and other theory quizzes help you recognise notes, understand chords and recall what you have learned more easily over time.

You can practise without picking up a guitar. Fit a short quiz into your commute, a quiet moment during a meeting or a spare few minutes between tasks. Keep returning, revisit your mistakes and let small sessions become a daily habit.

## How learning works

Robin is for people who can play a little but know little theory. Everything starts in **Learn**, so there is always one clear next step.

- **Find your starting point.** Take a short check of up to 10 questions on note names, intervals and scales, chords, seventh chords and harmony. You can answer *I'm not sure yet*. You can also tick the topics you know, or start from the beginning. The result is a suggestion with the reasons behind it, and you can choose another course or retake the check at any time.
- **Follow one course at a time.** Five courses build on each other, from note names to jazz harmony. Each one lists what you will be able to do, and every lesson is marked done, up next or later.
- **One short lesson a day.** Each lesson starts with a warm-up on earlier mistakes. Then comes one new idea in small steps, with new words explained first and notes you can play. It finishes with practice in new keys.
- **Learn from mistakes.** Your answer and the correct one are both labelled, with an explanation. A similar question comes back after one more, and concepts you keep missing return in later warm-ups.
- **See your progress.** When you finish a lesson you see what you learned and what comes next, and choose **Finish for today** or **Continue learning**. If you stop partway, you continue where you left off. As you go, Robin may suggest moving on or reviewing an earlier course.

**Practice** has drills that match your course: chords, scales, ear training, the fretboard and ii–V–I. The **Library** has theory chapters plus a reference for scales, chords and shapes. The play-along, metronome and tuner are under **Tools**. Progress from earlier versions and older backups carries over automatically.

## Installation

### Android

1. Open [Robin Guitar](https://abiotik.github.io/robin-guitar/) in Chrome.
2. Open the **⋮** menu and choose **Add to Home screen → Install**, or **Install app**.
3. Launch Robin Guitar from your home screen.

For the locally built Android test app, the **APK file is in**:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Copy the APK to your phone, open it and follow Android's installation prompts. This is a debug build. An APK download has not yet been published on GitHub.

### iPhone or iPad

1. Open [Robin Guitar](https://abiotik.github.io/robin-guitar/) in Safari.
2. Tap **Share → Add to Home Screen**. Enable **Open as Web App** if shown, then tap **Add**.
3. Launch Robin Guitar from your home screen.

Let the app finish loading online before using it offline. No account or subscription is required.

### Mac (.dmg)

To create a Mac installer, follow the source setup below, then run:

```sh
npm run dist
```

Find the **.dmg file in the project's `release/` folder**. Open it and drag **Robin Guitar** into **Applications**. The filename includes the version and Mac architecture. A downloadable DMG has not yet been published on GitHub.

### Run from source

Install [Node.js](https://nodejs.org/) 20 or newer and [Git](https://git-scm.com/), then run:

```sh
git clone https://github.com/abiotik/robin-guitar.git
cd robin-guitar
npm ci
npm run dev
```

Open the local address shown in the terminal. To launch the desktop app instead, run `npm run app`.
