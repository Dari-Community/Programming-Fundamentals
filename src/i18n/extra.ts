// Strings added in v0.10.0 (admin page, streak reminders, home-screen widget, level-unlocked themes), in Dari,
// Pashto and English. The app's screens follow the learner's language (Dari or Pashto); English is kept with them
// so the texts are ready for an English interface and as a fallback.
import { useStore } from "../store";

export type ExtraLang = "fa" | "ps" | "en";

const EXTRA = {
  fa: {
    // Accent themes unlocked by level.
    themeUnlocksAt: (n: string) => `در سطح ${n} باز می‌شود`,
    themeUnlockedToast: (name: string) => `رنگ‌بندی تازه باز شد: ${name}!`,
    themeByLevelHint: "رنگ‌بندی‌ها با بالا رفتن سطحت باز می‌شوند.",
    // Streak reminders (local notifications).
    remindersTitle: "یادآوری روزهای پیاپی",
    remindersNativeHint: "اگر روزهای پیاپی‌ات در خطر باشد، برفی ساعت ۷ شب و ۹:۳۰ شب یادت می‌اندازد. اگر چند روز نیامدی هم یک سلام کوچک می‌فرستد.",
    remindersAskTitle: "برفی یادت بیندازد؟",
    remindersAskBody: "تا روزهای پیاپی‌ات نشکند، شب‌ها اگر درس نخوانده باشی یک یادآوری کوچک می‌فرستم.",
    remindersAskYes: "آره، یادم بینداز",
    remindersAskNo: "حالا نه",
    remindersDeniedNative: "اجازهٔ اعلان داده نشد. از تنظیمات اندروید ← برنامه‌ها ← برفی ← اعلان‌ها می‌توانی روشنش کنی.",
    notif: {
      evening: [
        ["🔥 آتش روزهای پیاپی‌ات منتظر است!", "سلام! برفی هستم. یک درس کوتاه کافی است تا {n} روز پیاپی‌ات زنده بماند."],
        ["🐾 برفی دلش برایت تنگ شده", "امروز هنوز با هم درس نخواندیم. پنج دقیقه وقت داری؟ {n} روز پیاپی در خطر است!"],
        ["⚡ وقت یک درس کوچک است", "پنجه‌هایم آماده‌اند! بیا {n} روز پیاپی را به {m} برسانیم."],
      ],
      lastCall: [
        ["⏰ آخرین فرصت امروز!", "{n} روز پیاپی تا نیمه‌شب می‌سوزد مگر این‌که یک درس بخوانی. برفی کنارت است!"],
        ["🔥 آتش کم‌جان شده…", "فقط یک درس تا نجات {n} روز پیاپی. زود باش، قهرمان!"],
      ],
      comeback1: [
        ["🐾 برفی منتظرت است", "دیروز همدیگر را ندیدیم. یک درس کوتاه امروز، و دوباره راه می‌افتیم!"],
      ],
      comeback3: [
        ["❄️ کوه‌های پامیر بی‌تو ساکت است", "سه روز شد! برفی درس تازه‌ای برایت نگه داشته. برگرد، از همان‌جا ادامه می‌دهیم."],
      ],
    },
    // Admin page.
    admin: {
      entry: "مدیریت", entrySub: "آمار ورود و مدیران",
      title: "صفحهٔ مدیریت",
      totalAccounts: "همهٔ حساب‌ها",
      new24h: "حساب تازه (۲۴ ساعت)", new7d: "حساب تازه (۷ روز)",
      active24h: "ورود (۲۴ ساعت)", active7d: "ورود (۷ روز)",
      recentSignups: "تازه‌ترین ثبت‌نام‌ها",
      admins: "مدیران", addAdmin: "افزودن مدیر", emailPlaceholder: "ایمیل",
      remove: "حذف", lastAdmin: "آخرین مدیر را نمی‌شود حذف کرد.",
      loading: "در حال بارگذاری…", failed: "بارگذاری نشد. دوباره تلاش کن.", retry: "دوباره",
      added: "مدیر افزوده شد.", removed: "مدیر حذف شد.", invalidEmail: "ایمیل درست نیست.",
      confirmRemove: (e: string) => `${e} از مدیران حذف شود؟`,
      updated: (t: string) => `به‌روز: ${t}`,
      you: "تو",
    },
    friends: {
      title: "روزهای پیاپی با دوستان",
      hint: "با یک دوست هر روز درس بخوانید: هر روزی که هر دو درس بخوانید، روزهای پیاپی مشترک‌تان یکی بالا می‌رود.",
      start: "شروع روزهای پیاپی با دوست", invited: "دعوت فرستاده شد", waiting: "منتظر پاسخ…",
      invitesYou: "تو را به روزهای پیاپی مشترک دعوت کرده", accept: "قبول", decline: "نه، ممنون", end: "پایان",
      confirmEnd: (n: string) => `روزهای پیاپی با ${n} تمام شود؟`,
      days: (n: string) => `${n} روز`, done: "امروز خواند", notYet: "هنوز نه", you: "تو",
      empty: "هنوز روزهای پیاپی با دوستی نداری. دوستی را پیدا کن و دعوتش کن!",
      profileLine: (n: string) => `${n} روزهای پیاپی با دوستان`,
      errors: { follow: "اول این دوست را دنبال کن.", exists: "با این دوست روزهای پیاپی داری یا دعوت فرستاده‌ای.", limit: "حداکثر ۵ روزهای پیاپی با دوستان می‌توانی داشته باشی.", friend_limit: "این دوست به حد ۵ روزهای پیاپی رسیده است.", error: "نشد. دوباره تلاش کن." },
      notif: [["🤝 {friend} منتظر توست!", "{n} روز پیاپی مشترک‌تان امشب در خطر است. یک درس کوتاه، و برفی هم خوشحال می‌شود!"]],
    },
    update: {
      title: "نسخهٔ تازهٔ برفی آمده! 🎉", body: (v: string) => `برفی ${v} با ویژگی‌های تازه آماده است. برای استفاده از آن‌ها به‌روزش کن.`,
      required: "این نسخه دیگر پشتیبانی نمی‌شود. برای ادامهٔ یادگیری لطفاً برفی را به‌روز کن.",
      update: "به‌روزرسانی", later: "بعداً",
    },
    widgetCombo: "کمبو",
  },
  ps: {
    themeUnlocksAt: (n: string) => `په ${n} کچه کې خلاصېږي`,
    themeUnlockedToast: (name: string) => `نوی رنګ خلاص شو: ${name}!`,
    themeByLevelHint: "رنګونه ستا د کچې په لوړېدو خلاصېږي.",
    remindersTitle: "د پرله‌پسې ورځو یادونه",
    remindersNativeHint: "که ستا پرله‌پسې ورځې په خطر کې وي، برفي دې د شپې په ۷ او ۹:۳۰ بجو را یادوي. که څو ورځې رانه شې، یو کوچنی سلام هم درلېږي.",
    remindersAskTitle: "برفي دې را یاد کړي؟",
    remindersAskBody: "چې پرله‌پسې ورځې دې ماتې نه شي، که دې د شپې درس نه وي ویلی یوه کوچنۍ یادونه درلېږم.",
    remindersAskYes: "هو، را یې یاد کړه",
    remindersAskNo: "اوس نه",
    remindersDeniedNative: "د خبرتیا اجازه ورنه کړل شوه. د اندروید تنظیمات ← اپونه ← برفي ← خبرتیاوې کې یې چالانولای شې.",
    notif: {
      evening: [
        ["🔥 د پرله‌پسې ورځو اور دې انتظار کوي!", "سلام! زه برفي یم. یو لنډ درس بس دی چې {n} پرله‌پسې ورځې دې ژوندۍ پاتې شي."],
        ["🐾 برفي دې یاد کړی", "نن مو لا یوځای درس نه دی ویلی. پنځه دقیقې لرې؟ {n} پرله‌پسې ورځې په خطر کې دي!"],
        ["⚡ د یوه کوچني درس وخت دی", "زما پنجې چمتو دي! راځه {n} پرله‌پسې ورځې {m} ته ورسوو."],
      ],
      lastCall: [
        ["⏰ د نن وروستی چانس!", "{n} پرله‌پسې ورځې تر نیمې شپې سوځي، مګر دا چې یو درس ووایې. برفي درسره دی!"],
        ["🔥 اور کمزوری شوی…", "یوازې یو درس د {n} پرله‌پسې ورځو تر ژغورلو. ژر شه، اتله!"],
      ],
      comeback1: [
        ["🐾 برفي دې انتظار کوي", "پرون مو یو بل ونه لید. نن یو لنډ درس، او بیا روان یو!"],
      ],
      comeback3: [
        ["❄️ د پامیر غرونه بې تا چوپ دي", "درې ورځې شوې! برفي درته نوی درس ساتلی. راشه، له همغه ځایه دوام ورکوو."],
      ],
    },
    admin: {
      entry: "مدیریت", entrySub: "د ننوتو شمېرې او مدیران",
      title: "د مدیریت پاڼه",
      totalAccounts: "ټول حسابونه",
      new24h: "نوي حسابونه (۲۴ ساعته)", new7d: "نوي حسابونه (۷ ورځې)",
      active24h: "ننوتل (۲۴ ساعته)", active7d: "ننوتل (۷ ورځې)",
      recentSignups: "وروستي نوم‌لیکنې",
      admins: "مدیران", addAdmin: "مدیر ورزیاتول", emailPlaceholder: "برېښنالیک",
      remove: "لرې کول", lastAdmin: "وروستی مدیر نه شي لرې کېدای.",
      loading: "پورته کېږي…", failed: "پورته نه شو. بیا هڅه وکړه.", retry: "بیا",
      added: "مدیر ورزیات شو.", removed: "مدیر لرې شو.", invalidEmail: "برېښنالیک سم نه دی.",
      confirmRemove: (e: string) => `${e} له مدیرانو لرې شي؟`,
      updated: (t: string) => `تازه: ${t}`,
      you: "ته",
    },
    friends: {
      title: "له ملګرو سره پرله‌پسې ورځې",
      hint: "له یوه ملګري سره هره ورځ درس ووایئ: په هره هغه ورځ چې دواړه درس ووایئ، ګډې پرله‌پسې ورځې مو یوه لوړېږي.",
      start: "له ملګري سره پرله‌پسې ورځې پیل کړه", invited: "بلنه ولېږل شوه", waiting: "د ځواب په تمه…",
      invitesYou: "ته یې ګډو پرله‌پسې ورځو ته رابللی یې", accept: "منل", decline: "نه، مننه", end: "پای",
      confirmEnd: (n: string) => `له ${n} سره پرله‌پسې ورځې پای ته ورسېږي؟`,
      days: (n: string) => `${n} ورځې`, done: "نن یې ویلی", notYet: "لا نه", you: "ته",
      empty: "لا له هېڅ ملګري سره پرله‌پسې ورځې نه لرې. یو ملګری ومومه او ویې بوله!",
      profileLine: (n: string) => `${n} له ملګرو سره پرله‌پسې ورځې`,
      errors: { follow: "لومړی دا ملګری تعقیب کړه.", exists: "له دې ملګري سره دې پرله‌پسې ورځې یا بلنه شته.", limit: "تر ټولو ډېر ۵ له ملګرو سره پرله‌پسې ورځې لرلای شې.", friend_limit: "دا ملګری ۵ پرله‌پسې ورځو ته رسېدلی.", error: "ونه شو. بیا هڅه وکړه." },
      notif: [["🤝 {friend} ستا انتظار کوي!", "ستاسو {n} ګډې پرله‌پسې ورځې نن شپه په خطر کې دي. یو لنډ درس، او برفي به هم خوښ شي!"]],
    },
    update: {
      title: "د برفي نوې نسخه راغلې! 🎉", body: (v: string) => `برفي ${v} له نویو ځانګړنو سره چمتو دی. د کارولو لپاره یې تازه کړه.`,
      required: "دا نسخه نوره نه ملاتړ کېږي. د زده کړې د دوام لپاره مهرباني وکړه برفي تازه کړه.",
      update: "تازه کول", later: "وروسته",
    },
    widgetCombo: "کمبو",
  },
  en: {
    themeUnlocksAt: (n: string) => `Unlocks at level ${n}`,
    themeUnlockedToast: (name: string) => `New theme unlocked: ${name}!`,
    themeByLevelHint: "Themes unlock as your level goes up.",
    remindersTitle: "Streak reminders",
    remindersNativeHint: "If your streak is at risk, Barfi reminds you at 7 pm and 9:30 pm. If you have been away for a few days, Barfi sends a little hello too.",
    remindersAskTitle: "Want Barfi to remind you?",
    remindersAskBody: "So your streak never breaks, I'll send a small reminder in the evening if you haven't had a lesson yet.",
    remindersAskYes: "Yes, remind me",
    remindersAskNo: "Not now",
    remindersDeniedNative: "Notifications are not allowed. Turn them on in Android Settings → Apps → Barfi → Notifications.",
    notif: {
      evening: [
        ["🔥 Your streak fire is waiting!", "Hi, it's Barfi! One short lesson keeps your {n}-day streak alive."],
        ["🐾 Barfi misses you", "We haven't learned together today. Got five minutes? Your {n}-day streak is on the line!"],
        ["⚡ Time for a tiny lesson", "My paws are ready! Let's turn {n} days into {m}."],
      ],
      lastCall: [
        ["⏰ Last call for today!", "Your {n}-day streak burns out at midnight unless you do a lesson. Barfi's right here!"],
        ["🔥 The fire is flickering…", "Just one lesson saves your {n}-day streak. Quick, champion!"],
      ],
      comeback1: [
        ["🐾 Barfi is waiting for you", "We missed each other yesterday. One short lesson today and we're off again!"],
      ],
      comeback3: [
        ["❄️ The Pamir mountains are quiet without you", "It's been three days! Barfi saved a fresh lesson for you. Come back and pick up where you left off."],
      ],
    },
    admin: {
      entry: "Admin", entrySub: "Sign-in stats and admins",
      title: "Admin",
      totalAccounts: "Total accounts",
      new24h: "New accounts (24h)", new7d: "New accounts (7 days)",
      active24h: "Signed in (24h)", active7d: "Signed in (7 days)",
      recentSignups: "Recent sign-ups",
      admins: "Admins", addAdmin: "Add admin", emailPlaceholder: "Email",
      remove: "Remove", lastAdmin: "The last admin can't be removed.",
      loading: "Loading…", failed: "Couldn't load. Try again.", retry: "Retry",
      added: "Admin added.", removed: "Admin removed.", invalidEmail: "That email doesn't look right.",
      confirmRemove: (e: string) => `Remove ${e} from admins?`,
      updated: (t: string) => `Updated ${t}`,
      you: "you",
    },
    friends: {
      title: "Friend streaks",
      hint: "Learn every day with a friend: each day you both do a lesson, your shared streak goes up by one.",
      start: "Start a friend streak", invited: "Invite sent", waiting: "Waiting for an answer…",
      invitesYou: "invited you to a friend streak", accept: "Accept", decline: "No thanks", end: "End",
      confirmEnd: (n: string) => `End your friend streak with ${n}?`,
      days: (n: string) => `${n} days`, done: "done today", notYet: "not yet", you: "you",
      empty: "No friend streaks yet. Find a friend and invite them!",
      profileLine: (n: string) => `${n} friend streaks`,
      errors: { follow: "Follow this friend first.", exists: "You already have a friend streak or invite with this friend.", limit: "You can have up to 5 friend streaks.", friend_limit: "This friend already has 5 friend streaks.", error: "That didn't work. Try again." },
      notif: [["🤝 {friend} is waiting for you!", "Your {n}-day friend streak is at risk tonight. One short lesson, and Barfi will be happy too!"]],
    },
    update: {
      title: "A new Barfi is here! 🎉", body: (v: string) => `Barfi ${v} is ready with new features. Update to start using them.`,
      required: "This version is no longer supported. Please update Barfi to keep learning.",
      update: "Update", later: "Later",
    },
    widgetCombo: "Combo",
  },
};

export type ExtraText = (typeof EXTRA)["en"];
export const EXTRA_TEXT: Record<ExtraLang, ExtraText> = EXTRA;
export const extraFor = (lang: string | null | undefined): ExtraText => EXTRA_TEXT[(lang as ExtraLang) in EXTRA_TEXT ? (lang as ExtraLang) : "fa"];
export function useX(): ExtraText { return extraFor(useStore((s) => s.language)); }
