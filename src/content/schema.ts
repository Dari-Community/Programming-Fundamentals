import { z } from "zod";

// The shape of every content file. Contributors edit JSON under /content; these schemas keep it honest.
export const LANGS = ["fa", "ps"] as const;
export type Lang = (typeof LANGS)[number];

const text = z.string().trim().min(1);
const both = z.object({ fa: text, ps: text });

const feedback = { prompt: text, intro: text.optional(), success: text.optional(), retry: text.optional(), speak: text.optional() };
export const McqSchema = z.object({ type: z.literal("mcq"), ...feedback, options: z.array(text).min(2).max(5), answer: z.number().int().min(0) })
  .refine((q) => q.answer < q.options.length, { message: "answer must point at one of the options" });
export const TfSchema = z.object({ type: z.literal("tf"), ...feedback, answer: z.boolean() });
export const FillSchema = z.object({ type: z.literal("fill"), ...feedback, answer: z.array(text).min(1) });
export const QuestionSchema = z.union([McqSchema, TfSchema, FillSchema]);

export const DemoSchema = z.object({
  type: z.enum(["variable", "types", "calculator", "sequence"]),
  title: text, description: text, label: text.optional(), value: text.optional(),
});

export const SectionSchema = z.object({
  title: text, text: text, exampleTitle: text.optional(),
  steps: z.array(text).optional(),
  phrases: z.array(z.object({ text: text, meaning: text })).optional(),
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

export const COURSE_ID_LIST = ["code", "en", "ds"] as const;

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
export type Lesson = z.infer<typeof LessonSchema>;
export type UnitFile = z.infer<typeof UnitFileSchema>;
export type CourseMeta = z.infer<typeof CourseSchema>;
export type Characters = z.infer<typeof CharactersSchema>;
export type Guide = Characters["guides"][number];
export type Demo = z.infer<typeof DemoSchema>;
export type CourseId = CourseMeta["id"];
