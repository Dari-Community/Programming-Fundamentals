# Changelog

All notable changes to Barfi are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Barfi uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.7.0] - 2026-12-16

### Added
- Public **Privacy Policy** at `/privacy` and **Terms of Service** at `/terms`, in English, Dari and Pashto, for
  Google's OAuth branding verification. Both are static HTML generated at build time (`src/legal/`), so they open
  without signing in and without JavaScript. The privacy policy describes Barfi's real data practices: Supabase
  accounts (email and Google sign-in), learner profile, progress, leagues, the upcoming social feed (follows,
  posts and reactions), HesabPay purchases, on-device storage, Google user data under the Limited Use requirements,
  retention, deletion on request, children, security and contact.
- Privacy and Terms links on the sign-in screen (the home page), the welcome screen and the account card, plus a
  static copy of the links in `index.html` for crawlers that do not run JavaScript.
- Google Search Console verification tag hardcoded in the home page's `<head>`, and optional extra tokens from
  `VITE_GOOGLE_SITE_VERIFICATION` (or `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`) at build time.
- Tests for the legal pages and the verification tag (`src/legal/legal.test.ts`).

### Changed
- `vercel.json`: `/privacy` and `/terms` are served from their static pages before the app's catch-all rewrite.
- Service worker: never answers `/privacy` or `/terms` with the app shell.

[0.7.0]: https://github.com/Laal-Community/barfi/compare/v0.5.1...v0.7.0

## [0.5.1] - 2026-12-16

### Fixed
- Button and interface sounds are silent on iPhone in Chrome (and other iOS browsers built on WKWebView) even when
  the phone is not on silent. Audio now unlocks on every touch, click or key press, a silent media element opens the
  app's audio session inside the gesture (what WKWebView needs before Web Audio reaches the speaker), the audio
  context is resumed when it is suspended or interrupted (returning from the background or the lock screen) and
  recreated if it was closed, and sounds asked for before audio was unlocked are played instead of lost.
- Clicks, pops and crackling when sounds overlap: every sound now goes through a master gain and a limiter, and the
  stand-in tones fade in and out smoothly.

### Changed
- Sound set v3: every sound rebuilt from the Barfi motif (D5-G5-B5, G major pentatonic) in one warm chime voice with
  a soft low body, low-passed, gentle stereo, loudness-normalised, 48 kHz. Taps are fuller and easier to hear;
  "wrong" is a gentle falling minor third instead of a bonk. See `docs/CREDITS.md`.
- The audio session type is now `ambient` (the same iOS category the old `transient` setting used): sounds mix with
  the learner's music and follow the ring/silent switch.

[0.5.1]: https://github.com/Laal-Community/barfi/compare/v0.5.0...v0.5.1
