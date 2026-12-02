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

**Practice** has drills that match your course: chords, scales, ear training, the fretboard and ii–V–I. **Fretboard notes** teaches the neck one string at a time: short animated lessons with one sentence per step, then a ten-question practice on that string. The **Library** has theory chapters plus a reference for scales, chords and shapes. The play-along, metronome and tuner are under **Tools**. Progress from earlier versions and older backups carries over automatically.

## Installation

### Android

1. Open [Robin Guitar](https://abiotik.github.io/robin-guitar/) in Chrome.
2. Open the **⋮** menu and choose **Add to Home screen → Install**, or **Install app**.
3. Launch Robin Guitar from your home screen.

To install the native Android test build, [download the Robin Guitar 4.2.0 APK](https://github.com/abiotik/robin-guitar/releases/download/android-v4.2.0-test/Robin-Guitar-4.2.0-debug.apk) on your phone. Open the download and tap **Install** or **Update**.

If you build the debug APK yourself, you’ll find it here

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

**If Android blocks installation**

- If prompted to allow this source, tap **Settings → Allow from this source** for the browser or file manager opening the APK, then return and tap **Install**. You can also find this under **Settings → Apps → Special app access → Install unknown apps**. Menu names vary by phone.
- Grant this permission only for an APK you built yourself or obtained from a source you trust. Turn it off again after installation.
- If Play Protect or developer verification blocks the APK, read the warning and follow the [official Android guidance](https://support.google.com/android/answer/17588095). Keep Play Protect enabled. You can also use the [browser version](https://abiotik.github.io/robin-guitar/) and add it to your home screen.
- On a work-managed phone, installation may require your administrator's approval.

### iPhone or iPad

1. Open [Robin Guitar](https://abiotik.github.io/robin-guitar/) in Safari.
2. Tap **Share → Add to Home Screen**. Enable **Open as Web App** if shown, then tap **Add**.
3. Launch Robin Guitar from your home screen.

Let the app finish loading online before using it offline. No account or subscription is required.

### Mac (.dmg)

On an Apple Silicon Mac, [download the Robin Guitar 4.2.0 DMG](https://github.com/abiotik/robin-guitar/releases/download/mac-v4.2.0-test/Robin-Guitar-4.2.0-arm64.dmg), open it and drag **Robin Guitar** into **Applications**. The build is not notarized by Apple, so the first time right-click the app, choose **Open**, then confirm.

To create a Mac installer yourself, follow the source setup below, then run:

```sh
npm run dist
```

Find the **.dmg file in the project's `release/` folder**. Open it and drag **Robin Guitar** into **Applications**. The filename includes the version and Mac architecture.

### Run from source

Install [Node.js](https://nodejs.org/) 20 or newer and [Git](https://git-scm.com/), then run:

```sh
git clone https://github.com/abiotik/robin-guitar.git
cd robin-guitar
npm ci
npm run dev
```

Open the local address shown in the terminal. To launch the desktop app instead, run `npm run app`.
