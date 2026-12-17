# Barfi for Android

The Android app is a [Capacitor](https://capacitorjs.com/) shell (`android/`) around the same web app. App id:
`af.barfi.app`.

## Supported devices

- Android 8.0 (API 26) and newer.
- Phones and tablets, portrait and landscape.
- Works without Google services (no Google Play services or Firebase dependency). Google sign-in opens a browser
  tab and returns to the app: Supabase sends the tab to `https://barfiaf.vercel.app/auth/app`, which opens
  `af.barfi.app://login-callback` (browser tabs will not follow a redirect straight to the app's scheme). That https
  page must be in the Supabase project's Redirect URLs.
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
