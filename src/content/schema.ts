import { z } from "zod";

// The shape of every content file. Contributors edit JSON under /content; these schemas keep it honest.
export const LANGS = ["fa", "ps"] as const;
export type Lang = (typeof LANGS)[number];

const text = z.string().trim().min(1);
const both = z.object({ fa: text, ps: text });

const feedback = {
  prompt: text, intro: text.optional(), success: text.optional(), retry: text.optional(), speak: text.optional(),
  /** The sentence the question is about, shown on its own line (its own text direction, so English stays LTR in a Dari or Pashto question). */
  quote: text.optional(),
  /** A short text to read before answering (reading comprehension). */
  passage: z.array(text).min(1).optional(),
  /** A typed whole-sentence answer: punctuation and case do not matter and a small slip is accepted. */
  sentence: z.boolean().optional(),
};
export const McqSchema = z.object({ type: z.literal("mcq"), ...feedback, options: z.array(text).min(2).max(5), answer: z.number().int().min(0) })
  .refine((q) => q.answer < q.options.length, { message: "answer must point at one of the options" });
export const TfSchema = z.object({ type: z.literal("tf"), ...feedback, answer: z.boolean() });
export const FillSchema = z.object({ type: z.literal("fill"), ...feedback, answer: z.array(text).min(1) });
/**
 * Letter tracing (children's alphabet): the child draws `letter` with a finger, stroke by stroke (lib/strokes).
 * Help goes down with `level`: 1 full help (grey letter, numbered start, arrows, dotted guide, a demo to replay),
 * 2 some help (faint outline and the start dot), 3 no help (an empty box with its handwriting lines).
 * `speak` is read aloud (the letter's name); `emoji` is the letter's picture word, shown as a hint.
 */
export const TraceSchema = z.object({
  type: z.literal("trace"), ...feedback,
  letter: z.string().regex(/^[A-Za-z]$/), level: z.union([z.literal(1), z.literal(2), z.literal(3)]), emoji: text.optional(),
});
export const QuestionSchema = z.union([McqSchema, TfSchema, FillSchema, TraceSchema]);

export const DemoSchema = z.object({
  type: z.enum(["variable", "types", "calculator", "sequence"]),
  title: text, description: text, label: text.optional(), value: text.optional(),
});

export const SectionSchema = z.object({
  title: text, text: text, exampleTitle: text.optional(),
  steps: z.array(text).optional(),
  phrases: z.array(z.object({ text: text, meaning: text })).optional(),
  /** Meet a letter (children's alphabet): the big and small letter, read aloud with one picture word. */
  letter: z.object({ upper: z.string().regex(/^[A-Z]$/), lower: z.string().regex(/^[a-z]$/), word: text, emoji: text }).optional(),
});

export const LessonSchema = z.object({
  title: text, duration: text, lead: text,
  concept: z.array(z.object({ emoji: text, term: text, meaning: text })),
  sections: z.array(SectionSchema),
  demo: DemoSchema.optional(),
  challenge: McqSchema.optional(),
  practice: z.array(QuestionSchema),
});

export const UnitFileSchema = z.object({
  review: z.object({
    title: text, intro: text,
    pairs: z.array(z.tuple([text, text])).min(2).max(6),
    orderTitle: text, order: z.array(text).min(2),
  }),
  exam: z.array(QuestionSchema).min(3),
});

// Sentence and paragraph material for a unit's harder exercises (content/courses/<course>/units/<unit>/more.json).
// One file serves both languages: a plain string is the same in every language (English text), {fa, ps} is translated.
const loc = z.union([text, both]);
export const UnitMoreSchema = z.object({
  /** Sentences with wrong versions. In English courses every wrong version changes exactly one word of the right one. */
  sentences: z.array(z.object({ text: loc, meaning: both.optional(), wrong: z.array(loc).min(2).max(3) })).optional(),
  /** A short text (one sentence per entry, in reading order) and questions about it. */
  reading: z.object({
    passage: z.array(loc).min(3).max(7),
    questions: z.array(z.object({ prompt: loc, options: z.array(loc).min(2).max(4), answer: z.number().int().min(0) })
      .refine((q) => q.answer < q.options.length, { message: "answer must point at one of the options" })).min(2).max(4),
  }).optional(),
});
export type UnitMore = z.infer<typeof UnitMoreSchema>;
type L<T> = T extends string | { fa: string; ps: string } ? string : T extends (infer U)[] ? L<U>[] : T extends object ? { [K in keyof T]: L<T[K]> } : T;
/** A unit's extra material with every text in one language. */
export type UnitMoreText = L<UnitMore>;

export const COURSE_ID_LIST = ["code", "en", "ds", "abc"] as const;

// A course's units are its chapters (each with lessons, a review and an exam). Optional groups show
// several chapters together as one big unit on the path, for example programming and DSA in one course.
// Sections are the big levels of a course (English by CEFR level, coding from basics to advanced). Each
// section after the first stays locked until the one before it is finished (or jumped over with its exam).
export const CourseSchema = z.object({
  id: z.enum(COURSE_ID_LIST),
  name: both,
  speech: z.string().optional(),
  sections: z.array(z.object({ id: text, level: both, title: both, description: both, units: z.array(text).min(1) })).min(1).optional(),
  groups: z.array(z.object({ id: text, title: both, description: both, units: z.array(text).min(1) })).min(1).optional(),
  units: z.array(z.object({ id: text, title: both, description: both, lessons: z.array(text).min(1) })).min(1),
}).refine((c) => !c.groups || JSON.stringify(c.groups.flatMap((g) => g.units)) === JSON.stringify(c.units.map((u) => u.id)), {
  message: "groups must list every unit once, in the same order as units",
}).refine((c) => !c.sections || JSON.stringify(c.sections.flatMap((s) => s.units)) === JSON.stringify(c.units.map((u) => u.id)), {
  message: "sections must list every unit once, in the same order as units",
}).refine((c) => !c.sections || !c.groups || c.groups.every((g) => new Set(g.units.map((u) => c.sections!.findIndex((s) => s.units.includes(u)))).size === 1), {
  message: "a group must sit inside one section",
});

export const CharactersSchema = z.object({
  mascot: z.object({ name: both, bio: both, images: z.object({ wave: text, celebrate: text, think: text }) }),
  guides: z.array(z.object({ id: text, image: text, name: both, home: both, bio: both, units: z.array(text) })).min(1),
});

export type Question = z.infer<typeof QuestionSchema>;
export type TraceQuestion = z.infer<typeof TraceSchema>;
export type Lesson = z.infer<typeof LessonSchema>;
export type UnitFile = z.infer<typeof UnitFileSchema>;
export type CourseMeta = z.infer<typeof CourseSchema>;
export type Characters = z.infer<typeof CharactersSchema>;
export type Guide = Characters["guides"][number];
export type Demo = z.infer<typeof DemoSchema>;
export type CourseId = CourseMeta["id"];
