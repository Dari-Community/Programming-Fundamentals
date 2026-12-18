# Barfi gamification

This document records what Barfi already had before the gamification work (branch `gamification`,
built on `improvements-supabase` / PR #3), what was improved, and what was added. The rule of the
work: extend what exists, never build a second copy of it, keep every lesson's meaning, and show
nothing fake (no simulated users, no placeholder buttons, no invented AI replies).

## 1. Inventory before this work

| Area | What existed | Where | Verdict |
|---|---|---|---|
| Hearts | 5 hearts per session, a wrong answer costs one (not in exams), out-of-hearts screen restarts the lesson, small shake on loss | `lib/session.ts`, `Session.tsx` `HeartCount` | **Extend**: per-course config, animated loss/regain, explanation, regain by combo, heart refill from the shop |
| XP | Flat XP per item (`XP = { lesson 20, review 30, exam 50, replay 5 }`), total `xp`, `today.xp` | `store.ts`, `lib/session.ts` | **Extend**: rewards breakdown, perfect / combo / unit bonuses, replay and practice caps, per-session idempotency |
| Levels | none | | **Add** `lib/levels.ts` |
| Combo | none | | **Add** `lib/combo.ts`, `ComboMeter` |
| Streak | count + last day, best streak, one streak shield (freeze) that refills every 7 streak days, local-day boundaries via `toLocaleDateString("en-CA")` | `lib/streak.ts`, `Stats` | **Extend**: animated flame, history calendar, milestones 3/7/14/30/50/100/365 with rewards, up to 2 shields (shop), reminders |
| Daily goal | 4 goal sizes, goal ring, "goal reached" chime | `store.ts` `GOALS`, `GoalRing` | Keep; reused by quests and the streak calendar |
| Learning path | Units → lessons → review → exam, offset nodes, current node ring, start bubble, popover, auto-scroll to current | `Shell.tsx` `PathView`, `lib/path.ts` | **Extend**: connectors, special (review) / legendary (exam) node styles, unlock animation, unit progress |
| Exercise engine | Steps inside `Session.tsx`: intro, concept, section, try-it demo, question (MCQ / true-false / typed fill with typo tolerance), match pairs and order (unit reviews) | `Session.tsx`, `lib/grading.ts` | **Refactor** into `src/exercises/*` and **add** derived types (see §3) |
| Lesson completion | End screen with CSS confetti, XP / accuracy / time, goal and freeze notes | `Session.tsx` `EndScreen` | **Replace** with a tiered celebration (normal / perfect / unit) |
| Mistakes review | Wrong question ids (newest last, max 200), reviews ask them first | `lib/mistakes.ts` | Keep; the new spaced-repetition deck builds on the same question ids |
| Achievements | 6 static badges computed in the profile | `Shell.tsx` `Profile`, `ui.ts` `badges` | **Replace** with `lib/achievements.ts` (keeps the same 6 and adds more, unlocks are stored and rewarded) |
| Avatar | SVG avatar builder (skin, hair, headwear, eyes, mouth, glasses, shirt, background) | `components/Avatar*.tsx` | **Extend** with shop accessories and frames |
| Sound | WebAudio synth: click, select, correct, wrong, match, win, lose, goal; on/off setting | `lib/sound.ts` | **Extend** (combo, milestone, XP tick, achievement, level up, streak, heart, claim) and gate audio until the first user gesture |
| Haptics | none | | **Add** `lib/haptics.ts` |
| Guides / characters | Barfi (snow leopard) + 4 friends, a guide per unit, "Friends" tab | `content/characters.json`, `guides.ts` | Keep; the Friends page moves under Profile |
| Navigation | Learn / Friends / Profile; bottom nav on mobile, sidebar ≥900px, right rail ≥1180px | `Shell.tsx` | **Extend** to Learn / Practice / Leaderboard / AI Teacher / Profile |
| Account & sync | Supabase email+password (optional), debounced cloud save of `progress`, merge on sign-in, export / import | `lib/supabase.ts`, `lib/sync.ts`, `lib/progress.ts` | **Extend**: Google sign-in, new synced fields with merge rules, profiles + weekly XP |
| Themes | Light only, many hard-coded whites | `styles.css` | **Add** dark mode (system / light / dark) and shop accent themes |
| Animations | A few CSS keyframes (bob, hop, shake, confetti), global reduced-motion rule | `styles.css` | **Add** canvas particle module `lib/fx.ts`, count-up, animated bars |
| Leaderboard, quests, gems, shop, practice hub, AI teacher, profile stats | none | | **Add** |

## 2. Rules that keep rewards honest (anti-exploit)

- A finished session is recorded once: every run carries a session id and the store ignores a second
  finish with the same id (double tap on Continue, React re-render).
- Combo bonus XP is paid only on the **first** completion of a path item, and at most
  `MAX_COMBO_BONUS` per session; replays earn the flat replay XP once per item per day, practice sessions
  earn XP at most `PRACTICE_SESSIONS_PER_DAY` times a day.
- Perfect and unit-complete bonuses are first-completion only.
- Quests and achievements are claimed by id; a claimed id can never pay twice (also across cloud merges,
  where claimed lists are united).
- Gems are stored as `earned` and `spent` totals, so merging two devices cannot mint gems.
- Weekly XP sent to Supabase is the real local weekly XP, clamped to `MAX_XP_PER_SYNC` above the last
  value sent and to `MAX_WEEKLY_XP`; the database trigger clamps again server side.

## 3. Exercise types and where their content comes from

| Type | Courses | Source (no new invented content) |
|---|---|---|
| Multiple choice, true/false, typed answer | all | existing `practice` / `challenge` / `exam` questions |
| Match pairs | all | unit reviews (existing) and each lesson's `concept` list (term ↔ meaning) |
| Word arrangement (translation) | English | the lesson's example `phrases`: Persian/Pashto meaning given, arrange the English words |
| Listening | English | a lesson `phrase` read by the device voice (speechSynthesis), type what you heard |
| Speaking | English | a lesson `phrase`, checked with SpeechRecognition where the browser has it; the step is left out otherwise and can always be skipped without spending energy |
| Order steps | all | unit reviews' `order` lists (existing) |
| Letter tracing | children's alphabet | `trace` questions in the lessons: the letter's stroke data (`lib/strokes.ts`), checked by `lib/trace.ts`; never costs energy |

Not added: predict-the-output, find-the-error, complete-the-code, arrange-code-blocks and coding
problems as separate exercise types. They need new, carefully checked programming content in both
Persian and Pashto; the lesson `steps` lists are not always ordered procedures, so deriving
"arrange the blocks" from them would teach wrong orders. Existing MCQs already ask several of these
questions.

## 4. What was improved and what was added

### Improved (existing features extended, not duplicated)
- **Hearts → Energy** (December 2026): hearts were replaced by energy; see §8.
- **XP**: `lib/rewards.ts` adds perfect, combo and unit bonuses to the existing flat XP; replay and practice caps;
  XP history per day (`history`) feeds weekly XP, the weekly chart and the streak calendar.
- **Streak**: animated flame, up to two shields (one refills every 7 days as before, one from the shop), shields
  cover one missed day each, days saved by a shield are recorded, milestones 3/7/14/30/50/100/365 celebrate and
  pay gems, optional daily reminder (Notifications API, while Barfi is open or installed; there is no push server).
- **Learning path**: connectors, special (review) and legendary (exam) nodes, unlock animation, unit progress,
  auto-scroll kept; works for English, programming and DSA.
- **Exercise engine**: `src/exercises/*` reusable components; MCQ also answers with number keys, true/false with 1/2.
- **Lesson completion**: tiered celebration replaces the old end screen.
- **Mistakes review**: kept; the same question ids now also feed the spaced-repetition deck (`srs`).
- **Achievements**: the 6 old badges are part of an 18-achievement system with stored unlocks and gem rewards;
  progress saved before this work unlocks what it already earned (gems only, silently).
- **Avatar builder**: accessory tab for owned shop accessories; profile frames.
- **Sound**: combo, milestone, combo break, XP tick, achievement, level up, streak, energy, claim; no audio before the
  first touch or key press.
- **Account**: Continue with Google next to email/password; weekly XP and the public profile are saved with the
  existing debounced cloud save.

### Added
- Combo system (`lib/combo.ts`, `components/Combo.tsx`), levels (`lib/levels.ts`) and a level-up screen.
- Canvas particles (`lib/fx.ts`), count-up numbers and animated bars (`components/motion.tsx`), haptics (`lib/haptics.ts`).
- Daily quests and weekly challenges (`lib/quests.ts`, `components/QuestList.tsx`, `screens/Quests.tsx`).
- Practice hub (`lib/practice.ts`, `screens/Practice.tsx`) with spaced repetition (`lib/srs.ts`).
- Gems and the shop (`lib/shop.ts`, `screens/Shop.tsx`): streak shield, energy refill (was heart refill), 4 avatar accessories, 2 frames.
- Accent themes unlock by level (v0.10.0, `lib/themes.ts`): Kabul Sunset at level 3, Pamir Night at 6, Babur Garden at 10. Themes bought with gems before v0.10.0 stay owned.
- Leagues (`lib/league.ts`, `lib/leaderboard.ts`, `screens/Leaderboard.tsx`, `supabase/migrations/0002_gamification.sql`).
- Profile stats (`screens/Profile.tsx`, `components/StreakCalendar.tsx`): level, totals, highest combo, words, weekly chart, calendar, gallery.
- AI teacher (`api/teacher.ts`, `lib/teacher.ts`, `screens/Teacher.tsx`).
- Dark mode (system / light / dark) and five-tab navigation.

## 5. Numbers you can tune

| What | Where |
|---|---|
| Combo milestones, bonus XP, session cap | `src/lib/combo.ts` |
| Energy: max, regeneration, costs, bonuses, combo energy cap | `src/lib/energy.ts` |
| Real-money products and prices (AFN) | `api/_lib/pay.ts` (and `fulfill_purchase` in `0003_payments.sql`), shown prices in `src/lib/pay.ts` |
| Perfect / unit / practice XP, practice sessions per day | `src/lib/rewards.ts` |
| Base XP | `src/lib/config.ts` |
| Level curve | `src/lib/levels.ts` |
| Quest pools and rewards | `src/lib/quests.ts` |
| Achievements and gem rewards | `src/lib/achievements.ts` |
| Shop items and prices | `src/lib/shop.ts` |
| Streak milestones and gems | `src/lib/streak.ts` |
| League zones, promotion minimum, XP clamps | `src/lib/league.ts` (and the trigger in `0002_gamification.sql`) |
| Feed: which milestones post, significance, highlight half-life, reactions | `src/lib/feed.ts` (and `feed_significance` in `0004_social.sql`) |

## 6. Leagues: how they work

Each signed-in learner has one `weekly_xp` row per week (`week_start` = local Monday). The XP sent is the real XP
earned this week on the device (from `history`), clamped to 1500 more than the last value sent and to 10000; the
database trigger clamps again (≤1500 per write, never decreasing, week within a few days of now, league of an
existing row cannot change). The first write of a week picks the league from how last week ended (top 20%
promoted with at least 50 XP, bottom 20% or zero XP demoted). Rankings show only learners in the same league
and week. Known limit: this is client-reported XP; acceptable for an open-source learning app, and clamped.

## 7. Not done, and why

- Separate programming exercise types (predict output, find the error, complete the code, arrange code blocks,
  identify the algorithm, coding problems): they need new reviewed content in Persian and Pashto (see §3).
- Push notifications when Barfi is closed: needs a push server and VAPID keys; the reminder works while Barfi is
  open or installed and running.
- Server-authoritative XP: leagues trust the client within clamps (see §6).

## 8. Energy (replaces hearts)

All rules are pure functions in `src/lib/energy.ts` (tests: `src/lib/energy.test.ts`).

| Rule | Value |
|---|---|
| Full energy | 30 (`MAX_ENERGY`) |
| Regeneration | +1 every 12 minutes below full (`REGEN_MS` = `FULL_REFILL_MS` / 30), so 0 → 30 takes exactly 6 hours (v0.10.0; was 2 hours). Worked out from timestamps (`energy: { value, at }`), so it refills while Barfi is closed or offline. Partial progress toward the next point is kept when energy is spent. A clock that jumps backwards or a future timestamp never creates energy. |
| Cost | Starting a lesson, review or exam costs 1 (`LESSON_START_COST`, paid once when it opens; v0.10.0). Each answered exercise costs 1; a wrong answer costs 2 in all. Match-the-pairs charges only mistakes (1 per wrong match), so a pairs step is not 5× the price of a question. Flashcards, intro/concept/try-it steps and skipped speaking steps are free. |
| Combo | Every 5 right in a row gives +1, even above full, up to 35 (`ENERGY_BONUS_CAP`). Nothing regenerates above 30. |
| Finishing | A passed lesson / review / exam gives +1; a perfect one +2 more (never above 30). Practice gives none. |
| Out of energy | The session pauses before the next exercise (nothing is lost). The screen shows a live countdown to the next point and to full, a stored energy refill if the learner has one, "refill for 40 gems" otherwise, and Barfi Super when checkout is configured. When a point comes back, "Continue" appears. A match/order step interrupted by 0 energy starts again. |
| Practice hub | Free: never spends energy. |
| Barfi Super | Unlimited energy while `plus_until` is in the future (shown as ∞). |

Migration: saves from before energy (store version < 3) and cloud copies with `heartRefills` keep their unused
refills as energy refills (`migrateHearts` in `store.ts`, `parseProgress` in `lib/progress.ts`) and start with
full energy. Merging two devices takes the energy of the copy changed most recently (energy goes up and down, so
"take the larger" would let two devices double it); a copy written by an older app version (no energy) never
overrides a real one.

## 9. Buying with money (HesabPay)

Two products, paid through HesabPay's hosted checkout (https://docs.hesab.com):

| Product | Price | What it gives |
|---|---|---|
| 100 gems (`gems100`) | 60 AFN | 100 gems, added on the server (`entitlements.paid_gems`) |
| Barfi Super (`plus30`) | 50 AFN | Unlimited energy for 30 days from payment (added on top of a running period). No automatic renewal: the learner buys again when they want. |

Barfi has no ads, so nothing is promised about ads.

Flow: the shop's "Buy" section (hidden unless `GET /api/pay/create` answers `{ configured: true }`) →
`POST /api/pay/create` with the learner's Supabase access token (checked with Supabase `auth/v1/user`) → a
`pending` row in `purchases` → HesabPay `create-session` with our own price and the purchase id as `user_id`
→ the browser goes to HesabPay → HesabPay calls `POST /api/pay/webhook` → the webhook verifies the signature with
HesabPay's `verify-signature` endpoint → `public.fulfill_purchase()` applies it once (per purchase and per
HesabPay transaction id; retries answer 200 "duplicate"; a lower amount is kept for review and grants nothing;
a failure event never downgrades a paid purchase). The browser return (`/?pay=success|failure`) is only a
hint: the app polls its own purchase row and reads `entitlements` (RLS: each learner reads only their own rows;
only the service role writes). Gems shown = earned in the app + bought (server) − spent.

Setup: run `supabase/migrations/0003_payments.sql`; set `HESABPAY_API_KEY`, `HESABPAY_ENV` (`sandbox` default /
`production`) and `SUPABASE_SERVICE_ROLE_KEY` in Vercel (optional `SUPABASE_URL`, `APP_URL`); register
`https://<domain>/api/pay/webhook` in the HesabPay portal for `payment_success` and `payment_failure`.

## 10. Feed, following and congratulations (v0.8.0)

A social layer on top of the existing gamification. Rules are pure functions in `src/lib/feed.ts`
(tests: `src/lib/feed.test.ts`); Supabase calls in `src/lib/social.ts`; device state (outbox, posted keys,
seen time) in `src/lib/socialStore.ts`; screens `src/screens/Feed.tsx` (new "Feed" tab) and `src/screens/People.tsx`.

| Moment that posts | Key (one post per learner per key) |
|---|---|
| Streak 7, 14, 30, 50, 100, 150, 200, 250, 300, 365, 500, 730, 1000 (biggest crossed only) | `streak-<n>-<day>` (a new streak can post again) |
| Every fifth level | `level-<n>` |
| Total XP 1000, 5000, 10000, 25000, 50000, 100000 | `xp-<n>` |
| Section finished (multi-section courses; the last section is the course post) | `section-<course>-<index>` |
| Course finished | `course-<course>` |
| Achievement unlocked (skipped when another post of the same moment says it, e.g. `streak7`) | `ach-<id>` |
| Last week's top 3 (table of 3+, XP > 0) / promotion, when a new week's league is picked | `league-top-<week>` / `league-up-<week>` |

Posts are generated in `finishRun` and `claimQuest` (never for silent retro unlocks), queued on the device and sent
after the cloud save (`sync.ts`); the database's unique `(user_id, dedupe_key)` makes a second send from any device a
no-op. Without cloud save the learner still sees their own recent achievements on the Feed tab.

Community highlights: posts of the last 7 days, ranked by `significance × 0.5^(age/48h) + 4·log2(1 + congratulations)`,
at most 2 per learner. The server recomputes significance itself (trigger), clamps timestamps (max 3 days old, never
in the future) and allows 50 posts per learner per day. Congratulations: 🎉 🔥 💪 👏 ❤️, one per learner per post
(can be changed or taken back), never on one's own post. The feed tab shows a count of new congratulations
(checked every 3 minutes while Barfi is open). "Friends" are mutual follows. Usernames (`a-z0-9_`, 3–20) are optional
and used by search. Known limit: like weekly XP, posts are client-reported (server-side limits only).
