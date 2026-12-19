// Where each 3D mood is used (the owner's mapping), and how each one plays. Pure, so screens can import it freely.
//
//   Moment                         Mood                 Plays
//   combo 5                        cheer                once (moodForCombo in levels.ts)
//   combo 10 and 15                dance                loop
//   combo 20+                      celebrate            once
//   lesson complete                celebrate + confetti once
//   streak / milestone dialogs     cheer / celebrate    once
//   wrong answer                   sad (short, gentle)  once, never blocks
//   lesson start / home            wave                 once
//   hints                          think                loop
//   Barfi's Friends cards          idle (blinks)        loop; cheer on tap
import type { Mood } from "./moods";

export type Moment =
  | "lessonComplete" | "streak" | "milestone" | "wrong" | "lessonStart" | "home" | "hint" | "friendsIdle" | "friendsTap";

export const MOMENT_MOOD: Readonly<Record<Moment, Mood>> = {
  lessonComplete: "celebrate",
  streak: "cheer",
  milestone: "celebrate",
  wrong: "sad",
  lessonStart: "wave",
  home: "wave",
  hint: "think",
  friendsIdle: "idle",
  friendsTap: "cheer",
};

/** Moods whose clips loop (idle, dance, think); every other reaction plays once and holds its last frame. */
const LOOPING = new Set(["idle", "dance", "think"]);
export const loops = (mood: string) => LOOPING.has(mood);

/** About how long each reaction lasts (s), as made in art3d/pipeline/blender/clips.py. */
export const MOOD_SECONDS: Readonly<Record<string, readonly [number, number]>> = {
  cheer: [2.9, 3.0], wave: [2.8, 3.0], sad: [2.8, 3.0], celebrate: [4.2, 4.2],
  surprised: [2.8, 2.9], clap: [3.0, 3.2], encourage: [3.0, 3.1],
};
