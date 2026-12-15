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
| Word arrangement (translation) | English | the lesson's example `phrases`: Dari/Pashto meaning given, arrange the English words |
| Listening | English | a lesson `phrase` read by the device voice (speechSynthesis), type what you heard |
| Speaking | English | a lesson `phrase`, checked with SpeechRecognition where the browser has it; the step is left out otherwise and can always be skipped without losing a heart |
| Order steps | all | unit reviews' `order` lists (existing) |

Not added: predict-the-output, find-the-error, complete-the-code, arrange-code-blocks and coding
problems as separate exercise types. They need new, carefully checked programming content in both
Dari and Pashto; the lesson `steps` lists are not always ordered procedures, so deriving
"arrange the blocks" from them would teach wrong orders. Existing MCQs already ask several of these
questions.
