# Robin Guitar

**Free, open-source guitar theory practice, made by Tigran Tsaturyan.**

A few minutes of practice each day can add up to a much stronger understanding of your guitar. Robin’s fretboard quiz, note-naming exercises and other theory quizzes help you recognise notes, understand chords and recall what you have learned more easily over time.

You can practise without picking up a guitar. Fit a short quiz into your commute, a quiet moment during a meeting or a spare few minutes between tasks. Keep returning, revisit your mistakes and let small sessions become a daily habit.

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
