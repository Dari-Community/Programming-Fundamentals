// Study buddies, nudges (تشویق), the invite prize and league cohorts, in Dari, Pashto and English (v0.12.0).
import { useStore } from "../store";

export type BuddyLang = "fa" | "ps" | "en";

const B = {
  fa: {
    title: "هم‌درس‌ها",
    hint: "دوستانت را دعوت کن تا با هم درس بخوانید و همدیگر را تشویق کنید.",
    myCode: "کد دعوت تو", copyLink: "کپی لینک", copied: "کپی شد", share: "اشتراک",
    shareText: (code: string) => `برفی را نصب کن و با من برنامه‌نویسی و انگلیسی یاد بگیر! از این لینک دانلود کن، کد دعوتم خودش وارد می‌شود: ${code}`,
    prizeToastMe: "جایزهٔ دعوت: +۲۰۰ الماس برای تو و دوستت! 💎",
    prizeToastFriend: (n: string) => `${n} اولین درسش را تمام کرد: +۲۰۰ الماس برای هر دوی شما! 💎`,
    yourFriend: "دوستت", joining: (n: string) => `در حال پیوستن به ${n}…`,
    prizeNext: "اولین درست را تمام کن تا هر دو ۲۰۰ الماس بگیرید.",
    enterCode: "کد دوستت را بنویس", enterPh: "مثلاً K7M2QX", add: "افزودن",
    badCode: "این کد درست نیست. ۶ حرف و عدد است، مثل K7M2QX.",
    empty: "هنوز هم‌درسی نداری. لینکت را برای یک دوست بفرست!",
    practiced: "امروز درس خواند ✓", nudge: "تشویق 👋", nudged: "تشویق شد",
    nudgeErrors: { already: "امروز این دوست را تشویق کرده‌ای. فردا دوباره!", limit: "امروز به اندازهٔ کافی تشویق کرده‌ای.", not_buddy: "فقط هم‌درس‌ها را می‌شود تشویق کرد.", error: "نشد. دوباره تلاش کن." },
    acceptTitle: "دعوت به هم‌درسی", acceptBody: (n: string) => `${n} تو را دعوت کرده تا هم‌درس باشید.`,
    accept: "قبول", later: "بعداً", accepted: (n: string) => `حالا تو و ${n} هم‌درس هستید!`,
    acceptErrors: { invalid: "این دعوت پیدا نشد.", self: "این کد دعوت خودت است.", error: "نشد. دوباره تلاش کن." },
    alreadyFriends: (n: string) => `تو و ${n} همین حالا هم‌درس هستید.`,
    prize: "تو و دوستت هر کدام ۲۰۰ الماس می‌گیرید!",
    prizeFine: "وقتی دوستت ثبت‌نام کند و اولین درسش را تمام کند.",
    popupTitle: "به سطح ۲ رسیدی! 🎉", popupBody: "یادگیری با دوست آسان‌تر است. دوستت را به برفی دعوت کن.",
    inviteCta: "دوستانت را دعوت کن", inviteTitle: "دوستت را به برفی دعوت کن", inviteBody: "لینکت را بفرست. وقتی دوستت اولین درسش را تمام کند، هر دو ۲۰۰ الماس می‌گیرید.",
    popupClose: "بعداً",
    nudgeIn: (n: string) => `${n} تشویقت کرد! 👋`, nudgeInMany: (n: string, k: string) => `${n} و ${k} نفر دیگر تشویقت کردند! 👋`,
    nudgeInBody: "امروز یک درس کوتاه بخوان تا با هم پیش بروید.", ok: "باشه، بزن بریم",
    cohort: (n: string) => `گروه ${n} نفرهٔ تو`, cohortSub: "این هفته با هم‌سطح‌هایت رقابت می‌کنی. ۳ نفر اول به لیگ بالاتر می‌روند.",
  },
  ps: {
    title: "د لوست ملګري",
    hint: "خپل ملګري راوبله چې یوځای لوست ووایئ او یو بل وهڅوئ.",
    myCode: "ستا د بلنې کوډ", copyLink: "لینک کاپي کړه", copied: "کاپي شو", share: "شریکول",
    // Pashto strings of the download invite and prize toasts: to be checked by a native speaker.
    shareText: (code: string) => `برفي ولګوه او له ما سره پروګرام‌جوړونه او انګلیسي زده کړه! له دې لینک یې ښکته کړه، زما د بلنې کوډ پخپله ورننوځي: ${code}`,
    prizeToastMe: "د بلنې جایزه: تاته او ستا ملګري ته +۲۰۰ الماس! 💎",
    prizeToastFriend: (n: string) => `${n} خپل لومړی لوست پای ته ورساوه: دواړو ته +۲۰۰ الماس! 💎`,
    yourFriend: "ستا ملګري", joining: (n: string) => `له ${n} سره د یوځای کېدو په حال کې…`,
    prizeNext: "خپل لومړی لوست پای ته ورسوه چې دواړه ۲۰۰ الماس واخلئ.",
    enterCode: "د ملګري کوډ دلته ولیکه", enterPh: "لکه K7M2QX", add: "زیاتول",
    badCode: "دا کوډ سم نه دی. ۶ توري او شمېرې دي، لکه K7M2QX.",
    empty: "لا د لوست ملګری نه لرې. خپل لینک یو ملګري ته ولېږه!",
    practiced: "نن یې لوست ووایه ✓", nudge: "هڅونه 👋", nudged: "وهڅول شو",
    nudgeErrors: { already: "نن دې دا ملګری هڅولی دی. سبا بیا!", limit: "نن دې بس اندازه هڅونه کړې ده.", not_buddy: "یوازې د لوست ملګري هڅول کېدای شي.", error: "ونه شو. بیا هڅه وکړه." },
    acceptTitle: "د لوست ملګرتیا ته بلنه", acceptBody: (n: string) => `${n} ته بلنه درکړې چې د لوست ملګري شئ.`,
    accept: "منل", later: "وروسته", accepted: (n: string) => `اوس ته او ${n} د لوست ملګري یاست!`,
    acceptErrors: { invalid: "دا بلنه ونه موندل شوه.", self: "دا ستا خپل د بلنې کوډ دی.", error: "ونه شو. بیا هڅه وکړه." },
    alreadyFriends: (n: string) => `ته او ${n} لا دمخه د لوست ملګري یاست.`,
    prize: "ته او ستا ملګری هر یو ۲۰۰ الماس اخلئ!",
    prizeFine: "کله چې ستا ملګری نوم ولیکي او لومړی لوست یې پای ته ورسوي.",
    popupTitle: "دویمې کچې ته ورسېدې! 🎉", popupBody: "له ملګري سره زده کړه اسانه ده. خپل ملګری برفي ته راوبله.",
    inviteCta: "خپل ملګري راوبله", inviteTitle: "خپل ملګری برفي ته راوبله", inviteBody: "خپل لینک ولېږه. کله چې ستا ملګری لومړی لوست پای ته ورسوي، دواړه ۲۰۰ الماس اخلئ.",
    popupClose: "وروسته",
    nudgeIn: (n: string) => `${n} وهڅولې! 👋`, nudgeInMany: (n: string, k: string) => `${n} او ${k} نورو وهڅولې! 👋`,
    nudgeInBody: "نن یو لنډ لوست ووایه چې یوځای مخته لاړ شئ.", ok: "سمه ده، ځو",
    cohort: (n: string) => `ستا ${n} کسیزه ډله`, cohortSub: "دا اونۍ له خپلو هم‌کچو سره سیالي کوې. لومړي ۳ کسان پورته لیګ ته ځي.",
  },
  en: {
    title: "Study buddies",
    hint: "Invite friends to learn together and cheer each other on.",
    myCode: "Your invite code", copyLink: "Copy link", copied: "Copied", share: "Share",
    shareText: (code: string) => `Install Barfi and learn coding and English with me! Download it from this link and my invite code is added for you: ${code}`,
    prizeToastMe: "Invite prize: +200 gems for you and your friend! 💎",
    prizeToastFriend: (n: string) => `${n} finished their first lesson: +200 gems for you both! 💎`,
    yourFriend: "Your friend", joining: (n: string) => `Joining ${n}…`,
    prizeNext: "Finish your first lesson and you both get 200 gems.",
    enterCode: "Enter a friend's code", enterPh: "e.g. K7M2QX", add: "Add",
    badCode: "That code isn't right. It has 6 letters and digits, like K7M2QX.",
    empty: "No study buddies yet. Send your link to a friend!",
    practiced: "practiced today ✓", nudge: "Nudge 👋", nudged: "Nudged",
    nudgeErrors: { already: "You already nudged this buddy today. Try again tomorrow!", limit: "That's enough nudges for today.", not_buddy: "You can only nudge your study buddies.", error: "That didn't work. Try again." },
    acceptTitle: "Study buddy invite", acceptBody: (n: string) => `${n} invited you to be study buddies.`,
    accept: "Accept", later: "Later", accepted: (n: string) => `You and ${n} are now study buddies!`,
    acceptErrors: { invalid: "This invite wasn't found.", self: "That's your own invite code.", error: "That didn't work. Try again." },
    alreadyFriends: (n: string) => `You and ${n} are already study buddies.`,
    prize: "You and your friend each get 200 gems!",
    prizeFine: "When your friend signs up and finishes their first lesson.",
    popupTitle: "You reached level 2! 🎉", popupBody: "Learning is easier with a friend. Invite a friend to Barfi.",
    inviteCta: "Invite friends", inviteTitle: "Invite a friend to Barfi", inviteBody: "Send your link. When your friend finishes their first lesson, you both get 200 gems.",
    popupClose: "Later",
    nudgeIn: (n: string) => `${n} nudged you! 👋`, nudgeInMany: (n: string, k: string) => `${n} and ${k} others nudged you! 👋`,
    nudgeInBody: "Do one short lesson today and keep going together.", ok: "Let's go",
    cohort: (n: string) => `Your group of ${n}`, cohortSub: "This week you compete with learners at your level. The top 3 move up a league.",
  },
};

export type BuddyText = (typeof B)["en"];
export const BUDDY_TEXT: Record<BuddyLang, BuddyText> = B;
export const buddyTextFor = (lang: string | null | undefined): BuddyText => BUDDY_TEXT[(lang as BuddyLang) in BUDDY_TEXT ? (lang as BuddyLang) : "fa"];
/**
 * What sharing an invite sends with the link: the download invite in the learner's language and the prize, then the
 * same in English for a friend who reads English better (left out when the learner's language already is English).
 */
export function inviteShareText(b: BuddyText, code: string): string {
  const en = BUDDY_TEXT.en;
  const own = `${b.shareText(code)}\n${b.prize}`;
  return b === en ? own : `${own}\n\n${en.shareText(code)}\n${en.prize}`;
}
export function useBT(): BuddyText { return buddyTextFor(useStore((s) => s.language)); }
