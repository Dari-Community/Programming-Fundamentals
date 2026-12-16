// Barfi's Privacy Policy and Terms of Service, in English, Dari and Pashto.
// These texts are rendered to static HTML at build time (src/legal/plugin.ts) and served at /privacy and /terms,
// so they can be read without signing in and without JavaScript (Google's OAuth verification crawls them).
// Keep them true to the code: when what Barfi stores or who it shares data with changes, update these texts,
// bump EFFECTIVE_DATE, and note the change in CHANGELOG.md. The English version is the governing one.

export const EFFECTIVE_DATE = "2026-12-16";
export const CONTACT_EMAIL = "itsminanak@gmail.com";
export const SITE_URL = "https://barfiaf.vercel.app";
export const GOOGLE_USER_DATA_POLICY = "https://developers.google.com/terms/api-services-user-data-policy";
export const GOOGLE_PERMISSIONS = "https://myaccount.google.com/permissions";

export type LegalLang = "en" | "fa" | "ps";
export type LegalDocId = "privacy" | "terms";
export const LEGAL_LANGS: LegalLang[] = ["en", "fa", "ps"];

export interface LegalSection {
  heading: string;
  /** Paragraphs. Email addresses and https:// links in the text become links. */
  p?: string[];
  /** A bulleted list shown after the paragraphs. */
  list?: string[];
  /** Paragraphs shown after the list. */
  after?: string[];
}
export interface LegalVersion {
  lang: LegalLang;
  dir: "ltr" | "rtl";
  /** The language's own name, for the language links. */
  langName: string;
  title: string;
  /** "Effective date: …" line. */
  effective: string;
  intro: string[];
  sections: LegalSection[];
}
export type LegalDoc = Record<LegalLang, LegalVersion>;

/** Words the page frame needs (links between the pages and back to the app). */
export const LEGAL_CHROME: Record<LegalLang, { privacy: string; terms: string; backToApp: string; languages: string; governing: string; contact: string }> = {
  en: { privacy: "Privacy Policy", terms: "Terms of Service", backToApp: "Open Barfi", languages: "Read in", governing: "", contact: "Contact" },
  fa: { privacy: "پالیسی حریم خصوصی", terms: "شرایط استفاده", backToApp: "باز کردن برفی", languages: "خواندن به",
    governing: "این ترجمهٔ دری است. اگر میان این متن و نسخهٔ انگلیسی تفاوتی باشد، نسخهٔ انگلیسی معتبر است.", contact: "تماس" },
  ps: { privacy: "د محرمیت تګلاره", terms: "د کارونې شرطونه", backToApp: "برفي پرانیزئ", languages: "په دې ژبه یې ولولئ",
    governing: "دا پښتو ژباړه ده. که د دې متن او انګلیسي نسخې ترمنځ توپیر وي، انګلیسي نسخه معتبره ده.", contact: "اړیکه" },
};

// ---------------------------------------------------------------------------------------------------------------
// Privacy Policy
// ---------------------------------------------------------------------------------------------------------------

export const PRIVACY: LegalDoc = {
  en: {
    lang: "en", dir: "ltr", langName: "English", title: "Barfi Privacy Policy",
    effective: `Effective date: ${EFFECTIVE_DATE}`,
    intro: [
      `Barfi is a free learning app that teaches programming, English and data science in Dari (Persian) and Pashto, one short lesson at a time. It is made by the Laal Community and runs at ${SITE_URL}. This policy explains what information Barfi collects, why, who it is shared with, and the choices you have. "We" and "us" mean the Barfi team.`,
    ],
    sections: [
      {
        heading: "1. The short version",
        list: [
          "We collect only what Barfi needs to work: your account (email, and your basic Google profile if you sign in with Google), the learner profile you create, and your learning progress.",
          "We do not show ads, we do not use analytics or tracking cookies, and we never sell your information.",
          "Google user data is used only to sign you in, and is handled in line with the Google API Services User Data Policy, including its Limited Use requirements.",
          `You can ask us to delete your account and data at any time by writing to ${CONTACT_EMAIL}.`,
        ],
      },
      {
        heading: "2. Information we collect",
        p: ["Account information. To use Barfi you sign in, either with an email address and password or with Google."],
        list: [
          "Email sign-in: your email address and your password. The password is stored only as a secure hash by our authentication provider, Supabase; we never see it.",
          "Google sign-in: Google shares your name, email address, profile picture and Google account ID with Barfi through the standard basic scopes (openid, email and profile). See section 3.",
          "Learner profile: the display name you type, the avatar you build, the answers you give during setup (your level, why you are learning and your daily goal), and your chosen language and course.",
          "Learning progress: completed lessons, XP, levels, daily XP, streaks and streak freezes, mistakes saved for review, quests, achievements, gems and shop items, and app settings (such as sound, theme and reminders). This is stored on your device and saved to your account as one record so it follows you across devices.",
          "Leagues and public profile: your display name, avatar, level, total XP, weekly XP and league are shown to other signed-in learners on the leaderboard.",
          "Social features (being added in an upcoming version): an optional @username, your current streak and the date you joined on your public profile; the learners you follow; achievement posts created automatically from your progress (for example streak milestones, levels, completed sections and courses, achievements and league results); and the congratulation reactions you give. These are visible to other signed-in learners.",
          "Purchases (only where buying is available): when you buy gems or Barfi Super we record the product, the amount in afghanis, the payment status, the payment session and transaction IDs from our payment provider HesabPay, and the time. Your email address is sent to HesabPay with the checkout. We never receive or store your card, bank or wallet details.",
          "Technical information: like any website, our hosting and database providers (Vercel and Supabase) process your IP address, browser and device type, and request logs, so they can deliver the service and keep it secure.",
        ],
        after: [
          "What we do not collect: Barfi has no analytics, advertising or tracking tools. We do not record or store your voice. Speaking exercises use your browser's built-in speech recognition only when you start one and allow the microphone; some browsers (such as Chrome) send that audio to their own speech service to turn it into text, under the browser maker's privacy policy, and Barfi receives only the resulting text, which it does not store. Lessons are read aloud with your device's own voices. Daily reminders are created on your device; Barfi has no push-notification server.",
        ],
      },
      {
        heading: "3. Google user data",
        p: [
          "If you choose \"Continue with Google\", Barfi asks Google only for the basic scopes needed to sign you in: openid, email and profile. From these Google shares your name, email address, profile picture and account ID. Barfi does not request access to your Gmail, contacts, Drive, calendar or any other Google service.",
          "How we use it: only to create your Barfi account, sign you in, and show you which account you are signed in with. Your public display name and avatar are the ones you choose in Barfi, not your Google name or picture.",
          "How we share it: we do not sell Google user data, use it for advertising, or use it to build profiles. It is stored by Supabase, our authentication provider, only so you can sign in, and it is not transferred to anyone else except where required by law. No person reads it, except with your permission, when needed for security (for example investigating abuse), or to comply with the law. It is not used to train artificial-intelligence models.",
          `Barfi's use and transfer of information received from Google APIs adheres to the Google API Services User Data Policy (${GOOGLE_USER_DATA_POLICY}), including the Limited Use requirements.`,
          `You can remove Barfi's access to your Google account at any time at ${GOOGLE_PERMISSIONS}. To also delete the data Barfi holds, see section 9.`,
        ],
      },
      {
        heading: "4. How we use information",
        list: [
          "To provide Barfi: run lessons, keep your progress, streaks and rewards, and save them to your account across devices.",
          "To run leagues, leaderboards and, when available, the feed, following and congratulations.",
          "To process purchases you make and give you what you bought.",
          "To keep Barfi secure and fair: prevent abuse, cheating and attacks, and fix problems.",
          "To answer you when you contact us.",
        ],
        after: ["We do not use your information for advertising, we do not sell it, and we do not make automated decisions about you that have legal or similarly significant effects."],
      },
      {
        heading: "5. Cookies and storage on your device",
        p: [
          "Barfi does not use advertising or tracking cookies. To work quickly and offline, it stores data in your browser:",
        ],
        list: [
          "Local storage: your progress and settings (barfi-progress), your sign-in session (barfi-auth), and small markers such as when a reminder was last shown or your last league rank.",
          "Session storage: the order reference of a checkout in progress, removed when you close the tab.",
          "Service worker cache: the app's files, lessons, images and sounds, so Barfi works without an internet connection.",
        ],
        after: ["You can clear this data at any time in your browser settings. Clearing it signs you out; progress saved to your account comes back when you sign in again."],
      },
      {
        heading: "6. Who we share information with",
        p: ["We share information only with the service providers that run Barfi, and only what each one needs:"],
        list: [
          "Supabase: authentication and database (accounts, profiles, progress, leagues and social data).",
          "Vercel: website hosting and the server functions for payments.",
          "Google: only if you choose to sign in with Google.",
          "HesabPay: payment processing, only if you make a purchase.",
          "Other signed-in Barfi learners: they can see your public profile and leaderboard information (and, when the social features are available, your posts, follows and reactions) as described in section 2.",
        ],
        after: [
          "We may also disclose information if the law requires it, to protect the safety of our users or the public, or to protect Barfi against fraud or abuse. If Barfi is ever transferred to a new owner, this policy will continue to apply to information collected under it. We never sell personal information.",
          "Our providers may store and process data in countries other than yours, including the United States and the European Union. We rely on their security and data-protection commitments when they do.",
        ],
      },
      {
        heading: "7. How long we keep information",
        p: [
          "We keep your account, profile and progress for as long as your account exists. When you ask us to delete your account, we delete it, together with your progress, public profile, league history, follows, posts, reactions and purchase entitlements, within 30 days. Purchase records may be kept longer where the law or fraud prevention requires it. Our providers keep technical logs for a limited time under their own policies. Data stored on your device stays there until you clear it.",
        ],
      },
      {
        heading: "8. Security",
        p: [
          "All connections to Barfi use HTTPS. Every table in our database is protected by row-level security, so a learner can change only their own data and can read others' data only where this policy says it is shared. Passwords are hashed by Supabase, and payment keys are kept on the server, never in the app. No system is perfectly secure, so please use a strong, unique password and tell us right away if you suspect a problem.",
        ],
      },
      {
        heading: "9. Your choices and rights",
        list: [
          "See and correct: your profile, name, avatar, goal and settings can be changed in the app at any time.",
          `Copy or delete: email ${CONTACT_EMAIL} from the address you use with Barfi and ask for a copy of your data or for your account and data to be deleted. We will confirm by email and complete the request within 30 days.`,
          `Google access: remove Barfi from your Google account at ${GOOGLE_PERMISSIONS}.`,
          "Notifications and microphone: turn them off at any time in the app or in your browser settings.",
        ],
        after: ["Depending on where you live, you may have further rights under local law; contact us and we will help."],
      },
      {
        heading: "10. Children",
        p: [
          "Barfi is an educational app for a general audience, and it may be used by young learners and by students under 18. It is not designed to collect more information from children than from anyone else, and it shows no ads.",
          `If you are under 13, or under the age at which you can agree to this policy where you live, please use Barfi only with the permission and help of a parent or guardian, who should create and manage the account. We do not knowingly collect personal information from a child under 13 without a parent's or guardian's consent. Parents and guardians can contact us at ${CONTACT_EMAIL} to review or delete their child's information, and we will delete information we learn was collected without the consent required.`,
          "Because leaderboards (and, when available, the feed) show a learner's display name and avatar to other learners, we recommend that young learners use a nickname rather than their full real name.",
        ],
      },
      {
        heading: "11. Changes to this policy",
        p: [
          "We may update this policy as Barfi changes. We will change the effective date at the top, and if the changes are significant we will tell you in the app before they take effect. We will not use your information in a materially new way without telling you first and, where required, asking for your consent.",
        ],
      },
      {
        heading: "12. Contact us",
        p: [`Questions, requests or concerns about privacy: ${CONTACT_EMAIL}`],
      },
    ],
  },

  fa: {
    lang: "fa", dir: "rtl", langName: "دری", title: "پالیسی حریم خصوصی برفی",
    effective: `تاریخ اجرا: \u2066${EFFECTIVE_DATE}\u2069`,
    intro: [
      `برفی یک اپلیکیشن رایگان آموزشی است که برنامه‌نویسی، زبان انگلیسی و علم داده را به دری (فارسی) و پښتو، با درس‌های کوتاه آموزش می‌دهد. برفی را «لعل کمیونیتی» ساخته است و در ${SITE_URL} در دسترس است. این پالیسی توضیح می‌دهد که برفی چه معلوماتی جمع می‌کند، چرا، با چه کسی شریک می‌سازد و شما چه اختیاراتی دارید. «ما» یعنی تیم برفی.`,
    ],
    sections: [
      {
        heading: "۱. به طور خلاصه",
        list: [
          "ما فقط چیزی را جمع می‌کنیم که برفی برای کار کردن لازم دارد: حساب شما (ایمیل، و اگر با Google وارد شوید، پروفایل ابتدایی Google)، پروفایل آموزشی‌ای که می‌سازید و پیشرفت درسی شما.",
          "ما اعلان تجارتی نشان نمی‌دهیم، از ابزار تحلیل یا کوکی‌های ردیابی استفاده نمی‌کنیم و هرگز معلومات شما را نمی‌فروشیم.",
          "معلومات کاربر Google فقط برای ورود شما به کار می‌رود و مطابق «پالیسی معلومات کاربر خدمات API گوگل»، به شمول شرایط «استفادهٔ محدود»، با آن رفتار می‌شود.",
          `هر وقت بخواهید، می‌توانید با نوشتن به ${CONTACT_EMAIL} حذف حساب و معلومات خود را درخواست کنید.`,
        ],
      },
      {
        heading: "۲. معلوماتی که جمع می‌کنیم",
        p: ["معلومات حساب. برای استفاده از برفی وارد حساب می‌شوید؛ یا با ایمیل و رمز، یا با Google."],
        list: [
          "ورود با ایمیل: آدرس ایمیل و رمز شما. رمز فقط به صورت هش امن نزد فراهم‌کنندهٔ تأیید هویت ما، Supabase، نگه داشته می‌شود و ما هرگز آن را نمی‌بینیم.",
          "ورود با Google: گوگل از طریق دسترسی‌های ابتدایی و معیاری (openid، email و profile) نام، ایمیل، عکس پروفایل و شناسهٔ حساب Google شما را با برفی شریک می‌سازد. بخش ۳ را ببینید.",
          "پروفایل آموزشی: نامی که می‌نویسید، اواتاری که می‌سازید، پاسخ‌هایتان در شروع کار (سطح، دلیل یادگیری و هدف روزانه) و زبان و کورس انتخابی.",
          "پیشرفت درسی: درس‌های تمام‌شده، XP، سطح، XP روزانه، زنجیره و محافظ زنجیره، اشتباه‌های ذخیره‌شده برای مرور، مأموریت‌ها، دست‌آوردها، الماس و اجناس فروشگاه، و تنظیمات اپ (مانند صدا، رنگ و یادآوری). این معلومات روی دستگاه شما نگه داشته می‌شود و به عنوان یک ریکارد در حساب شما ذخیره می‌شود تا در همهٔ دستگاه‌ها همراهتان باشد.",
          "لیگ‌ها و پروفایل عمومی: نام، اواتار، سطح، مجموع XP، XP هفته‌وار و لیگ شما در جدول رده‌بندی به دیگر یادگیرندگان واردشده نشان داده می‌شود.",
          "ویژگی‌های اجتماعی (که در نسخهٔ آینده اضافه می‌شود): نام کاربری اختیاری (@username)، زنجیرهٔ فعلی و تاریخ پیوستن شما در پروفایل عمومی؛ کسانی که دنبال می‌کنید؛ پست‌های دست‌آورد که خودکار از پیشرفت شما ساخته می‌شوند (مانند رسیدن به زنجیرهٔ مهم، سطح جدید، تمام کردن بخش و کورس، دست‌آوردها و نتیجهٔ لیگ)؛ و واکنش‌های تبریکی که می‌دهید. این‌ها برای دیگر یادگیرندگان واردشده قابل دیدن است.",
          "خریدها (فقط جایی که خرید فعال باشد): وقتی الماس یا «سوپر برفی» می‌خرید، محصول، مبلغ به افغانی، وضعیت پرداخت، شناسه‌های جلسه و تراکنش از فراهم‌کنندهٔ پرداخت ما HesabPay و زمان آن را ثبت می‌کنیم. آدرس ایمیل شما همراه پرداخت به HesabPay فرستاده می‌شود. ما هرگز معلومات کارت، بانک یا کیف پول شما را دریافت یا ذخیره نمی‌کنیم.",
          "معلومات تخنیکی: مانند هر ویب‌سایت، فراهم‌کنندگان میزبانی و دیتابیس ما (Vercel و Supabase) آدرس IP، نوع مرورگر و دستگاه و لاگ‌های درخواست را پردازش می‌کنند تا خدمت را برسانند و امن نگه دارند.",
        ],
        after: [
          "آنچه جمع نمی‌کنیم: برفی هیچ ابزار تحلیل، اعلان یا ردیابی ندارد. ما صدای شما را ثبت یا ذخیره نمی‌کنیم. تمرین‌های گفتاری فقط وقتی شما آن را شروع کنید و اجازهٔ مایکروفون بدهید، از تشخیص گفتار خود مرورگر استفاده می‌کنند؛ بعضی مرورگرها (مانند Chrome) آن صدا را برای تبدیل به متن به خدمت گفتاری خودشان می‌فرستند که تابع پالیسی حریم خصوصی سازندهٔ مرورگر است؛ برفی فقط متن نتیجه را می‌گیرد و آن را ذخیره نمی‌کند. درس‌ها با صداهای خود دستگاه شما خوانده می‌شوند. یادآوری‌های روزانه روی دستگاه شما ساخته می‌شوند و برفی سرور پوش‌نوتیفیکیشن ندارد.",
        ],
      },
      {
        heading: "۳. معلومات کاربر Google",
        p: [
          "اگر «ادامه با Google» را انتخاب کنید، برفی از گوگل فقط دسترسی‌های ابتدایی لازم برای ورود را می‌خواهد: openid، email و profile. از این راه گوگل نام، ایمیل، عکس پروفایل و شناسهٔ حساب شما را شریک می‌سازد. برفی به Gmail، مخاطبان، Drive، تقویم یا هیچ خدمت دیگر Google شما دسترسی نمی‌خواهد.",
          "چگونه استفاده می‌کنیم: فقط برای ساختن حساب برفی، وارد کردن شما و نشان دادن این‌که با کدام حساب وارد شده‌اید. نام و اواتار عمومی شما همان است که در برفی انتخاب می‌کنید، نه نام یا عکس Google شما.",
          "چگونه شریک می‌سازیم: ما معلومات کاربر Google را نمی‌فروشیم، برای اعلان یا ساختن پروفایل از آن استفاده نمی‌کنیم. این معلومات فقط برای ورود شما نزد Supabase، فراهم‌کنندهٔ تأیید هویت ما، نگه داشته می‌شود و به هیچ کس دیگر منتقل نمی‌شود، مگر جایی که قانون بخواهد. هیچ انسانی آن را نمی‌خواند، مگر با اجازهٔ شما، برای امنیت (مثلاً بررسی سوءاستفاده) یا برای رعایت قانون. از آن برای آموزش مدل‌های هوش مصنوعی استفاده نمی‌شود.",
          `استفاده و انتقال معلوماتی که برفی از APIهای گوگل دریافت می‌کند، مطابق «پالیسی معلومات کاربر خدمات API گوگل» (${GOOGLE_USER_DATA_POLICY}) به شمول شرایط «استفادهٔ محدود» (Limited Use) است.`,
          `هر وقت بخواهید می‌توانید دسترسی برفی به حساب Google خود را از ${GOOGLE_PERMISSIONS} بردارید. برای حذف معلوماتی که نزد برفی است، بخش ۹ را ببینید.`,
        ],
      },
      {
        heading: "۴. معلومات را چگونه استفاده می‌کنیم",
        list: [
          "برای ارائهٔ برفی: اجرای درس‌ها، نگه‌داری پیشرفت، زنجیره و جایزه‌ها و ذخیرهٔ آن‌ها در حساب شما در همهٔ دستگاه‌ها.",
          "برای اجرای لیگ‌ها، جدول رده‌بندی و، وقتی فعال شود، فید، دنبال کردن و تبریک‌ها.",
          "برای پردازش خریدهای شما و دادن آنچه خریده‌اید.",
          "برای امن و منصفانه نگه داشتن برفی: جلوگیری از سوءاستفاده، تقلب و حمله، و رفع مشکلات.",
          "برای پاسخ دادن وقتی با ما تماس می‌گیرید.",
        ],
        after: ["ما معلومات شما را برای اعلان استفاده نمی‌کنیم، نمی‌فروشیم و دربارهٔ شما تصمیم خودکاری که اثر حقوقی یا مشابه مهم داشته باشد نمی‌گیریم."],
      },
      {
        heading: "۵. کوکی‌ها و ذخیره روی دستگاه شما",
        p: ["برفی از کوکی‌های اعلانی یا ردیابی استفاده نمی‌کند. برای سرعت و کار بدون انترنت، معلومات را در مرورگر شما نگه می‌دارد:"],
        list: [
          "حافظهٔ محلی (local storage): پیشرفت و تنظیمات (barfi-progress)، نشست ورود (barfi-auth)، و نشانه‌های کوچک مانند آخرین زمان یادآوری یا آخرین رتبهٔ لیگ.",
          "حافظهٔ نشست (session storage): شمارهٔ سفارش یک پرداخت در جریان، که با بستن تب پاک می‌شود.",
          "حافظهٔ service worker: فایل‌های اپ، درس‌ها، تصاویر و صداها تا برفی بدون انترنت هم کار کند.",
        ],
        after: ["هر وقت بخواهید می‌توانید این معلومات را از تنظیمات مرورگر پاک کنید. با پاک کردن، از حساب خارج می‌شوید؛ پیشرفت ذخیره‌شده در حساب پس از ورود دوباره برمی‌گردد."],
      },
      {
        heading: "۶. معلومات را با چه کسی شریک می‌سازیم",
        p: ["ما معلومات را فقط با فراهم‌کنندگانی که برفی را اجرا می‌کنند، و فقط به اندازهٔ نیاز هر کدام، شریک می‌سازیم:"],
        list: [
          "Supabase: تأیید هویت و دیتابیس (حساب‌ها، پروفایل‌ها، پیشرفت، لیگ‌ها و معلومات اجتماعی).",
          "Vercel: میزبانی ویب‌سایت و توابع سرور برای پرداخت.",
          "Google: فقط اگر ورود با Google را انتخاب کنید.",
          "HesabPay: پردازش پرداخت، فقط اگر خرید کنید.",
          "دیگر یادگیرندگان واردشدهٔ برفی: آن‌ها پروفایل عمومی و معلومات جدول رده‌بندی شما (و، وقتی ویژگی‌های اجتماعی فعال شود، پست‌ها، دنبال‌کردن‌ها و واکنش‌های شما) را مطابق بخش ۲ می‌بینند.",
        ],
        after: [
          "همچنین اگر قانون بخواهد، برای حفاظت از امنیت کاربران یا مردم، یا برای حفاظت برفی در برابر تقلب و سوءاستفاده، ممکن است معلومات را افشا کنیم. اگر برفی روزی به مالک جدید منتقل شود، این پالیسی بر معلوماتی که تحت آن جمع شده، همچنان اعمال می‌شود. ما هرگز معلومات شخصی را نمی‌فروشیم.",
          "فراهم‌کنندگان ما ممکن است معلومات را در کشورهای دیگر، به شمول ایالات متحده و اتحادیهٔ اروپا، نگه‌داری و پردازش کنند. در این حالت به تعهدات امنیتی و حفاظت معلومات آن‌ها تکیه می‌کنیم.",
        ],
      },
      {
        heading: "۷. مدت نگه‌داری معلومات",
        p: [
          "حساب، پروفایل و پیشرفت شما را تا وقتی حساب شما وجود دارد نگه می‌داریم. وقتی حذف حساب را درخواست کنید، آن را همراه با پیشرفت، پروفایل عمومی، سابقهٔ لیگ، دنبال‌کردن‌ها، پست‌ها، واکنش‌ها و امتیازهای خریداری‌شده در مدت ۳۰ روز حذف می‌کنیم. ریکارد خریدها ممکن است جایی که قانون یا جلوگیری از تقلب لازم بداند، بیشتر نگه داشته شود. فراهم‌کنندگان ما لاگ‌های تخنیکی را برای مدت محدود مطابق پالیسی خودشان نگه می‌دارند. معلومات روی دستگاه شما تا وقتی پاکش نکنید باقی می‌ماند.",
        ],
      },
      {
        heading: "۸. امنیت",
        p: [
          "همهٔ اتصال‌ها به برفی از HTTPS استفاده می‌کنند. هر جدول دیتابیس ما با امنیت سطح ردیف (row-level security) محافظت می‌شود، پس هر یادگیرنده فقط معلومات خودش را تغییر داده می‌تواند و معلومات دیگران را فقط جایی می‌بیند که این پالیسی گفته است. رمزها توسط Supabase هش می‌شوند و کلیدهای پرداخت فقط روی سرور است، نه در اپ. هیچ سیستمی کاملاً امن نیست؛ لطفاً رمز قوی و یگانه استفاده کنید و اگر مشکلی احساس کردید فوراً به ما خبر دهید.",
        ],
      },
      {
        heading: "۹. اختیارات و حقوق شما",
        list: [
          "دیدن و اصلاح: پروفایل، نام، اواتار، هدف و تنظیمات را هر وقت بخواهید در اپ تغییر داده می‌توانید.",
          `گرفتن کاپی یا حذف: از ایمیلی که با برفی استفاده می‌کنید به ${CONTACT_EMAIL} بنویسید و کاپی معلومات یا حذف حساب و معلومات خود را بخواهید. ما با ایمیل تأیید می‌کنیم و درخواست را در مدت ۳۰ روز انجام می‌دهیم.`,
          `دسترسی Google: برفی را از حساب Google خود در ${GOOGLE_PERMISSIONS} بردارید.`,
          "نوتیفیکیشن و مایکروفون: هر وقت بخواهید آن‌ها را در اپ یا تنظیمات مرورگر خاموش کنید.",
        ],
        after: ["بسته به محل زندگی، ممکن است طبق قانون محلی حقوق بیشتری داشته باشید؛ با ما تماس بگیرید تا کمک کنیم."],
      },
      {
        heading: "۱۰. کودکان",
        p: [
          "برفی یک اپ آموزشی برای عموم است و ممکن است یادگیرندگان کم‌سن و شاگردان زیر ۱۸ سال از آن استفاده کنند. برفی طوری ساخته نشده که از کودکان بیشتر از دیگران معلومات جمع کند و هیچ اعلانی نشان نمی‌دهد.",
          `اگر زیر ۱۳ سال هستید، یا کمتر از سنی که در کشور شما می‌توانید با این پالیسی موافقت کنید، لطفاً فقط با اجازه و کمک پدر، مادر یا سرپرست از برفی استفاده کنید؛ بهتر است حساب را آن‌ها بسازند و مدیریت کنند. ما آگاهانه بدون رضایت والدین یا سرپرست، معلومات شخصی کودک زیر ۱۳ سال را جمع نمی‌کنیم. والدین و سرپرستان می‌توانند برای دیدن یا حذف معلومات کودک خود به ${CONTACT_EMAIL} بنویسند، و اگر بدانیم معلوماتی بدون رضایت لازم جمع شده، آن را حذف می‌کنیم.`,
          "چون جدول رده‌بندی (و، وقتی فعال شود، فید) نام و اواتار یادگیرنده را به دیگران نشان می‌دهد، پیشنهاد می‌کنیم یادگیرندگان کم‌سن به جای نام کامل واقعی از یک لقب استفاده کنند.",
        ],
      },
      {
        heading: "۱۱. تغییر این پالیسی",
        p: [
          "ممکن است با تغییر برفی این پالیسی را به‌روز کنیم. تاریخ اجرا را در بالای صفحه تغییر می‌دهیم و اگر تغییرات مهم باشد، پیش از اجرا در اپ به شما خبر می‌دهیم. بدون این‌که اول به شما بگوییم و، جایی که لازم باشد، رضایت شما را بگیریم، معلومات شما را به شکل اساساً تازه‌ای استفاده نمی‌کنیم.",
        ],
      },
      {
        heading: "۱۲. تماس با ما",
        p: [`سوال، درخواست یا نگرانی دربارهٔ حریم خصوصی: ${CONTACT_EMAIL}`],
      },
    ],
  },

  ps: {
    lang: "ps", dir: "rtl", langName: "پښتو", title: "د برفي د محرمیت تګلاره",
    effective: `د پلي کېدو نېټه: \u2066${EFFECTIVE_DATE}\u2069`,
    intro: [
      `برفي یو وړیا زده‌کړیز اپ دی چې پروګرام‌لیکنه، انګلیسي ژبه او د معلوماتو علم په دري (فارسي) او پښتو، په لنډو لوستونو کې ښيي. برفي «لعل کمیونټي» جوړ کړی او په ${SITE_URL} کې شته. دا تګلاره روښانوي چې برفي کوم معلومات راټولوي، ولې، له چا سره یې شریکوي او تاسو کوم اختیارونه لرئ. «موږ» یعنې د برفي ټیم.`,
    ],
    sections: [
      {
        heading: "۱. په لنډه توګه",
        list: [
          "موږ یوازې هغه څه راټولوو چې برفي یې د کار لپاره اړتیا لري: ستاسو حساب (برېښنالیک، او که له Google سره ننوځئ، د Google لومړنی پروفایل)، هغه زده‌کړیز پروفایل چې تاسو یې جوړوئ، او ستاسو د زده‌کړې پرمختګ.",
          "موږ اعلانونه نه ښیو، د تحلیل وسایل یا د تعقیب کوکیز نه کاروو او هېڅکله ستاسو معلومات نه پلورو.",
          "د Google کارن معلومات یوازې ستاسو د ننوتلو لپاره کارول کېږي او د «د Google API خدمتونو د کارن معلوماتو تګلارې» سره سم، د «محدودې کارونې» شرطونو په ګډون، ورسره چلند کېږي.",
          `هر وخت چې وغواړئ، کولی شئ ${CONTACT_EMAIL} ته په لیکلو د خپل حساب او معلوماتو د ړنګولو غوښتنه وکړئ.`,
        ],
      },
      {
        heading: "۲. هغه معلومات چې موږ یې راټولوو",
        p: ["د حساب معلومات. د برفي د کارولو لپاره خپل حساب ته ننوځئ؛ یا په برېښنالیک او پټنوم، یا له Google سره."],
        list: [
          "له برېښنالیک سره ننوتل: ستاسو برېښنالیک او پټنوم. پټنوم یوازې د خوندي هش په بڼه زموږ د هویت تایید چمتو کوونکي Supabase سره ساتل کېږي؛ موږ یې هېڅکله نه وینو.",
          "له Google سره ننوتل: Google د معیاري لومړنیو لاسرسیو (openid، email او profile) له لارې ستاسو نوم، برېښنالیک، د پروفایل انځور او د Google حساب پېژندنه له برفي سره شریکوي. ۳مه برخه وګورئ.",
          "زده‌کړیز پروفایل: هغه نوم چې لیکئ یې، هغه اواتار چې جوړوئ یې، د پیل پر مهال ستاسو ځوابونه (کچه، د زده‌کړې لامل او ورځنی هدف) او ټاکلې ژبه او کورس.",
          "د زده‌کړې پرمختګ: بشپړ شوي لوستونه، XP، کچې، ورځنی XP، لړۍ او د لړۍ ساتونکي، د بیاکتنې لپاره ساتل شوې تېروتنې، ماموریتونه، لاسته راوړنې، الماسونه او د هټۍ توکي، او د اپ امستنې (لکه غږ، رنګ او یادونې). دا معلومات ستاسو په وسیله کې ساتل کېږي او ستاسو په حساب کې د یوه ریکارډ په توګه خوندي کېږي څو په ټولو وسیلو کې درسره وي.",
          "لیګونه او عامه پروفایل: ستاسو نوم، اواتار، کچه، ټول XP، اونیز XP او لیګ د درجه‌بندۍ په جدول کې نورو ننوتو زده‌کوونکو ته ښودل کېږي.",
          "ټولنیز ځانګړتیاوې (چې په راتلونکې نسخه کې ورزیاتېږي): اختیاري کارن‌نوم (@username)، اوسنۍ لړۍ او په عامه پروفایل کې د یوځای کېدو نېټه؛ هغه کسان چې تاسو یې تعقیبوئ؛ د لاسته راوړنو پوسټونه چې ستاسو له پرمختګ څخه په خپله جوړېږي (لکه د لړۍ مهمې پړاوونه، نوې کچې، د برخو او کورسونو بشپړول، لاسته راوړنې او د لیګ پایلې)؛ او هغه مبارکۍ غبرګونونه چې تاسو یې ورکوئ. دا نورو ننوتو زده‌کوونکو ته ښکاري.",
          "پېرودنې (یوازې چېرې چې پېرل فعال وي): کله چې الماس یا «سوپر برفي» پېرئ، موږ محصول، په افغانیو کې اندازه، د تادیې حالت، زموږ د تادیې چمتو کوونکي HesabPay د غونډې او راکړې ورکړې پېژندنې او وخت ثبتوو. ستاسو برېښنالیک له تادیې سره HesabPay ته لېږل کېږي. موږ هېڅکله ستاسو د کارت، بانک یا بټوې معلومات نه ترلاسه کوو او نه یې ساتو.",
          "تخنیکي معلومات: د هرې وېبپاڼې په څېر، زموږ د کوربه‌توب او ډیټابېس چمتو کوونکي (Vercel او Supabase) ستاسو IP پته، د براوزر او وسیلې ډول او د غوښتنو لاګونه پروسس کوي، څو خدمت ورسوي او خوندي یې وساتي.",
        ],
        after: [
          "هغه څه چې نه یې راټولوو: برفي د تحلیل، اعلان یا تعقیب هېڅ وسیله نه لري. موږ ستاسو غږ نه ثبتوو او نه یې ساتو. د خبرو تمرینونه یوازې هغه وخت چې تاسو یې پیل کړئ او مایکروفون ته اجازه ورکړئ، د براوزر خپل د غږ پېژندنه کاروي؛ ځینې براوزرونه (لکه Chrome) هغه غږ متن ته د اړولو لپاره خپل غږیز خدمت ته لېږي چې د براوزر جوړوونکي د محرمیت تګلارې تابع دی؛ برفي یوازې پایلې متن ترلاسه کوي او نه یې ساتي. لوستونه ستاسو د وسیلې په خپلو غږونو لوستل کېږي. ورځنۍ یادونې ستاسو په وسیله کې جوړېږي؛ برفي د پوش خبرتیاوو سرور نه لري.",
        ],
      },
      {
        heading: "۳. د Google کارن معلومات",
        p: [
          "که «له Google سره دوام» وټاکئ، برفي له Google څخه یوازې هغه لومړني لاسرسي غواړي چې د ننوتلو لپاره اړین دي: openid، email او profile. له دې لارې Google ستاسو نوم، برېښنالیک، د پروفایل انځور او د حساب پېژندنه شریکوي. برفي ستاسو Gmail، اړیکو، Drive، کلیز یا د Google بل هېڅ خدمت ته لاسرسی نه غواړي.",
          "څنګه یې کاروو: یوازې ستاسو د برفي حساب جوړولو، ننوېستلو او دا ښودلو لپاره چې په کوم حساب ننوتي یاست. ستاسو عامه نوم او اواتار هغه دي چې تاسو یې په برفي کې ټاکئ، نه ستاسو د Google نوم یا انځور.",
          "څنګه یې شریکوو: موږ د Google کارن معلومات نه پلورو، د اعلانونو یا پروفایل جوړولو لپاره یې نه کاروو. دا معلومات یوازې ستاسو د ننوتلو لپاره زموږ د هویت تایید چمتو کوونکي Supabase سره ساتل کېږي او بل چا ته نه لېږدول کېږي، پرته له هغه ځایه چې قانون یې وغواړي. هېڅ انسان یې نه لولي، مګر ستاسو په اجازه، د امنیت لپاره (لکه د ناوړه ګټې اخیستنې څېړنه) یا د قانون د پلي کولو لپاره. د مصنوعي ځیرکتیا ماډلونو د روزلو لپاره نه کارول کېږي.",
          `له Google APIs څخه د ترلاسه شویو معلوماتو کارونه او لېږد د برفي له خوا د «د Google API خدمتونو د کارن معلوماتو تګلارې» (${GOOGLE_USER_DATA_POLICY}) سره سم دي، د «محدودې کارونې» (Limited Use) شرطونو په ګډون.`,
          `هر وخت کولی شئ ستاسو Google حساب ته د برفي لاسرسی په ${GOOGLE_PERMISSIONS} کې لرې کړئ. د هغو معلوماتو د ړنګولو لپاره چې برفي یې لري، ۹مه برخه وګورئ.`,
        ],
      },
      {
        heading: "۴. معلومات څنګه کاروو",
        list: [
          "د برفي د وړاندې کولو لپاره: د لوستونو چلول، د پرمختګ، لړۍ او انعامونو ساتل او په ټولو وسیلو کې ستاسو په حساب کې خوندي کول.",
          "د لیګونو، درجه‌بندۍ جدول او، کله چې فعال شي، فیډ، تعقیب او مبارکیو د چلولو لپاره.",
          "ستاسو د پېرودنو د پروسس او د پېرل شویو توکو د درکولو لپاره.",
          "د برفي د خوندي او عادلانه ساتلو لپاره: د ناوړه ګټې اخیستنې، درغلۍ او بریدونو مخنیوی، او د ستونزو حل.",
          "کله چې موږ سره اړیکه نیسئ، تاسو ته د ځواب ورکولو لپاره.",
        ],
        after: ["موږ ستاسو معلومات د اعلانونو لپاره نه کاروو، نه یې پلورو، او ستاسو په اړه داسې اتومات پرېکړې نه کوو چې قانوني یا ورته مهم اغېز ولري."],
      },
      {
        heading: "۵. کوکیز او ستاسو په وسیله کې ساتنه",
        p: ["برفي د اعلان یا تعقیب کوکیز نه کاروي. د چټکتیا او له انټرنټ پرته کار لپاره، معلومات ستاسو په براوزر کې ساتي:"],
        list: [
          "ځایي حافظه (local storage): پرمختګ او امستنې (barfi-progress)، د ننوتلو غونډه (barfi-auth)، او کوچنۍ نښې لکه د وروستۍ یادونې وخت یا د لیګ وروستۍ درجه.",
          "د غونډې حافظه (session storage): د روانې تادیې د امر شمېره، چې د ټب په تړلو پاکېږي.",
          "د service worker حافظه: د اپ فایلونه، لوستونه، انځورونه او غږونه څو برفي له انټرنټ پرته هم کار وکړي.",
        ],
        after: ["هر وخت کولی شئ دا معلومات د براوزر له امستنو پاک کړئ. په پاکولو سره له حساب څخه وځئ؛ په حساب کې ساتل شوی پرمختګ له بیا ننوتلو وروسته بېرته راځي."],
      },
      {
        heading: "۶. معلومات له چا سره شریکوو",
        p: ["موږ معلومات یوازې له هغو چمتو کوونکو سره شریکوو چې برفي چلوي، او یوازې هغومره چې هر یو یې اړتیا لري:"],
        list: [
          "Supabase: د هویت تایید او ډیټابېس (حسابونه، پروفایلونه، پرمختګ، لیګونه او ټولنیز معلومات).",
          "Vercel: د وېبپاڼې کوربه‌توب او د تادیې لپاره د سرور فنکشنونه.",
          "Google: یوازې که له Google سره ننوتل وټاکئ.",
          "HesabPay: د تادیې پروسس، یوازې که څه وپېرئ.",
          "د برفي نور ننوتي زده‌کوونکي: هغوی ستاسو عامه پروفایل او د درجه‌بندۍ معلومات (او، کله چې ټولنیز ځانګړتیاوې فعالې شي، ستاسو پوسټونه، تعقیبونه او غبرګونونه) د ۲مې برخې سره سم لیدلی شي.",
        ],
        after: [
          "همدارنګه که قانون وغواړي، د کاروونکو یا خلکو د خوندیتوب لپاره، یا برفي د درغلۍ او ناوړه ګټې اخیستنې په وړاندې د ساتلو لپاره، ښايي معلومات څرګند کړو. که برفي کله نوي مالک ته ولېږدول شي، دا تګلاره به د هغو معلوماتو په اړه چې د دې لاندې راټول شوي، پلي کېږي. موږ هېڅکله شخصي معلومات نه پلورو.",
          "زموږ چمتو کوونکي ښايي معلومات په نورو هېوادونو کې، د متحده ایالاتو او اروپايي اتحادیې په ګډون، وساتي او پروسس یې کړي. په دې حالت کې د هغوی په امنیتي او د معلوماتو د ساتنې ژمنو تکیه کوو.",
        ],
      },
      {
        heading: "۷. معلومات څومره موده ساتو",
        p: [
          "ستاسو حساب، پروفایل او پرمختګ تر هغه ساتو چې ستاسو حساب شتون ولري. کله چې د حساب د ړنګولو غوښتنه وکړئ، موږ یې له پرمختګ، عامه پروفایل، د لیګ تاریخچې، تعقیبونو، پوسټونو، غبرګونونو او پېرل شویو امتیازونو سره په ۳۰ ورځو کې ړنګوو. د پېرودنو ریکارډونه ښايي هلته اوږده موده وساتل شي چې قانون یا د درغلۍ مخنیوی یې غواړي. زموږ چمتو کوونکي تخنیکي لاګونه د خپلو تګلارو سره سم د محدودې مودې لپاره ساتي. ستاسو په وسیله کې معلومات تر هغه پاتې کېږي چې پاک یې نه کړئ.",
        ],
      },
      {
        heading: "۸. امنیت",
        p: [
          "برفي ته ټولې اړیکې HTTPS کاروي. زموږ د ډیټابېس هر جدول د قطار په کچه امنیت (row-level security) خوندي دی، نو هر زده‌کوونکی یوازې خپل معلومات بدلولی شي او د نورو معلومات یوازې هلته لیدلی شي چې دې تګلارې ویلي. پټنومونه د Supabase له خوا هش کېږي او د تادیې کلي یوازې په سرور کې دي، نه په اپ کې. هېڅ سیسټم بشپړ خوندي نه دی؛ مهرباني وکړئ قوي او ځانګړی پټنوم وکاروئ او که مو کومه ستونزه احساس کړه، سمدلاسه موږ ته خبر راکړئ.",
        ],
      },
      {
        heading: "۹. ستاسو اختیارونه او حقونه",
        list: [
          "لیدل او سمول: پروفایل، نوم، اواتار، هدف او امستنې هر وخت په اپ کې بدلولی شئ.",
          `کاپي یا ړنګول: له هغه برېښنالیک څخه چې له برفي سره یې کاروئ ${CONTACT_EMAIL} ته ولیکئ او د خپلو معلوماتو کاپي یا د حساب او معلوماتو ړنګول وغواړئ. موږ به په برېښنالیک تایید کړو او غوښتنه به په ۳۰ ورځو کې بشپړه کړو.`,
          `د Google لاسرسی: برفي له خپل Google حساب څخه په ${GOOGLE_PERMISSIONS} کې لرې کړئ.`,
          "خبرتیاوې او مایکروفون: هر وخت یې په اپ یا د براوزر په امستنو کې بند کړئ.",
        ],
        after: ["د اوسېدو د ځای په پام کې نیولو سره، ښايي د ځایي قانون له مخې نور حقونه هم ولرئ؛ موږ سره اړیکه ونیسئ چې مرسته درسره وکړو."],
      },
      {
        heading: "۱۰. ماشومان",
        p: [
          "برفي د ټولو لپاره یو زده‌کړیز اپ دی او ښايي کم عمره زده‌کوونکي او له ۱۸ کلونو کم زده‌کوونکي یې وکاروي. برفي داسې نه دی جوړ شوی چې له ماشومانو د نورو په پرتله ډېر معلومات راټول کړي او هېڅ اعلان نه ښيي.",
          `که له ۱۳ کلونو کم یاست، یا له هغه عمر کم یاست چې ستاسو په هېواد کې له دې تګلارې سره موافقه کولی شئ، مهرباني وکړئ برفي یوازې د مور، پلار یا سرپرست په اجازه او مرسته وکاروئ؛ ښه دا ده چې حساب همدوی جوړ او اداره کړي. موږ په پوهې سره د مور، پلار یا سرپرست له رضایت پرته د ۱۳ کلونو کم عمره ماشوم شخصي معلومات نه راټولوو. میندې، پلرونه او سرپرستان کولی شي د خپل ماشوم د معلوماتو د لیدلو یا ړنګولو لپاره ${CONTACT_EMAIL} ته ولیکي، او که پوه شو چې معلومات له اړین رضایت پرته راټول شوي، ړنګوو یې.`,
          "څرنګه چې د درجه‌بندۍ جدول (او، کله چې فعال شي، فیډ) د زده‌کوونکي نوم او اواتار نورو ته ښيي، سپارښتنه کوو چې کم عمره زده‌کوونکي د خپل بشپړ ریښتیني نوم پر ځای یو مستعار نوم وکاروي.",
        ],
      },
      {
        heading: "۱۱. د دې تګلارې بدلون",
        p: [
          "ښايي د برفي له بدلون سره دا تګلاره تازه کړو. د پاڼې په سر کې د پلي کېدو نېټه بدلوو او که بدلونونه مهم وي، له پلي کېدو مخکې به په اپ کې خبر درکړو. پرته له دې چې لومړی تاسو ته ووایو او، چېرې چې اړین وي، ستاسو رضایت واخلو، ستاسو معلومات په بنسټیز ډول نوې لارې نه کاروو.",
        ],
      },
      {
        heading: "۱۲. موږ سره اړیکه",
        p: [`د محرمیت په اړه پوښتنې، غوښتنې یا اندېښنې: ${CONTACT_EMAIL}`],
      },
    ],
  },
};

// ---------------------------------------------------------------------------------------------------------------
// Terms of Service
// ---------------------------------------------------------------------------------------------------------------

export const TERMS: LegalDoc = {
  en: {
    lang: "en", dir: "ltr", langName: "English", title: "Barfi Terms of Service",
    effective: `Effective date: ${EFFECTIVE_DATE}`,
    intro: [
      `These terms are an agreement between you and the Barfi team (the Laal Community) about using Barfi, the learning app at ${SITE_URL}. By creating an account or using Barfi you agree to them. If you do not agree, please do not use Barfi.`,
    ],
    sections: [
      {
        heading: "1. What Barfi is",
        p: [
          "Barfi teaches programming, English and data science in Dari (Persian) and Pashto through short lessons, practice, streaks, leagues and rewards. Learning in Barfi is free. Some optional extras can be bought with real money where buying is available (see section 6). Barfi can work offline after it has loaded once.",
        ],
      },
      {
        heading: "2. Your account",
        list: [
          "You need an account to use Barfi. Give a real email address you can access, and keep your password secret. You are responsible for what happens in your account.",
          "One account is for one person. Do not share your account or use someone else's.",
          "If you are under 13, or under the age at which you can agree to these terms where you live, a parent or guardian must agree to these terms and should create and manage your account.",
          "Tell us right away at the contact address below if you think someone else has accessed your account.",
        ],
      },
      {
        heading: "3. Fair use",
        p: ["Barfi is a community of learners. When you use it, you agree not to:"],
        list: [
          "cheat or manipulate XP, streaks, leagues, leaderboards, posts or rewards, for example with scripts, bots or by changing the app's data or requests;",
          "choose a display name, username or avatar that is offensive, hateful, sexual, impersonates someone else or contains someone else's personal information;",
          "harass, bully, threaten or abuse other learners, including through reactions or follows;",
          "try to break into, overload, disrupt or reverse-engineer Barfi's servers or other learners' accounts, or scrape data from the service;",
          "use Barfi for anything illegal.",
        ],
        after: ["We may remove content, reset progress gained unfairly, or suspend accounts that break these rules."],
      },
      {
        heading: "4. What you add to Barfi",
        p: [
          "You keep ownership of what you add, such as your display name, username and avatar choices. You give us permission to store it and show it inside Barfi (for example on leaderboards and, when available, the feed) for as long as it is in your account. You can change it at any time.",
        ],
      },
      {
        heading: "5. Barfi's content and code",
        p: [
          "Barfi's lessons, texts, images, characters, sounds, name and logo belong to the Laal Community or its licensors. You may use them to learn with Barfi for your own personal, non-commercial purposes. Barfi's source code is publicly visible and is made available under the license published in its repository; that license, not these terms, governs the code.",
        ],
      },
      {
        heading: "6. Purchases",
        list: [
          "Where buying is available, you can buy gems or Barfi Super with afghanis through our payment provider, HesabPay. Prices are shown before you pay. HesabPay's own terms also apply to the payment.",
          "Barfi Super gives unlimited energy for 30 days from purchase (added to any time still left) and does not renew automatically.",
          "Gems and other in-app items are a license to use them inside Barfi. They have no cash value, cannot be exchanged for money and cannot be transferred to another account.",
          `If a payment fails, is charged twice, or you did not receive what you paid for, write to ${CONTACT_EMAIL} and we will fix it or refund you. Other refunds are given where the law requires them.`,
        ],
      },
      {
        heading: "7. Educational content",
        p: [
          "We work hard to make lessons correct and useful, but Barfi is a learning aid. We do not guarantee that every lesson is complete or free of mistakes, or that using Barfi will lead to any exam result, certificate or job. If you find a mistake, please tell us.",
        ],
      },
      {
        heading: "8. Availability and changes",
        p: [
          "We may add, change or remove features, lessons and courses, and we may pause or stop the service. We will try to give notice of major changes. Barfi depends on third-party services (such as Supabase, Vercel, Google and HesabPay) that may sometimes be unavailable.",
        ],
      },
      {
        heading: "9. No warranty",
        p: [
          "Barfi is provided \"as is\" and \"as available\", without warranties of any kind, to the extent the law allows.",
        ],
      },
      {
        heading: "10. Limitation of liability",
        p: [
          "To the extent the law allows, the Barfi team and the Laal Community are not liable for indirect or consequential losses, or for lost data or progress, arising from your use of Barfi. Our total liability to you for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing in these terms limits rights you have under laws that cannot be changed by agreement.",
        ],
      },
      {
        heading: "11. Ending your account",
        p: [
          `You can stop using Barfi at any time and ask us to delete your account by writing to ${CONTACT_EMAIL}. We may suspend or close accounts that seriously or repeatedly break these terms. Sections 4, 5, 9 and 10 continue after your account ends.`,
        ],
      },
      {
        heading: "12. Privacy",
        p: ["Our Privacy Policy explains what information Barfi collects and how it is used. You can read it at " + `${SITE_URL}/privacy.`],
      },
      {
        heading: "13. Changes to these terms",
        p: [
          "We may update these terms. We will change the effective date at the top and, for significant changes, tell you in the app before they take effect. If you keep using Barfi after the changes take effect, you accept the new terms.",
        ],
      },
      {
        heading: "14. Contact",
        p: [`Questions about these terms: ${CONTACT_EMAIL}`],
      },
    ],
  },

  fa: {
    lang: "fa", dir: "rtl", langName: "دری", title: "شرایط استفادهٔ برفی",
    effective: `تاریخ اجرا: \u2066${EFFECTIVE_DATE}\u2069`,
    intro: [
      `این شرایط توافقی میان شما و تیم برفی («لعل کمیونیتی») دربارهٔ استفاده از برفی، اپ آموزشی در ${SITE_URL}، است. با ساختن حساب یا استفاده از برفی، این شرایط را می‌پذیرید. اگر موافق نیستید، لطفاً از برفی استفاده نکنید.`,
    ],
    sections: [
      {
        heading: "۱. برفی چیست",
        p: ["برفی برنامه‌نویسی، انگلیسی و علم داده را به دری (فارسی) و پښتو با درس‌های کوتاه، تمرین، زنجیره، لیگ و جایزه آموزش می‌دهد. یادگیری در برفی رایگان است. بعضی امکانات اختیاری، جایی که خرید فعال باشد، با پول واقعی خریده می‌شوند (بخش ۶). برفی پس از یک بار باز شدن، بدون انترنت هم کار می‌کند."],
      },
      {
        heading: "۲. حساب شما",
        list: [
          "برای استفاده از برفی به حساب نیاز دارید. یک ایمیل واقعی که به آن دسترسی دارید بدهید و رمز خود را مخفی نگه دارید. مسئولیت آنچه در حساب شما رخ می‌دهد با شماست.",
          "هر حساب برای یک نفر است. حساب خود را شریک نسازید و از حساب کس دیگر استفاده نکنید.",
          "اگر زیر ۱۳ سال هستید، یا کمتر از سنی که در کشورتان می‌توانید این شرایط را بپذیرید، پدر، مادر یا سرپرست باید این شرایط را بپذیرد و بهتر است حساب را او بسازد و مدیریت کند.",
          "اگر فکر می‌کنید کس دیگری به حساب شما دسترسی یافته، فوراً از طریق آدرس تماس پایین به ما خبر دهید.",
        ],
      },
      {
        heading: "۳. استفادهٔ منصفانه",
        p: ["برفی جامعه‌ای از یادگیرندگان است. با استفاده از آن می‌پذیرید که:"],
        list: [
          "در XP، زنجیره، لیگ، جدول رده‌بندی، پست‌ها یا جایزه‌ها تقلب یا دست‌کاری نکنید، مثلاً با اسکریپت، بات یا تغییر معلومات و درخواست‌های اپ؛",
          "نام، نام کاربری یا اواتاری که توهین‌آمیز، نفرت‌انگیز، جنسی، جعل هویت دیگران یا شامل معلومات شخصی دیگران باشد انتخاب نکنید؛",
          "دیگر یادگیرندگان را آزار، تهدید یا تحقیر نکنید، به شمول از راه واکنش‌ها یا دنبال کردن؛",
          "برای نفوذ، از کار انداختن، اخلال یا مهندسی معکوس سرورهای برفی یا حساب دیگران، یا جمع‌آوری خودکار معلومات خدمت تلاش نکنید؛",
          "از برفی برای هیچ کار غیرقانونی استفاده نکنید.",
        ],
        after: ["ممکن است محتوا را حذف کنیم، پیشرفتی را که ناعادلانه به دست آمده صفر کنیم یا حساب‌هایی را که این قواعد را می‌شکنند تعلیق کنیم."],
      },
      {
        heading: "۴. آنچه شما به برفی می‌افزایید",
        p: ["مالکیت آنچه اضافه می‌کنید، مانند نام، نام کاربری و انتخاب‌های اواتار، با شماست. شما به ما اجازه می‌دهید آن را تا وقتی در حساب شماست ذخیره کنیم و در داخل برفی (مثلاً در جدول رده‌بندی و، وقتی فعال شود، فید) نشان دهیم. هر وقت بخواهید آن را تغییر داده می‌توانید."],
      },
      {
        heading: "۵. محتوا و کد برفی",
        p: ["درس‌ها، متن‌ها، تصاویر، شخصیت‌ها، صداها، نام و نشان برفی متعلق به «لعل کمیونیتی» یا صاحبان مجوز آن است. می‌توانید برای یادگیری شخصی و غیرتجارتی با برفی از آن‌ها استفاده کنید. کد منبع برفی به صورت عمومی قابل دیدن است و تحت مجوزی که در مخزن آن نشر شده در دسترس است؛ آن مجوز، نه این شرایط، بر کد حاکم است."],
      },
      {
        heading: "۶. خریدها",
        list: [
          "جایی که خرید فعال باشد، می‌توانید الماس یا «سوپر برفی» را با افغانی از طریق فراهم‌کنندهٔ پرداخت ما، HesabPay، بخرید. قیمت‌ها پیش از پرداخت نشان داده می‌شوند. شرایط خود HesabPay نیز بر پرداخت اعمال می‌شود.",
          "«سوپر برفی» از زمان خرید برای ۳۰ روز انرژی نامحدود می‌دهد (به زمان باقی‌مانده اضافه می‌شود) و خودکار تمدید نمی‌شود.",
          "الماس و دیگر اجناس داخل اپ فقط اجازهٔ استفاده در داخل برفی است. ارزش نقدی ندارند، با پول تبادله نمی‌شوند و به حساب دیگر منتقل نمی‌شوند.",
          `اگر پرداختی ناکام شد، دو بار کسر شد یا آنچه را پرداخته‌اید نگرفتید، به ${CONTACT_EMAIL} بنویسید تا مشکل را حل کنیم یا پول را برگردانیم. دیگر بازپرداخت‌ها جایی انجام می‌شود که قانون بخواهد.`,
        ],
      },
      {
        heading: "۷. محتوای آموزشی",
        p: ["ما تلاش می‌کنیم درس‌ها درست و مفید باشند، اما برفی یک کمک آموزشی است. تضمین نمی‌کنیم که هر درس کامل و بی‌اشتباه باشد یا استفاده از برفی به نتیجهٔ امتحان، سند یا کار برسد. اگر اشتباهی یافتید، لطفاً به ما بگویید."],
      },
      {
        heading: "۸. دسترسی و تغییرات",
        p: ["ممکن است امکانات، درس‌ها و کورس‌ها را اضافه، تغییر یا حذف کنیم و ممکن است خدمت را متوقف کنیم. تلاش می‌کنیم تغییرات بزرگ را از پیش اطلاع دهیم. برفی به خدمات دیگران (مانند Supabase، Vercel، Google و HesabPay) وابسته است که ممکن است گاهی در دسترس نباشند."],
      },
      {
        heading: "۹. بدون ضمانت",
        p: ["برفی تا جایی که قانون اجازه می‌دهد «همان‌گونه که هست» و «تا جایی که در دسترس است» و بدون هیچ نوع ضمانتی ارائه می‌شود."],
      },
      {
        heading: "۱۰. محدودیت مسئولیت",
        p: ["تا جایی که قانون اجازه می‌دهد، تیم برفی و «لعل کمیونیتی» مسئول زیان‌های غیرمستقیم یا تبعی، یا از دست رفتن معلومات یا پیشرفت ناشی از استفادهٔ شما از برفی نیستند. مجموع مسئولیت ما در برابر شما برای هر ادعا به مبلغی محدود است که در ۱۲ ماه پیش از ادعا به ما پرداخته‌اید. هیچ چیز در این شرایط حقوقی را که طبق قوانین غیرقابل تغییر دارید محدود نمی‌کند."],
      },
      {
        heading: "۱۱. پایان حساب",
        p: [`هر وقت بخواهید می‌توانید استفاده از برفی را متوقف کنید و با نوشتن به ${CONTACT_EMAIL} حذف حساب خود را بخواهید. ممکن است حساب‌هایی را که به طور جدی یا مکرر این شرایط را می‌شکنند تعلیق یا بسته کنیم. بخش‌های ۴، ۵، ۹ و ۱۰ پس از پایان حساب نیز باقی می‌مانند.`],
      },
      {
        heading: "۱۲. حریم خصوصی",
        p: [`پالیسی حریم خصوصی ما توضیح می‌دهد که برفی چه معلوماتی جمع می‌کند و چگونه استفاده می‌شود: ${SITE_URL}/privacy`],
      },
      {
        heading: "۱۳. تغییر این شرایط",
        p: ["ممکن است این شرایط را به‌روز کنیم. تاریخ اجرا را در بالا تغییر می‌دهیم و برای تغییرات مهم، پیش از اجرا در اپ خبر می‌دهیم. اگر پس از اجرای تغییرات به استفاده از برفی ادامه دهید، شرایط تازه را پذیرفته‌اید."],
      },
      {
        heading: "۱۴. تماس",
        p: [`سوال دربارهٔ این شرایط: ${CONTACT_EMAIL}`],
      },
    ],
  },

  ps: {
    lang: "ps", dir: "rtl", langName: "پښتو", title: "د برفي د کارونې شرطونه",
    effective: `د پلي کېدو نېټه: \u2066${EFFECTIVE_DATE}\u2069`,
    intro: [
      `دا شرطونه ستاسو او د برفي ټیم («لعل کمیونټي») ترمنځ د برفي، په ${SITE_URL} کې د زده‌کړې اپ، د کارونې په اړه تړون دی. د حساب په جوړولو یا د برفي په کارولو سره دا شرطونه منئ. که موافق نه یاست، مهرباني وکړئ برفي مه کاروئ.`,
    ],
    sections: [
      {
        heading: "۱. برفي څه دی",
        p: ["برفي پروګرام‌لیکنه، انګلیسي او د معلوماتو علم په دري (فارسي) او پښتو د لنډو لوستونو، تمرین، لړۍ، لیګونو او انعامونو له لارې ښيي. په برفي کې زده‌کړه وړیا ده. ځینې اختیاري توکي، چېرې چې پېرل فعال وي، په ریښتینو پیسو پېرل کېږي (۶مه برخه). برفي له یو ځل پرانیستلو وروسته له انټرنټ پرته هم کار کوي."],
      },
      {
        heading: "۲. ستاسو حساب",
        list: [
          "د برفي د کارولو لپاره حساب ته اړتیا لرئ. داسې ریښتینی برېښنالیک ورکړئ چې لاسرسی ورته لرئ او پټنوم مو پټ وساتئ. په حساب کې د هر څه مسؤلیت ستاسو دی.",
          "هر حساب د یو کس لپاره دی. خپل حساب مه شریکوئ او د بل چا حساب مه کاروئ.",
          "که له ۱۳ کلونو کم یاست، یا له هغه عمر کم یاست چې په خپل هېواد کې دا شرطونه منلی شئ، مور، پلار یا سرپرست باید دا شرطونه ومني او ښه دا ده چې حساب همدوی جوړ او اداره کړي.",
          "که فکر کوئ بل چا ستاسو حساب ته لاسرسی موندلی، سمدلاسه د لاندې اړیکې پتې له لارې موږ ته خبر راکړئ.",
        ],
      },
      {
        heading: "۳. عادلانه کارونه",
        p: ["برفي د زده‌کوونکو ټولنه ده. د کارولو پر مهال منئ چې:"],
        list: [
          "په XP، لړۍ، لیګونو، د درجه‌بندۍ جدول، پوسټونو یا انعامونو کې درغلي یا لاسوهنه نه کوئ، د بېلګې په توګه د سکرېپټ، بوټ یا د اپ د معلوماتو او غوښتنو په بدلولو؛",
          "داسې نوم، کارن‌نوم یا اواتار نه ټاکئ چې سپکاوی، کرکه، جنسي محتوا، د بل چا د هویت جعل یا د بل چا شخصي معلومات ولري؛",
          "نور زده‌کوونکي نه ځوروئ، نه ګواښئ او نه یې سپکوئ، د غبرګونونو یا تعقیب له لارې هم؛",
          "د برفي سرورونو یا د نورو حسابونو د ماتولو، ډېر بار اچولو، ګډوډولو یا معکوس انجینري کولو هڅه نه کوئ، او د خدمت معلومات په اتومات ډول نه راټولوئ؛",
          "برفي د هېڅ غیرقانوني کار لپاره نه کاروئ.",
        ],
        after: ["ښايي محتوا لرې کړو، ناعادلانه ترلاسه شوی پرمختګ له سره پیل کړو یا هغه حسابونه وځنډوو چې دا قواعد ماتوي."],
      },
      {
        heading: "۴. هغه څه چې تاسو برفي ته ورزیاتوئ",
        p: ["د هغه څه مالکیت چې تاسو یې ورزیاتوئ، لکه نوم، کارن‌نوم او د اواتار انتخابونه، ستاسو دی. تاسو موږ ته اجازه راکوئ چې تر هغه یې وساتو او په برفي کې یې وښیو (لکه د درجه‌بندۍ په جدول کې او، کله چې فعال شي، په فیډ کې) چې ستاسو په حساب کې وي. هر وخت یې بدلولی شئ."],
      },
      {
        heading: "۵. د برفي محتوا او کوډ",
        p: ["د برفي لوستونه، متنونه، انځورونه، کرکټرونه، غږونه، نوم او نښه د «لعل کمیونټي» یا د هغې د جواز ورکوونکو دي. تاسو کولی شئ یې د برفي سره د شخصي او غیرسوداګریزې زده‌کړې لپاره وکاروئ. د برفي سرچینه کوډ په عامه توګه لیدل کېږي او د هغه جواز لاندې چې په زېرمتون کې یې خپور شوی شتون لري؛ هغه جواز، نه دا شرطونه، په کوډ حاکم دی."],
      },
      {
        heading: "۶. پېرودنې",
        list: [
          "چېرې چې پېرل فعال وي، کولی شئ الماس یا «سوپر برفي» په افغانیو زموږ د تادیې چمتو کوونکي HesabPay له لارې وپېرئ. بیې له تادیې مخکې ښودل کېږي. د HesabPay خپل شرطونه هم په تادیه پلي کېږي.",
          "«سوپر برفي» د پېرلو له وخته ۳۰ ورځې نامحدوده انرژي درکوي (پاتې وخت ته ورزیاتېږي) او په خپله نه نوي کېږي.",
          "الماس او د اپ نور توکي یوازې په برفي کې د کارونې اجازه ده. نغدي ارزښت نه لري، په پیسو نه بدلېږي او بل حساب ته نه لېږدول کېږي.",
          `که تادیه ناکامه شوه، دوه ځله وکټل شوه یا هغه څه مو ترلاسه نه کړل چې پیسې مو ورکړې، ${CONTACT_EMAIL} ته ولیکئ څو ستونزه حل کړو یا پیسې بېرته درکړو. نور بېرته ورکړې هلته کېږي چې قانون یې وغواړي.`,
        ],
      },
      {
        heading: "۷. زده‌کړیز محتوا",
        p: ["موږ هڅه کوو لوستونه سم او ګټور وي، خو برفي د زده‌کړې یوه مرسته ده. ضمانت نه کوو چې هر لوست بشپړ او بې تېروتنې وي یا د برفي کارول به د ازموینې پایلې، سند یا دندې ته ورسوي. که کومه تېروتنه مو وموندله، مهرباني وکړئ موږ ته ووایاست."],
      },
      {
        heading: "۸. شتون او بدلونونه",
        p: ["ښايي ځانګړتیاوې، لوستونه او کورسونه ورزیات، بدل یا لرې کړو او ښايي خدمت ودروو. هڅه کوو چې د لویو بدلونونو په اړه مخکې خبر درکړو. برفي د نورو په خدمتونو (لکه Supabase، Vercel، Google او HesabPay) پورې تړلی دی چې ښايي کله کله شتون ونه لري."],
      },
      {
        heading: "۹. هېڅ تضمین نشته",
        p: ["برفي تر هغه ځایه چې قانون اجازه ورکوي «لکه څنګه چې دی» او «تر هغه چې شتون لري» او له هر ډول تضمین پرته وړاندې کېږي."],
      },
      {
        heading: "۱۰. د مسؤلیت محدودیت",
        p: ["تر هغه ځایه چې قانون اجازه ورکوي، د برفي ټیم او «لعل کمیونټي» د برفي له کارونې څخه د غیرمستقیمو یا تبعي زیانونو، یا د معلوماتو یا پرمختګ د له لاسه ورکولو مسؤل نه دي. ستاسو په وړاندې د هرې ادعا لپاره زموږ ټول مسؤلیت هغې اندازې ته محدود دی چې تاسو له ادعا مخکې په ۱۲ میاشتو کې موږ ته ورکړې. په دې شرطونو کې هېڅ شی هغه حقونه نه محدودوي چې د نه بدلېدونکو قوانینو له مخې یې لرئ."],
      },
      {
        heading: "۱۱. د حساب پای",
        p: [`هر وخت کولی شئ د برفي کارول ودروئ او ${CONTACT_EMAIL} ته په لیکلو د خپل حساب ړنګول وغواړئ. ښايي هغه حسابونه وځنډوو یا وتړو چې په جدي یا تکراري ډول دا شرطونه ماتوي. ۴، ۵، ۹ او ۱۰ برخې د حساب له پای وروسته هم پاتې کېږي.`],
      },
      {
        heading: "۱۲. محرمیت",
        p: [`زموږ د محرمیت تګلاره روښانوي چې برفي کوم معلومات راټولوي او څنګه کارول کېږي: ${SITE_URL}/privacy`],
      },
      {
        heading: "۱۳. د دې شرطونو بدلون",
        p: ["ښايي دا شرطونه تازه کړو. په سر کې د پلي کېدو نېټه بدلوو او د مهمو بدلونونو لپاره، له پلي کېدو مخکې په اپ کې خبر درکوو. که له بدلونونو وروسته د برفي کارولو ته دوام ورکړئ، نوي شرطونه مو منلي دي."],
      },
      {
        heading: "۱۴. اړیکه",
        p: [`د دې شرطونو په اړه پوښتنې: ${CONTACT_EMAIL}`],
      },
    ],
  },
};

export const LEGAL_DOCS: Record<LegalDocId, LegalDoc> = { privacy: PRIVACY, terms: TERMS };
