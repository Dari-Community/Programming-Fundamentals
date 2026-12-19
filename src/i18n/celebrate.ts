// Strings for the lesson-end sequence and the winter decorations, in Dari, Pashto and English. The screens follow
// the learner's language (Dari or Pashto); English is kept with them for an English interface and as a fallback.
import { useStore } from "../store";

export type CelebrateLang = "fa" | "ps" | "en";

const C = {
  fa: {
    titles: ["عالی!", "آفرین!", "فوق‌العاده!", "خیلی خوب!"],
    perfectTitle: "بی‌نقص!",
    earned: (n: string) => `${n} امتیاز گرفتی!`,
    noXp: "این بار امتیازی نبود، ولی تمرینت حساب است.",
    tileXp: "مجموع امتیاز", tileAccuracy: "دقت", tileTime: "زمان",
    claim: "دریافت امتیاز", continue: "ادامه", share: "اشتراک‌گذاری", shared: "متن کپی شد ✓",
    skipHint: "برای رد شدن ضربه بزن",
    level: "سطح", levelUp: (n: string) => `سطح ${n}!`,
    progressLine: (course: string, pct: string) => `در ${course} عالی پیش می‌روی؛ میانگین دقتت ${pct}٪ است!`,
    progressLineShort: (pct: string) => `عالی پیش می‌روی؛ میانگین دقتت ${pct}٪ است!`,
    streakLabel: "روز پیاپی",
    streakHelp: "هر روز یک درس بخوان تا روزهای پیاپی‌ات بیشتر شود.",
    streakMilestone: (n: string) => `${n} روز پیاپی! یک قلهٔ تازه.`,
    nice: (name: string) => (name ? `عالی، ${name}!` : "عالی!"),
    weekdays: ["ش", "ی", "د", "س", "چ", "پ", "ج"],
    shareXp: (xp: string, streak: string) => `امروز با برفی ${xp} امتیاز گرفتم و ${streak} روز پیاپی درس خواندم!`,
    shareStreak: (streak: string) => `${streak} روز پیاپی با برفی درس خواندم! تو هم بیا.`,
    winterTitle: "تزئینات زمستانی",
    winterHint: "برف آرام و کلاهک‌های برفی روی مسیر، در ماه‌های زمستان.",
  },
  ps: {
    titles: ["ډېر ښه!", "شاباس!", "زبردست!", "ښه کار!"],
    perfectTitle: "بې‌عیبه!",
    earned: (n: string) => `${n} نمرې دې وګټلې!`,
    noXp: "دا ځل نمرې نه وې، خو تمرین دې حسابېږي.",
    tileXp: "ټولې نمرې", tileAccuracy: "دقت", tileTime: "وخت",
    claim: "نمرې واخله", continue: "دوام", share: "شریکول", shared: "متن کاپي شو ✓",
    skipHint: "د تېرېدو لپاره ټک ووهه",
    level: "کچه", levelUp: (n: string) => `کچه ${n}!`,
    progressLine: (course: string, pct: string) => `په ${course} کې ښه مخ ته ځې؛ ستا منځنی دقت ${pct}٪ دی!`,
    progressLineShort: (pct: string) => `ښه مخ ته ځې؛ ستا منځنی دقت ${pct}٪ دی!`,
    streakLabel: "ورځې پرله‌پسې",
    streakHelp: "هره ورځ یو درس ووایه چې پرله‌پسې ورځې دې زیاتې شي.",
    streakMilestone: (n: string) => `${n} ورځې پرله‌پسې! یوه نوې څوکه.`,
    nice: (name: string) => (name ? `ډېر ښه، ${name}!` : "ډېر ښه!"),
    weekdays: ["ش", "ی", "د", "س", "چ", "پ", "ج"],
    shareXp: (xp: string, streak: string) => `نن مې له برفي سره ${xp} نمرې وګټلې او ${streak} ورځې پرله‌پسې مې زده کړه وکړه!`,
    shareStreak: (streak: string) => `${streak} ورځې پرله‌پسې مې له برفي سره زده کړه وکړه! ته هم راشه.`,
    winterTitle: "د ژمي ښکلا",
    winterHint: "په ژمي کې پر لاره نرمه واوره او د واورې خولۍ.",
  },
  en: {
    titles: ["Great!", "Well done!", "Amazing!", "Nice work!"],
    perfectTitle: "Flawless!",
    earned: (n: string) => `You earned ${n} XP!`,
    noXp: "No XP this time, but the practice still counts.",
    tileXp: "Total XP", tileAccuracy: "Accuracy", tileTime: "Time",
    claim: "Claim XP", continue: "Continue", share: "Share", shared: "Copied ✓",
    skipHint: "Tap to skip",
    level: "Level", levelUp: (n: string) => `Level ${n}!`,
    progressLine: (course: string, pct: string) => `You're doing great in ${course} with ${pct}% average accuracy!`,
    progressLineShort: (pct: string) => `You're doing great with ${pct}% average accuracy!`,
    streakLabel: "day streak",
    streakHelp: "Complete a lesson every day to build your streak.",
    streakMilestone: (n: string) => `${n}-day streak! A new peak.`,
    nice: (name: string) => (name ? `Nice, ${name}!` : "Nice!"),
    weekdays: ["Sa", "Su", "Mo", "Tu", "We", "Th", "Fr"],
    shareXp: (xp: string, streak: string) => `I earned ${xp} XP with Barfi today and I'm on a ${streak}-day streak!`,
    shareStreak: (streak: string) => `${streak} days in a row learning with Barfi! Join me.`,
    winterTitle: "Winter decorations",
    winterHint: "Gentle snow and snowy caps on your path during the winter months.",
  },
};

export type CelebrateText = (typeof C)["en"];
export const CELEBRATE_TEXT: Record<CelebrateLang, CelebrateText> = C;
export const celebrateFor = (lang: string | null | undefined): CelebrateText => CELEBRATE_TEXT[(lang as CelebrateLang) in C ? (lang as CelebrateLang) : "fa"];
export function useC(): CelebrateText { return celebrateFor(useStore((s) => s.language)); }
