# Slip Reflex — Boxing Trainer

A boxing training app that uses the phone's front camera to read your movement.

- **Defence** — 50 levels. Slip, bob and weave real-speed punches from 8 fighter styles. Levels 1–10 call the move for you; from 11 you read the punch yourself.
- **Combos** — 50 levels. The coach calls a combination, you throw it. Speed, full extension, hands at the chin and return to guard are checked live.
- 3-minute rounds, 1-minute rest. Boxing guide with technique and workouts.
- All tracking runs on the phone (MediaPipe Pose, bundled). No video leaves the device.

## Download
Open **Releases** (right-hand side of this page) on your Android phone and tap **SlipReflex.apk**. Android will ask you to allow installing from your browser the first time.

## iPhone (and any phone)
Open **https://protea98.github.io/chin-down/** in Safari → Share → **Add to Home Screen**. It installs like an app, works offline after the first open, and uses the camera the same way.

## How it is built
`www/` is the app (HTML/JS). Capacitor wraps it as an Android app in `android/`. Every push to `main` builds the Android app on GitHub Actions (published under Releases) and publishes the web version to GitHub Pages. `ios/` is the native iPhone project for the App Store (needs an Apple Developer account and a Mac or a macOS build service).

## Google Play
Add these repository secrets (Settings → Secrets and variables → Actions) and the build also produces `SlipReflex-GooglePlay.aab`, signed for Play:
`KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`.
Never commit the keystore file itself.

Privacy policy: `docs/privacy.html` (publish with GitHub Pages: Settings → Pages → Deploy from branch → `main` / `docs`).

## Tests
`node test/motion.test.js` — punch and head-movement detection on synthetic poses.
