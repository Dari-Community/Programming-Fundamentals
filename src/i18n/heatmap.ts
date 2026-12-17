// Text for the learning calendar's heatmap (components/StreakCalendar). Gregorian months, as used across the app,
// with the names used in Afghanistan; weeks start on Saturday.
import type { Lang } from "../content/schema";

export interface HeatText {
  months: readonly string[];
  /** Saturday first. */
  weekdays: readonly string[];
  weekdayNames: readonly string[];
  less: string; more: string; freeze: string; missed: string; today: string;
  prev: string; next: string; last12: string; close: string;
  minutes(n: string): string; underMinute: string; noTime: string; xp(n: string): string; lessons(n: string): string;
  freezeDay: string; missedDay: string; noLearning: string; futureDay: string;
  monthSummary(days: string, min: string): string;
  levelName: readonly string[];
}

const fa: HeatText = {
  months: ["جنوری", "فبروری", "مارچ", "اپریل", "می", "جون", "جولای", "اگست", "سپتمبر", "اکتوبر", "نومبر", "دسمبر"],
  weekdays: ["ش", "ی", "د", "س", "چ", "پ", "ج"],
  weekdayNames: ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"],
  less: "کم", more: "زیاد", freeze: "سپر", missed: "بدون درس", today: "امروز",
  prev: "ماه قبل", next: "ماه بعد", last12: "۱۲ هفتهٔ گذشته", close: "بستن",
  minutes: (n) => `${n} دقیقه یادگیری`, underMinute: "کمتر از ۱ دقیقه", noTime: "زمان ثبت نشده", xp: (n) => `${n} امتیاز`, lessons: (n) => `${n} درس`,
  freezeDay: "سپر روز پیاپی را نگه داشت", missedDay: "روز بدون درس", noLearning: "هنوز درس نخوانده‌ای", futureDay: "هنوز نیامده",
  monthSummary: (days, min) => `${days} روز · ${min} دقیقه`,
  levelName: ["", "کمتر از ۵ دقیقه", "۵ تا ۱۵ دقیقه", "۱۵ تا ۳۰ دقیقه", "۳۰ تا ۶۰ دقیقه", "بیش از ۶۰ دقیقه"],
};

const ps: HeatText = {
  months: ["جنوري", "فبروري", "مارچ", "اپرېل", "مۍ", "جون", "جولای", "اګست", "سپتمبر", "اکتوبر", "نومبر", "ډسمبر"],
  weekdays: ["ش", "ی", "د", "س", "چ", "پ", "ج"],
  weekdayNames: ["شنبه", "یکشنبه", "دوشنبه", "درېنۍ", "چهارشنبه", "پنجشنبه", "جمعه"],
  less: "لږ", more: "ډېر", freeze: "ډال", missed: "بې درسه", today: "نن",
  prev: "تېره میاشت", next: "راتلونکې میاشت", last12: "تېرې ۱۲ اونۍ", close: "بندول",
  minutes: (n) => `${n} دقیقې زده‌کړه`, underMinute: "له ۱ دقیقې لږ", noTime: "وخت نه دی ثبت", xp: (n) => `${n} نمرې`, lessons: (n) => `${n} درسونه`,
  freezeDay: "ډال پرله‌پسې ورځې وساتلې", missedDay: "بې درسه ورځ", noLearning: "لا دې درس نه دی ویلی", futureDay: "لا نه ده راغلې",
  monthSummary: (days, min) => `${days} ورځې · ${min} دقیقې`,
  levelName: ["", "له ۵ دقیقو لږ", "۵ تر ۱۵ دقیقو", "۱۵ تر ۳۰ دقیقو", "۳۰ تر ۶۰ دقیقو", "له ۶۰ دقیقو ډېر"],
};

export const HEAT: Record<Lang, HeatText> = { fa, ps };
