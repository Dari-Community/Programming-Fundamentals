// Barfi English: a beginner English course taught in Dari or Pashto.
// Each lesson is a small word list and three sentences; practice, reviews and exams are built from them.
(() => {
  // word: [emoji, English, Dari, Pashto]   sentence: [English, Dari, Pashto]
  const UNITS = [
    { id: "en-01", title: ["سلام و آشنایی", "سلام او پېژندنه"], desc: ["سلام کن، خودت را معرفی کن و احوال بپرس.", "سلام وکړه، ځان وروپېژنه او روغبړ وکړه."], lessons: [
      { id: "en-hello", title: ["سلام و خداحافظ", "سلام او په مخه دې ښه"],
        lead: ["اولین کلمه‌های انگلیسی را با برفی یاد بگیر. این‌ها را هر روز می‌شنوی!", "لومړۍ انګلیسي کلمې له برفي سره زده کړه. دا هره ورځ اورې!"],
        words: [["👋", "Hello", "سلام", "سلام"], ["🌅", "Good morning", "صبح بخیر", "سهار مو پخیر"], ["🙏", "Thank you", "تشکر", "مننه"], ["🚶", "Goodbye", "خداحافظ", "په مخه دې ښه"]],
        sentences: [["Hello, Ali!", "سلام، علی!", "سلام، علي!"], ["Good morning, teacher.", "صبح بخیر، معلم صاحب.", "سهار مو پخیر، ښوونکیه."], ["Thank you very much.", "بسیار تشکر.", "ډېره مننه."]] },
      { id: "en-name", title: ["خودت را معرفی کن", "ځان وروپېژنه"],
        lead: ["با سه جملهٔ کوتاه می‌توانی خودت را به هر کسی معرفی کنی.", "په درې لنډو جملو کولای شې ځان هر چا ته وروپېژنې."],
        words: [["🙋", "I am", "من هستم", "زه یم"], ["📛", "My name is", "نام من … است", "زما نوم … دی"], ["🌍", "I am from", "من از … هستم", "زه د … یم"], ["🤝", "Nice to meet you", "از دیدنت خوشحالم", "ستا په لیدو خوښ شوم"]],
        sentences: [["My name is Gulnaz.", "نام من گلناز است.", "زما نوم ګلناز دی."], ["I am from Herat.", "من از هرات هستم.", "زه د هرات یم."], ["Nice to meet you, Aryan.", "از دیدنت خوشحالم، آرین.", "ستا په لیدو خوښ شوم، آرین."]] },
      { id: "en-howareyou", title: ["احوال‌پرسی", "روغبړ"],
        lead: ["بعد از سلام، احوال می‌پرسیم. ببین چطور جواب بدهی.", "له سلام وروسته روغبړ کوو. وګوره څنګه ځواب ورکړې."],
        words: [["❓", "How are you?", "چطور هستی؟", "څنګه یې؟"], ["😊", "I am fine", "من خوبم", "زه ښه یم"], ["👍", "Good", "خوب", "ښه"], ["😴", "Tired", "خسته", "ستړی"]],
        sentences: [["How are you, Gulnaz?", "چطور هستی، گلناز؟", "څنګه یې، ګلنازې؟"], ["I am fine, thank you.", "خوبم، تشکر.", "ښه یم، مننه."], ["I am tired today.", "امروز خسته هستم.", "نن ستړی یم."]] },
    ] },
    { id: "en-02", title: ["اعداد و رنگ‌ها", "عددونه او رنګونه"], desc: ["تا ده بشمار و رنگ‌های دور و برت را نام ببر.", "تر لسو پورې وشمېره او شاوخوا رنګونه نوم کړه."], lessons: [
      { id: "en-numbers1", title: ["اعداد ۱ تا ۵", "عددونه ۱ تر ۵"],
        lead: ["شمردن به انگلیسی آسان است. از یک تا پنج شروع کنیم.", "په انګلیسي شمېرل اسانه دي. له یو تر پنځو پیل کوو."],
        words: [["1️⃣", "One", "یک", "یو"], ["2️⃣", "Two", "دو", "دوه"], ["3️⃣", "Three", "سه", "درې"], ["5️⃣", "Five", "پنج", "پنځه"]],
        sentences: [["I have two books.", "من دو کتاب دارم.", "زه دوه کتابونه لرم."], ["Three apples, please.", "سه سیب، لطفاً.", "درې مڼې، مهرباني."], ["One, two, three, go!", "یک، دو، سه، برو!", "یو، دوه، درې، ځه!"]] },
      { id: "en-numbers2", title: ["اعداد ۶ تا ۱۰", "عددونه ۶ تر ۱۰"],
        lead: ["حالا تا ده بشماریم و سن خودت را بگوییم.", "اوس تر لسو شمېرو او خپل عمر وایو."],
        words: [["6️⃣", "Six", "شش", "شپږ"], ["7️⃣", "Seven", "هفت", "اووه"], ["🔟", "Ten", "ده", "لس"], ["🔢", "Number", "عدد", "عدد"]],
        sentences: [["I am ten years old.", "من ده ساله هستم.", "زه لس کلن یم."], ["Seven days in a week.", "هفت روز در یک هفته.", "په یوه اونۍ کې اووه ورځې."], ["My number is six.", "عدد من شش است.", "زما عدد شپږ دی."]] },
      { id: "en-colors", title: ["رنگ‌ها", "رنګونه"],
        lead: ["دنیا پر از رنگ است. برفی سفید است و چشم‌هایش آبی!", "نړۍ له رنګونو ډکه ده. برفي سپین دی او سترګې یې شنې!"],
        words: [["🔴", "Red", "سرخ", "سور"], ["🔵", "Blue", "آبی", "شین"], ["🟢", "Green", "سبز", "زرغون"], ["⚪", "White", "سفید", "سپین"]],
        sentences: [["The sky is blue.", "آسمان آبی است.", "اسمان شین دی."], ["Barfi is white.", "برفی سفید است.", "برفي سپین دی."], ["I like red.", "من رنگ سرخ را دوست دارم.", "زه سور رنګ خوښوم."]] },
    ] },
    { id: "en-03", title: ["خانواده و خانه", "کورنۍ او کور"], desc: ["اعضای خانواده و چیزهای خانه را نام ببر.", "د کورنۍ غړي او د کور شیان نوم کړه."], lessons: [
      { id: "en-family", title: ["خانواده", "کورنۍ"],
        lead: ["بیا خانواده‌ات را به انگلیسی معرفی کنیم.", "راځه خپله کورنۍ په انګلیسي ور وپېژنو."],
        words: [["👩", "Mother", "مادر", "مور"], ["👨", "Father", "پدر", "پلار"], ["👦", "Brother", "برادر", "ورور"], ["👧", "Sister", "خواهر", "خور"]],
        sentences: [["This is my mother.", "این مادر من است.", "دا زما مور ده."], ["I have one brother.", "من یک برادر دارم.", "زه یو ورور لرم."], ["My sister is a teacher.", "خواهرم معلم است.", "خور مې ښوونکې ده."]] },
      { id: "en-home", title: ["خانه", "کور"],
        lead: ["دور خانه بچرخیم و هر چیز را به انگلیسی نام ببریم.", "د کور شاوخوا وګرځو او هر شی په انګلیسي نوم کړو."],
        words: [["🏠", "House", "خانه", "کور"], ["🚪", "Door", "دروازه", "دروازه"], ["🪟", "Window", "کلکین", "کړکۍ"], ["🛏️", "Bed", "بستر", "کټ"]],
        sentences: [["Open the door, please.", "لطفاً دروازه را باز کن.", "مهرباني وکړه دروازه پرانیزه."], ["My house is big.", "خانهٔ من بزرگ است.", "زما کور لوی دی."], ["The window is open.", "کلکین باز است.", "کړکۍ خلاصه ده."]] },
      { id: "en-this-that", title: ["این و آن، بله و نه", "دا او هغه، هو او نه"],
        lead: ["با این چهار کلمه می‌توانی به چیزها اشاره کنی و جواب کوتاه بدهی.", "په دې څلورو کلمو کولای شې شیانو ته اشاره وکړې او لنډ ځواب ورکړې."],
        words: [["👉", "This", "این", "دا"], ["👈", "That", "آن", "هغه"], ["✅", "Yes", "بله", "هو"], ["❌", "No", "نه", "نه"]],
        sentences: [["This is a book.", "این یک کتاب است.", "دا یو کتاب دی."], ["That is my bag.", "آن کیف من است.", "هغه زما بکس دی."], ["Yes, it is.", "بله، است.", "هو، دی."]] },
    ] },
    { id: "en-04", title: ["غذا و بازار", "خواړه او بازار"], desc: ["غذا بخواه، میوه بشناس و در بازار قیمت بپرس.", "خواړه وغواړه، مېوې وپېژنه او په بازار کې بیه وپوښته."], lessons: [
      { id: "en-food", title: ["غذا و نوشیدنی", "خواړه او څښاک"],
        lead: ["سر دسترخوان چه می‌گوییم؟ این کلمه‌ها همیشه به کارت می‌آیند.", "پر دسترخوان څه وایو؟ دا کلمې تل په کار درځي."],
        words: [["🍞", "Bread", "نان", "ډوډۍ"], ["💧", "Water", "آب", "اوبه"], ["🍵", "Tea", "چای", "چای"], ["🍚", "Rice", "برنج", "وریجې"]],
        sentences: [["I want water, please.", "لطفاً آب می‌خواهم.", "مهرباني، اوبه غواړم."], ["We drink tea.", "ما چای می‌نوشیم.", "موږ چای څښو."], ["The bread is hot.", "نان گرم است.", "ډوډۍ ګرمه ده."]] },
      { id: "en-fruits", title: ["میوه‌ها", "مېوې"],
        lead: ["افغانستان میوه‌های خوشمزه دارد. نامشان را به انگلیسی یاد بگیر.", "افغانستان خوندورې مېوې لري. نومونه یې په انګلیسي زده کړه."],
        words: [["🍎", "Apple", "سیب", "مڼه"], ["🍇", "Grapes", "انگور", "انګور"], ["🍉", "Watermelon", "تربوز", "هندوانه"], ["🍌", "Banana", "کیله", "کېله"]],
        sentences: [["Grapes are sweet.", "انگور شیرین است.", "انګور خواږه دي."], ["I eat an apple.", "من یک سیب می‌خورم.", "زه یوه مڼه خورم."], ["Two bananas, please.", "دو کیله، لطفاً.", "دوه کېلې، مهرباني."]] },
      { id: "en-shopping", title: ["در بازار", "په بازار کې"],
        lead: ["در دکان چطور قیمت بپرسی و چیزی بخری؟", "په دوکان کې څنګه بیه وپوښتې او یو شی واخلې؟"],
        words: [["💰", "Money", "پول", "پیسې"], ["🏷️", "How much?", "چند؟", "څومره؟"], ["🛒", "Buy", "خریدن", "اخیستل"], ["🏪", "Shop", "دکان", "دوکان"]],
        sentences: [["How much is this?", "این چند است؟", "دا په څو دی؟"], ["I want to buy bread.", "می‌خواهم نان بخرم.", "غواړم ډوډۍ واخلم."], ["The shop is open.", "دکان باز است.", "دوکان خلاص دی."]] },
    ] },
    { id: "en-05", title: ["زندگی روزمره", "ورځنی ژوند"], desc: ["از روزها، کارهای روزانه و ساعت حرف بزن.", "د ورځو، ورځنیو کارونو او وخت په اړه خبرې وکړه."], lessons: [
      { id: "en-days", title: ["امروز، فردا، دیروز", "نن، سبا، پرون"],
        lead: ["دربارهٔ زمان حرف بزنیم: امروز، فردا و دیروز.", "د وخت په اړه خبرې وکړو: نن، سبا او پرون."],
        words: [["📅", "Today", "امروز", "نن"], ["⏭️", "Tomorrow", "فردا", "سبا"], ["⏮️", "Yesterday", "دیروز", "پرون"], ["🕌", "Friday", "جمعه", "جمعه"]],
        sentences: [["Today is Friday.", "امروز جمعه است.", "نن جمعه ده."], ["See you tomorrow.", "فردا می‌بینمت.", "سبا دې وینم."], ["Yesterday was cold.", "دیروز سرد بود.", "پرون سړه وه."]] },
      { id: "en-verbs", title: ["کارهای روزانه", "ورځني کارونه"],
        lead: ["فعل یعنی کار. با چهار فعل ساده جمله بساز.", "فعل یعنې کار. په څلورو ساده فعلونو جمله جوړه کړه."],
        words: [["🍽️", "Eat", "خوردن", "خوړل"], ["🚶", "Go", "رفتن", "تلل"], ["📖", "Read", "خواندن", "لوستل"], ["✍️", "Write", "نوشتن", "لیکل"]],
        sentences: [["I read a book.", "من کتاب می‌خوانم.", "زه کتاب لولم."], ["We go to school.", "ما به مکتب می‌رویم.", "موږ ښوونځي ته ځو."], ["She writes code.", "او کد می‌نویسد.", "هغه کوډ لیکي."]] },
      { id: "en-time", title: ["ساعت و وقت", "وخت او ساعت"],
        lead: ["ساعت چند است؟ یاد بگیر وقت را بپرسی و بگویی.", "څو بجې دي؟ زده کړه چې وخت وپوښتې او ووایې."],
        words: [["⏰", "Time", "وقت", "وخت"], ["🌞", "Morning", "صبح", "سهار"], ["🌙", "Night", "شب", "شپه"], ["🕐", "O'clock", "ساعت (دقیق)", "بجې"]],
        sentences: [["What time is it?", "ساعت چند است؟", "څو بجې دي؟"], ["It is seven o'clock.", "ساعت هفت است.", "اووه بجې دي."], ["Good night, Barfi!", "شب بخیر، برفی!", "شپه دې پخیر، برفي!"]] },
    ] },
  ];

  const T = {
    fa: { level: "مقدماتی", dur: "۳ تا ۵ دقیقه", sentences: "جمله‌ها", sentText: "این جمله‌ها را بخوان و روی 🔊 بزن تا تلفظشان را بشنوی.", example: "جملهٔ انگلیسی و معنی",
      meaning: (w) => `«${w}» یعنی چه؟`, toEn: (w) => `«${w}» به انگلیسی کدام است؟`, write: (w) => `به انگلیسی بنویس: «${w}»`, means: (a, b) => `«${a}» یعنی «${b}».`, heard: "چه شنیدی؟",
      ok: "آفرین!", retry: "یک بار دیگر کلمه‌ها را مرور کن.", review: (n) => `مرور بخش ${n}`, reviewIntro: "کلمه‌ها را با معنی‌شان جفت کن و یک جمله بساز.", build: (s) => `این جمله را بساز: «${s}»` },
    ps: { level: "لومړنی", dur: "۳ تر ۵ دقیقې", sentences: "جملې", sentText: "دا جملې ولوله او پر 🔊 ټک وکړه چې تلفظ یې واورې.", example: "انګلیسي جمله او مانا",
      meaning: (w) => `«${w}» څه مانا لري؟`, toEn: (w) => `«${w}» په انګلیسي کوم دی؟`, write: (w) => `په انګلیسي یې ولیکه: «${w}»`, means: (a, b) => `«${a}» یعنې «${b}».`, heard: "څه دې واورېدل؟",
      ok: "آفرین!", retry: "یو ځل بیا کلمې وګوره.", review: (n) => `د ${n} برخې بیاکتنه`, reviewIntro: "کلمې له خپلو ماناوو سره جوړې کړه او یوه جمله جوړه کړه.", build: (s) => `دا جمله جوړه کړه: «${s}»` },
  };
  const NUM = { fa: ["۱", "۲", "۳", "۴", "۵"], ps: ["لومړۍ", "دویمې", "درېیمې", "څلورمې", "پنځمې"] };
  const rot = (arr, k) => arr.map((_, i) => arr[(i + k) % arr.length]);
  // Options with the right one at position `pos`, the rest in a fixed order.
  const opts = (all, right, pos) => { const rest = all.filter((x) => x !== right).slice(0, 2); rest.splice(pos % 3, 0, right); return { o: rest, a: pos % 3 }; };

  const COURSE = {}, EX = { practice: {}, reviews: {}, exams: {} };
  ["fa", "ps"].forEach((lang) => {
    const L = lang === "fa" ? 2 : 3, S = lang === "fa" ? 1 : 2, tt = T[lang];
    const c = { chapters: [], lessons: {} };
    EX.practice[lang] = {}; EX.reviews[lang] = {}; EX.exams[lang] = {};
    UNITS.forEach((u, ui) => {
      c.chapters.push({ id: u.id, number: String(ui + 1).padStart(2, "0"), title: u.title[S - 1], description: u.desc[S - 1], level: tt.level, lessons: u.lessons.map((l) => l.id) });
      const exam = [];
      u.lessons.forEach((l, li) => {
        const w = l.words, en = w.map((x) => x[1]), loc = w.map((x) => x[L]);
        const m0 = opts(rot(loc, 1), loc[0], li + 1);
        c.lessons[l.id] = {
          chapter: u.id, title: l.title[S - 1], duration: tt.dur, lead: l.lead[S - 1],
          concept: w.map((x) => [x[0], x[1], x[L]]),
          sections: [{ title: tt.sentences, text: tt.sentText, exampleTitle: tt.example, steps: l.sentences.map((s) => `${s[0]} — ${s[S]}`) }],
          challenge: { question: tt.meaning(en[0]), options: m0.o, correct: m0.a, success: tt.ok, retry: tt.retry },
        };
        const m1 = opts(rot(en, 2), en[1], li), m3 = opts(rot(loc, 3), loc[3], li + 2);
        const s0 = l.sentences[0], s1 = l.sentences[1];
        EX.practice[lang][l.id] = [
          { type: "mcq", question: tt.toEn(loc[1]), options: m1.o, answer: m1.a, success: tt.ok, retry: tt.retry },
          { type: "mcq", question: tt.heard, speak: en[3], options: m3.o, answer: m3.a, success: tt.ok, retry: tt.retry },
          { type: "tf", question: tt.means(s0[0], s1[S]), speak: s0[0], answer: false, success: tt.ok, retry: tt.retry },
          { type: "tf", question: tt.means(s1[0], s1[S]), speak: s1[0], answer: true, success: tt.ok, retry: tt.retry },
          { type: "fill", question: tt.write(loc[2]), answer: [en[2].toLowerCase(), en[2].toLowerCase().replace(/[?!.]/g, "")], success: tt.ok, retry: tt.retry },
        ];
        const e1 = opts(rot(loc, 2), loc[1], li), e2 = opts(rot(en, 1), en[3], li + 1);
        exam.push({ type: "mcq", q: tt.meaning(en[1]), o: e1.o, a: e1.a, speak: en[1] }, { type: "mcq", q: tt.toEn(loc[3]), o: e2.o, a: e2.a });
      });
      const [a, b, cc] = u.lessons;
      exam.push({ type: "tf", q: tt.means(b.sentences[2][0], b.sentences[2][S]), a: true, speak: b.sentences[2][0] });
      exam.push({ type: "fill", q: tt.write(cc.words[0][L]), a: [cc.words[0][1].toLowerCase()] });
      EX.exams[lang][u.id] = exam;
      const sent = b.sentences[0];
      EX.reviews[lang][u.id] = {
        title: tt.review(NUM[lang][ui]), intro: tt.reviewIntro,
        pairs: [a.words[0], a.words[1], b.words[0], cc.words[0]].map((x) => [x[1], x[L]]),
        orderTitle: tt.build(sent[S]), order: sent[0].split(" "),
      };
    });
    COURSE[lang] = c;
  });
  window.ENGLISH_COURSE = COURSE;
  window.ENGLISH_EXERCISES = EX;
})();
