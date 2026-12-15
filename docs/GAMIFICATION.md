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
| Speaking | English | a lesson `phrase`, checked with SpeechRecognition where the browser has it; the step is left out otherwise and can always be skipped without losing a heart |
| Order steps | all | unit reviews' `order` lists (existing) |

Not added: predict-the-output, find-the-error, complete-the-code, arrange-code-blocks and coding
problems as separate exercise types. They need new, carefully checked programming content in both
Persian and Pashto; the lesson `steps` lists are not always ordered procedures, so deriving
"arrange the blocks" from them would teach wrong orders. Existing MCQs already ask several of these
questions.

## 4. What was improved and what was added

### Improved (existing features extended, not duplicated)
- **Hearts**: per-course config (`lib/config.ts` `HEARTS_BY_COURSE`), animated loss/regain, a combo of 5 in a row
  wins a heart back, heart refills bought in the shop continue a lesson from the out-of-hearts screen, the
  screen explains why hearts were lost and how to win them back. Practice-hub sessions never cost hearts.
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
- **Sound**: combo, milestone, combo break, XP tick, achievement, level up, streak, heart, claim; no audio before the
  first touch or key press.
- **Account**: Continue with Google next to email/password; weekly XP and the public profile are saved with the
  existing debounced cloud save.

### Added
- Combo system (`lib/combo.ts`, `components/Combo.tsx`), levels (`lib/levels.ts`) and a level-up screen.
- Canvas particles (`lib/fx.ts`), count-up numbers and animated bars (`components/motion.tsx`), haptics (`lib/haptics.ts`).
- Daily quests and weekly challenges (`lib/quests.ts`, `components/QuestList.tsx`, `screens/Quests.tsx`).
- Practice hub (`lib/practice.ts`, `screens/Practice.tsx`) with spaced repetition (`lib/srs.ts`).
- Gems and the shop (`lib/shop.ts`, `screens/Shop.tsx`): streak shield, heart refill, 3 accent themes, 4 avatar accessories, 2 frames.
- Leagues (`lib/league.ts`, `lib/leaderboard.ts`, `screens/Leaderboard.tsx`, `supabase/migrations/0002_gamification.sql`).
- Profile stats (`screens/Profile.tsx`, `components/StreakCalendar.tsx`): level, totals, highest combo, words, weekly chart, calendar, gallery.
- AI teacher (`api/teacher.ts`, `lib/teacher.ts`, `screens/Teacher.tsx`).
- Dark mode (system / light / dark) and five-tab navigation.

## 5. Numbers you can tune

| What | Where |
|---|---|
| Combo milestones, bonus XP, session cap, heart-back combo | `src/lib/combo.ts` |
| Perfect / unit / practice XP, practice sessions per day | `src/lib/rewards.ts` |
| Base XP, hearts per course | `src/lib/config.ts` |
| Level curve | `src/lib/levels.ts` |
| Quest pools and rewards | `src/lib/quests.ts` |
| Achievements and gem rewards | `src/lib/achievements.ts` |
| Shop items and prices | `src/lib/shop.ts` |
| Streak milestones and gems | `src/lib/streak.ts` |
| League zones, promotion minimum, XP clamps | `src/lib/league.ts` (and the trigger in `0002_gamification.sql`) |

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
