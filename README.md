# Robin Guitar

**Free, open-source guitar theory practice for Android, made by Tigran Tsaturyan.** Also runs on iPhone, iPad, Mac and in any browser.

[**Download for Android (APK)**](https://github.com/abiotik/robin-guitar/releases/download/android-v4.2.6-test/Robin-Guitar-4.2.6.apk) · [Open in the browser](https://abiotik.github.io/robin-guitar/) · [All releases](https://github.com/abiotik/robin-guitar/releases)

A few minutes a day add up to a much stronger understanding of your guitar. Robin teaches note names, intervals, scales, chords and harmony in short lessons, then drills them until you recall them without thinking. You can practise without picking up the guitar: on the bus, between tasks or in a quiet moment. When the guitar is in your hands, the tuner, metronome and play-along are one tap away.

No account, no subscription, no ads. Everything works offline once installed.

## What's in the app

The phone app has five places in the bottom bar: **Learn**, **Practice**, **Library**, **Tuner** and **More**.

- **Learn.** A short placement check suggests where to start, then one course at a time takes you from note names to jazz harmony. Each lesson opens with a warm-up on earlier mistakes, teaches one idea in small steps and ends with practice in new keys.
- **Practice.** Drills that follow your course: chords, scales, ear training, the fretboard and ii–V–I. **Fretboard notes** teaches the neck one string at a time and quizzes you on it.
- **Library.** Theory chapters and a reference for scales, chords and shapes.
- **Tuner.** Uses the phone's microphone. Sits beside the reading when the phone is held sideways on a stand.
- **More.** Play-along backing tracks with drums and walking bass, a metronome, Progress and Settings.

Mistakes come back: a wrong answer shows both notes with an explanation, a similar question returns shortly after, and concepts you keep missing return in later warm-ups. Streaks count the days you practise. Progress from earlier versions and backups carries over.

## Install on Android

1. On your phone, [download the Robin Guitar 4.2.6 APK](https://github.com/abiotik/robin-guitar/releases/download/android-v4.2.6-test/Robin-Guitar-4.2.6.apk).
2. Open the download and tap **Install**, or **Update** if an older version is installed. Your progress is kept.
3. Launch Robin Guitar from your app drawer.

Needs Android 7.0 or newer. This is a test build that is not on Google Play yet.

**If Android blocks the installation**

- If prompted to allow this source, tap **Settings → Allow from this source** for the browser or file manager that opened the APK, then go back and tap **Install**. You can also find this under **Settings → Apps → Special app access → Install unknown apps**. Menu names vary by phone.
- Only allow this for an APK you trust, and turn it off again afterwards.
- If Play Protect blocks the APK, read the warning and follow the [official Android guidance](https://support.google.com/android/answer/17588095). Keep Play Protect on. You can also use the browser version below.
- On a work-managed phone, installing may need your administrator's approval.

**Prefer not to install an APK?** Open [Robin Guitar](https://abiotik.github.io/robin-guitar/) in Chrome, open the **⋮** menu and choose **Add to Home screen → Install**.

## Other platforms

### iPhone or iPad

1. Open [Robin Guitar](https://abiotik.github.io/robin-guitar/) in Safari.
2. Tap **Share → Add to Home Screen**. Enable **Open as Web App** if shown, then tap **Add**.
3. Launch Robin Guitar from your home screen. Let it finish loading once online before using it offline.

### Mac

On an Apple Silicon Mac, [download the Robin Guitar DMG](https://github.com/abiotik/robin-guitar/releases), open it and drag **Robin Guitar** into **Applications**. The build is not notarized by Apple, so the first time, right-click the app, choose **Open**, then confirm.

## Build from source

Install [Node.js](https://nodejs.org/) 20 or newer and [Git](https://git-scm.com/), then run:

```sh
git clone https://github.com/abiotik/robin-guitar.git
cd robin-guitar
npm ci
npm run dev
```

Open the local address shown in the terminal. Run `npm run app` for the desktop app, or `npm run dist` to build a Mac installer into `release/`.

To build the Android app, install [Android Studio](https://developer.android.com/studio), then run:

```sh
npm run android
cd android && ./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

## License

MIT. See [LICENSE](LICENSE).
