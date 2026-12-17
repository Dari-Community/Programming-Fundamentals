# Barfi as a TWA (Trusted Web Activity)

`android-twa/` is a tiny Android app that opens the live PWA (https://barfiaf.vercel.app) full screen with Chrome's engine.
Same look, same login, same service worker as the installed PWA; every Vercel deploy reaches the app with no new APK.

## How the URL bar goes away
Chrome hides its bar only when the site vouches for the app: `public/.well-known/assetlinks.json` on barfiaf.vercel.app must
list the app's package (`af.barfi.twa`) and the SHA-256 of the key that signed the APK. A debug-signed APK always shows the bar.
If a store (MyAppKhana) re-signs the APK, add the store's SHA-256 to the same list.

## Testing without a key
With no secrets, CI signs with `android-twa/test-key.p12` (public, password `barfi-test`, SHA-256
`D6:63:5D:2F:C4:25:C6:48:21:49:4A:12:A8:3A:77:C8:48:DE:97:6C:53:82:6F:60:42:70:17:DC:4B:B0:78:35`), which the site's
assetlinks.json lists for `af.barfi.twa`. Fine for testing; a store build must use the release key below.

## One-time setup (release)
1. Make a release key (keep it and its passwords forever; losing it means users must uninstall to update):
   `keytool -genkeypair -v -keystore barfi-release.jks -alias barfi -keyalg RSA -keysize 2048 -validity 10000`
2. Repo → Settings → Secrets and variables → Actions, add:
   - `BARFI_KEYSTORE_BASE64`: output of `base64 -w0 barfi-release.jks`
   - `BARFI_KEYSTORE_PASSWORD`, `BARFI_KEY_ALIAS` (`barfi`), `BARFI_KEY_PASSWORD`
3. Run **Android TWA APK** (Actions). Its summary prints the SHA-256 and the ready `assetlinks.json`; the artifact has both.
4. Put that file at `public/.well-known/assetlinks.json` on main, deploy, and check
   https://barfiaf.vercel.app/.well-known/assetlinks.json
5. Install `barfi-twa.apk` (Chrome must be installed and up to date). No URL bar = done.

## Replacing the Capacitor app later
Change `applicationId` to `af.barfi.app` and sign with the same key as the APK already on MyAppKhana, so it installs as an update.
Native-only extras (local streak reminders, home widget, native share) then come from the PWA side: web push and the Web Share API.
