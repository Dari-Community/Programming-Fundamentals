// Text for the weekly recap card and its share image (components/WeeklyRecap), in Dari, Pashto and English.
import type { RecapGoal } from "../lib/weeklyRecap";

export interface RecapText {
  dir: "rtl" | "ltr";
  title: string; subtitle(from: string, to: string): string;
  lessons: string; minutes: string; accuracy: string; days: string; noAccuracy: string;
  topTopic: string; noTopic: string; goalTitle: string; goal(g: RecapGoal, n: (v: number) => string): string;
  share: string; sharing: string; dismiss: string; shareText: string; brand: string;
}

const fa: RecapText = {
  dir: "rtl",
  title: "خلاصهٔ این هفته", subtitle: (a, b) => `${a} تا ${b}`,
  lessons: "درس تمام شد", minutes: "دقیقه یادگیری", accuracy: "درستی جواب‌ها", days: "روز فعال", noAccuracy: "—",
  topTopic: "بهترین موضوع", noTopic: "هفتهٔ بعد اولین موضوعت را تمام کن", goalTitle: "هدف هفتهٔ بعد",
  goal: (g, n) => g.kind === "moreMinutes" ? (g.level ? `هفتهٔ بعد ${n(g.minutes)} دقیقه بیشتر بخوان تا به سطح ${n(g.level)} برسی!` : `هفتهٔ بعد ${n(g.minutes)} دقیقه بیشتر بخوان!`)
    : g.kind === "keepPace" ? `با همین سرعت، هفتهٔ بعد به سطح ${n(g.level)} می‌رسی!`
    : g.kind === "days" ? `هفتهٔ بعد ${n(g.days)} روز درس بخوان!` : `هفتهٔ بعد روزانه ${n(g.minutesPerDay)} دقیقه شروع کن!`,
  share: "اشتراک", sharing: "…", dismiss: "بستن خلاصه", shareText: "خلاصهٔ هفتهٔ من در برفی", brand: "برفی",
};

const ps: RecapText = {
  dir: "rtl",
  title: "د دې اونۍ لنډیز", subtitle: (a, b) => `${a} تر ${b}`,
  lessons: "درسونه بشپړ شول", minutes: "دقیقې زده‌کړه", accuracy: "سم ځوابونه", days: "فعالې ورځې", noAccuracy: "—",
  topTopic: "غوره موضوع", noTopic: "راتلونکې اونۍ لومړۍ موضوع بشپړه کړه", goalTitle: "د راتلونکې اونۍ موخه",
  goal: (g, n) => g.kind === "moreMinutes" ? (g.level ? `راتلونکې اونۍ ${n(g.minutes)} دقیقې نورې ولوله چې ${n(g.level)} کچې ته ورسېږې!` : `راتلونکې اونۍ ${n(g.minutes)} دقیقې نورې ولوله!`)
    : g.kind === "keepPace" ? `په همدې چټکتیا به راتلونکې اونۍ ${n(g.level)} کچې ته ورسېږې!`
    : g.kind === "days" ? `راتلونکې اونۍ ${n(g.days)} ورځې درس ووایه!` : `راتلونکې اونۍ هره ورځ ${n(g.minutesPerDay)} دقیقې پیل کړه!`,
  share: "شریکول", sharing: "…", dismiss: "لنډیز بندول", shareText: "په برفي کې زما د اونۍ لنډیز", brand: "برفي",
};

const en: RecapText = {
  dir: "ltr",
  title: "Your week in review", subtitle: (a, b) => `${a} – ${b}`,
  lessons: "lessons done", minutes: "minutes learned", accuracy: "accuracy", days: "active days", noAccuracy: "—",
  topTopic: "Top topic", noTopic: "Finish your first topic next week", goalTitle: "Next week's goal",
  goal: (g, n) => g.kind === "moreMinutes" ? (g.level ? `Aim for ${n(g.minutes)} min more next week to reach Level ${n(g.level)}!` : `Aim for ${n(g.minutes)} min more next week!`)
    : g.kind === "keepPace" ? `Keep this pace to reach Level ${n(g.level)} next week!`
    : g.kind === "days" ? `Learn on ${n(g.days)} days next week!` : `Start with ${n(g.minutesPerDay)} minutes a day next week!`,
  share: "Share", sharing: "…", dismiss: "Dismiss recap", shareText: "My week on Barfi", brand: "Barfi",
};

export const RECAP: Record<string, RecapText> = { fa, ps, en };
export const recapText = (lang: string): RecapText => RECAP[lang] ?? fa;
