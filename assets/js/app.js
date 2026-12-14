// Barfi: learn programming fundamentals in Dari or Pashto, one short lesson at a time.
(() => {
  "use strict";

  const STORE = "barfi-progress";
  const LEGACY_STORE = "programming-fundamentals-progress";
  const MAX_HEARTS = 5;
  const XP = { lesson: 20, review: 30, exam: 50, replay: 5 };
  const PASS_PERCENT = 70;
  const UNIT_COLORS = ["#3b78c2", "#2f9c95", "#5a6b85", "#4a8fd8", "#2a5c99", "#3d8f9e", "#6b7a93", "#3568ad"];
  const UNIT_SHADES = ["#2a5c99", "#23807a", "#45536a", "#3573b8", "#1e4677", "#2d717e", "#535f75", "#284f86"];
  const GOALS = [{ min: 5, xp: 10 }, { min: 10, xp: 20 }, { min: 15, xp: 30 }, { min: 20, xp: 50 }];

  const UI = {
    fa: {
      langName: "دری",
      hello: "سلام! من برفی هستم.",
      helloSub: "با هم مفاهیم پایهٔ برنامه‌نویسی را یاد می‌گیریم؛ همان مفاهیمی که در همهٔ زبان‌های برنامه‌نویسی یکسان‌اند.",
      chooseLang: "به کدام زبان می‌خواهی یاد بگیری؟",
      learn: "یادگیری", friends: "دوستان", profile: "پروفایل",
      unit: "بخش", start: "شروع", practice: "تمرین دوباره", locked: "قفل است",
      lockedHint: "اول درس‌های قبلی را تمام کن.",
      review: "مرور بخش", exam: "آزمون بخش",
      lessonOf: (a, b) => `درس ${a} از ${b}`,
      check: "بررسی", continue: "ادامه", skip: "رد کردن",
      correct: ["عالی!", "آفرین!", "درست است!", "خیلی خوب!"],
      wrongTitle: "پاسخ درست:", wrongHint: "اشکالی ندارد، دوباره به آن برمی‌گردیم.",
      true: "درست", false: "نادرست",
      typeAnswer: "پاسخ را این‌جا بنویس…",
      chooseAnswer: "پاسخ درست را انتخاب کن",
      trueOrFalse: "درست یا نادرست؟",
      fillBlank: "پاسخ را بنویس",
      newWords: "مفهوم تازه",
      tryIt: "خودت امتحان کن",
      example: "مثال",
      lessonDone: "درس تمام شد!",
      reviewDone: "مرور تمام شد!",
      examPassed: "آزمون را گذراندی!",
      examFailed: "کمی دیگر تمرین کن",
      totalXp: "امتیاز", accuracy: "دقت", time: "زمان",
      outOfHearts: "قلب‌هایت تمام شد",
      outOfHeartsSub: "اشکالی ندارد! اشتباه بخشی از یادگیری است. درس را دوباره شروع کن.",
      tryAgain: "دوباره شروع کن", backHome: "بازگشت به مسیر",
      quitTitle: "صبر کن، نرو!", quitSub: "اگر حالا بروی، پیشرفت این درس از بین می‌رود.",
      keepLearning: "ادامهٔ یادگیری", quit: "خروج",
      streak: "روز پیاپی", xp: "امتیاز", lessons: "درس", units: "بخش",
      matchTitle: "مفهوم‌ها را به تعریف درست وصل کن",
      orderTitle: "مرتب کن",
      orderHint: "روی گزینه‌ها به ترتیب درست بزن.",
      examIntro: (n) => `${n} پرسش · برای قبولی ${PASS_PERCENT}٪ لازم است`,
      score: (a, b) => `${a} از ${b} پاسخ درست`,
      friendsTitle: "دوستان برفی",
      friendsSub: "هر بخش را یکی از دوستان برفی از گوشه‌ای از افغانستان همراهی می‌کند.",
      guides: "راهنمای", reviews: "همراه مرورها",
      language: "زبان یادگیری", reset: "پاک کردن پیشرفت",
      resetConfirm: "همهٔ پیشرفت و امتیازها پاک شود؟",
      stats: "آمار تو", courseDone: "دوره را تمام کردی! برفی به تو افتخار می‌کند.",
      intro: "درس امروز",
      footer: "یک پروژهٔ دری کامیونتی · پیشرفتت در همین مرورگر ذخیره می‌شود.",
      heartsLabel: "قلب", startCourse: "بزن بریم!",
      onb: {
        back: "بازگشت",
        nameQ: "اول بگو، اسمت چیست؟", namePh: "اسمت را بنویس…",
        levelQ: (n) => `خوشحالم که این‌جایی، ${n}! چقدر برنامه‌نویسی بلدی؟`,
        levels: [["🌱", "تازه شروع می‌کنم", "هیچ‌وقت کد ننوشته‌ام"], ["🌿", "کمی می‌دانم", "چند ویدیو دیده‌ام یا کمی امتحان کرده‌ام"], ["🌳", "کمی کد نوشته‌ام", "متغیر و شرط را می‌شناسم"]],
        reasonQ: "چرا می‌خواهی برنامه‌نویسی یاد بگیری؟",
        reasons: [["💼", "برای کار و درآمد"], ["🎓", "برای مکتب یا دانشگاه"], ["📱", "می‌خواهم اپ یا وب‌سایت بسازم"], ["✨", "از روی کنجکاوی"]],
        goalQ: "هر روز چند دقیقه با من تمرین می‌کنی؟",
        goals: ["آرام", "معمولی", "جدی", "خیلی جدی"], minutes: (m) => `${m} دقیقه در روز`,
        startQ: "از کجا شروع کنیم؟",
        starts: [["🐾", "از اول", "از بخش ۱، قدم‌به‌قدم"], ["🚀", "از بخش ۲", "بخش ۱ را تمام‌شده حساب کن"]],
        reasonReply: ["برنامه‌نویسی می‌تواند درِ کارهای تازه را برایت باز کند.", "این درس‌ها کمکت می‌کنند در کلاس جلوتر باشی.", "هر اپی که دوستش داری با همین مفاهیم ساخته شده.", "کنجکاوی بهترین معلم است!"],
        doneTitle: (n) => `عالی، ${n}!`,
        doneSub: (m) => `هر روز ${m} دقیقه. من، برفی، و دوستانم همراهت هستیم.`,
      },
      listen: "بشنو", courseQ: "اول بگو، چه چیزی می‌خواهی یاد بگیری؟",
      courses: { code: ["💻", "برنامه‌نویسی", "مفهوم‌های پایهٔ همهٔ زبان‌های برنامه‌نویسی"], en: ["🔤", "زبان انگلیسی", "کلمه‌ها و جمله‌های روزمره، با تلفظ"] },
      levelQEn: (n) => `خوشحالم که این‌جایی، ${n}! چقدر انگلیسی بلدی؟`,
      levelsEn: [["🌱", "تازه شروع می‌کنم", "هیچ انگلیسی بلد نیستم"], ["🌿", "چند کلمه می‌دانم", "سلام و تشکر را بلدم"], ["🌳", "کمی بلدم", "می‌توانم خودم را معرفی کنم"]],
      myCourses: "دوره‌ها",
      hiName: (n) => `سلام ${n}!`, dailyGoal: "هدف امروز", goalDone: "هدف امروز کامل شد!",
      yourName: "نام", yourReason: "هدف", changeGoal: "هدف روزانه",
    },
    ps: {
      langName: "پښتو",
      hello: "سلام! زه برفي یم.",
      helloSub: "راځه چې د پروګرام‌لیکنې بنسټیز مفاهیم زده کړو؛ هغه مفاهیم چې په ټولو پروګرامي ژبو کې یو شان دي.",
      chooseLang: "په کومه ژبه غواړې زده کړه وکړې؟",
      learn: "زده‌کړه", friends: "ملګري", profile: "پروفایل",
      unit: "برخه", start: "پیل", practice: "بیا تمرین", locked: "تړل شوی",
      lockedHint: "لومړی مخکیني درسونه بشپړ کړه.",
      review: "د برخې بیاکتنه", exam: "د برخې ازموینه",
      lessonOf: (a, b) => `${a} درس له ${b}`,
      check: "وګوره", continue: "دوام", skip: "پرېښودل",
      correct: ["ډېر ښه!", "آفرین!", "سم دی!", "شاباس!"],
      wrongTitle: "سم ځواب:", wrongHint: "خبره نه ده، بیا به ورته راشو.",
      true: "سم", false: "ناسم",
      typeAnswer: "ځواب دلته ولیکه…",
      chooseAnswer: "سم ځواب وټاکه",
      trueOrFalse: "سم که ناسم؟",
      fillBlank: "ځواب ولیکه",
      newWords: "نوی مفهوم",
      tryIt: "پخپله یې وازمویه",
      example: "بېلګه",
      lessonDone: "درس بشپړ شو!",
      reviewDone: "بیاکتنه بشپړه شوه!",
      examPassed: "ازموینه دې بریالۍ کړه!",
      examFailed: "لږ نور تمرین وکړه",
      totalXp: "نمرې", accuracy: "دقت", time: "وخت",
      outOfHearts: "زړونه دې خلاص شول",
      outOfHeartsSub: "خبره نه ده! تېروتنه د زده‌کړې برخه ده. درس بیا پیل کړه.",
      tryAgain: "بیا پیل کړه", backHome: "لارې ته ستنېدل",
      quitTitle: "ودرېږه، مه ځه!", quitSub: "که اوس لاړ شې، د دې درس پرمختګ به ورک شي.",
      keepLearning: "زده‌کړې ته دوام", quit: "وتل",
      streak: "پرله‌پسې ورځې", xp: "نمرې", lessons: "درسونه", units: "برخې",
      matchTitle: "مفاهیم له سمو تعریفونو سره ونښلوه",
      orderTitle: "ترتیب یې کړه",
      orderHint: "په سم ترتیب پر ګزینو ټک وکړه.",
      examIntro: (n) => `${n} پوښتنې · د بریا لپاره ${PASS_PERCENT}٪ ته اړتیا ده`,
      score: (a, b) => `له ${b} څخه ${a} سم ځوابونه`,
      friendsTitle: "د برفي ملګري",
      friendsSub: "هره برخه د افغانستان له یوې سیمې څخه د برفي یو ملګری درسره مخته وړي.",
      guides: "لارښود", reviews: "د بیاکتنو ملګری",
      language: "د زده‌کړې ژبه", reset: "پرمختګ پاکول",
      resetConfirm: "ټول پرمختګ او نمرې پاکې شي؟",
      stats: "ستا شمېرې", courseDone: "کورس دې بشپړ کړ! برفي پر تا ویاړي.",
      intro: "د نن درس",
      footer: "د دري کمیونټي یوه پروژه · پرمختګ دې په همدې براوزر کې ساتل کېږي.",
      heartsLabel: "زړه", startCourse: "راځه پیل یې کړو!",
      onb: {
        back: "شاته",
        nameQ: "لومړی ووایه، نوم دې څه دی؟", namePh: "خپل نوم ولیکه…",
        levelQ: (n) => `خوشحاله یم چې دلته یې، ${n}! څومره پروګرام‌لیکنه زده یې؟`,
        levels: [["🌱", "نوی پیل کوم", "هېڅکله مې کوډ نه دی لیکلی"], ["🌿", "لږ پوهېږم", "څو ویډیوګانې مې لیدلي یا مې لږ ازمویلي"], ["🌳", "لږ کوډ مې لیکلی", "متغیر او شرط پېژنم"]],
        reasonQ: "ولې غواړې پروګرام‌لیکنه زده کړې؟",
        reasons: [["💼", "د کار او عاید لپاره"], ["🎓", "د ښوونځي یا پوهنتون لپاره"], ["📱", "غواړم اپ یا وېب‌پاڼه جوړه کړم"], ["✨", "له لېوالتیا"]],
        goalQ: "هره ورځ څو دقیقې له ما سره تمرین کوې؟",
        goals: ["ارام", "عادي", "جدي", "ډېر جدي"], minutes: (m) => `په ورځ کې ${m} دقیقې`,
        startQ: "له کومه پیل وکړو؟",
        starts: [["🐾", "له پیله", "له لومړۍ برخې، ګام په ګام"], ["🚀", "له دویمې برخې", "لومړۍ برخه بشپړه وګڼه"]],
        reasonReply: ["پروګرام‌لیکنه کولای شي نوي کارونه درته پرانیزي.", "دا درسونه درسره مرسته کوي چې په ټولګي کې مخکې اوسې.", "هر اپ چې خوښ دې دی له همدې مفاهیمو جوړ شوی.", "لېوالتیا تر ټولو ښه ښوونکی دی!"],
        doneTitle: (n) => `ډېر ښه، ${n}!`,
        doneSub: (m) => `هره ورځ ${m} دقیقې. زه، برفي، او زما ملګري درسره یو.`,
      },
      listen: "واوره", courseQ: "لومړی ووایه، څه غواړې زده کړې؟",
      courses: { code: ["💻", "پروګرام‌لیکنه", "د ټولو پروګرامي ژبو بنسټیز مفاهیم"], en: ["🔤", "انګلیسي ژبه", "ورځنۍ کلمې او جملې، له تلفظ سره"] },
      levelQEn: (n) => `خوشحاله یم چې دلته یې، ${n}! څومره انګلیسي زده یې؟`,
      levelsEn: [["🌱", "نوی پیل کوم", "هېڅ انګلیسي نه پوهېږم"], ["🌿", "څو کلمې پېژنم", "سلام او مننه زده لرم"], ["🌳", "لږ زده یم", "کولای شم ځان وروپېژنم"]],
      myCourses: "کورسونه",
      hiName: (n) => `سلام ${n}!`, dailyGoal: "د نن موخه", goalDone: "د نن موخه بشپړه شوه!",
      yourName: "نوم", yourReason: "موخه", changeGoal: "ورځنۍ موخه",
    },
  };

  // ---------- helpers ----------
  const app = document.getElementById("app");
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fd = (v) => String(v).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const norm = (v) => String(v ?? "").trim().toLocaleLowerCase()
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u0652]/g, "").replace(/[\u200c\s]+/g, " ");
  const shuffle = (a) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const today = () => new Date().toLocaleDateString("en-CA");
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  const ICONS = {
    star: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    lock: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 10V8a5 5 0 0110 0v2h1a1 1 0 011 1v9a1 1 0 01-1 1H6a1 1 0 01-1-1v-9a1 1 0 011-1zm2 0h6V8a3 3 0 00-6 0z"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7 3h10v2h3v3a4 4 0 01-4 4h-.3A5 5 0 0113 14.9V18h3v3H8v-3h3v-3.1A5 5 0 018.3 12H8a4 4 0 01-4-4V5h3zm-1 4v1a2 2 0 002 2V7zm12 0v3a2 2 0 002-2V7z"/></svg>',
    dumbbell: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 9h2V7h3v10H5v-2H3zm18 0h-2V7h-3v10h3v-2h2zM9 11h6v2H9z"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3.1 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.7 0 5.9 3.8 4.4 7.2C19.5 16.4 12 21 12 21z"/></svg>',
    fire: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2s5 4.5 5 10a5 5 0 01-10 0c0-2 1-3.5 1-3.5S9 11 10.5 11C10.5 6.5 12 2 12 2z"/></svg>',
    gem: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 3h12l4 6-10 12L2 9z"/></svg>',
    home: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3z"/></svg>',
    users: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M8 11a4 4 0 110-8 4 4 0 010 8zm8 0a3 3 0 110-6 3 3 0 010 6zM1 20c0-3.9 3.1-7 7-7s7 3.1 7 7zm15 0c0-2.2-.8-4.3-2.2-5.8A6 6 0 0123 20z"/></svg>',
    user: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 12a5 5 0 110-10 5 5 0 010 10zm-9 10c0-5 4-8 9-8s9 3 9 8z"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
  };
  const icon = (name, cls = "") => `<span class="icon ${cls}" aria-hidden="true">${ICONS[name]}</span>`;

  // ---------- state ----------
  const state = load();
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) || "null");
      if (saved) return { completed: [], xp: 0, streak: { count: 0, last: "" }, profile: null, today: { date: "", xp: 0 }, course: "code", ...saved };
      const legacy = JSON.parse(localStorage.getItem(LEGACY_STORE) || "null");
      const legacyLang = localStorage.getItem("pf-language");
      if (legacy || legacyLang) {
        return { language: legacyLang || "fa", completed: legacy?.completed || [], xp: Number(legacy?.xp || 0), streak: { count: 0, last: "" }, profile: null, today: { date: "", xp: 0 }, course: "code" };
      }
    } catch { /* fall through */ }
    return { language: null, completed: [], xp: 0, streak: { count: 0, last: "" }, profile: null, today: { date: "", xp: 0 }, course: "code" };
  }
  const save = () => localStorage.setItem(STORE, JSON.stringify({ language: state.language, completed: state.completed, xp: state.xp, streak: state.streak, profile: state.profile, today: state.today, course: state.course }));
  const t = () => UI[state.language || "fa"];
  const isEn = () => state.course === "en";
  const course = () => (isEn() ? window.ENGLISH_COURSE : window.COURSE_CONTENT)[state.language || "fa"];
  const exercises = () => (isEn() ? window.ENGLISH_EXERCISES : window.EXERCISES);
  const done = (id) => state.completed.includes(id);
  const name = (obj) => obj[state.language || "fa"];
  const guideFor = (unitId) => window.CHARACTERS.find((c) => c.units.includes(unitId)) || window.CHARACTERS[Math.max(0, course().chapters.findIndex((ch) => ch.id === unitId)) % window.CHARACTERS.length];
  const reviewGuide = () => ({ image: window.MASCOT.images.think, name: window.MASCOT.name, home: { fa: "پامیر", ps: "پامیر" } });
  // English words are read aloud with the browser's own speech voice.
  function say(text) {
    if (!("speechSynthesis" in window) || !text) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text); u.lang = "en-US"; u.rate = 0.85;
    const v = speechSynthesis.getVoices().find((x) => /^en(-|_)/i.test(x.lang)); if (v) u.voice = v;
    speechSynthesis.speak(u);
  }
  const sayBtn = (text, big = false) => `<button type="button" class="say ${big ? "big" : ""}" data-say="${esc(text)}" aria-label="${esc(t().listen)}">🔊</button>`;
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-say]"); if (b) { e.stopPropagation(); say(b.dataset.say); } }, true);

  const goal = () => GOALS[state.profile?.goal ?? 1];
  const xpToday = () => (state.today?.date === today() ? state.today.xp : 0);
  function addToday(xp) { if (state.today?.date !== today()) state.today = { date: today(), xp: 0 }; state.today.xp += xp; }
  function goalRing(size = 44) {
    const pct = Math.min(1, xpToday() / goal().xp), r = size / 2 - 4, c = 2 * Math.PI * r;
    return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--line)" stroke-width="6" fill="none"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--gold)" stroke-width="6" fill="none" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - pct)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
  }
  function streakNow() {
    const s = state.streak;
    if (!s.last) return 0;
    const diff = Math.round((new Date(today()) - new Date(s.last)) / 86400000);
    return diff <= 1 ? s.count : 0;
  }
  function bumpStreak() {
    const s = state.streak, d = today();
    if (s.last === d) return;
    const diff = s.last ? Math.round((new Date(d) - new Date(s.last)) / 86400000) : 99;
    s.count = diff === 1 ? s.count + 1 : 1;
    s.last = d;
  }

  // Path: every chapter is a unit of lessons, then a review, then an exam.
  function pathItems() {
    const items = [];
    course().chapters.forEach((ch, u) => {
      ch.lessons.forEach((id, i) => items.push({ kind: "lesson", id, unit: u, chapter: ch.id, index: i, count: ch.lessons.length }));
      if (exercises().reviews[state.language]?.[ch.id]) items.push({ kind: "review", id: "review-" + ch.id, unit: u, chapter: ch.id });
      if (exercises().exams[state.language]?.[ch.id]) items.push({ kind: "exam", id: "exam-" + ch.id, unit: u, chapter: ch.id });
    });
    return items;
  }
  function currentItemId() {
    const next = pathItems().find((it) => !done(it.id));
    return next?.id ?? null;
  }
  const unlocked = (id) => {
    const items = pathItems();
    const i = items.findIndex((it) => it.id === id);
    return i <= 0 || items.slice(0, i).every((it) => done(it.id));
  };

  // ---------- shell ----------
  let tab = "learn";
  function render() {
    document.documentElement.lang = state.language === "ps" ? "ps" : "fa";
    if (!state.language || !state.profile) return renderWelcome();
    app.innerHTML = `
      <div class="shell">
        <nav class="sidenav" aria-label="${esc(t().learn)}">
          <a class="logo" href="#" data-tab="learn"><img src="${window.MASCOT.images.wave}" alt=""><span>${esc(name(window.MASCOT.name))}</span></a>
          ${navButtons()}
        </nav>
        <main class="main">
          ${topStats("mobile-only")}
          <div class="content">${tab === "learn" ? renderPath() : tab === "friends" ? renderFriends() : renderProfile()}</div>
        </main>
        <aside class="rail">
          ${topStats()}
          ${railCard()}
          <div class="card goal-card">${goalRing(56)}<div><small>${esc(t().dailyGoal)}</small><strong>${fd(xpToday())} / ${fd(goal().xp)} XP</strong><span>${esc(t().onb.minutes(fd(goal().min)))}</span></div></div>
          <p class="rail-foot">${esc(t().footer)}</p>
        </aside>
        <nav class="bottomnav" aria-label="${esc(t().learn)}">${navButtons()}</nav>
      </div>
      <div class="popover" id="popover" hidden></div>`;
    bindShell();
    if (tab === "learn") requestAnimationFrame(() => document.querySelector(".node.current")?.scrollIntoView({ block: "center", behavior: "smooth" }));
  }

  function navButtons() {
    const b = (id, ic, label) => `<button class="nav-btn ${tab === id ? "active" : ""}" data-tab="${id}">${icon(ic)}<span>${esc(label)}</span></button>`;
    return b("learn", "home", t().learn) + b("friends", "users", t().friends) + b("profile", "user", t().profile);
  }

  function topStats(extra = "") {
    return `<div class="stats ${extra}">
      <button class="stat lang" data-tab="profile" title="${esc(t().language)}">${esc(t().langName)}</button>
      <span class="stat fire ${streakNow() ? "on" : ""}" title="${esc(t().streak)}">${icon("fire")}${fd(streakNow())}</span>
      <span class="stat goal" title="${esc(t().dailyGoal)}">${goalRing(30)}${fd(xpToday())}/${fd(goal().xp)}</span>
      <span class="stat gem" title="${esc(t().xp)}">${icon("gem")}${fd(state.xp)}</span>
    </div>`;
  }

  function railCard() {
    const cur = pathItems().find((it) => it.id === currentItemId());
    if (!cur) return `<div class="card rail-card done"><img src="${window.MASCOT.images.celebrate}" alt=""><p>${esc(t().courseDone)}</p></div>`;
    const ch = course().chapters[cur.unit];
    const g = cur.kind === "review" ? reviewGuide() : guideFor(ch.id);
    return `<div class="card rail-card">
      <img src="${g.image}" alt="${esc(name(g.name))}">
      <div><small>${esc(t().unit)} ${fd(cur.unit + 1)} · ${esc(name(g.name))}، ${esc(name(g.home))}</small>
      <strong>${esc(ch.title)}</strong></div>
      <button class="btn primary" data-start="${cur.id}">${esc(t().start)}</button>
    </div>`;
  }

  function bindShell() {
    app.querySelectorAll("[data-tab]").forEach((el) => el.addEventListener("click", (e) => { e.preventDefault(); tab = el.dataset.tab; render(); window.scrollTo({ top: 0 }); }));
    app.querySelectorAll("[data-start]").forEach((el) => el.addEventListener("click", () => startItem(el.dataset.start)));
    app.querySelectorAll(".node").forEach((el) => el.addEventListener("click", (e) => { e.stopPropagation(); openPopover(el); }));
    app.querySelectorAll("[data-lang]").forEach((el) => el.addEventListener("click", () => { state.language = el.dataset.lang; save(); render(); }));
    app.querySelectorAll("[data-course]").forEach((el) => el.addEventListener("click", () => { state.course = el.dataset.course; save(); render(); window.scrollTo({ top: 0 }); }));
    app.querySelectorAll("[data-goal]").forEach((el) => el.addEventListener("click", () => { state.profile.goal = Number(el.dataset.goal); save(); render(); }));
    app.querySelector("#resetProgress")?.addEventListener("click", () => {
      if (!confirm(t().resetConfirm)) return;
      state.completed = []; state.xp = 0; state.streak = { count: 0, last: "" }; state.profile = null; state.today = { date: "", xp: 0 }; state.language = null; state.course = "code"; tab = "learn"; save(); render();
    });
    document.addEventListener("click", closePopover, { once: true });
  }

  // ---------- welcome ----------
  // Barfi asks a few friendly questions on the first visit, like Duolingo's onboarding.
  let onb = null;
  function renderWelcome() {
    if (!onb) onb = { course: state.course || "code", step: state.language ? 1 : 0, name: state.profile?.name || "", level: null, reason: null, goal: 1, start: 0 };
    const steps = ["lang", "course", "name", "level", "reason", "goal", ...(onb.level === 2 ? ["start"] : []), "done"];
    const key = steps[onb.step];
    if (key === "lang") {
      app.innerHTML = `
      <section class="welcome">
        <img class="welcome-mascot bob" src="${window.MASCOT.images.wave}" alt="${esc(window.MASCOT.name.fa)}">
        <h1>برفی <span>Barfi</span></h1>
        <p class="welcome-lead">${esc(UI.fa.hello)}<br><span lang="ps">${esc(UI.ps.hello)}</span></p>
        <p class="welcome-sub">${esc(UI.fa.helloSub)}</p>
        <h2>${esc(UI.fa.chooseLang)} <span lang="ps">· ${esc(UI.ps.chooseLang)}</span></h2>
        <div class="lang-choices">
          <button class="lang-card" data-pick="fa"><span class="lang-big">دری</span><small>Dari</small></button>
          <button class="lang-card" data-pick="ps" lang="ps"><span class="lang-big">پښتو</span><small>Pashto</small></button>
        </div>
        <div class="welcome-friends">${window.CHARACTERS.map((c) => `<img src="${c.image}" alt="${esc(c.name.fa)}" title="${esc(c.name.fa)} · ${esc(c.home.fa)}">`).join("")}</div>
      </section>`;
      app.querySelectorAll("[data-pick]").forEach((b) => b.addEventListener("click", () => { state.language = b.dataset.pick; document.documentElement.lang = state.language; onb.step = 1; renderWelcome(); }));
      return;
    }
    const o = t().onb;
    const pct = Math.round((onb.step / (steps.length - 1)) * 100);
    const option = (i, sel, emoji, title, sub = "") => `<button class="choice opt ${sel === i ? "selected" : ""}" data-opt="${i}"><span class="opt-emoji">${emoji}</span><span><strong>${esc(title)}</strong>${sub ? `<small>${esc(sub)}</small>` : ""}</span></button>`;
    let q = "", body = "", ready = true, img = window.MASCOT.images.wave;
    if (key === "course") { q = o.courseQ ?? t().courseQ; body = `<div class="choices">${["code", "en"].map((k, i) => option(i, onb.course === k ? i : -1, ...t().courses[k])).join("")}</div>`; }
    if (key === "name") { q = o.nameQ; body = `<input class="answer-input name-input" id="nameInput" maxlength="24" autocomplete="given-name" placeholder="${esc(o.namePh)}" value="${esc(onb.name)}" dir="auto">`; ready = !!onb.name.trim(); }
    if (key === "level") { q = onb.course === "en" ? t().levelQEn(onb.name) : o.levelQ(onb.name); body = `<div class="choices">${(onb.course === "en" ? t().levelsEn : o.levels).map((l, i) => option(i, onb.level, ...l)).join("")}</div>`; ready = onb.level !== null; }
    if (key === "reason") { q = o.reasonQ; body = `<div class="choices">${o.reasons.map((r, i) => option(i, onb.reason, ...r)).join("")}</div>`; ready = onb.reason !== null; }
    if (key === "goal") { q = o.goalQ; body = `<div class="choices">${GOALS.map((g, i) => `<button class="choice opt goal-opt ${onb.goal === i ? "selected" : ""}" data-opt="${i}"><strong>${esc(o.minutes(fd(g.min)))}</strong><small>${esc(o.goals[i])}</small></button>`).join("")}</div>`; }
    if (key === "start") { q = o.startQ; body = `<div class="choices">${o.starts.map((st, i) => option(i, onb.start, ...st)).join("")}</div>`; }
    if (key === "done") { img = window.MASCOT.images.celebrate; q = `${o.doneTitle(onb.name)} ${o.reasonReply[onb.reason ?? 3]}`; body = `<p class="onb-sub">${esc(o.doneSub(fd(GOALS[onb.goal].min)))}</p><div class="welcome-friends">${window.CHARACTERS.map((c) => `<img src="${c.image}" alt="${esc(name(c.name))}" title="${esc(name(c.name))} · ${esc(name(c.home))}">`).join("")}</div>`; }
    app.innerHTML = `<div class="session onb">
      <header class="session-top"><button class="icon-btn back" id="onbBack" aria-label="${esc(o.back)}">${onb.step > 0 ? "→" : ""}</button><div class="progress"><span style="width:${pct}%"></span></div></header>
      <div class="session-body">
        <div class="speech big ${key === "done" ? "done" : ""}"><img src="${img}" alt="${esc(name(window.MASCOT.name))}"><div class="bubble"><strong class="q">${esc(q)}</strong></div></div>
        ${body}
      </div>
      <footer class="session-foot"><button class="btn primary wide" id="onbNext" ${ready ? "" : "disabled"}>${esc(key === "done" ? t().startCourse : t().continue)}</button></footer>
    </div>`;
    const next = document.getElementById("onbNext");
    const input = document.getElementById("nameInput");
    if (input) { input.focus(); input.addEventListener("input", () => { onb.name = input.value; next.disabled = !input.value.trim(); }); input.addEventListener("keydown", (e) => { if (e.key === "Enter" && input.value.trim()) next.click(); }); }
    app.querySelectorAll("[data-opt]").forEach((b) => b.addEventListener("click", () => {
      const v = Number(b.dataset.opt);
      if (key === "course") { onb.course = v ? "en" : "code"; state.course = onb.course; } if (key === "level") onb.level = v; if (key === "reason") onb.reason = v; if (key === "goal") onb.goal = v; if (key === "start") onb.start = v;
      app.querySelectorAll("[data-opt]").forEach((x) => x.classList.toggle("selected", x === b)); next.disabled = false;
    }));
    document.getElementById("onbBack").addEventListener("click", () => { if (onb.step > 0) { onb.step--; if (onb.step === 0) state.language = null; renderWelcome(); } });
    next.addEventListener("click", () => {
      if (key !== "done") { onb.name = onb.name.trim(); onb.step++; return renderWelcome(); }
      state.course = onb.course; state.profile = { name: onb.name, level: onb.level, reason: onb.reason, goal: onb.goal };
      if (onb.level === 2 && onb.start === 1) pathItems().filter((it) => it.unit === 0).forEach((it) => { if (!done(it.id)) state.completed.push(it.id); });
      onb = null; save(); render();
    });
  }

  // ---------- path ----------
  const OFFSETS = [0, 44, 70, 44, 0, -44, -70, -44];
  function renderPath() {
    const items = pathItems();
    const current = currentItemId();
    const greet = `<div class="greet"><img src="${window.MASCOT.images.wave}" alt=""><div class="bubble"><strong>${esc(t().hiName(state.profile.name))}</strong>${esc(xpToday() >= goal().xp ? t().goalDone : `${t().dailyGoal}: ${fd(xpToday())} / ${fd(goal().xp)} XP`)}</div></div>`;
    const switcher = `<div class="course-switch" role="tablist">${["code", "en"].map((k) => `<button role="tab" class="${state.course === k ? "active" : ""}" data-course="${k}"><span>${t().courses[k][0]}</span>${esc(t().courses[k][1])}</button>`).join("")}</div>`;
    return switcher + greet + course().chapters.map((ch, u) => {
      const g = guideFor(ch.id);
      const unitItems = items.filter((it) => it.unit === u);
      const color = UNIT_COLORS[u % UNIT_COLORS.length], shade = UNIT_SHADES[u % UNIT_SHADES.length];
      const nodes = unitItems.map((it, i) => {
        const status = done(it.id) ? "done" : it.id === current ? "current" : "locked";
        const ic = status === "locked" ? (it.kind === "exam" ? "trophy" : "lock") : status === "done" && it.kind === "lesson" ? "check" : it.kind === "exam" ? "trophy" : it.kind === "review" ? "dumbbell" : "star";
        return `<div class="node-row" style="--x:${OFFSETS[i % OFFSETS.length]}px">
          ${status === "current" ? `<span class="start-bubble">${esc(t().start)}</span>` : ""}
          <button class="node ${status} ${it.kind}" data-id="${it.id}" aria-label="${esc(itemTitle(it))}">${icon(ic)}</button>
        </div>`;
      }).join("");
      const side = u % 2 === 0 ? "left" : "right";
      return `<section class="unit" style="--unit:${color};--unit-shade:${shade}">
        <header class="unit-banner">
          <div><small>${esc(t().unit)} ${fd(u + 1)}</small><h2>${esc(ch.title)}</h2><p>${esc(ch.description)}</p></div>
          <img src="${g.image}" alt="${esc(name(g.name))}" title="${esc(name(g.name))} · ${esc(name(g.home))}">
        </header>
        <div class="unit-path">
          ${nodes}
          <img class="path-mascot ${side}" src="${u === 0 ? window.MASCOT.images.wave : g.image}" alt="" aria-hidden="true">
        </div>
      </section>`;
    }).join("") + (current ? "" : `<div class="course-done"><img src="${window.MASCOT.images.celebrate}" alt=""><p>${esc(t().courseDone)}</p></div>`);
  }

  function itemTitle(it) {
    if (it.kind === "lesson") return course().lessons[it.id].title;
    return it.kind === "review" ? t().review : t().exam;
  }

  function openPopover(node) {
    const pop = document.getElementById("popover");
    const it = pathItems().find((x) => x.id === node.dataset.id);
    const isOpen = !unlocked(it.id);
    const color = UNIT_COLORS[it.unit % UNIT_COLORS.length];
    const sub = it.kind === "lesson" ? t().lessonOf(fd(it.index + 1), fd(it.count)) : course().chapters[it.unit].title;
    const xp = done(it.id) ? XP.replay : XP[it.kind];
    pop.style.setProperty("--unit", isOpen ? "#e5e5e5" : color);
    pop.className = "popover" + (isOpen ? " locked" : "");
    pop.innerHTML = `<strong>${esc(itemTitle(it))}</strong><p>${esc(isOpen ? t().lockedHint : sub)}</p>
      ${isOpen ? `<button class="btn" disabled>${esc(t().locked)}</button>` : `<button class="btn white" data-go="${it.id}">${esc(done(it.id) ? t().practice : t().start)} +${fd(xp)} XP</button>`}`;
    const r = node.getBoundingClientRect();
    pop.hidden = false;
    const w = pop.offsetWidth;
    pop.style.top = `${r.bottom + window.scrollY + 12}px`;
    pop.style.left = `${Math.max(12, Math.min(window.innerWidth - w - 12, r.left + r.width / 2 - w / 2))}px`;
    pop.style.setProperty("--arrow", `${r.left + r.width / 2 - parseFloat(pop.style.left)}px`);
    pop.querySelector("[data-go]")?.addEventListener("click", () => startItem(it.id));
    pop.addEventListener("click", (e) => e.stopPropagation());
    setTimeout(() => document.addEventListener("click", closePopover, { once: true }), 0);
  }
  function closePopover() { const p = document.getElementById("popover"); if (p) p.hidden = true; }

  // ---------- friends & profile ----------
  function renderFriends() {
    const m = window.MASCOT;
    const unitName = (c) => {
      const nums = course().chapters.map((ch, i) => (guideFor(ch.id) === c ? fd(i + 1) : null)).filter(Boolean);
      return `${t().courses[state.course || "code"][1]} · ${t().guides} ${t().unit} ${nums.join("، ")}`;
    };
    return `<h1 class="page-title">${esc(t().friendsTitle)}</h1><p class="page-sub">${esc(t().friendsSub)}</p>
      <article class="card friend mascot-card"><img src="${m.images.wave}" alt=""><div><h3>${esc(name(m.name))}</h3><p>${esc(name(m.bio))}</p></div></article>
      <div class="friends-grid">${window.CHARACTERS.map((c) => `
        <article class="card friend"><img src="${c.image}" alt="${esc(name(c.name))}">
          <div><h3>${esc(name(c.name))} <small>${esc(name(c.home))}</small></h3><p>${esc(name(c.bio))}</p><span class="tag">${esc(unitName(c))}</span></div>
        </article>`).join("")}</div>`;
  }

  function renderProfile() {
    const lessonsDone = Object.keys(course().lessons).filter(done).length;
    const unitsDone = course().chapters.filter((ch) => done("exam-" + ch.id)).length;
    const box = (ic, val, label, cls) => `<div class="card stat-box ${cls}">${icon(ic)}<strong>${fd(val)}</strong><span>${esc(label)}</span></div>`;
    return `<h1 class="page-title">${esc(t().profile)}</h1>
      <h2 class="section-title">${esc(t().stats)}</h2>
      <div class="stat-grid">${box("fire", streakNow(), t().streak, "fire")}${box("gem", state.xp, t().xp, "gem")}${box("star", lessonsDone, t().lessons, "star")}${box("trophy", unitsDone, t().units, "trophy")}</div>
      <div class="card profile-head"><img src="${window.MASCOT.images.wave}" alt=""><div><strong>${esc(state.profile.name)}</strong><span>${esc(t().onb.reasons[state.profile.reason ?? 3][0] + " " + t().onb.reasons[state.profile.reason ?? 3][1])}</span></div></div>
      <h2 class="section-title">${esc(t().changeGoal)}</h2>
      <div class="goal-chips">${GOALS.map((g, i) => `<button class="chip-btn ${i === (state.profile.goal ?? 1) ? "active" : ""}" data-goal="${i}"><strong>${esc(t().onb.goals[i])}</strong><small>${esc(t().onb.minutes(fd(g.min)))}</small></button>`).join("")}</div>
      <h2 class="section-title">${esc(t().language)}</h2>
      <div class="lang-choices small">
        <button class="lang-card ${state.language === "fa" ? "active" : ""}" data-lang="fa"><span class="lang-big">دری</span></button>
        <button class="lang-card ${state.language === "ps" ? "active" : ""}" data-lang="ps"><span class="lang-big">پښتو</span></button>
      </div>
      <button class="btn danger-outline" id="resetProgress">${esc(t().reset)}</button>`;
  }

  // ---------- sessions ----------
  let session = null;

  function normalizeQuestion(q, fromExam = false) {
    if (fromExam) return { type: q.type, prompt: q.q, options: q.o, answer: q.a, speak: q.speak };
    return { type: q.type, prompt: q.question, intro: q.intro, options: q.options, answer: q.type === "mcq" && q.correct !== undefined ? q.correct : q.answer, success: q.success, retry: q.retry, speak: q.speak };
  }

  function buildLesson(it) {
    const lesson = course().lessons[it.id];
    const steps = [];
    steps.push({ kind: "intro", lesson });
    if (lesson.concept?.length) steps.push({ kind: "concept", lesson });
    (lesson.sections || []).forEach((s) => steps.push({ kind: "section", section: s }));
    if (it.index === 0 && !isEn()) steps.push({ kind: "diagram", chapter: it.chapter });
    if (lesson.demo) steps.push({ kind: "demo", demo: lesson.demo });
    if (lesson.challenge) steps.push({ kind: "question", q: normalizeQuestion({ ...lesson.challenge, type: "mcq" }) });
    (exercises().practice[state.language]?.[it.id] || []).forEach((q) => steps.push({ kind: "question", q: normalizeQuestion(q) }));
    return steps;
  }
  function buildReview(it) {
    const data = exercises().reviews[state.language][it.chapter];
    return [{ kind: "match", data }, { kind: "order", data }];
  }
  function buildExam(it) {
    return exercises().exams[state.language][it.chapter].map((q) => ({ kind: "question", q: normalizeQuestion(q, true), exam: true }));
  }

  function startItem(id) {
    closePopover();
    if (!unlocked(id)) return;
    const it = pathItems().find((x) => x.id === id);
    const steps = it.kind === "lesson" ? buildLesson(it) : it.kind === "review" ? buildReview(it) : buildExam(it);
    const guide = it.kind === "review" ? reviewGuide() : guideFor(it.chapter);
    session = { it, steps, pos: 0, hearts: MAX_HEARTS, mistakes: 0, answered: 0, correctCount: 0, started: Date.now(), guide, total: steps.length };
    renderStep();
  }

  function sessionShell(inner, footer) {
    const progress = Math.round((session.pos / session.total) * 100);
    const exam = session.it.kind === "exam";
    app.innerHTML = `
      <div class="session ${session.it.kind}">
        <header class="session-top">
          <button class="icon-btn" id="quit" aria-label="${esc(t().quit)}">${icon("close")}</button>
          <div class="progress"><span style="width:${progress}%"></span></div>
          ${exam ? `<span class="exam-count">${fd(session.pos + 1)}/${fd(session.total)}</span>` : `<span class="hearts" title="${esc(t().heartsLabel)}">${icon("heart")}${fd(session.hearts)}</span>`}
        </header>
        <div class="session-body">${inner}</div>
        <footer class="session-foot" id="foot">${footer}</footer>
      </div>`;
    document.getElementById("quit").addEventListener("click", confirmQuit);
  }

  function confirmQuit() {
    const sheet = document.createElement("div");
    sheet.className = "modal";
    sheet.innerHTML = `<div class="modal-card"><img src="${window.MASCOT.images.think}" alt=""><h3>${esc(t().quitTitle)}</h3><p>${esc(t().quitSub)}</p>
      <button class="btn primary" data-keep>${esc(t().keepLearning)}</button><button class="btn ghost danger" data-leave>${esc(t().quit)}</button></div>`;
    document.body.appendChild(sheet);
    sheet.querySelector("[data-keep]").onclick = () => sheet.remove();
    sheet.querySelector("[data-leave]").onclick = () => { sheet.remove(); session = null; render(); };
  }

  const speech = (text, img) => `<div class="speech"><img src="${img}" alt=""><div class="bubble">${text}</div></div>`;

  function renderStep() {
    const step = session.steps[session.pos];
    if (!step) return finish();
    const g = session.guide;
    const cont = `<button class="btn primary wide" id="next">${esc(t().continue)}</button>`;
    if (step.kind === "intro") {
      sessionShell(`<p class="kicker">${esc(t().intro)}</p><h1 class="step-title">${esc(step.lesson.title)}</h1>
        ${speech(`<strong>${esc(name(g.name))}</strong>${esc(step.lesson.lead)}`, g.image)}`, cont);
    } else if (step.kind === "concept") {
      sessionShell(`<p class="kicker">${esc(t().newWords)}</p><h1 class="step-title">${esc(step.lesson.title)}</h1>
        <div class="concepts">${step.lesson.concept.map(([emoji, title, desc]) => `<div class="concept"><span class="emoji">${esc(emoji)}</span><strong ${isEn() ? 'dir="ltr"' : ""}>${esc(title)}${isEn() ? sayBtn(title) : ""}</strong><p>${esc(desc)}</p></div>`).join("")}</div>`, cont);
    } else if (step.kind === "section") {
      const s = step.section;
      sessionShell(`<h1 class="step-title">${esc(s.title)}</h1>
        ${speech(esc(s.text), g.image)}
        ${s.steps?.length ? `<div class="example"><span class="label">${esc(t().example)}: ${esc(s.exampleTitle || "")}</span><ol>${s.steps.map((x) => isEn() ? `<li class="en-line"><span dir="ltr">${sayBtn(x.split(" — ")[0])}${esc(x.split(" — ")[0])}</span><small>${esc(x.split(" — ")[1] || "")}</small></li>` : `<li dir="auto">${esc(x)}</li>`).join("")}</ol></div>` : ""}`, cont);
    } else if (step.kind === "diagram" || step.kind === "demo") {
      const html = step.kind === "diagram" ? window.Interactive.diagram(step.chapter, state.language) : window.Interactive.demo(step.demo, state.language);
      if (!html) { session.pos++; session.total--; return renderStep(); }
      sessionShell(`<p class="kicker">${esc(t().tryIt)}</p><div class="try-it">${html}</div>`, cont);
      window.Interactive.bind(app.querySelector(".try-it"), step.chapter, state.language);
    } else if (step.kind === "question") {
      return renderQuestion(step);
    } else if (step.kind === "match") {
      return renderMatch(step);
    } else if (step.kind === "order") {
      return renderOrder(step);
    }
    document.getElementById("next")?.addEventListener("click", advance);
  }

  function advance() { session.pos++; renderStep(); }

  // ----- questions -----
  function renderQuestion(step) {
    const q = step.q;
    const heading = q.type === "tf" ? t().trueOrFalse : q.type === "fill" ? t().fillBlank : t().chooseAnswer;
    let control = "";
    if (q.type === "mcq") {
      control = `<div class="choices">${q.options.map((o, i) => `<button class="choice" data-v="${i}"><span class="key">${fd(i + 1)}</span><span dir="auto">${esc(o)}</span></button>`).join("")}</div>`;
    } else if (q.type === "tf") {
      control = `<div class="choices tf"><button class="choice" data-v="true"><span class="tf-ic ok">${icon("check")}</span>${esc(t().true)}</button><button class="choice" data-v="false"><span class="tf-ic no">${icon("close")}</span>${esc(t().false)}</button></div>`;
    } else {
      control = `<input class="answer-input" id="answer" type="text" autocomplete="off" placeholder="${esc(t().typeAnswer)}" dir="auto">`;
    }
    sessionShell(`<p class="kicker">${esc(heading)}</p>
      ${speech(`${q.intro ? `<small>${esc(q.intro)}</small>` : ""}${q.speak ? sayBtn(q.speak, true) : ""}<strong class="q">${esc(q.prompt)}</strong>`, step.exam ? window.MASCOT.images.wave : session.guide.image)}
      ${control}`, `<button class="btn primary wide" id="check" disabled>${esc(t().check)}</button>`);
    if (q.speak) setTimeout(() => say(q.speak), 250);
    let value = null;
    const check = document.getElementById("check");
    app.querySelectorAll(".choice").forEach((b) => b.addEventListener("click", () => {
      if (session.locked) return;
      app.querySelectorAll(".choice").forEach((x) => x.classList.toggle("selected", x === b));
      value = b.dataset.v; check.disabled = false;
    }));
    const input = document.getElementById("answer");
    input?.addEventListener("input", () => { value = input.value; check.disabled = !norm(value); });
    input?.focus();
    session.locked = false;
    check.addEventListener("click", () => { if (value !== null && !session.locked) grade(step, value); });
    keyHandler = (e) => {
      if (session?.locked) return;
      if (/^[1-9]$/.test(e.key) && q.type === "mcq") app.querySelectorAll(".choice")[Number(e.key) - 1]?.click();
      if (e.key === "Enter" && !check.disabled) check.click();
    };
  }

  function isCorrect(q, value) {
    if (q.type === "mcq") return Number(value) === Number(q.answer);
    if (q.type === "tf") return String(q.answer) === String(value);
    const answers = Array.isArray(q.answer) ? q.answer : [q.answer];
    return answers.some((a) => norm(a) === norm(value));
  }
  function answerText(q) {
    if (q.type === "mcq") return q.options[q.answer];
    if (q.type === "tf") return q.answer ? t().true : t().false;
    return Array.isArray(q.answer) ? q.answer[0] : q.answer;
  }

  function grade(step, value) {
    session.locked = true;
    const q = step.q, ok = isCorrect(q, value);
    session.answered++;
    if (ok) session.correctCount++;
    app.querySelectorAll(".choice").forEach((b) => {
      b.disabled = true;
      if (b.classList.contains("selected")) b.classList.add(ok ? "right" : "wrong");
    });
    const input = document.getElementById("answer"); if (input) { input.disabled = true; input.classList.add(ok ? "right" : "wrong"); }
    if (!ok) {
      session.mistakes++;
      if (!step.exam) {
        session.hearts--;
        session.steps.push({ ...step, retryItem: true }); // ask again at the end, like Duolingo
        session.total++;
      }
    }
    feedback(ok, ok ? q.success : `${esc(answerText(q))}`, ok ? "" : q.retry);
  }

  function feedback(ok, message, hint = "") {
    const foot = document.getElementById("foot");
    const hearts = app.querySelector(".hearts");
    if (hearts) { hearts.innerHTML = `${icon("heart")}${fd(session.hearts)}`; if (!ok) hearts.classList.add("shake"); }
    foot.className = "session-foot " + (ok ? "good" : "bad");
    foot.innerHTML = `<div class="fb">
        <span class="fb-ic">${icon(ok ? "check" : "close")}</span>
        <div><strong>${esc(ok ? pick(t().correct) : t().wrongTitle)}</strong>
        ${ok ? (message ? `<p>${esc(message)}</p>` : "") : `<p class="ans" dir="auto">${message}</p>${hint ? `<p>${esc(hint)}</p>` : `<p>${esc(t().wrongHint)}</p>`}`}</div>
      </div><button class="btn wide ${ok ? "primary" : "danger"}" id="next">${esc(t().continue)}</button>`;
    const next = document.getElementById("next");
    next.focus();
    next.addEventListener("click", () => {
      if (session.hearts <= 0) return outOfHearts();
      advance();
    });
    keyHandler = (e) => { if (e.key === "Enter") next.click(); };
  }

  // ----- review: matching pairs -----
  function renderMatch(step) {
    const pairs = step.data.pairs;
    const left = shuffle(pairs.map((p, i) => ({ i, text: p[0] })));
    const right = shuffle(pairs.map((p, i) => ({ i, text: p[1] })));
    sessionShell(`<p class="kicker">${esc(step.data.title)}</p><h1 class="step-title">${esc(t().matchTitle)}</h1>
      <div class="match">
        <div>${left.map((x) => `<button class="choice tile" data-side="l" data-i="${x.i}" dir="auto">${esc(x.text)}</button>`).join("")}</div>
        <div>${right.map((x) => `<button class="choice tile" data-side="r" data-i="${x.i}" dir="auto">${esc(x.text)}</button>`).join("")}</div>
      </div>`, `<span class="foot-hint">${fd(0)} / ${fd(pairs.length)}</span>`);
    let sel = { l: null, r: null }, matched = 0;
    app.querySelectorAll(".tile").forEach((b) => b.addEventListener("click", () => {
      const side = b.dataset.side;
      app.querySelectorAll(`.tile[data-side="${side}"]`).forEach((x) => x.classList.remove("selected"));
      b.classList.add("selected"); sel[side] = b;
      if (!sel.l || !sel.r) return;
      const [l, r] = [sel.l, sel.r]; sel = { l: null, r: null };
      session.answered++;
      if (l.dataset.i === r.dataset.i) {
        session.correctCount++; matched++;
        [l, r].forEach((x) => { x.classList.remove("selected"); x.classList.add("right"); x.disabled = true; });
        app.querySelector(".foot-hint").textContent = `${fd(matched)} / ${fd(pairs.length)}`;
        if (matched === pairs.length) setTimeout(() => feedback(true, step.data.intro), 300);
      } else {
        session.mistakes++; session.hearts--;
        [l, r].forEach((x) => { x.classList.remove("selected"); x.classList.add("wrong"); setTimeout(() => x.classList.remove("wrong"), 600); });
        const hearts = app.querySelector(".hearts"); hearts.innerHTML = `${icon("heart")}${fd(session.hearts)}`;
        hearts.classList.remove("shake"); void hearts.offsetWidth; hearts.classList.add("shake");
        if (session.hearts <= 0) setTimeout(outOfHearts, 500);
      }
    }));
  }

  // ----- review: put steps in order (word bank) -----
  function renderOrder(step) {
    const correct = step.data.order;
    const bank = shuffle(correct.map((text, i) => ({ text, i })));
    let chosen = [];
    sessionShell(`<p class="kicker">${esc(t().orderTitle)}</p><h1 class="step-title">${esc(step.data.orderTitle)}</h1>
      ${speech(esc(t().orderHint), session.guide.image)}
      <div class="answer-line" id="line" ${isEn() ? 'dir="ltr"' : ""}></div>
      <div class="bank" id="bank" ${isEn() ? 'dir="ltr"' : ""}></div>`, `<button class="btn primary wide" id="check" disabled>${esc(t().check)}</button>`);
    const draw = () => {
      document.getElementById("line").innerHTML = chosen.map((x, k) => `<button class="chip" data-k="${k}"><b>${fd(k + 1)}</b>${esc(x.text)}</button>`).join("");
      document.getElementById("bank").innerHTML = bank.map((x) => `<button class="chip ${chosen.includes(x) ? "used" : ""}" data-i="${x.i}" ${chosen.includes(x) ? "disabled" : ""}>${esc(x.text)}</button>`).join("");
      document.getElementById("check").disabled = chosen.length !== correct.length;
      app.querySelectorAll("#line .chip").forEach((c) => c.addEventListener("click", () => { if (session.locked) return; chosen.splice(Number(c.dataset.k), 1); draw(); }));
      app.querySelectorAll("#bank .chip").forEach((c) => c.addEventListener("click", () => { if (session.locked) return; chosen.push(bank.find((x) => x.i === Number(c.dataset.i))); draw(); }));
    };
    draw();
    session.locked = false;
    document.getElementById("check").addEventListener("click", () => {
      session.locked = true; session.answered++;
      const ok = chosen.every((x, k) => x.i === k);
      if (ok) { session.correctCount++; return feedback(true, ""); }
      session.mistakes++; session.hearts--;
      const fb = correct.map((x, k) => `${fd(k + 1)}. ${esc(x)}`).join("<br>");
      feedback(false, fb, "");
      document.getElementById("next").onclick = null;
      document.getElementById("next").addEventListener("click", (e) => {
        e.stopImmediatePropagation();
        if (session.hearts <= 0) return outOfHearts();
        renderOrder(step); // try the order again
      }, { capture: true });
    });
    keyHandler = (e) => { const c = document.getElementById("check"); if (e.key === "Enter" && c && !c.disabled) c.click(); };
  }

  // ----- end screens -----
  function outOfHearts() {
    const it = session.it;
    app.innerHTML = `<section class="end-screen">
      <img class="end-mascot" src="${window.MASCOT.images.think}" alt="">
      <h1>${esc(t().outOfHearts)}</h1><p>${esc(t().outOfHeartsSub)}</p>
      <div class="end-actions"><button class="btn primary wide" id="again">${esc(t().tryAgain)}</button>
      <button class="btn ghost wide" id="home">${esc(t().backHome)}</button></div></section>`;
    document.getElementById("again").onclick = () => startItem(it.id);
    document.getElementById("home").onclick = () => { session = null; render(); };
  }

  function finish() {
    const it = session.it;
    const accuracy = session.answered ? Math.round((session.correctCount / session.answered) * 100) : 100;
    const secs = Math.round((Date.now() - session.started) / 1000);
    const passed = it.kind !== "exam" || accuracy >= PASS_PERCENT;
    let earned = 0;
    if (passed) {
      earned = done(it.id) ? XP.replay : XP[it.kind];
      if (!done(it.id)) state.completed.push(it.id);
      // Passing a review also opens the rest of its unit, as in the old version.
      if (it.kind === "review" && session.mistakes <= 2) course().chapters.find((c) => c.id === it.chapter).lessons.forEach((id) => { if (!done(id)) state.completed.push(id); });
      state.xp += earned;
      const before = xpToday(); addToday(earned); session.goalHit = before < goal().xp && xpToday() >= goal().xp;
      bumpStreak();
      save();
    }
    const title = it.kind === "exam" ? (passed ? t().examPassed : t().examFailed) : it.kind === "review" ? t().reviewDone : t().lessonDone;
    const time = `${fd(Math.floor(secs / 60))}:${fd(String(secs % 60).padStart(2, "0"))}`;
    app.innerHTML = `<section class="end-screen ${passed ? "win" : ""}">
      ${passed ? '<div class="confetti" aria-hidden="true">' + Array.from({ length: 24 }, (_, i) => `<i style="--i:${i}"></i>`).join("") + "</div>" : ""}
      <img class="end-mascot ${passed ? "bounce" : ""}" src="${passed ? window.MASCOT.images.celebrate : window.MASCOT.images.think}" alt="">
      <h1>${esc(title)}</h1>
      ${it.kind === "exam" ? `<p>${esc(t().score(fd(session.correctCount), fd(session.answered)))}</p>` : ""}
      ${session.goalHit ? `<p class="goal-hit">${goalRing(28)} ${esc(t().goalDone)}</p>` : ""}
      <div class="end-stats">
        <div class="end-stat gold"><span>${esc(t().totalXp)}</span><strong>${icon("gem")}${fd(earned)}</strong></div>
        <div class="end-stat green"><span>${esc(t().accuracy)}</span><strong>${fd(accuracy)}٪</strong></div>
        <div class="end-stat blue"><span>${esc(t().time)}</span><strong>${time}</strong></div>
      </div>
      <div class="end-actions">
        ${passed ? "" : `<button class="btn ghost wide" id="again">${esc(t().tryAgain)}</button>`}
        <button class="btn primary wide" id="home">${esc(t().continue)}</button>
      </div></section>`;
    document.getElementById("home").onclick = () => { session = null; tab = "learn"; render(); };
    document.getElementById("again")?.addEventListener("click", () => startItem(it.id));
    keyHandler = (e) => { if (e.key === "Enter") document.getElementById("home").click(); };
  }

  let keyHandler = null;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { if (document.querySelector(".modal")) document.querySelector(".modal").remove(); else closePopover(); return; }
    if (session && keyHandler && !document.querySelector(".modal")) keyHandler(e);
  });

  render();
})();
