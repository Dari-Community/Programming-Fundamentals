# Barfi for Android

The Android app is a [Capacitor](https://capacitorjs.com/) shell (`android/`) around the same web app. App id:
`af.barfi.app`.

## Supported devices

- Android 8.0 (API 26) and newer.
- Phones and tablets, portrait and landscape.
- Works without Google services (no Google Play services or Firebase dependency). Google sign-in opens a browser
  tab and returns to the app (see [Google sign-in](#google-sign-in) below).
- One universal APK for all CPU architectures.

## Requirements

- Node.js 24 (the Capacitor CLI needs a recent Node) and `npm ci`.
- JDK 21.
- Android SDK with the platform and build tools named in `android/variables.gradle` (set `ANDROID_HOME`).

## Build

```sh
npm ci
npm run build:android          # type-check, legacy-aware web build, cap sync android
cd android
./gradlew assembleDebug        # app/build/outputs/apk/debug/app-debug.apk
```

`npm run android:apk` does both steps for a debug APK.

The version comes from `package.json`: `versionName` is the version, `versionCode` is
`major * 10000 + minor * 100 + patch`.

## Home-screen widget and streak reminders

- **Widget** (`StreakWidgetProvider.java`, `res/layout/widget_streak.xml`, `res/xml/streak_widget_info.xml`): shows the
  streak (big, with the flame) and the best combo. The web app writes the values to Capacitor Preferences
  (SharedPreferences `CapacitorStorage`, keys `barfi.widget.*`) in `src/lib/widget.ts` and asks the small
  `BarfiWidget` plugin (`BarfiWidgetPlugin.java`, registered in `MainActivity`) to redraw. Android also redraws it
  every 30 minutes; the streak is recomputed from its date, so a missed day shows even if Barfi was not opened.
  Tapping it opens the app. The picker preview is `res/drawable-nodpi/widget_preview.png` (dark:
  `drawable-night-nodpi`), and on Android 12+ the live layout itself.
- **Streak reminders** (`src/lib/streakReminders.ts` decides, `src/lib/localReminders.ts` schedules with
  `@capacitor/local-notifications`): 19:00 and 21:30 when the streak is at risk, and a comeback note 1 and 3 days
  after a missed day. They are inexact on purpose, so the app does not ask for the exact-alarm permission (the
  manifest removes `SCHEDULE_EXACT_ALARM`). `POST_NOTIFICATIONS` is asked after the first finished lesson, and the
  switch lives in Profile → Settings.

## Invite links and deferred invites

An invite link (`https://barfiaf.vercel.app/i/CODE`) opens the app directly when it is installed (verified App Link,
`/i/` prefix). For a friend who installs from the link, the app picks the invite up on its **first launch** with nothing
to type (`src/lib/deferredInvite.ts`):

1. **Clipboard.** Tapping *Download* on the invite page copies `Barfi · برفی CODE https://barfiaf.vercel.app/i/CODE?t=TOKEN`.
   The app reads the clipboard once (`@capacitor/clipboard`; Android 12+ shows its "pasted from clipboard" notice).
2. **Pending claim.** The invite page records the code with a one-time token, a hash of its IP address and a small
   device hint (model, Android version, screen, language, time zone) in Supabase (`0011_referral_links.sql`, 72 hours).
   The app asks for claims from the same IP address and takes the one whose hint fits; none when two friends' codes fit
   equally.

The code then waits as a pending invite and is accepted right after sign-in, with the server's usual referral rules.
Updating the app (it already has progress) never triggers this.

## Ask learners to update

The app compares its `versionCode` with the public, read-only table `public.app_release`
(`supabase/migrations/0007_app_release.sql`) on start and on resume, at most every 6 hours. A newer `latest_code`
shows "A new Barfi is here" with **Update** (opens `store_url`, the MyAppKhana page, in the learner's language) and
**Later** (rests for a day). A build below `min_code` gets the same popup without **Later**. Offline, nothing shows.

After a release is **published** on MyAppKhana (not just submitted), bump it in the Supabase SQL editor:

```sql
update public.app_release
   set latest_version = '0.10.1',      -- the new versionName
       latest_code    = 1001,          -- its versionCode (major * 10000 + minor * 100 + patch)
       notes_fa = '…', notes_ps = '…', notes_en = '…',
       updated_at = now()
 where platform = 'android';

-- Only when old builds must stop (e.g. a breaking server change): everyone below this code has to update.
update public.app_release set min_code = 1000, updated_at = now() where platform = 'android';
```

Never raise `min_code` above a version learners can actually download, or they are locked out.

## Release signing and the keystore

Never commit a keystore or its passwords. Keep them outside the repository and back them up safely: every update
must be signed with the same key, or Android refuses to install it over the old version.

Create a keystore once:

```sh
keytool -genkeypair -v -keystore /secure/place/barfi-release.jks -alias barfi \
  -keyalg RSA -keysize 4096 -validity 10000
```

Next to it, create a `keystore.properties` file (also outside the repo):

```properties
storeFile=/secure/place/barfi-release.jks
storePassword=...
keyAlias=barfi
keyPassword=...
```

Build a signed release APK:

```sh
cd android
./gradlew assembleRelease -PbarfiKeystore=/secure/place/keystore.properties
# or: BARFI_KEYSTORE_PROPERTIES=/secure/place/keystore.properties ./gradlew assembleRelease
```

Without the properties file the release APK is built unsigned.

## Check an APK

```sh
$ANDROID_HOME/build-tools/<version>/aapt dump badging app-release.apk | head
```

Look for `package: name='af.barfi.app'`, the expected `versionName` and `minSdkVersion:'26'`.

## Google sign-in

1. The app asks Supabase for a Google sign-in (PKCE) that returns to `https://barfiaf.vercel.app/auth/app/` and opens
   it in a Custom Tab (`BarfiAuthTabPlugin`): the default browser when it supports Custom Tabs, otherwise Chrome or
   another browser that does. Only when none does, the Browser plugin opens it.
2. After Google, Supabase sends the tab to `https://barfiaf.vercel.app/auth/app/?code=…`. That address is a verified
   **App Link** (`android:autoVerify` intent filter for `/auth/app` and `/auth/app/` in `AndroidManifest.xml`, and
   `public/.well-known/assetlinks.json` with package `af.barfi.app` and the release key's SHA-256), so Android opens
   the app with it, and `finishNativeSignIn` (`src/lib/sync.ts`) trades the code for a session.
3. Where the link is not verified (or a browser ignores App Links), the bridge page (`public/auth/app/index.html`)
   opens `af.barfi.app://login-callback?code=…` as an `intent://` link with `package=af.barfi.app` and a
   `browser_fallback_url`. Browsers that block a page from opening an app by itself (Mi Browser) need a tap on its
   Open Barfi button; a plain `af.barfi.app://` link sits under it for browsers without `intent://`.
4. If a result still lands on the website (`/?code=…` with no PKCE verifier in that browser), `index.html` sends it
   on to `/auth/app/`.
5. The app keeps its session in Capacitor Preferences as well as the WebView's localStorage (`src/lib/authStorage.ts`).

Keep the trailing slash in `/auth/app/`: website service workers from before 0.11.2 answer `/auth/app?…` (no slash)
with the website itself. Supabase allows the address through its `https://barfiaf.vercel.app/**` Redirect URL.

App Links verification needs `https://barfiaf.vercel.app/.well-known/assetlinks.json` live with the
`af.barfi.app` entry, served as `application/json` with no redirect. Check it on a phone with
`adb shell pm get-app-links af.barfi.app` (Android 12+), and re-verify with
`adb shell pm verify-app-links --re-verify af.barfi.app`. A new signing key needs its SHA-256 added to the file
(`keytool -list -v -keystore barfi-release.jks -alias barfi`).

Native Google sign-in (Credential Manager with `signInWithIdToken`, no browser at all) would be sturdier still, but it
needs an Android OAuth client (package `af.barfi.app` + the release SHA-1) in the Google Cloud project, and that
client's ID listed under Supabase's Google provider "Authorized Client IDs". It also needs Google Play services.
