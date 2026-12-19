# Changelog

All notable changes to Barfi are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and Barfi uses
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- **Guides stay in 3D on a slow phone network.** On an iPhone over 3G/LTE a guide (Zaid, the first units' guide)
  could turn into the flat portrait for the rest of the visit: one dropped download of his model was remembered as
  "no model" for the whole page, and a lost WebGL context or a busy moment (too many 3D stages at once) also switched
  to the picture for good. Now a failed download is retried (inside `loadGlb`, then again later) and never remembered;
  a failed parse, a lost context or a busy moment waits and tries again with a fresh stage (1 s, 3 s, 8 s, ... at most
  every 30 s, and at once when the phone comes back online or to the app). While the model is on its way the box
  keeps its place with a soft shadow, never the picture. The still picture is now only for reduced motion, no WebGL,
  no model file, or a browser that keeps taking WebGL away (4 losses in a row). The models were checked too: all five
  GLBs have the same structure (22 bones, one skinned mesh, three 1024 px textures), so no file was at fault.
- **Fewer lost WebGL contexts on iPhone.** iPhone Safari now keeps one GPU face texture per character (re-uploaded on a
  face swap) instead of ten, and a stage only holds a WebGL context while its box is on or near the screen (a long
  home path has a guide per chapter). A late face render no longer draws on a disposed renderer.
- **The question sits centred beside the guide.** On every lesson screen with a guide (intro, teaching and example
  screens, questions, listen, speak, order, code) the bubble is vertically centred against the guide's box instead of
  stuck at the top, and the guide's box is at least a third of the row so a wave never runs off its edge.

### Changed
- **Zaid's arms come free of his vest.** When Zaid raises his arms, the red vest no longer stretches up with them like
  flaps; it stays on his body and only the white kameez under the arm stretches (rig weights only, `public/3d/zaid.glb`
  recompressed from the art3d/handoff rig fix 6550e48).
- **A bigger guide beside the question.** In lessons the 3D guide next to the question bubble now fills the screen's
  free height and width beside the bubble (from the top of the bubble down to the answers), instead of a small
  head-and-shoulders box: with room it stands full body, in a short row it shows head and shoulders (new `"auto"`
  framing in `characterScene.ts`, picked from the box's shape and re-picked on resize). The question text and bubble
  keep their size; the answers sit just above the bottom bar. Reduced motion shows the still picture in the same box.
- **A much bigger character on the loading screen.** The whole-screen loader (app start, the main screen, a lesson
  opening) now shows the 3D character full body at about half the screen's height, centred, with its line below
  (`<Loading screen />`). Small inline loaders in lists are unchanged.

### Fixed
- **Characters are real 3D everywhere, never a flat picture swinging.** Inside lessons the guide in every speech bubble
  was still the old picture moved with CSS (breathing, jumps, a sad wobble, a dance); the in-lesson "correct" Barfi,
  the end-of-lesson Barfi, the path guides after the first unit, empty states, page heroes and the loader did the same.
  All of them now go through `Live3D`: the right character playing the right mood (lesson start wave, idle in a bubble,
  hint think, a cheer on a right answer, a gentle sad on a wrong one, celebrate at the end), or the artwork standing
  completely still where 3D can't run (reduced motion, no WebGL). Every CSS character motion (swing, bob, wiggle, hop,
  fake eyelid blinks, entrance pops) is gone. Tiny faces (chat avatars, rows of faces) are still pictures.
- **Framing.** The camera is fitted to each model's posed bounds (first frame of idle, skinned vertices) instead of the
  bind pose: full body where full body is meant, and a centred head-and-shoulders bust in speech bubbles.
- **Reactions don't freeze.** A one-shot reaction (wave, cheer, sad, celebrate) settles into the idle loop when it ends.
- **iPhone safety.** At most 6 character canvases at once (Safari drops older WebGL contexts and leaves blank boxes);
  past that, or if the browser takes a context away, the still picture shows instead of an empty box.
- **Service worker.** The 3D and sound caching rules were functions copied into `sw.js` that referenced `base`, which
  does not exist there, so they threw on every fetch and nothing was cached. They are RegExps now.

### Added
- **The 3D characters are in the app.** Barfi, Saad, Zaid, Gulnaz and Aida are real 3D models (`public/3d/<who>.glb`,
  meshopt-compressed, 1024 px JPEG textures, about 1.3 MB each) with 30 animation clips each: 3 variations of every mood
  (idle, cheer, celebrate, wave, dance, sad, think, surprised, clap, encourage), picked at random and never the same clip
  twice in a row. Reactions are longer: cheer, wave and sad about 3 s, the celebration about 4 s; idle, dance and think loop.
- **Expressive faces and confetti.** Each clip has a face timeline (open-mouth grins and laughs, smiles, blinks, a sad
  face, surprise), swapped as face textures on the model, and the celebrations fire 3D confetti around the character.
  All five characters have their own 10 face textures (`scripts/sync-3d-faces.sh` copies them from the art branch).
  A flattened face normal map (Aida, Gulnaz, Saad) keeps the old eyes and lips from showing under new expressions.
- Rig fixes from the art branch: Gulnaz has no skin strings between arms and dress with her arms raised, and Zaid's
  vest no longer stretches into flaps when his arms rise.
- **Each mood in its own place:** combo 5 cheer, 10 and 15 dance, 20+ celebrate; lesson complete celebrates with
  confetti; the streak milestone dialog cheers (30+ days: the full celebration); a wrong answer gets a short, gentle sad
  Barfi that never blocks; the lesson start (the guide) and the home path (Barfi) wave; the arrange-step hints show the
  guide thinking.
- **دوستان برفی (Barfi's Friends):** a new row at the top of the page with every character full body, standing and
  animated in 3D, blinking while idle; a tap makes them cheer.

### Changed
- **Guides are assigned by code, Zaid first.** In every course the first two units are hosted by Zaid (guide id
  `aryan`); from the third unit on, the four guides take turns round-robin in a fixed order (Saad, Gulnaz, Zaid, Aida),
  so each gets an equal share. The hand-picked `units` lists were removed from `content/characters.json`;
  `src/guides.ts` works it out from the unit's position in its course. New tests in `src/guides.test.ts`.
- Ali is now **Saad** and Aryan is now **Zaid** (names, new portraits from their 3D look; Saad has a new bio). Their ids
  stay `ali` and `aryan`, so saved progress is untouched. *Pashto strings need a native-speaker check.*
- Where 3D can't run (no WebGL, reduced motion, model not loaded) these moments show the picture standing still, or
  nothing for the wrong-answer reaction, never a flat picture moved with CSS. Cheap phones draw fewer pixels, keep one
  face texture on the GPU and fewer confetti pieces.
- The 3D models and faces are cached by the service worker the first time they are used (cache `barfi-3d`), not
  precached, so installs stay small.

## [0.15.3] - 2026-12-19

### Added
- **Referral links that install the app and bring the invite with them.** Sharing an invite now sends one download
  link (`https://barfiaf.vercel.app/i/CODE`) with a download invite in Dari or Pashto and in English. The invite page
  leads with a big *Download the Barfi app* button (the latest APK) and the AppKhana listing, then *Have the app? Open it*
  and *Open in the browser*. A friend who installs from the link and opens Barfi gets the invite applied by itself:
  the app reads the line the page copied on *Download*, or matches the page's short-lived pending claim (same network,
  same phone, within 72 hours). With the app already installed the link opens it directly; on the website the code
  is kept through sign-in as before. The invite is accepted straight after sign-in, no typing or tapping Accept.
- **Prize toasts for both sides.** When the invited friend finishes their first lesson, both get 200 gems (as before,
  granted only by the server, once per invited account) and now both see a small "+200 gems" toast; the inviter's
  names the friend.
- Supabase migration `0011_referral_links.sql` (pending invite claims, the inviter's prize toast) and SQL tests that run
  the referral rules in an in-memory Postgres (PGlite): no self-referral, new accounts only, one referral per account,
  the prize once and only after the first lesson.
- **Combo celebration: Barfi drops in.** Every 5 right answers in a row, a big Barfi falls from the top of the lesson,
  lands with a spring, celebrates (a cheer at 5, a dance at 10 and 15, the full celebration from 20) with the count, the
  combo word, the confetti and the energy bolt, then rises back out, in about 2.2 seconds. He stays above the answers
  and takes no taps, so answering is never blocked; with reduced motion he simply fades in and out.
- **Live 3D streak flame.** The streak moments (the streak step at the end of a lesson, the daily streak and the streak
  milestone dialogs) show a real-time 3D flame: a white-hot core through orange to red, licking tongues, a soft glow and
  rising embers. It grows with the streak and burns bigger and hotter on milestone days. It loads only when shown,
  pauses when off screen or in a background tab, draws fewer pixels on low-end phones, is calm with reduced motion,
  and falls back to the drawn flame without WebGL.
- **3D characters, ready for their models.** `CharacterStage` (src/three) plays a character's rigged model from
  `public/3d/<who>.glb` when the file exists: it asks for a mood (cheer, dance, sad, wave, think, ...) and plays a random
  variation of it (clips named `<mood>_<n>`), never the same clip twice in a row, falling back to a related mood or
  idle. Until a model lands it shows the current character. three.js loads in its own chunk, never in the main bundle.

### Changed
- **The combo drop shows Barfi only in real 3D.** Barfi drops in only when his rigged 3D model is there and WebGL
  works; without the model, without WebGL, or with reduced motion there is no Barfi at all (no flat artwork moved
  around), and the count, combo word, bonus, confetti and energy bolt show on their own.
- **Sign-up asks "why" in each course's own words.** English, data science and the alphabet get their own reasons and
  replies (travel, exams, films and books for English; reports and AI for data science; a child, school or starting
  from zero for the alphabet) instead of the programming ones. The profile shows the reason in the course's words.
- **The alphabet is part of English.** It is no longer a separate course in the picker; the English sheet shows its two
  parts, the alphabet and A1 to B2. Choosing English and "starting from zero" at sign-up starts with the alphabet, and
  finishing the alphabet offers to continue with English.
- **Friends page portraits** are round 3D portraits with a white ring, centred beside the text and still alive (breathe,
  blink, hop on tap), instead of squeezed ovals.

### Fixed
- The unit numbers in the course sheet are readable again (white on the coloured square); the combo counter's style was
  leaking onto them.

## [0.15.2] - 2026-12-19

### Changed
- The "next lesson" bar docked at the bottom of the home screen is gone; the path's own Start button opens the next lesson.
- **Share cards advertise the app.** The bottom of every share card is now an app ad: the Barfi app icon, "Get the Barfi
  app", the tagline and a green free-download Android button, instead of the website address. The certificate names the
  app under its ID instead of the website.
- **New certificate design.** Cream paper with red silk ribbons and gold edges, a gold double frame, the Laal Community
  and Barfi logos side by side (unchanged), a red and gold title, the name in deep red, and a gold rosette seal with red
  ribbons. The certificate tiles in the app use the same red and gold.
- **Certificates have their own page.** A Certificates card right under the name card on the profile (with how many you
  have) opens a page with all your certificates and share cards; they are no longer on the badges page.

[0.15.3]: https://github.com/Laal-Community/barfi/compare/v0.15.2...v0.15.3
[0.15.2]: https://github.com/Laal-Community/barfi/compare/v0.15.1...v0.15.2

## [0.15.1] - 2026-12-19

### Fixed
- **Barfi and the guides look like themselves again.** 0.15.0 replaced the 3D artwork with flat drawn characters on
  most screens. Every screen now shows the original 3D Barfi, Ali, Gulnaz, Aryan and Aida again, alive with CSS:
  breathing, real blinks, a happy jump on a right answer, a droop on a wrong one, a dance at the end of a lesson,
  talking while the voice reads, and a hop when tapped. The drawn characters stay in the code (`SvgBarfi`, `SvgKid`)
  but are not shown.
- **Certificates are easy to find.** A Certificates card on the profile opens the badges page at the certificates and
  share cards (before, they were only under Badges).
- The shop's outfit preview shows the chosen items as chips again.

[0.15.1]: https://github.com/Laal-Community/barfi/compare/v0.15.0...v0.15.1


## [0.15.0] - 2026-12-19

### Added
- **"Get the latest version" on the website.** A small button under the version number on the profile clears the
  site's offline copy and reloads, so new changes show at once. Progress is kept. (Not shown in the Android app,
  which updates through a new APK.)
- **Invite friends on the profile.** A card under the follow counts opens the invite sheet (code, link, share and the
  200-gem prize) at any time, so the invite can be found again after the level-2 popup is closed.
- **Haptics that match the moment.** Vibration now has six strengths, used across the app: a faint selection tick
  (choosing an answer, switching tabs, settings switches), light (a correct answer, Continue), a soft double pulse
  (a wrong answer), medium (a combo, a finished lesson, a purchase, a new badge, a shield that saved the streak), a
  heavy success (streak extended, level up, unit complete, certificate; strongest at 7, 30, 100 and 365 days) and an
  error buzz (out of energy, a failed exam). Android uses the native haptics, the web `navigator.vibrate`; the
  existing vibration switch in Settings (لرزش گوشی) and reduced motion turn all of it off.
- **Live Barfi and friends.** Barfi and the unit guides (Ali, Gulnaz, Aryan, Aida) are now rigged, animated SVG
  characters (`src/mascot`) that share one small engine: idle breathing and blinks, plus
  reaction states (correct, wrong, combo, streak, complete, wave, think, talk and more). They replace the still
  pictures across the app; with reduced motion they only breathe and blink.
- **Mascot outfits.** Accessory slots (head, eyes, neck, body, held) with Afghan pieces: pakol, karakul hat, chapan,
  waistcoat, atlas scarf and a kite (گدی‌پران), named in Dari and Pashto.
- In-lesson reactions (correct, combo, streak) now play the live mascot; `MascotReaction` re-exports it from `src/mascot`.
- **Study buddies.** Invite friends with a link (`https://barfiaf.vercel.app/i/CODE`, which opens the Android app
  through its App Link when installed) or a 6-character code typed in the app. The invited learner sees who invited
  them and accepts; both then follow each other and appear in a new Study buddies list on the friends screen.
- **Nudges (تشویق).** One tap cheers on a buddy who has not practiced today; at most one per buddy per day (enforced
  on the server). Nudges received are shown in the app on its next open. A push function for Firebase Cloud
  Messaging is included for later (`supabase/functions/nudge-push`).
- **League cohorts.** Each week learners of a league compete in a small group of 10-15 with a similar level; the top 3
  move up. Groups are made on the server (pg_cron), and the league table shows the learner's group.
- **Invite prize.** When an invited friend signs up and finishes a first lesson, both get 200 gems, granted only by
  the server, once per invitee, with self-invites and reused devices blocked. At level 2 a one-time popup shows the
  learner's invite link, a share button and the prize.
- **Invite page on the web.** Opening an invite link without the app shows a small page (`public/i/index.html`) with the
  code, "Open in the Barfi app" (Android), "Get the Android app" and "Continue on the website", which keeps the invite
  through sign-in. Vercel rewrites `/i/CODE` to it and the website's service worker leaves it to the network.
- All new texts in Dari, Pashto and English. Without the new backend the features stay hidden.
- Migrations `0008_study_buddies.sql`, `0009_league_cohorts.sql`, `0010_push_tokens.sql`, and
  `supabase/rollback/0008-0010_rollback.sql`.
- **Gem shop: more to spend gems on.** Prices are set against what learners earn now (about 15–25 gems a day from
  daily quests, about 60 a week from the two weekly challenges, plus badges and streak milestones):
  - Streak shields: one for 50 gems, or three together for 120 (20% off). A learner can now hold up to 5 shields.
  - Barfi's outfits with Afghan clothes: red scarf (60), atlas scarf (90), round glasses (60), pakol (100), karakul
    hat (150), embroidered waistcoat (150), chapan (250) and a gudiparan kite to hold (200). One item per slot; tap an
    outfit to try it on Barfi before buying, then wear or take it off. The ids match the mascot's accessory registry,
    so the animated Barfi wears them as soon as it is part of the app (a static picture with item chips until then).
  - Profile avatar frames and badges: Kabul skyline frame (120), Afghan rug frame (150), Buzkashi badge (100), tulip
    badge (80) and lapis badge (80).
- **Achievements grid with goals.** Locked badges are greyed with a lock, say what to do and how far along you are
  ("6 of 14" and a bar); unlocked ones show the gems they paid. New badges from progress the app already keeps:
  a 14-day streak, 50 lessons, 10 perfect lessons, and the "Python in action" section.
- **"Your shield saved your N-day streak!"** When a streak shield covers a missed day, a sheet with Barfi says so once
  on the next open, instead of the shield being used silently.
- **Streak Repair.** When a streak of 2+ days breaks with no shield left, Barfi offers once to repair it: answer two
  quick review questions (true/false or multiple choice from finished lessons, sometimes a past mistake) on the day
  it broke or the day after, and the old streak comes back exactly. One repair per break and at most one every
  14 days; it pays no XP and does not count as a streak day. Works offline and syncs.
- Texts for all of the above in Dari, Pashto and English.
- **Learning calendar heatmap on Profile.** The learning calendar is now a month heatmap: days turn greener with the
  minutes actually learned that day (5 levels: under 5, 5–15, 15–30, 30–60 and 60+ minutes; days from before time
  was tracked, with XP or a finished lesson, get the lightest green), shield days are blue, missed days light gray,
  future days empty and today outlined. Swipe or use the arrows for earlier months (up to 12), plus a compact strip
  of the last 12 weeks. Weeks start on Saturday. Tap a day to see its minutes, XP and lessons.
- **Learning-time tracking.** Time counts only while a lesson, practice, exam or review is open, the app is visible
  and the learner did something in the last minute; it is split at local midnight and synced with the rest of the
  progress (new optional `studyLog` field in the progress JSON, merged per day by the larger value; no database change).
- **Weekly recap card on the home screen** from Friday 17:00 until the end of Saturday: lessons, minutes learned,
  accuracy, the topic learned best and a goal for next week worked out from this week's XP-per-minute and the XP to
  the next level. Dismissable, and shareable as a 1080×1920 story image (uses the share-cards `renderWeeklyRecap`
  template when present, a simple built-in card otherwise). Dari, Pashto and English text.
- **Share cards and certificates.** 7-, 14-, 30-, 50-, 100- and 365-day streaks and every finished unit offer a
  ready-to-share Stories card (1080×1920) with Barfi, your name and the milestone, in Dari, Pashto or English, drawn
  on the phone and working offline; a weekly recap card is included. Finishing a whole level (such as English A1 or
  Python Basics) earns a bilingual certificate (A4, PDF and PNG) with the solar and Gregorian date, a Barfi seal and its
  own ID. Each is offered once and stays under Badges. The Android app needs a rebuild (new @capacitor/filesystem).
- **Interactive coding exercises, no typing needed.** Coding lessons now mix in four new exercise types, made from
  each lesson's own code examples (plus a few small runnable Python snippets per lesson):
  - **Tap the output:** read a short snippet and pick what it prints.
  - **Fill the missing token:** tap token chips (`print`, `(`, `+`, `"Salam"`, `3`…) into the blanks of a line.
    Another piece that makes the code print exactly the same counts as right too.
  - **Build the line:** put a statement together from code blocks, by tapping them in order or by dragging and
    dropping them (tapping alone always works).
  - **Run it:** a mini runner. Swap a value with chips, press Run and see the output, or a friendly error.
- The first units of each section ask only "tap the output" and one-token fills; two-token fills come next and
  "build the line" later.
- Code always reads left to right (`dir="ltr"`, isolated) inside the Dari and Pashto screens, with big chips that fit
  a 360 px wide phone.
- A small, safe Python runner for the beginner subset (print, numbers, strings and f-strings, arithmetic,
  comparisons, variables, lists, if/elif/else, for/while, def/return). It is written by hand, never uses `eval`, works
  offline in the Android app, and stops runaway programs with limits on steps, output and size.

### Changed
- Release APKs from GitHub Actions are signed with the team's release key once the repository has it as secrets
  (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`); until then
  they stay debug-signed. The debug workflow can also build an unsigned release APK on demand.
- **UI polish.** The phone bottom bar is solid, full width, with five even tabs; League and the feed now share one
  "Community" tab with a switch at its top (the last half you chose is remembered, and `?view=league` / `?view=feed`
  still open the right half). Home leads with the path: the greeting and today's missions share one compact row
  (a missions pill), the streak card moves below the path, and a "next lesson" bar sits above the tab bar. Pull down
  on home to sync progress and refresh missions.
- Lesson text that mixes Dari or Pashto with English or code keeps each English/code piece in its own isolated
  left-to-right box, so brackets and punctuation stay in place; code examples show as a code card.
- Combo celebration is inline in the lesson; answer chips and buttons give a light tap; flashcards can be swiped
  (toward the reading direction = good, back = again); number keys pick answers on a keyboard.
- Every scrolling screen ends above the bottom bar.
- **Gem purchases are kept as a ledger in the saved progress** (one entry per purchase id), so a purchase made
  offline syncs safely: a retried purchase is charged once, different purchases on two devices are both charged, and
  the same one-off item bought on two devices is charged once. A shield bought on one device is never lost when the
  streak is taken from the other device. If two devices spent the same gems offline, the balance shows 0 and the
  shortfall is paid from the next gems earned; no item is taken away. No server or database change.

### Fixed
- **The "Try it yourself" card no longer shows "undefined undefined".** The first lesson of the Python, web and DSA
  units opened a chapter diagram card with no title or text; units without a diagram now skip that card.

[0.15.0]: https://github.com/Laal-Community/barfi/compare/v0.14.0...v0.15.0

## [0.14.0] - 2026-12-19

**به دری:**
- **الفبای انگلیسی برای کودکان، این بار خیلی ساده‌تر، برای کودکان زیر ۶ سال.** هر درس فقط یک حرف دارد (۲۶ درس)،
  در شش بخش کوچک (A تا D، E تا H، I تا L، M تا P، Q تا U، V تا Z) و یک بخش آخر برای همهٔ الفبا. هر درس با دیدن
  حرف بزرگ و کوچک و یک تصویر شروع می‌شود (مثل A — apple 🍎) و نام حرف و کلمه بلند خوانده می‌شود. بعد فقط
  بازی‌های ساده: بشنو و حرف را بزن (دو گزینه)، تصویرِ حرف را بزن، حرف کوچکش را بزن. دیگر هیچ تمرینی خواندن کلمه،
  نوشتن با کیبورد، درست و نادرست یا معنی دری و پشتو نمی‌خواهد. حرف‌هایی که شبیه هم‌اند (مثل b و d) تا بخش آخر کنار
  هم نمی‌آیند.
- **تمرین تازه: نوشتن حرف با انگشت.** کودک حرف را روی صفحه با انگشت می‌کشد: اول با کمک زیاد (حرف خاکستری، نقطهٔ
  شروع با شماره، تیرهای جهت، خط‌چین و نمایشی که می‌شود دوباره دید)، بعد با کمک کم (سایهٔ کم‌رنگ و نقطهٔ شروع) و
  در آخر بدون کمک. هر حرف بزرگ و کوچک دست‌کم سه بار نوشته می‌شود. اشتباه در نوشتن هیچ انرژی‌ای کم نمی‌کند؛ فقط
  نمایش دوباره پخش می‌شود.

### Changed
- **English alphabet for children, rebuilt for children under 6.** One letter per lesson (26 letter lessons) in six
  small units (A–D, E–H, I–L, M–P, Q–U, V–Z), each closed by a short play lesson that writes the unit's big letters
  without help, then a final unit over the whole alphabet (small letters written without help, a few easy taps):
  7 units, 38 lessons.
  - Every letter lesson opens on meeting the letter: the big and small letter with ONE picture word (A — apple 🍎),
    read aloud (tap the card to hear it again). Then about seven short steps: tap the letter you hear (2 choices,
    3 from unit 4), trace the big letter with full help, tap the letter's picture (2 pictures), trace it with some
    help, tap its small letter (2 choices), trace the small letter with full and then some help.
  - Removed everything a small child cannot do: matching English words with Dari or Pashto meanings, typing, true or
    false sentences, reading words, letter sounds written in Dari or Pashto. Instructions are a few words with an
    icon, and every question has something to hear.
  - Letters that look alike (b d p q, m n w, E F, …) or whose names rhyme (bee, dee, …) are never offered together
    until the final unit. Big letters always come before small ones. Choices that are one letter or one picture are
    shown as big tiles.
  - Reviews and exams are short and gentle: letters matched to their pictures, four neighbouring letters in order,
    and five or six two-choice taps.
  - The course stays at letter level on the difficulty curve (Pre-A1, tier 0, nothing generated).

### Added
- **Letter tracing**, a new exercise type (`"type": "trace"`): the child draws the letter with a finger (touch, pen or
  mouse, the page does not scroll while drawing), stroke by stroke. Three help levels: 1 full help (grey letter,
  numbered start dot, direction arrows, a dotted guide for the current stroke and an animated demo to replay),
  2 some help (faint outline and the start dot), 3 no help (an empty box with its handwriting lines). Each letter is
  traced at least three times, going down the levels across its lesson, its unit's play lesson and the final unit.
  - Stroke data for all 26 big and 26 small letters in a kid-friendly order (`src/lib/strokes.ts`), and a forgiving
    checker (`src/lib/trace.ts`): checkpoints along each stroke must be passed in order and in the right direction,
    with a wider tolerance at level 1; without help, the next stroke also counts.
  - A miss never costs energy and is never a wrong answer: the stroke is cleared and the demo plays again (after two
    misses the start dot and guide come back). Success uses the usual feedback, sound and combo. Respects reduced
    motion. New text in Dari and Pashto.
  - Tests for the stroke data, the checker (accepts a wobbly correct trace, rejects backwards strokes, other letters
    and scribbles), the tracing step on screen, and the course (levels go down for every letter, final unit without
    help, no look-alike letters together).
- Version 0.14.0 (Android versionCode 1400 follows package.json).

[0.14.0]: https://github.com/Laal-Community/barfi/compare/v0.13.0...v0.14.0

## [0.13.0] - 2026-12-18

**به دری:**
- **دورهٔ تازه: آموزش الفبای انگلیسی برای کودکان.** ۲۶ حرف از A تا Z در پنج بخش (A تا E، F تا J، K تا O، P تا T،
  U تا Z) و یک آزمون آخر برای همهٔ الفبا؛ ۶ بخش و ۱۸ درس کوتاه. هر حرف بزرگ و کوچک، با صدایش و سه کلمهٔ تصویری
  (مثل apple، ant، alligator) و معنی دری و پشتو. تمرین‌ها: شناختن حرف، حرف و تصویر، حرف بزرگ و کوچک، صدای حرف،
  ترتیب الفبا و گوش دادن و انتخاب کردن. فقط کلمه و حرف، بدون دستور زبان و جمله. روی کارت بزن تا تلفظ را بشنوی.
- **پیام نصب در وب‌سایت** (فقط در مرورگر گوشی): برنامهٔ اندروید یا افزودن به صفحهٔ اصلی در آیفون.

### Added
- **New course: English alphabet for children** (آموزش الفبای انگلیسی برای کودکان / د ماشومانو لپاره د انګلیسي
  الفبا زده کړه), in Dari and Pashto. Five letter units (A–E, F–J, K–O, P–T, U–Z), each with three short lessons, a
  review (match each letter to its picture, put the letters in alphabet order) and an exam, then a final unit over
  the whole alphabet: 6 units, 18 lessons.
  - Every letter big and small, its common sound written in Dari or Pashto, and three picture words with emoji and
    their Dari and Pashto meaning (apple, ant, alligator; ball, bear, banana; … fox, box, xylophone; zebra, zoo, zero).
  - Exercises the app already has: recognise the letter, letter to picture word, big and small letters, letter to
    sound, the next or previous letter, listen and pick (the letter or the picture is read aloud; tap the card to
    listen again), true or false, and typing one first letter. Words and letters only, no grammar or sentences.
  - Within a unit the lessons move from seeing a letter to its pictures, big and small letters, sounds, listening and
    the order of the alphabet. The course is marked Pre-A1, so the difficulty curve keeps every unit at word level.
  - Its own course icon (three toy blocks) and an onboarding question about how many letters the learner knows.
  - Content built by `scripts/build_abc.py`; `src/content/abc.test.ts` checks every letter has its big and small form
    and three picture words, that nothing is longer than three words, and that the final unit covers all 26 letters.
- **Install popup on the website** (phone browsers only, a few seconds after the home screen opens, never during a
  lesson): Android browsers are offered the Android app from MyAppKhana, with a direct APK download from the latest
  GitHub release as a second option; iPhones and iPads get illustrated Add to Home Screen steps, adjusted for Safari,
  other iOS browsers (Share icon elsewhere; Safari only before iOS 16.4) and in-app browsers such as Instagram and
  Facebook (open in Safari first). Not shown on computers, inside the Android app or the TWA, or when Barfi already
  runs as the installed web app. "Not now" hides it for 14 days. In Dari, Pashto and English.

[0.13.0]: https://github.com/Laal-Community/barfi/compare/v0.12.0...v0.13.0

## [0.12.0] - 2026-12-18

### Added
- **Difficulty that rises gently through each course.** Units move from words to phrases, short sentences, harder
  sentences and short texts. In English the step follows the level: A1 and the first A2 section stay exactly as
  before; short sentences start in later A2 and B1, short texts at B2, and the hardest exercises (typing a whole
  sentence, putting a text in order) only at C1. The Python, algorithms and data-science courses rise the same way
  by where a unit sits in the course.
  - Sentence and text material for harder units lives in a new `more.json` per unit (English A2–C1, plus the
    Python, algorithms and data-science units), one file for both Dari and Pashto.
  - New exercises: choose the correct sentence, fill the missing word in a sentence, choose the meaning of an
    English sentence, build a sentence from word tiles that include wrong words (B2+), read a short text and answer
    questions about it (B2+), type a whole English sentence from its Dari or Pashto meaning (C1) and put a text's
    sentences in order (C1).
  - A typed whole sentence ignores case and punctuation and accepts a small slip.
  - Unit exams in harder units are mostly sentence and text questions (about 80% at C1); section finals and jump
    exams keep the share their level asks for. Beginner exams are unchanged.
  - Generated questions have stable ids, so mistakes on them come back in reviews, and the saved offline copy
    includes the new material.

### Changed
- **Tap the card to listen.** Exercises that play English (listening, questions with sound, speaking, flashcards,
  building a sentence, and the new-words and example cards) no longer have a separate speaker button: tapping
  anywhere on the card, or Enter / Space when it has focus, plays the sound again. It is announced as a button in
  Dari or Pashto with the English label. Sound still plays by itself where it did before.

[0.12.0]: https://github.com/Laal-Community/barfi/compare/v0.11.3...v0.12.0
- **A new lesson-end celebration.** Finishing a lesson now plays a short full-screen sequence instead of one summary
  screen, in light and dark mode:
  - **Results:** Barfi cheers, "You earned N XP", and three stat tiles land one after another (total XP in gold,
    accuracy in green, time in blue), with a share button and "Claim XP". Goal reached, shield used, new badges and
    bonus energy show as small chips under the tiles.
  - **Level progress:** an XP coin flies from Barfi into the level counter on a glowing trail; the counter ticks up
    (for example 13.7 → 13.8) while the bar fills to its glowing head, and a level-up shows "Level N!". A line says
    how you are doing in the course with your average accuracy over recent lessons (kept on this device).
  - **Daily streak (first lesson of the day):** the grey flame squashes, then lights up in orange, pink and purple
    with rising embers; the day count rolls up, "day streak" fades in, and today's circle in the week row (Saturday to
    Friday) is stamped with a check. The button greets the learner by first name. 7, 30, 100 and 365 days get extra
    bursts, the milestone line and its gems.
  - Each beat takes about 0.3–0.8 s; tapping skips the beat that is playing, and with reduced motion everything
    simply fades in. Sounds and vibration follow the beats (light for tiles, medium when the bar fills, strong when
    the flame lights, strongest at milestones). Failed runs keep the "try again" screen.
- **Winter on the home path (1 December – end of February).** Gentle falling snow (a few dots and small flakes,
  paused when the app is in the background, still with reduced motion) and soft snowy caps on the unit and section
  banners, the cards on the path and the top of the tab bar. Can be turned off in Settings → "Winter decorations".
- Texts for both in Dari, Pashto and English.

## [0.11.3] - 2026-12-18

### Fixed
- **Android: the app no longer hangs on its loading screen.** Since 0.11.2 the app could stay on the loading screen
  forever, also on the very first start. Reading the saved session waited on a promise that was resolved with the
  Capacitor Preferences plugin itself; the plugin answers `then`, and `Preferences.then()` never settles on Android.
  - The session storage now hands Supabase a plain wrapper around the plugin, so no promise resolves with it.
  - Each call to the app's storage falls back to the WebView's localStorage after 1.5 seconds.
  - The app opens after at most 5 seconds even if the saved session was not read by then; a session found later
    still signs in.
- **Recent achievements on a learner's page have space between them.** The cards under "Recent achievements" (opened
  from the Feed tab) touched each other; they now use the same gap as the Feed list.

[0.11.3]: https://github.com/Laal-Community/barfi/compare/v0.11.2...v0.11.3

## [0.11.2] - 2026-12-17

### Fixed
- **Android: Google sign-in goes back to the app.** On some phones (Xiaomi / MIUI especially) the sign-in finished on
  the Barfi website in a browser, and the app stayed signed out and asked again after every restart.
  - The sign-in page is now a verified Android App Link (`/auth/app/` with `/.well-known/assetlinks.json`), so the
    phone opens the app directly.
  - The website's service worker no longer answers `/auth/app?code=…` with the website itself (its exclusion did
    not match addresses with a query), and `/.well-known` is never answered with the app shell.
  - A sign-in result that still lands on the website is sent on to the bridge page (through `/auth/app/`, which
    older service workers leave alone, so it cannot loop).
  - The bridge page's Open Barfi button works where browsers block opening an app by themselves, falls back to the
    page (offering the app) when the app is missing, and has a plain app link for browsers without `intent://`.
  - The app opens Google sign-in in a Custom Tab of a browser that supports them (Chrome on most phones), not in a
    full default browser without Custom Tabs.
  - The app keeps its session in its own storage as well as the WebView's, so it is not lost when web data is cleared.

[0.11.2]: https://github.com/Laal-Community/barfi/compare/v0.11.0...v0.11.2

## [0.11.0] - 2026-12-17

### Added
- **Profile sharing**: share your profile from the phone's own share sheet (Android app or supported browsers), or
  Barfi's own sheet with copy link and messenger buttons; profile links (`?u=`) and a share card image.
- **Flashcards graded Again / Hard / Good / Easy** with adaptive spaced repetition and a new design.
- League pull-to-refresh.
- Special course badges and a shinier Super badge.
- The Android APK is now attached to every GitHub release (`android-release.yml`).

### Changed
- Profile: followers, following and courses side by side in one row on every phone, then Find friends (¾) beside
  Share (¼).
- New Persian launch screen with the Laal logo, and more room above the Barfi wordmark so its top is not clipped.
- Lesson new words in a two-column grid; "I can't listen now" asks the phrase another way each time.
- Erasing progress asks in an app dialog with a few seconds to undo.
- English voice picker is saved on the device.

### Fixed
- Level-unlocked accent themes now actually apply.
- Desktop sideways scroll from the rail stats; centred sheet close button; equal appearance tiles; custom scrollbars.
- The Learn path card opens upward at a unit's last node so it never hides under the next unit.
- Header install icon hides once Barfi is installed; league zone line sits on its own row.

[0.11.0]: https://github.com/Laal-Community/barfi/compare/v0.10.0...v0.11.0

## [0.10.0] - 2026-12-17

### Added
- **Home-screen widget** (Android): your streak, big with its flame, and your best combo with its tier word. The flame
  lights up once today's lesson is done, the streak drops to 0 by itself after missed days that no shield covers,
  and tapping the widget opens Barfi. Follows light and dark mode, in Dari, Pashto and English.
- **Streak reminders** (Android): when your streak is at risk, Barfi sends a playful reminder at 19:00 and a last call
  at 21:30 (local time); finishing a lesson moves them to tomorrow. A gentle "come back" note follows 1 day and
  3 days after a missed day. Barfi asks for notification permission after your first lesson, and you can turn
  reminders on or off in Profile → Settings.
- **Friend streaks**: invite a friend you follow to a shared streak; once they accept, it grows by one for every day
  you both finish a lesson (each in your own local day) and breaks when a day passes without both. The friends
  screen shows each friend streak with the friend, the count and who has done today's lesson; Profile mentions
  them; and the evening reminders add "<friend> is waiting for you". Up to 5 per learner. Server side:
  `supabase/migrations/0006_friend_streaks.sql` (only the two friends can read their streak).
- **Update prompt** (Android): when a newer Barfi is out, the app offers to open its MyAppKhana page ("Update" or
  "Later"); a version below the minimum supported one must update. Checked on start and resume, at most every
  6 hours, silently skipped offline (`supabase/migrations/0007_app_release.sql`).
- **Admin page** for Barfi admins: total accounts, new accounts and sign-ins in the last 24 hours and 7 days, the
  most recent sign-ups, and adding or removing admins (the last admin can never be removed). Only admins see it;
  every action is checked on the server (`supabase/migrations/0005_admin.sql`).

### Changed
- Energy refills more slowly: from empty to full now takes 6 hours (+1 every 12 minutes) instead of 2 hours.
- Starting a lesson, review or unit test now costs 1 energy, on top of the energy its answers cost. Practice stays free.
- Accent themes now unlock by level instead of being bought with gems: Kabul Sunset at level 3, Pamir Night at
  level 6 and Babur Garden at level 10. Locked themes show the level they open at, and a level-up that opens one
  says so. Themes you already bought stay yours.

### Removed
- The three accent themes are no longer sold in the gem shop.

[0.10.0]: https://github.com/Laal-Community/barfi/compare/v0.9.2...v0.10.0

## [0.9.2] - 2026-12-17

### Fixed
- Privacy Policy and Terms of Service links now open in the Android app. Tapping them did nothing; they now open
  https://barfiaf.vercel.app/privacy and /terms in the in-app browser.
- Locked-lesson popup no longer floats over the top bar while scrolling. The lesson and unit-test popups on the
  Learn path now close when the path scrolls and always stay below the top bar and bottom navigation.

[0.9.2]: https://github.com/Laal-Community/barfi/compare/v0.9.1...v0.9.2

## [0.9.1] - 2026-12-17

### Fixed
- Google sign-in now returns to the app on Android. The browser tab used to stop at "This site can't be reached";
  sign-in now comes back through https://barfiaf.vercel.app/auth/app, which opens the app and closes the tab.

[0.9.1]: https://github.com/Laal-Community/barfi/compare/v0.9.0...v0.9.1

## [0.9.0] - 2026-12-16

### Added
- **Android app** (Android 8.0 and newer, phones and tablets): a native shell around Barfi with the hardware back
  button, haptics, native text-to-speech, a themed status bar and rotation support. It works on devices without
  Google services. See [docs/ANDROID.md](docs/ANDROID.md).
- **Offline lessons**: courses are downloaded ahead of time so lessons keep working without a connection.
- **Offline streak sync**: lessons finished offline are queued and merged into cloud save when the connection
  returns, without losing streak days.
- **Daily streak screen**: a celebration moment after the first lesson of the day.
- **Splash screen** with the Laal Community badge and "made with ❤️ by Laal Community", on the web and in the app.
- Google sign-in in the Android app through a browser tab that returns to the app.
- The app version is shown at the bottom of the Profile screen.

### Changed
- The premium plan is now called **سوپر** (Barfi Super) everywhere in the app.
- Refreshed the names of the characters in lessons.
- Older browsers and WebViews get plain CSS colour fallbacks; the Android build also ships transpiled legacy chunks.

[0.9.0]: https://github.com/Laal-Community/barfi/compare/v0.8.1...v0.9.0

## [0.8.1] - 2026-12-16

### Fixed
- Lessons: the top bar (close button, progress, combo and energy) now stays pinned while a long lesson scrolls,
  instead of scrolling out of view.

[0.8.1]: https://github.com/Laal-Community/barfi/compare/v0.8.0...v0.8.1

## [0.8.0] - 2026-12-16

> **Database migration required** for the new social features: run
> `supabase/migrations/0004_social.sql` in the Supabase SQL editor (after `0001`–`0003`). Without it the app keeps
> working and the Feed shows a friendly "not ready yet" message. Builds without Supabase are unaffected.

### Added
- **Feed** tab: achievements of the people you follow, and your own, so friends can congratulate you.
- **Community highlights**: the week's most notable achievements across all learners (big streaks, course and
  section completions, league top-3 finishes and promotions, level and XP milestones), ranked by significance,
  recency and congratulations, at most two per learner.
- **Follow system**: follow and unfollow learners, followers/following counts, friends (mutual follows), search by
  name or optional `@username`, suggestions (people who follow you, friends of friends, your league, top learners),
  and public learner profiles with a Follow button.
- **Congratulate** reactions: 🎉 🔥 💪 👏 ❤️, one per learner per post (change it or take it back), a list of who
  reacted, and a badge on the Feed tab for new congratulations.
- Feed posts generated automatically and deduplicated from existing gamification moments: streak milestones,
  every fifth level, total-XP records, section and course completion, achievements, league top-3 and promotion.
- `supabase/migrations/0004_social.sql`: `follows`, `feed_events`, `feed_reactions`, new public profile fields
  (`username`, `streak`, `created_at`), row level security, indexes, the `feed_events_public` view and RPCs for the
  following feed, highlights, reactions, profiles, follower lists, search and suggestions.
- Unit tests for post generation and dedupe, highlight ranking and reaction toggling (`src/lib/feed.test.ts`).

### Changed
- Profile: followers/following counts and a Find friends button (signed-in learners with cloud save).
- Leaderboard: names open the learner's public profile.
- Navigation: a sixth tab (Feed); bottom-bar tabs share the width evenly on phones.
- The public profile now also saves the current streak.

[0.8.0]: https://github.com/Laal-Community/barfi/compare/v0.7.0...v0.8.0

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

## [0.5.0] - 2026-12-16

### Added
- English C1: two new sections, 18 lessons (#22).
- Programming: web development section (HTML, CSS, JavaScript), 12 lessons (#21), and Python in practice, 9 lessons (#17).
- Data science course in Persian and Pashto (#15), one more chapter per section, DS daily quest and onboarding question (#20).
- English A2, B1 and B2: 39 new lessons in 13 chapters (#16).
- Sections by level with locked sections, section final exams and Jump here (#13).
- HesabPay Buy section (#14); illustrated game-style icons (#18).

### Changed
- Energy replaces hearts: 30 max, full in 2 hours (#14).
- Path characters with a soft bottom fade (#19); course icons with a details sheet, badges and settings pages, floating bottom bar, streak widget.
- Rebrand to Laal Community; license renamed to LCRUL (terms unchanged).
- DSA merged into programming; English course gained CEFR A1.

## [0.4.0] - 2026-12-15

Earlier history is not available in this repository's (shallow) git log; these are the changes visible before the tag.

### Added
- Gamification (combos, levels, quests, gems and shop, achievements, leagues) and Supabase cloud save.
- Combo celebration every 5, synthesized sounds, living characters (#9); combos give an extra heart (#8).
- Pashto README translation (#6) and a Dari/Pashto language correction issue template (#5).

### Changed
- Sign-in required before using Barfi when cloud save is configured (#7).

### Fixed
- Unclear match-the-pairs and irrelevant answer options; every exercise is tested to be answerable (#10).

[0.5.0]: https://github.com/Laal-Community/barfi/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/Laal-Community/barfi/releases/tag/v0.4.0
