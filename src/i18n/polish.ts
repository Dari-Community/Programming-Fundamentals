// Strings added with the UI polish (combined community tab, missions pill, next-lesson button, try-it labels),
// in Dari, Pashto and English like i18n/extra.ts. Screens follow the learner's app language.
import { useStore } from "../store";
import type { ExtraLang } from "./extra";

const POLISH = {
  fa: {
    communityTab: "انجمن",
    communitySegments: "بخش‌های انجمن",
    missionsPill: (done: string, total: string) => `${done}/${total} ماموریت`,
    missionsOpen: (done: string, total: string) => `ماموریت‌های امروز: ${done} از ${total} انجام شد. باز کردن فهرست`,
    nextLesson: "درس بعدی",
    nextReview: "مرور",
    firstNumber: "عدد اول", secondNumber: "عدد دوم", operator: "عملگر",
    fruits: ["سیب", "موز", "انگور"],
  },
  ps: {
    communityTab: "ټولنه",
    communitySegments: "د ټولنې برخې",
    missionsPill: (done: string, total: string) => `${done}/${total} ماموریتونه`,
    missionsOpen: (done: string, total: string) => `د نن ماموریتونه: ${done} له ${total} بشپړ شول. لېست پرانیزه`,
    nextLesson: "بل درس",
    nextReview: "بیاکتنه",
    firstNumber: "لومړی عدد", secondNumber: "دویم عدد", operator: "عملګر",
    fruits: ["مڼه", "کېله", "انګور"],
  },
  en: {
    communityTab: "Community",
    communitySegments: "Community sections",
    missionsPill: (done: string, total: string) => `${done}/${total} missions`,
    missionsOpen: (done: string, total: string) => `Today's missions: ${done} of ${total} done. Open the list`,
    nextLesson: "Next lesson",
    nextReview: "Review",
    firstNumber: "First number", secondNumber: "Second number", operator: "Operator",
    fruits: ["Apple", "Banana", "Grapes"],
  },
};

export type PolishText = (typeof POLISH)["en"];
export const POLISH_TEXT: Record<ExtraLang, PolishText> = POLISH;
export const polishFor = (lang: string | null | undefined): PolishText => POLISH_TEXT[(lang as ExtraLang) in POLISH_TEXT ? (lang as ExtraLang) : "fa"];
export function useP(): PolishText { return polishFor(useStore((s) => s.language)); }
