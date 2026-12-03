(() => {
  "use strict";
  const STORAGE_KEY = "programming-fundamentals-progress";
  const OLD_KEY = "pf-v010-progress";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const state = {
    language: localStorage.getItem("pf-language") || localStorage.getItem("pf-v010-language") || "fa",
    currentLesson: "what-is-programming",
    completed: [],
    xp: 0,
    answered: false,
    exerciseResults: {},
    exerciseAttempts: {},
    examAnswers: {},
    reviewOnly: false
  };
  const dict = () => window.TRANSLATIONS[state.language];
  const content = () => window.COURSE_CONTENT[state.language];
  const lessonIds = () => Object.keys(content().lessons);
  const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const digits = value => state.language === "fa" ? String(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : String(value);
  const complete = id => state.completed.includes(id);

  const EXTRA = {
    fa: {
      "what-is-programming": [
        {type:"tf", question:"برنامه‌نویسی یعنی نوشتن دستورهای روشن برای حل یک مسئله.", answer:true, success:"درست است؛ دستورها باید هدف و ترتیب مشخص داشته باشند.", retry:"به تعریف برنامه‌نویسی در درس برگرد."},
        {type:"fill", question:"به مجموعه‌ای از قدم‌های مشخص برای حل یک مسئله چه می‌گوییم؟", answer:["الگوریتم","algorithm"], success:"آفرین! الگوریتم راه‌حل را به قدم‌های روشن تقسیم می‌کند.", retry:"واژه‌ای را به یاد بیاور که برای مراحل حل مسئله استفاده کردیم."},
        {type:"mcq", question:"کدام مورد نمونه‌ای از برنامه‌نویسی در زندگی روزمره است؟", options:["انجام کارها بدون ترتیب","دادن دستورهای دقیق به یک دستگاه","حدس‌زدن نتیجه بدون اطلاعات","خاموش‌کردن دستگاه هنگام کار"], answer:1, success:"درست است؛ دستگاه با دستورهای دقیق می‌تواند کار مشخصی انجام دهد.", retry:"به کاری فکر کن که در آن دستورهای روشن به یک دستگاه می‌دهی."}
      ],
      "instructions-sequence": [
        {type:"tf", question:"اگر ترتیب دستورها تغییر کند، ممکن است نتیجه هم تغییر کند.", answer:true, success:"درست است؛ ترتیب اجرای دستورها مهم است.", retry:"مثال پوشیدن کفش را دوباره مرور کن."},
        {type:"fill", question:"اجرای دستورها به ترتیب تعیین‌شده را چه می‌نامیم؟", answer:["sequence","توالی","ترتیب"], success:"آفرین! Sequence یعنی اجرای دستورها به ترتیب.", retry:"نام انگلیسی مفهوم ترتیب اجرای دستورها را به یاد بیاور."},
        {type:"mcq", question:"کدام ترتیب برای آماده‌شدن و بیرون‌رفتن منطقی است؟", options:["کفش، جوراب، بیرون‌رفتن","جوراب، کفش، بستن بندها، بیرون‌رفتن","بیرون‌رفتن، جوراب، کفش","بستن بندها، کفش، جوراب"], answer:1, success:"عالی است؛ هر قدم پیش‌نیاز قدم بعدی را فراهم می‌کند.", retry:"کارها را از اولین قدم واقعی مرتب کن."}
      ],
      variables: [
        {type:"tf", question:"نام یک متغیر می‌تواند ثابت بماند، در حالی که مقدار آن تغییر می‌کند.", answer:true, success:"درست است؛ متغیر یک نام و یک مقدار دارد.", retry:"مثال قلک و پس‌انداز را به یاد بیاور."},
        {type:"fill", question:"در مثال درس، نام متغیر نگهدارندهٔ پول چه بود؟", answer:["savings"], success:"درست است؛ savings نام متغیر بود.", retry:"نام انگلیسی متغیر مثال را از درس پیدا کن."},
        {type:"mcq", question:"اگر مقدار balance ابتدا ۲۰ و سپس ۳۵ شود، مقدار تازه چیست؟", options:["۲۰","۱۵","۳۵","۵۵"], answer:2, success:"درست است؛ مقدار تازه ۳۵ است.", retry:"مقداری را انتخاب کن که آخرین بار به متغیر داده شده است."}
      ],
      "data-types": [
        {type:"tf", question:"عبارت true یک مقدار از نوع Boolean است.", answer:true, success:"درست است؛ Boolean دو حالت درست و نادرست دارد.", retry:"سه نوع دادهٔ معرفی‌شده را مرور کن."},
        {type:"fill", question:"نوع داده‌ای که برای نگهداری نام و جمله استفاده می‌شود چیست؟", answer:["string","متن"], success:"آفرین! String برای متن استفاده می‌شود.", retry:"نام انگلیسی نوع دادهٔ متن را بنویس."},
        {type:"mcq", question:"مقدار ۲۵ از کدام نوع داده است؟", options:["String","Boolean","Number","هیچ‌کدام"], answer:2, success:"درست است؛ ۲۵ یک عدد است.", retry:"به این فکر کن که آیا ۲۵ را می‌توان در محاسبه استفاده کرد."}
      ],
      operators: [
        {type:"tf", question:"عملگر تقسیم را معمولاً با علامت / نشان می‌دهند.", answer:true, success:"درست است؛ / عملگر تقسیم است.", retry:"علامت تقسیم را در ماشین‌حساب درس ببین."},
        {type:"fill", question:"نتیجهٔ ۸ + ۴ چند می‌شود؟", answer:["12","۱۲"], success:"درست است؛ حاصل ۱۲ است.", retry:"دو عدد را با هم جمع کن."},
        {type:"mcq", question:"کدام عملگر برای ضرب استفاده می‌شود؟", options:["+","-","*","/"], answer:2, success:"درست است؛ ستاره در مثال‌های برنامه‌نویسی برای ضرب استفاده می‌شود.", retry:"علامت ضرب را در ماشین‌حساب تعاملی امتحان کن."}
      ]
,
      "comparison-logic": [{"type": "tf", "question": "در شرط AND، درست‌بودن هر دو شرط لازم است.", "answer": true, "success": "درست است؛ AND هر دو شرط را لازم دارد.", "retry": "به معنی «و» فکر کن."}, {"type": "fill", "question": "کدام عملگر منطقی برای درست‌بودن یکی از دو شرط کافی است؟", "answer": ["OR"], "success": "آفرین! OR با درست‌بودن یکی از شرط‌ها درست می‌شود.", "retry": "عملگری را بنویس که معنی «یا» دارد."}, {"type": "mcq", "question": "اگر سن ۲۰ باشد، نتیجهٔ «سن بیشتر از ۱۸ است» چیست؟", "options": ["درست", "نادرست", "متن", "عدد"], "answer": 0, "success": "درست است؛ ۲۰ از ۱۸ بزرگ‌تر است.", "retry": "۲۰ را با ۱۸ مقایسه کن."}],
      "conditions": [{"type": "tf", "question": "بخش Else زمانی می‌تواند اجرا شود که شرط If نادرست باشد.", "answer": true, "success": "درست است؛ Else مسیر جایگزین است.", "retry": "کاربرد Else را دوباره بخوان."}, {"type": "fill", "question": "ساختار تصمیم‌گیری «اگر» در برنامه‌نویسی چه نام دارد؟", "answer": ["if"], "success": "درست است؛ If شرط را بررسی می‌کند.", "retry": "نام انگلیسی «اگر» را بنویس."}, {"type": "mcq", "question": "اگر نمره ۷۰ و حد نصاب ۵۰ باشد، کدام مسیر اجرا می‌شود؟", "options": ["Else", "If", "هیچ‌کدام", "Loop"], "answer": 1, "success": "آفرین! چون ۷۰ حد نصاب را می‌گذراند، شرط درست است.", "retry": "آیا ۷۰ بزرگ‌تر یا برابر ۵۰ است؟"}],
      "loops": [{"type": "tf", "question": "حلقه برای تکرار دستورها استفاده می‌شود.", "answer": true, "success": "درست است؛ حلقه از تکرار نوشتن دستورها جلوگیری می‌کند.", "retry": "هدف اصلی Loop را به یاد بیاور."}, {"type": "fill", "question": "تکرار بی‌پایان یک حلقه را چه می‌نامیم؟", "answer": ["infinite loop", "حلقه بی‌نهایت", "حلقهٔ بی‌نهایت"], "success": "درست است؛ حلقهٔ بی‌نهایت پایان نمی‌یابد.", "retry": "نام حالتی را بنویس که حلقه متوقف نمی‌شود."}, {"type": "mcq", "question": "چرا حلقه به شرط پایان نیاز دارد؟", "options": ["برای تغییر رنگ", "برای جلوگیری از تکرار بی‌پایان", "برای ساخت متغیر", "برای حذف دستورها"], "answer": 1, "success": "درست است؛ شرط پایان مشخص می‌کند حلقه چه وقت متوقف شود.", "retry": "به مشکلی فکر کن که وقتی حلقه هیچ‌وقت متوقف نشود رخ می‌دهد."}],
    },
    "functions": [{"type": "tf", "question": "یک تابع می‌تواند برای انجام دوبارهٔ یک کار فراخوانی شود.", "answer": true, "success": "درست است؛ تابع را می‌توان چند بار صدا زد.", "retry": "به مفهوم استفادهٔ دوباره فکر کن."}, {"type": "fill", "question": "بخش نام‌گذاری‌شده و قابل فراخوانی کد را چه می‌نامیم؟", "answer": ["function", "تابع"], "success": "آفرین! این بخش یک Function است.", "retry": "نام انگلیسی تابع را بنویس."}, {"type": "mcq", "question": "مزیت اصلی تابع چیست؟", "options": ["تکرار کمتر کد و دسته‌بندی کارها", "حذف همهٔ متغیرها", "توقف برنامه", "تبدیل متن به عدد"], "answer": 0, "success": "درست است؛ تابع کد را منظم و قابل استفادهٔ دوباره می‌کند.", "retry": "به استفادهٔ دوباره از یک دستور فکر کن."}],
    "parameters": [{"type": "tf", "question": "پارامتر در تعریف تابع نوشته می‌شود و آرگومان هنگام فراخوانی فرستاده می‌شود.", "answer": true, "success": "درست است؛ پارامتر جای ورودی و آرگومان مقدار واقعی است.", "retry": "تفاوت جای ورودی و مقدار ارسالی را مرور کن."}, {"type": "fill", "question": "مقداری که هنگام فراخوانی به تابع می‌فرستیم چه نام دارد؟", "answer": ["argument", "آرگومان"], "success": "درست است؛ مقدار ارسالی آرگومان است.", "retry": "نام انگلیسی مقدار ارسالی را بنویس."}, {"type": "mcq", "question": "در function greet(name)، واژهٔ name چیست؟", "options": ["آرگومان", "پارامتر", "مقدار بازگشتی"], "answer": 1, "success": "درست است؛ name پارامتر تابع است.", "retry": "این نام در تعریف تابع قرار دارد یا هنگام فراخوانی؟"}],
    "return-values": [{"type": "tf", "question": "return می‌تواند نتیجهٔ تابع را به بخشی که تابع را صدا زده برگرداند.", "answer": true, "success": "درست است؛ return نتیجه را برمی‌گرداند.", "retry": "نقش return را مرور کن."}, {"type": "fill", "question": "برای برگرداندن نتیجه از تابع، از کدام واژه استفاده می‌کنیم؟", "answer": ["return"], "success": "آفرین! return نتیجه را برمی‌گرداند.", "retry": "همان واژهٔ انگلیسی درس را بنویس."}, {"type": "mcq", "question": "تابع add دو عدد را جمع می‌کند. برای استفاده از نتیجه بیرون تابع چه چیزی لازم است؟", "options": ["return کردن مجموع", "تغییر نام تابع", "نوشتن یک حلقهٔ بی‌پایان"], "answer": 0, "success": "درست است؛ با return می‌توان نتیجه را بیرون تابع استفاده کرد.", "retry": "به راهی فکر کن که نتیجه را به فراخواننده برمی‌گرداند."}],
    ps: {
      "what-is-programming": [
        {type:"tf", question:"پروګرام‌لیکنه د یوې ستونزې د حل لپاره د روښانه لارښوونو لیکل دي.", answer:true, success:"سمه ده؛ لارښوونې باید روښانه او منظمې وي.", retry:"په درس کې د پروګرام‌لیکنې تعریف بیا وګوره."},
        {type:"fill", question:"د ستونزې د حل لپاره ټاکلو ګامونو ته څه ویل کېږي؟", answer:["الګوریتم","algorithm"], success:"آفرین! الګوریتم د حل لارې ګامونه روښانوي.", retry:"هغه نوم راپه یاد کړه چې د حل د ګامونو لپاره کارېږي."},
        {type:"mcq", question:"کوم یو په ورځني ژوند کې د پروګرام‌لیکنې بېلګه ده؟", options:["بې ترتیبه کار کول","ماشین ته روښانه لارښوونې ورکول","بې له معلوماتو اټکل کول","د کار پر مهال ماشین بندول"], answer:1, success:"سمه ده؛ ماشین د روښانه لارښوونو له مخې کار کوي.", retry:"داسې کار په یاد کړه چې ماشین ته پکې لارښوونې ورکوې."}
      ],
      "instructions-sequence": [
        {type:"tf", question:"د لارښوونو په ترتیب کې بدلون د پایلې د بدلېدو لامل کېدای شي.", answer:true, success:"سمه ده؛ د لارښوونو ترتیب مهم دی.", retry:"د بوټونو د اغوستلو بېلګه بیا وګوره."},
        {type:"fill", question:"د لارښوونو په ټاکلي ترتیب اجرا ته څه ویل کېږي؟", answer:["sequence","ترتیب","توالی"], success:"آفرین! Sequence د لارښوونو ټاکلی ترتیب دی.", retry:"د ترتیب لپاره انګلیسي نوم ولیکه."},
        {type:"mcq", question:"له کوره د وتلو لپاره کوم ترتیب سم دی؟", options:["بوټان، جرابې، وتل","جرابې، بوټان، تسمې تړل، وتل","وتل، جرابې، بوټان","تسمې تړل، بوټان، جرابې"], answer:1, success:"ډېر ښه؛ هر ګام بل ګام ته لاره هواروي.", retry:"کارونه له لومړي واقعي ګام څخه پیل کړه."}
      ],
      variables: [
        {type:"tf", question:"د متغیر نوم ثابت پاتې کېدای شي، خو ارزښت یې بدلېدای شي.", answer:true, success:"سمه ده؛ متغیر نوم او ارزښت لري.", retry:"د سپما د صندوق بېلګه په یاد کړه."},
        {type:"fill", question:"په درس کې د پیسو د متغیر نوم څه و؟", answer:["savings"], success:"سمه ده؛ د متغیر نوم savings و.", retry:"د بېلګې انګلیسي نوم بیا وګوره."},
        {type:"mcq", question:"که balance لومړی ۲۰ او بیا ۳۵ شي، نوی ارزښت یې څو دی؟", options:["۲۰","۱۵","۳۵","۵۵"], answer:2, success:"سمه ده؛ نوی ارزښت ۳۵ دی.", retry:"هغه ارزښت وټاکه چې وروستی ځل ورکړل شوی."}
      ],
      "data-types": [
        {type:"tf", question:"true د Boolean ډول ارزښت دی.", answer:true, success:"سمه ده؛ Boolean رښتیا یا ناسم وي.", retry:"په درس کې درې ډوله معلومات بیا وګوره."},
        {type:"fill", question:"د نومونو او جملو د ساتلو لپاره کوم ډول کارېږي؟", answer:["string","متن"], success:"آفرین! String د متن لپاره دی.", retry:"د متن انګلیسي نوم ولیکه."},
        {type:"mcq", question:"۲۵ د کوم ډول معلوماتو بېلګه ده؟", options:["String","Boolean","Number","هېڅ یو"], answer:2, success:"سمه ده؛ ۲۵ یوه شمېره ده.", retry:"فکر وکړه چې ایا ۲۵ په محاسبه کې کارېږي؟"}
      ],
      operators: [
        {type:"tf", question:"د وېش لپاره عموماً / نښه کارېږي.", answer:true, success:"سمه ده؛ / د وېش نښه ده.", retry:"په محاسبه‌کوونکي کې د وېش نښه وګوره."},
        {type:"fill", question:"د ۸ + ۴ پایله څو ده؟", answer:["12","۱۲"], success:"سمه ده؛ پایله ۱۲ ده.", retry:"دواړه شمېرې سره جمع کړه."},
        {type:"mcq", question:"د ضرب لپاره کومه نښه کارېږي؟", options:["+","-","*","/"], answer:2, success:"سمه ده؛ په پروګرام‌لیکنه کې * د ضرب لپاره کارېږي.", retry:"د درس په محاسبه‌کوونکي کې د ضرب نښه وازمویه."}
      ],
      "comparison-logic": [{"type": "tf", "question": "په AND کې د دواړو شرطونو سم‌والی اړین دی.", "answer": true, "success": "سمه ده؛ AND دواړه شرطونه غواړي.", "retry": "د «او» مانا په یاد کړه."}, {"type": "fill", "question": "کوم منطقي عملګر د دوو شرطونو له ډلې د یوه سم‌والی مني؟", "answer": ["OR"], "success": "آفرین! OR د یوه شرط په سم‌والي سمېږي.", "retry": "هغه عملګر ولیکه چې د «یا» مانا لري."}, {"type": "mcq", "question": "که عمر ۲۰ وي، د «عمر له ۱۸ لوړ دی» پایله څه ده؟", "options": ["سم", "ناسم", "متن", "شمېره"], "answer": 0, "success": "سمه ده؛ ۲۰ له ۱۸ څخه لوی دی.", "retry": "۲۰ له ۱۸ سره پرتله کړه."}],
      "conditions": [{"type": "tf", "question": "Else هغه وخت اجرا کېدای شي چې د If شرط ناسم وي.", "answer": true, "success": "سمه ده؛ Else بدیله لار ده.", "retry": "د Else دنده بیا ولوله."}, {"type": "fill", "question": "په پروګرام‌لیکنه کې د «که» جوړښت څه نومېږي؟", "answer": ["if"], "success": "سمه ده؛ If شرط ارزوي.", "retry": "د «که» انګلیسي نوم ولیکه."}, {"type": "mcq", "question": "که نمرې ۷۰ او د بریا حد ۵۰ وي، کومه لار اجرا کېږي؟", "options": ["Else", "If", "هېڅ یو", "Loop"], "answer": 1, "success": "آفرین! ۷۰ له ۵۰ لوړ دی، نو شرط سم دی.", "retry": "ایا ۷۰ له ۵۰ سره برابر یا لوړ دی؟"}],
      "loops": [{"type": "tf", "question": "حلقې د لارښوونو د تکرار لپاره کارېږي.", "answer": true, "success": "سمه ده؛ حلقې د لارښوونو بیا لیکلو ته اړتیا کموي.", "retry": "د Loop اصلي دنده په یاد کړه."}, {"type": "fill", "question": "د یوې حلقې بې پایلې تکرار ته څه ویل کېږي؟", "answer": ["infinite loop", "بې پایلې حلقه", "بې پای حلقه"], "success": "سمه ده؛ Infinite loop پای نه لري.", "retry": "د هغه حالت نوم ولیکه چې حلقه نه درېږي."}, {"type": "mcq", "question": "حلقه ولې د پای شرط ته اړتیا لري؟", "options": ["د رنګ بدلولو لپاره", "د بې پایلې تکرار د مخنیوي لپاره", "د متغیر جوړولو لپاره", "د لارښوونو حذفولو لپاره"], "answer": 1, "success": "سمه ده؛ د پای شرط د درېدو وخت ټاکي.", "retry": "فکر وکړه که حلقه هېڅکله ونه درېږي څه پېښېږي؟"}],
      "functions": [{"type": "tf", "question": "یو فنکشن د یوه کار د بیا ترسره کولو لپاره څو ځله غږول کېدای شي.", "answer": true, "success": "سمه ده؛ فنکشن څو ځله غږول کېدای شي.", "retry": "د بیا کارولو مفهوم په یاد کړه."}, {"type": "fill", "question": "د کوډ نومول شوې او غږېدونکې برخه څه نومېږي؟", "answer": ["function", "فنکشن"], "success": "آفرین! دې برخې ته Function وایي.", "retry": "د فنکشن انګلیسي نوم ولیکه."}, {"type": "mcq", "question": "د فنکشن مهمه ګټه څه ده؟", "options": ["د کوډ تکرار کمول او د کارونو تنظیمول", "ټول متغیرونه حذفول", "پروګرام درول", "متن په شمېر بدلول"], "answer": 0, "success": "سمه ده؛ فنکشن کوډ منظم او بیا کارېدونکی کوي.", "retry": "د یوې لارښوونې بیا کارولو ته فکر وکړه."}],
      "parameters": [{"type": "tf", "question": "پارامتر د فنکشن په تعریف کې لیکل کېږي او ارګومېنټ د غږولو پر مهال لېږل کېږي.", "answer": true, "success": "سمه ده؛ پارامتر د ننوتونکي ځای او ارګومېنټ حقیقي ارزښت دی.", "retry": "د ننوتونکي ځای او لېږل شوي ارزښت توپیر وګوره."}, {"type": "fill", "question": "هغه ارزښت چې د فنکشن د غږولو پر مهال ورکوو څه نومېږي؟", "answer": ["argument", "ارګومېنټ"], "success": "سمه ده؛ لېږل شوی ارزښت ارګومېنټ دی.", "retry": "د لېږل شوي ارزښت انګلیسي نوم ولیکه."}, {"type": "mcq", "question": "په function greet(name) کې name څه شی دی؟", "options": ["ارګومېنټ", "پارامتر", "راګرځېدونکی ارزښت"], "answer": 1, "success": "سمه ده؛ name د فنکشن پارامتر دی.", "retry": "دا نوم د فنکشن په تعریف کې دی که د غږولو پر مهال؟"}],
      "return-values": [{"type": "tf", "question": "return د فنکشن پایله هغه ځای ته بېرته لېږلای شي چې فنکشن یې غږولی وي.", "answer": true, "success": "سمه ده؛ return پایله بېرته لېږي.", "retry": "د return دنده بیا وګوره."}, {"type": "fill", "question": "له فنکشن څخه د پایلې بېرته لېږلو لپاره کومه کلمه کاروو؟", "answer": ["return"], "success": "آفرین! return پایله بېرته لېږي.", "retry": "د درس انګلیسي کلمه ولیکه."}, {"type": "mcq", "question": "add فنکشن دوه شمېرې جمع کوي. د پایلې د بهر کارولو لپاره څه پکار دي؟", "options": ["مجموع د return په مرسته لېږل", "د فنکشن نوم بدلول", "بې‌پایه حلقه لیکل"], "answer": 0, "success": "سمه ده؛ د return په مرسته پایله بهر کارولای شې.", "retry": "هغه لاره په یاد کړه چې پایله بېرته غږوونکي ته لېږي."}]
    }
  };
  const EXAM = {
    fa: [
      {type:"mcq",q:"برنامه‌نویسی چه کاری انجام می‌دهد؟",o:["حل مسئله با دستورهای مشخص","ذخیرهٔ تصادفی فایل‌ها","فقط طراحی تصویر","خاموش‌کردن کمپیوتر"],a:0},
      {type:"tf",q:"الگوریتم می‌تواند یک مسئله را به قدم‌های کوچک‌تر تقسیم کند.",a:true},
      {type:"fill",q:"نام مجموعه‌ای از قدم‌های مشخص برای حل مسئله چیست؟",a:["الگوریتم","algorithm"]},
      {type:"mcq",q:"در آماده‌کردن چای، کدام کار باید پیش از ریختن چای در پیاله انجام شود؟",o:["آب را بجوشانیم","پیاله را بشوییم","چای را بنوشیم","از خانه بیرون برویم"],a:0},
      {type:"tf",q:"کمپیوتر دستورها را بر اساس ترتیب تعیین‌شده اجرا می‌کند.",a:true},
      {type:"mcq",q:"بعد از پوشیدن جوراب، کدام کار منطقی است؟",o:["بستن بند کفش","پوشیدن کفش","بیرون‌رفتن","درآوردن جوراب"],a:1},
      {type:"fill",q:"ترتیب اجرای دستورها در برنامه‌نویسی به انگلیسی چه نام دارد؟",a:["sequence"]},
      {type:"mcq",q:"اگر ترتیب دو دستور وابسته را جابه‌جا کنیم چه ممکن است رخ دهد؟",o:["هیچ‌وقت چیزی تغییر نمی‌کند","نتیجه نادرست شود","کمپیوتر سریع‌تر می‌شود","دستورها حذف می‌شوند"],a:1},
      {type:"tf",q:"برای انجام یک کار پیچیده، تقسیم آن به قدم‌های کوچک می‌تواند کمک‌کننده باشد.",a:true},
      {type:"mcq",q:"کدام ویژگی یک دستور خوب است؟",o:["مبهم باشد","چند معنی داشته باشد","روشن و قابل اجرا باشد","ترتیب نداشته باشد"],a:2}
    ],
    ps: [
      {type:"mcq",q:"پروګرام‌لیکنه څه کوي؟",o:["د روښانه لارښوونو له لارې ستونزه حلوي","فایلونه تصادفي ساتي","یوازې انځور جوړوي","کمپیوټر بندوي"],a:0},
      {type:"tf",q:"الګوریتم یوه ستونزه په کوچنیو ګامونو وېشلای شي.",a:true},
      {type:"fill",q:"د ستونزې د حل د ټاکلو ګامونو ټولګې ته څه ویل کېږي؟",a:["الګوریتم","algorithm"]},
      {type:"mcq",q:"د چای جوړولو پر مهال، په پیاله کې تر اچولو مخکې څه باید وشي؟",o:["اوبه وایشوو","پیاله ومینځو","چای وڅښو","له کوره ووځو"],a:0},
      {type:"tf",q:"کمپیوټر لارښوونې د ټاکلي ترتیب له مخې اجرا کوي.",a:true},
      {type:"mcq",q:"د جرابو له اغوستلو وروسته کوم کار سم دی؟",o:["د بوټونو تسمې تړل","بوټان اغوستل","بهر وتل","جرابې ایستل"],a:1},
      {type:"fill",q:"په پروګرام‌لیکنه کې د لارښوونو ترتیب په انګلیسي څه نومېږي؟",a:["sequence"]},
      {type:"mcq",q:"که د دوو تړلو لارښوونو ترتیب بدل کړو، څه پېښېدای شي؟",o:["هېڅ بدلون نه راځي","پایله ناسمه شي","کمپیوټر چټک شي","لارښوونې حذف شي"],a:1},
      {type:"tf",q:"د یوې پېچلې دندې په کوچنیو ګامونو وېشل ګټور دي.",a:true},
      {type:"mcq",q:"د یوې ښې لارښوونې ځانګړنه څه ده؟",o:["مبهمه وي","څو ماناوې ولري","روښانه او د اجرا وړ وي","ترتیب ونه لري"],a:2}
    ]
  };

  const REVIEW = {
    fa: {
      "chapter-01": {title:"مرور تعاملی فصل اول",intro:"مفهوم‌ها را به تعریف درست وصل کن و مراحل را مرتب بساز.",pairs:[["برنامه‌نویسی","نوشتن دستورهای روشن برای حل مسئله"],["الگوریتم","مجموعه‌ای از قدم‌های مشخص برای رسیدن به راه‌حل"],["دستور","یک فرمان مشخص برای انجام یک کار"],["توالی","اجرای دستورها با ترتیب تعیین‌شده"]],orderTitle:"مراحل حل یک مسئله را مرتب کن",order:["شناخت مسئله","تقسیم مسئله به قدم‌ها","نوشتن دستورها","اجرای دستورها و بررسی نتیجه"],orderHint:"با دکمه‌های بالا و پایین یا کشیدن هر مورد، ترتیب را تغییر بده."},
      "chapter-02": {title:"مرور تعاملی فصل دوم",intro:"مفهوم‌های پایه را به تعریف‌شان وصل کن و ترتیب کار با یک متغیر را مرتب بساز.",pairs:[["متغیر","نامی برای نگهداری یک مقدار"],["مقدار","داده‌ای که در متغیر ذخیره می‌شود"],["نوع داده","مشخص می‌کند داده از چه جنسی است"],["عملگر","نمادی برای انجام عملیات روی مقدارها"]],orderTitle:"مراحل کار با یک متغیر را مرتب کن",order:["انتخاب نام متغیر","تعیین مقدار","استفاده از مقدار در عملیات","بررسی نتیجه"],orderHint:"با دکمه‌های بالا و پایین یا کشیدن هر مورد، ترتیب را تغییر بده."},
      "chapter-03": {title:"مرور تعاملی فصل سوم",intro:"شرط‌ها را با کاربردشان وصل کن و مراحل تصمیم‌گیری و تکرار را مرتب بساز.",pairs:[["مقایسه","بررسی رابطهٔ دو مقدار"],["AND","درست‌بودن هر دو شرط"],["If","اجرای دستورها در صورت درست‌بودن شرط"],["Else","مسیر جایگزین هنگام نادرست‌بودن شرط"],["Loop","تکرار دستورها"]],orderTitle:"مراحل یک تکرار شمارشی را مرتب کن",order:["مقدار آغازین شمارنده را تعیین کن","شرط ادامهٔ تکرار را بررسی کن","دستور موردنظر را اجرا کن","شمارنده را افزایش بده","پس از پایان شرط، حلقه را متوقف کن"],orderHint:"مراحل را با کشیدن یا دکمه‌های بالا و پایین مرتب کن."},
      "chapter-04": {title:"مرور تعاملی فصل چهارم",intro:"مفهوم‌های تابع را به تعریف درست وصل کن و مراحل دریافت ورودی تا بازگرداندن نتیجه را مرتب بساز.",pairs:[["Function","بخش نام‌گذاری‌شده برای انجام یک کار"],["Parameter","نام ورودی در تعریف تابع"],["Argument","مقدار واقعی فرستاده‌شده هنگام فراخوانی"],["Return","برگرداندن نتیجه از تابع"]],orderTitle:"مراحل اجرای یک تابع جمع",order:["تابع را با دو پارامتر تعریف کن","تابع را با دو مقدار فراخوانی کن","دو مقدار را با هم جمع کن","مجموع را با return برگردان","نتیجه را بیرون تابع ذخیره کن"],orderHint:"مراحل را با کشیدن یا دکمه‌های بالا و پایین مرتب کن."}
    },
    ps: {
      "chapter-01": {title:"د لومړي څپرکي متقابل تکرار",intro:"مفاهیم له سمو تعریفونو سره ونښلوه او ګامونه منظم کړه.",pairs:[["پروګرام‌لیکنه","د ستونزې د حل لپاره د روښانه لارښوونو لیکل"],["الګوریتم","حل ته د رسېدو لپاره د ټاکلو ګامونو ټولګه"],["لارښوونه","د یوه کار د ترسره کولو لپاره مشخص امر"],["ترتیب","د لارښوونو په ټاکلي ترتیب اجرا"]],orderTitle:"د ستونزې د حل ګامونه منظم کړه",order:["ستونزه پېژندل","ستونزه په کوچنیو ګامونو وېشل","لارښوونې لیکل","لارښوونې اجرا او پایله ارزول"],orderHint:"د پورته او ښکته تڼیو یا کشولو له لارې ترتیب بدل کړه."},
      "chapter-02": {title:"د دویم څپرکي متقابل تکرار",intro:"بنسټیز مفاهیم له خپلو تعریفونو سره ونښلوه او د متغیر د کارولو ګامونه منظم کړه.",pairs:[["متغیر","د یوه ارزښت د ساتلو لپاره نوم"],["ارزښت","هغه معلومات چې په متغیر کې ساتل کېږي"],["د معلوماتو ډول","ښيي چې معلومات له کوم ډول څخه دي"],["عملګر","هغه نښه چې پر ارزښتونو عملیات ترسره کوي"]],orderTitle:"د متغیر د کارولو ګامونه منظم کړه",order:["د متغیر نوم ټاکل","ارزښت ټاکل","په عملیاتو کې د ارزښت کارول","پایله ارزول"],orderHint:"د پورته او ښکته تڼیو یا کشولو له لارې ترتیب بدل کړه."},
      "chapter-03": {title:"د درېیم څپرکي متقابل تکرار",intro:"شرطونه له خپلو کارونو سره ونښلوه او د پرېکړې او تکرار ګامونه منظم کړه.",pairs:[["پرتله","د دوو ارزښتونو د اړیکې ارزول"],["AND","د دواړو شرطونو سم‌والی"],["If","د شرط د سم‌والي پر مهال د لارښوونو اجرا"],["Else","د شرط د ناسم‌والي پر مهال بدیله لار"],["Loop","د لارښوونو تکرار"]],orderTitle:"د شمېرل شوي تکرار ګامونه منظم کړه",order:["د شمېرونکي لومړنی ارزښت وټاکه","د دوام شرط وازمویه","ټاکل شوې لارښوونه اجرا کړه","شمېرونکی زیات کړه","د شرط له پای ته رسېدو وروسته حلقه ودروه"],orderHint:"ګامونه د کشولو یا د پورته او ښکته تڼیو له لارې منظم کړه."},
      "chapter-04": {title:"د څلورم څپرکي متقابل تکرار",intro:"د فنکشن مفاهیم له سمو تعریفونو سره ونښلوه او د ننوتونکو تر پایلې پورې ګامونه منظم کړه.",pairs:[["Function","د یوه کار لپاره نومول شوې برخه"],["Parameter","د فنکشن په تعریف کې د ننوتونکي نوم"],["Argument","د غږولو پر مهال لېږل شوی حقیقي ارزښت"],["Return","له فنکشن څخه د پایلې بېرته لېږل"]],orderTitle:"د جمع فنکشن د اجرا ګامونه",order:["فنکشن له دوو پارامترونو سره تعریف کړه","فنکشن د دوو ارزښتونو سره غږ کړه","دواړه ارزښتونه سره جمع کړه","مجموع د return په مرسته بېرته ولېږه","پایله د فنکشن له بهره وساته"],orderHint:"ګامونه د کشولو یا د پورته او ښکته تڼیو له لارې منظم کړه."}
    }
  };
  const EXAM_CH2 = {
    fa:[
      {type:"mcq",q:"متغیر برای چه استفاده می‌شود؟",o:["نگهداری یک مقدار","تغییر رنگ صفحه","خاموش‌کردن کمپیوتر","حذف همه دستورها"],a:0},
      {type:"tf",q:"نام متغیر می‌تواند ثابت بماند، اما مقدار آن تغییر کند.",a:true},
      {type:"fill",q:"نوع دادهٔ مناسب برای نگهداری جمله چیست؟",a:["string"]},
      {type:"mcq",q:"کدام گزینه یک مقدار عددی است؟",o:['"۲۵"',"۲۵","true","سلام"],a:1},
      {type:"tf",q:"Boolean معمولاً دو حالت درست و نادرست دارد.",a:true},
      {type:"mcq",q:"کدام عملگر برای ضرب استفاده می‌شود؟",o:["+","-","*","/"],a:2},
      {type:"fill",q:"حاصل ۶ × ۷ چند است؟",a:["42","۴۲"]},
      {type:"mcq",q:"اگر score برابر ۱۰ باشد و ۵ به آن اضافه کنیم، مقدار تازه چیست؟",o:["۵","۱۰","۱۵","۵۰"],a:2},
      {type:"tf",q:"عملگرها برای انجام عملیات روی مقدارها استفاده می‌شوند.",a:true},
      {type:"mcq",q:"کدام مورد نمونهٔ دادهٔ متنی است؟",o:["۳۲","false",'"افغانستان"',"۸.۵"],a:2}
    ],
    ps:[
      {type:"mcq",q:"متغیر د څه لپاره کارېږي؟",o:["د یوه ارزښت ساتلو لپاره","د پاڼې رنګ بدلولو لپاره","د کمپیوټر بندولو لپاره","د ټولو لارښوونو حذفولو لپاره"],a:0},
      {type:"tf",q:"د متغیر نوم ثابت پاتې کېدای شي، خو ارزښت یې بدلېدای شي.",a:true},
      {type:"fill",q:"د جملې د ساتلو لپاره کوم ډول معلومات مناسب دي؟",a:["string"]},
      {type:"mcq",q:"کوم یو عددي ارزښت دی؟",o:['"۲۵"',"۲۵","true","سلام"],a:1},
      {type:"tf",q:"Boolean عموماً دوه حالتونه لري: سم او ناسم.",a:true},
      {type:"mcq",q:"د ضرب لپاره کوم عملګر کارېږي؟",o:["+","-","*","/"],a:2},
      {type:"fill",q:"د ۶ × ۷ پایله څو ده؟",a:["42","۴۲"]},
      {type:"mcq",q:"که score لس وي او پنځه ورزیات کړو، نوی ارزښت څو کېږي؟",o:["۵","۱۰","۱۵","۵۰"],a:2},
      {type:"tf",q:"عملګرونه پر ارزښتونو د عملیاتو لپاره کارېږي.",a:true},
      {type:"mcq",q:"کوم یو د متني معلوماتو بېلګه ده؟",o:["۳۲","false",'"افغانستان"',"۸.۵"],a:2}
    ]
  };

  const EXAM_CH3 = {
    fa:[
      {type:"mcq",q:"مقایسه در برنامه چه نتیجه‌ای می‌تواند داشته باشد؟",o:["درست یا نادرست","فقط متن","همیشه عدد","تصویر"],a:0},
      {type:"tf",q:"در عملگر AND، درست‌بودن هر دو شرط لازم است.",a:true},
      {type:"mcq",q:"اگر یکی از دو شرط کافی باشد، کدام عملگر مناسب است؟",o:["AND","OR","NOT","جمع"],a:1},
      {type:"fill",q:"ساختار «اگر» در برنامه‌نویسی چه نام دارد؟",a:["if"]},
      {type:"tf",q:"Else می‌تواند مسیر جایگزین هنگام نادرست‌بودن شرط باشد.",a:true},
      {type:"mcq",q:"اگر نمره ۸۰ و حد نصاب ۵۰ باشد، کدام مسیر اجرا می‌شود؟",o:["Else","If","Loop","هیچ‌کدام"],a:1},
      {type:"fill",q:"برای تکرار دستورها از چه ساختاری استفاده می‌کنیم؟",a:["loop"]},
      {type:"tf",q:"حلقه بدون شرط پایان ممکن است بی‌نهایت تکرار شود.",a:true},
      {type:"mcq",q:"چرا شمارنده در یک حلقه افزایش می‌یابد؟",o:["برای تغییر نام متغیر","برای نزدیک‌شدن به شرط پایان","برای حذف شرط","برای ساخت متن"],a:1},
      {type:"mcq",q:"اگر شرط حلقه دیگر برقرار نباشد، معمولاً چه اتفاقی می‌افتد؟",o:["حلقه متوقف می‌شود","حلقه همیشه ادامه می‌یابد","همه متغیرها حذف می‌شوند","برنامه خاموش می‌شود"],a:0}
    ],
    ps:[
      {type:"mcq",q:"پرتله په پروګرام کې کومه پایله لرلای شي؟",o:["سم یا ناسم","یوازې متن","تل شمېره","انځور"],a:0},
      {type:"tf",q:"په AND کې د دواړو شرطونو سم‌والی اړین دی.",a:true},
      {type:"mcq",q:"که له دوو شرطونو څخه د یوه سم‌والی بسنه کوي، کوم عملګر مناسب دی؟",o:["AND","OR","NOT","جمع"],a:1},
      {type:"fill",q:"په پروګرام‌لیکنه کې د «که» جوړښت څه نومېږي؟",a:["if"]},
      {type:"tf",q:"Else د شرط د ناسم‌والي پر مهال بدیله لار کېدای شي.",a:true},
      {type:"mcq",q:"که نمرې ۸۰ او د بریا حد ۵۰ وي، کومه لار اجرا کېږي؟",o:["Else","If","Loop","هېڅ یو"],a:1},
      {type:"fill",q:"د لارښوونو د تکرار لپاره کوم جوړښت کاروو؟",a:["loop"]},
      {type:"tf",q:"حلقه د پای شرط پرته ښايي بې پایلې تکرار شي.",a:true},
      {type:"mcq",q:"په یوه حلقه کې شمېرونکی ولې زیاتېږي؟",o:["د متغیر د نوم بدلولو لپاره","د پای شرط ته د نږدې کېدو لپاره","د شرط د حذفولو لپاره","د متن جوړولو لپاره"],a:1},
      {type:"mcq",q:"که د حلقې شرط نور سم نه وي، عموماً څه پېښېږي؟",o:["حلقه درېږي","حلقه تل دوام کوي","ټول متغیرونه حذفېږي","پروګرام بندېږي"],a:0}
    ]
  };

  const EXAM_CH4 = {
    fa: [{"type": "mcq", "q": "تابع در برنامه‌نویسی چیست؟", "o": ["بخش نام‌گذاری‌شده برای انجام یک کار", "نوعی تصویر", "یک عملگر ریاضی", "نام یک فایل"], "a": 0}, {"type": "tf", "q": "یک تابع را می‌توان در بخش‌های مختلف برنامه دوباره فراخوانی کرد.", "a": true}, {"type": "fill", "q": "برای تعریف و استفاده از یک تابع، مفهوم انگلیسی آن چه نام دارد؟", "a": ["function"]}, {"type": "mcq", "q": "در function greet(name)، کدام مورد پارامتر است؟", "o": ["greet", "name", "مقدار پیام", "پاسخ تابع"], "a": 1}, {"type": "tf", "q": "آرگومان مقدار واقعی‌ای است که هنگام فراخوانی به تابع می‌فرستیم.", "a": true}, {"type": "mcq", "q": "در greet(\"سارا\")، آرگومان کدام است؟", "o": ["greet", "name", "سارا", "function"], "a": 2}, {"type": "fill", "q": "برای برگرداندن نتیجه از تابع از کدام واژه استفاده می‌کنیم؟", "a": ["return"]}, {"type": "tf", "q": "نمایش یک مقدار و برگرداندن آن با return همیشه یک مفهوم هستند.", "a": false}, {"type": "mcq", "q": "چرا تابع add از return استفاده می‌کند؟", "o": ["تا مجموع را به فراخواننده برگرداند", "تا برنامه را متوقف کند", "تا پارامترها را حذف کند", "تا حلقه بسازد"], "a": 0}, {"type": "mcq", "q": "کدام ترتیب برای یک تابع جمع منطقی است؟", "o": ["تعریف، فراخوانی، محاسبه، return نتیجه", "return، تعریف، حذف ورودی", "محاسبه، حذف تابع، فراخوانی", "فراخوانی، توقف برنامه، تعریف"], "a": 0}],
    ps: [{"type": "mcq", "q": "فنکشن په پروګرام‌لیکنه کې څه شی دی؟", "o": ["د یوه کار لپاره نومول شوې برخه", "یو انځور", "ریاضيکي عملګر", "د فایل نوم"], "a": 0}, {"type": "tf", "q": "یو فنکشن د پروګرام په بېلابېلو برخو کې بیا غږول کېدای شي.", "a": true}, {"type": "fill", "q": "د فنکشن انګلیسي نوم څه دی؟", "a": ["function"]}, {"type": "mcq", "q": "په function greet(name) کې کوم یو پارامتر دی؟", "o": ["greet", "name", "د پیغام ارزښت", "د فنکشن ځواب"], "a": 1}, {"type": "tf", "q": "ارګومېنټ هغه حقیقي ارزښت دی چې د فنکشن د غږولو پر مهال لېږل کېږي.", "a": true}, {"type": "mcq", "q": "په greet(\"سارا\") کې ارګومېنټ کوم دی؟", "o": ["greet", "name", "سارا", "function"], "a": 2}, {"type": "fill", "q": "له فنکشن څخه د پایلې بېرته لېږلو لپاره کومه کلمه کاروو؟", "a": ["return"]}, {"type": "tf", "q": "د یوه ارزښت ښودل او د return په مرسته یې بېرته لېږل تل یو مفهوم دی.", "a": false}, {"type": "mcq", "q": "add فنکشن ولې return کاروي؟", "o": ["چې مجموعه غږوونکي ته بېرته ولېږي", "چې پروګرام ودروي", "چې پارامترونه حذف کړي", "چې حلقه جوړه کړي"], "a": 0}, {"type": "mcq", "q": "د جمع فنکشن لپاره کوم ترتیب منطقي دی؟", "o": ["تعریف، غږول، حساب، د پایلې return", "return، تعریف، د ننوتونکو حذف", "حساب، د فنکشن حذف، غږول", "غږول، د پروګرام درول، تعریف"], "a": 0}]
  };

  function renderReview(chapterId) {
    const data=REVIEW[state.language][chapterId];
    let selected=null, matched=new Set(), order=[...data.order].reverse(), dragged=null, mistakes=0;
    const fa=state.language==="fa";
    const labels=fa?{match:"وصل‌کردن مفهوم‌ها",left:"مفهوم‌ها",right:"تعریف‌ها",order:"مرتب‌سازی",check:"بررسی مرور",done:"آفرین! مرور فصل کامل شد.",wrong:"هنوز همهٔ اتصال‌ها یا ترتیب درست نیست. دوباره تلاش کن.",next:"رفتن به آزمون پایانی",select:"حالا تعریف درست را انتخاب کن.",auto:"مرور موفق بود! درس‌های باقی‌ماندهٔ این فصل تکمیل شدند. حالا می‌توانی آزمون بدهی."}:{match:"د مفاهیم نښلول",left:"مفاهیم",right:"تعریفونه",order:"ترتیب جوړول",check:"بیاکتنه وګوره",done:"آفرین! د څپرکي بیاکتنه بشپړه شوه.",wrong:"ټولې اړیکې یا ترتیب لا سم نه دي. بیا هڅه وکړه.",next:"وروستۍ ازموینې ته تلل",select:"اوس سم تعریف وټاکه.",auto:"بیاکتنه بریالۍ وه! د دې څپرکي پاتې درسونه بشپړ شول. اوس ازموینه ورکولای شې."};
    const shuffled=[...data.pairs].reverse();
    const matchHTML=`<section class="review-panel"><div class="review-section-title"><span>01</span><div><strong>${labels.match}</strong><small>${labels.select}</small></div></div><div class="matching-board"><div><h4>${labels.left}</h4>${data.pairs.map((pair,i)=>`<button class="match-chip match-left" data-match-left="${i}" draggable="true">${escapeHTML(pair[0])}</button>`).join("")}</div><div><h4>${labels.right}</h4>${shuffled.map(pair=>{const idx=data.pairs.findIndex(p=>p[0]===pair[0]);return `<button class="match-chip match-right" data-match-right="${idx}">${escapeHTML(pair[1])}</button>`;}).join("")}</div></div><p class="review-progress" id="matchProgress">۰ / ${digits(data.pairs.length)}</p></section>`;
    const orderHTML=`<section class="review-panel"><div class="review-section-title"><span>02</span><div><strong>${labels.order}: ${escapeHTML(data.orderTitle)}</strong><small>${escapeHTML(data.orderHint)}</small></div></div><div class="sortable-list" id="sortableList"></div></section>`;
    $("#lessonContent").innerHTML=`<div class="lesson-topline"><span class="lesson-tag">${fa?"مرور پیش از آزمون":"له ازموینې مخکې بیاکتنه"}</span><span class="reading-time">✦ ${digits(data.pairs.length+1)} ${fa?"فعالیت":"فعالیتونه"}</span></div><h2>${escapeHTML(data.title)}</h2><p class="lesson-lead">${escapeHTML(data.intro)}</p>${matchHTML}${orderHTML}<button class="primary-button review-check" id="checkReview">${labels.check}</button><div class="review-feedback" id="reviewFeedback" aria-live="polite"></div><button class="primary-button review-next" id="goExam" hidden>${labels.next} ←</button>`;
    const updateMatches=()=>{$("#matchProgress").textContent=`${digits(matched.size)} / ${digits(data.pairs.length)}`;};
    const match=(idx)=>{if(matched.has(idx))return;matched.add(idx);$$(`[data-match-left="${idx}"],[data-match-right="${idx}"]`).forEach(b=>{b.classList.add("matched");b.disabled=true;});selected=null;$$("[data-match-left]").forEach(b=>b.classList.remove("selected"));updateMatches();};
    $$("[data-match-left]").forEach(btn=>{btn.addEventListener("click",()=>{selected=Number(btn.dataset.matchLeft);$$("[data-match-left]").forEach(b=>b.classList.toggle("selected",b===btn));});btn.addEventListener("dragstart",e=>e.dataTransfer.setData("text/plain",btn.dataset.matchLeft));});
    $$("[data-match-right]").forEach(btn=>{btn.addEventListener("click",()=>{if(selected===null)return;const idx=Number(btn.dataset.matchRight);if(idx===selected)match(idx);else{mistakes++;btn.classList.add("match-wrong");setTimeout(()=>btn.classList.remove("match-wrong"),450);}});btn.addEventListener("dragover",e=>e.preventDefault());btn.addEventListener("drop",e=>{e.preventDefault();const idx=Number(e.dataTransfer.getData("text/plain"));if(idx===Number(btn.dataset.matchRight))match(idx);});});
    const drawOrder=()=>{$("#sortableList").innerHTML=order.map((item,i)=>`<div class="sortable-item" draggable="true" data-order-index="${i}"><span class="drag-grip">⠿</span><span class="order-number">${digits(i+1)}</span><span>${escapeHTML(item)}</span><span class="order-actions"><button data-move="-1" ${i===0?"disabled":""}>↑</button><button data-move="1" ${i===order.length-1?"disabled":""}>↓</button></span></div>`).join("");bindOrder();};
    const bindOrder=()=>{$$(".sortable-item").forEach(item=>{item.addEventListener("dragstart",()=>{dragged=Number(item.dataset.orderIndex);item.classList.add("dragging");});item.addEventListener("dragend",()=>item.classList.remove("dragging"));item.addEventListener("dragover",e=>e.preventDefault());item.addEventListener("drop",e=>{e.preventDefault();const target=Number(item.dataset.orderIndex);if(dragged===null||dragged===target)return;const moved=order.splice(dragged,1)[0];order.splice(target,0,moved);dragged=null;drawOrder();});});$$("[data-move]").forEach(btn=>btn.addEventListener("click",()=>{const idx=Number(btn.closest(".sortable-item").dataset.orderIndex),to=idx+Number(btn.dataset.move);if(to<0||to>=order.length)return;[order[idx],order[to]]=[order[to],order[idx]];drawOrder();}));};
    drawOrder();
    $("#checkReview").addEventListener("click",()=>{
      const orderCorrect=order.every((item,i)=>item===data.order[i]);
      const correct=matched.size===data.pairs.length&&orderCorrect;
      const feedback=$("#reviewFeedback");
      if(!correct) mistakes++;
      feedback.textContent=(correct?labels.done:labels.wrong)+(state.language==="fa"?` (اشتباه‌ها: ${digits(mistakes)})`:` (تېروتنې: ${digits(mistakes)})`);
      feedback.className="review-feedback "+(correct?"success":"error");
      if(correct){
        const chapter=content().chapters.find(ch=>ch.id===chapterId);
        const cleanRun=mistakes<=2;
        if(cleanRun){
          let newlyCompleted=0;
          chapter.lessons.forEach(lessonId=>{if(!complete(lessonId)){state.completed.push(lessonId);newlyCompleted++;}});
          state.xp+=newlyCompleted*20;
          saveProgress();
          feedback.textContent += " "+labels.auto;
          renderProgress();
        }
        $("#goExam").hidden=false;$("#checkReview").disabled=true;
      }
    });
    $("#goExam").addEventListener("click",()=>renderExam(chapterId));
    showView("lesson");$("#breadcrumbCurrent").textContent=data.title;
  }

  const normalize = value => String(value).trim().toLocaleLowerCase().replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d));
  function exerciseMarkup(q, index, prefix="lesson") {
    const id = `${prefix}-${index}`;
    let control = "";
    if(q.type === "mcq") control = `<div class="answer-options">${q.options.map((o,i)=>`<button class="answer-option" data-answer="${i}" data-qid="${id}"><span class="answer-letter">${String.fromCharCode(65+i)}</span><span>${escapeHTML(o)}</span></button>`).join("")}</div>`;
    if(q.type === "tf") control = `<div class="answer-options"><button class="answer-option" data-answer="true" data-qid="${id}">✓ ${state.language==="fa"?"درست":"سم"}</button><button class="answer-option" data-answer="false" data-qid="${id}">✕ ${state.language==="fa"?"نادرست":"ناسم"}</button></div>`;
    if(q.type === "fill") control = `<div class="fill-answer"><input class="exercise-input" id="input-${id}" type="text" placeholder="${state.language==="fa"?"پاسخ خود را بنویس...":"خپل ځواب ولیکئ..."}"><button class="primary-button exercise-check" data-check="${id}">${state.language==="fa"?"بررسی پاسخ":"ځواب وګوره"}</button><button class="show-answer-button" type="button" data-reveal="${id}">${state.language==="fa"?"نمایش پاسخ":"سم ځواب وښیه"}</button></div>`;
    return `<article class="challenge-card exercise-card" data-exercise="${id}"><div class="challenge-top"><span class="challenge-icon">${q.type==="tf"?"✓":q.type==="fill"?"✎":"✳"}</span><span class="challenge-label">${state.language==="fa"?"تمرین":"تمرین"} ${digits(index+1)} · ${q.type==="tf"?(state.language==="fa"?"درست / نادرست":"سم / ناسم"):q.type==="fill"?(state.language==="fa"?"جای خالی":"تش ځای"): (state.language==="fa"?"چندگزینه‌ای":"څو انتخابه")}</span><span class="challenge-xp">${state.language==="fa"?"تمرین":"تمرین"}</span></div><div class="challenge-question">${escapeHTML(q.question || q.q)}</div>${control}<div class="challenge-feedback" id="feedback-${id}" aria-live="polite"></div></article>`;
  }
  function loadProgress() {
    try {
      let saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) {
        const old = JSON.parse(localStorage.getItem("programming-fundamentals-progress-v020") || localStorage.getItem(OLD_KEY) || "{}");
        saved = { completed: Array.isArray(old.completed) ? old.completed : (old.completed ? ["what-is-programming"] : []), xp: Number(old.xp || (old.completed ? 20 : 0)) };
      }
      state.completed = Array.isArray(saved.completed) ? saved.completed : [];
      state.xp = Number(saved.xp || 0);
    } catch { state.completed = []; state.xp = 0; }
  }
  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({completed:state.completed,xp:state.xp}));
  }
  function renderSidebar() {
    $("#sidebarChapters").innerHTML = content().chapters.map(ch => {
      const done = ch.lessons.filter(complete).length;
      const active = content().lessons[state.currentLesson].chapter === ch.id;
      return `<button class="chapter-link ${active?"active":""}" data-chapter="${ch.id}">
        <span class="chapter-number">${ch.number}</span>
        <span class="chapter-link-copy"><strong>${escapeHTML(ch.title)}</strong><small>${digits(ch.lessons.length)} ${dict().lessonCount} · ${digits(done)} ${dict().completed}</small></span>
        <span class="chapter-dot"></span></button>`;
    }).join("");
  }
  function renderProgress() {
    const total = lessonIds().length;
    const done = state.completed.filter(id=>lessonIds().includes(id)).length;
    const percent = Math.round(done/total*100);
    $("#progressPercent").textContent = digits(percent)+"٪";
    $("#progressBar").style.width = percent+"%";
    $("#xpValue").textContent = state.xp+" XP";
    $$("#chapterCards .chapter-card").forEach(card=>{
      const ids=card.dataset.lessons.split(",");
      const count=ids.filter(complete).length;
      $(".progress-track span",card).style.width=(count/ids.length*100)+"%";
      $(".chapter-progress-row small",card).textContent=`${digits(count)} ${dict().of} ${digits(ids.length)} ${dict().lessonCount}`;
    });
    renderSidebar();
    renderOutline();
  }
  function renderDashboard() {
    $("#chapterCards").innerHTML = content().chapters.map(ch=>`
      <article class="chapter-card" data-lessons="${ch.lessons.join(",")}">
        <div class="chapter-visual"><div class="chapter-visual-ring"></div><div class="chapter-visual-number">${ch.number}</div><span class="chapter-spark spark-a">✳</span><span class="chapter-spark spark-b">✧</span></div>
        <div class="chapter-info">
          <div class="chapter-meta"><span class="level-tag">${escapeHTML(ch.level)}</span><span>·</span><span>${digits(ch.lessons.length)} ${dict().lessonCount}</span></div>
          <h3>${escapeHTML(ch.title)}</h3><p>${escapeHTML(ch.description)}</p>
          <div class="chapter-progress-row"><div class="progress-track"><span></span></div><small></small></div>
        </div>
        <button class="round-arrow" data-open-chapter="${ch.id}" aria-label="Open chapter">←</button>
      </article>`).join("");
    renderProgress();
  }
  function showView(view) {
    $("#homeView").classList.toggle("active",view==="home");
    $("#lessonView").classList.toggle("active",view==="lesson");
    $$(".nav-item").forEach(btn=>btn.classList.toggle("active",btn.dataset.view===view));
    $("#breadcrumbCurrent").textContent=view==="home"?dict().overview:content().lessons[state.currentLesson].title;
    $("#sidebar").classList.remove("open");
    window.scrollTo({top:0,behavior:"smooth"});
  }
  function renderOutline() {
    const lesson=content().lessons[state.currentLesson];
    if(!lesson) return;
    const chapter=content().chapters.find(ch=>ch.id===lesson.chapter);
    $("#outlineChapterNumber").textContent=chapter.number;
    $("#lessonChapterNumber").textContent=dict().chapter+" "+digits(chapter.number);
    $("#lessonChapterTitle").textContent=chapter.title;
    $("#lessonChapterDescription").textContent=chapter.description;
    $("#lessonOutlineList").innerHTML=chapter.lessons.map(id=>{
      const item=content().lessons[id], done=complete(id);
      return `<button class="outline-lesson ${id===state.currentLesson?"active":""}" data-lesson="${id}">
        <span class="outline-check">${done?"✓":"○"}</span>
        <span><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.duration)}${done?" · "+dict().completed:""}</small></span>
      </button>`;
    }).join("") + `<button class="chapter-exam-link" data-open-review="${chapter.id}">✦ ${state.language==="fa"?"مرور تعاملی و آزمون فصل":"متقابل تکرار او د څپرکي ازموینه"}</button>`;
  }
  function demoMarkup(demo) {
    if(!demo) return "";
    const d=dict();
    if(demo.type==="variable") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><label>${escapeHTML(demo.label)}</label><input id="variableInput" type="number" value="100" min="0"><div class="demo-output">savings = <strong id="variableOutput">100</strong></div></div>`;
    if(demo.type==="types") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><div class="demo-value">“${escapeHTML(demo.value)}”</div><div class="demo-buttons"><button data-type="number">${d.numberType}</button><button data-type="string">${d.stringType}</button><button data-type="boolean">${d.booleanType}</button></div><div class="demo-result" id="typeResult" aria-live="polite"></div></div>`;
    if(demo.type==="calculator") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><div class="calculator-row"><input id="calcA" type="number" value="20" aria-label="First number"><select id="calcOp" aria-label="Operator"><option value="+">+</option><option value="-">−</option><option value="*">×</option><option value="/">÷</option></select><input id="calcB" type="number" value="30" aria-label="Second number"><span>=</span><strong id="calcResult">50</strong></div></div>`;
    if(demo.type==="sequence") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><div class="sequence-demo"><span>۱. ${state.language==="fa"?"جوراب":"جرابې"}</span><span>۲. ${state.language==="fa"?"کفش":"بوټان"}</span><span>۳. ${state.language==="fa"?"بستن بندها":"د تسمو تړل"}</span></div></div>`;
    return "";
  }
  function renderLesson(id, reviewOnly=false) {
    state.currentLesson=id; state.answered=false; state.exerciseResults={}; state.exerciseAttempts={}; state.reviewOnly=reviewOnly;
    const lesson=content().lessons[id], d=dict();
    renderOutline();
    const concept=lesson.concept.map((item,i)=>`<div class="concept-step"><span class="step-icon">${item[0]}</span><strong>${escapeHTML(item[1])}</strong><small>${escapeHTML(item[2])}</small></div>${i<lesson.concept.length-1?'<span class="concept-connector">←</span>':""}`).join("");
    const sections=lesson.sections.map(section=>`<div class="lesson-section"><h3><span class="heading-marker"></span>${escapeHTML(section.title)}</h3><p>${escapeHTML(section.text)}</p><div class="example-box"><div class="example-label"><span class="example-dot"></span>${escapeHTML(section.exampleTitle)}</div><ol class="steps-list">${section.steps.map((step,i)=>`<li><span>${digits(i+1)}</span><span>${escapeHTML(step)}</span></li>`).join("")}</ol></div></div>`).join("");
    const questions=[{type:"mcq",question:lesson.challenge.question,options:lesson.challenge.options,answer:lesson.challenge.correct,success:lesson.challenge.success,retry:lesson.challenge.retry},...(EXTRA[state.language][id]||[])];
    const exerciseHTML=questions.map((q,i)=>exerciseMarkup(q,i)).join("");
    const ids=lessonIds(), nextId=ids[ids.indexOf(id)+1], done=complete(id);
    const chapter=content().chapters.find(ch=>ch.id===lesson.chapter);
    const chapterLast=chapter.lessons[chapter.lessons.length-1]===id;
    const examButton=chapterLast?`<button class="chapter-exam-link" data-open-review="${chapter.id}">✦ ${state.language==="fa"?"مرور تعاملی و آزمون فصل":"متقابل تکرار او د څپرکي ازموینه"}</button>`:"";
    $("#lessonContent").innerHTML=`
      <div class="lesson-topline"><span class="lesson-tag">${d.firstLesson} ${digits(lesson.number)}</span><span class="reading-time">◷ ${escapeHTML(lesson.duration)}</span></div>
      <h2>${escapeHTML(lesson.title)}</h2><p class="lesson-lead">${escapeHTML(lesson.lead)}</p>
      <div class="concept-visual">${concept}</div>${sections}
      ${lesson.demo?`<div class="lesson-section">${demoMarkup(lesson.demo)}</div>`:""}
      <div class="lesson-section"><h3><span class="heading-marker"></span>${state.language==="fa"?"تمرین کن و یاد بگیر":"تمرین وکړه او زده کړه"}</h3><p>${state.language==="fa"?"برای تکمیل درس، به همهٔ تمرین‌ها پاسخ درست بده. هر تمرین نوع متفاوتی دارد.":"د درس د بشپړولو لپاره ټولو تمرینونو ته سم ځواب ورکړه. هر تمرین بېل ډول لري."}</p><div class="exercise-stack">${exerciseHTML}</div></div>
      <div class="lesson-complete ${done?"show":""}" id="completePanel"><div class="complete-icon">✦</div><div><strong>${d.lessonComplete}</strong><p>${d.completeDescription}</p></div><span class="complete-xp">${done?(state.language==="fa"?"تکمیل‌شده":"بشپړ شوی"):"+۲۰ XP"}</span></div>
      ${done?`<button class="chapter-exam-link lesson-replay" id="replayLesson">↻ ${state.language==="fa"?"مرور دوبارهٔ این درس (بدون XP)":"دا درس بیا وګوره (بې XP)"}</button>`:""}
      <div class="lesson-footer"><span class="footer-hint">${d.footerHint}</span><button class="primary-button" id="finishLesson" disabled><span>${done?(nextId?d.nextLesson:d.backToCourse):d.completeLesson}</span><span class="button-arrow">←</span></button></div>${examButton}`;
    if(done && !reviewOnly){ $$(".exercise-card").forEach(card=>{card.querySelectorAll("button,input").forEach(el=>el.disabled=true);}); }
    if(done && reviewOnly){ $("#finishLesson span:first-child").textContent=state.language==="fa"?"پایان مرور و بازگشت":"بیاکتنه پای ته ورسوه"; }
    bindLessonEvents(id,nextId,questions);
    $("#breadcrumbCurrent").textContent=lesson.title; renderProgress(); showView("lesson");
    if(done) $("#finishLesson").disabled=false;
  }
  function updateExerciseCompletion() {
    const total=$$(".exercise-card").length, solved=Object.values(state.exerciseResults).filter(Boolean).length;
    if(solved===total){state.answered=true;$("#finishLesson").disabled=false;}
  }
  function markExercise(id, correct, message) {
    const card=$(`[data-exercise="${id}"]`), feedback=$(`#feedback-${id}`);
    if(!card||state.exerciseResults[id]===true)return;
    feedback.textContent=message; feedback.className="challenge-feedback "+(correct?"success":"error");
    if(correct){state.exerciseResults[id]=true;card.classList.add("exercise-solved");card.querySelectorAll("button,input").forEach(el=>el.disabled=true);}
    else card.classList.add("exercise-retry");
    updateExerciseCompletion();
  }
  function revealExerciseAnswer(id, q) {
    const card=$(`[data-exercise="${id}"]`), feedback=$(`#feedback-${id}`);
    if(!card||state.exerciseResults[id]===true)return;
    let answer="";
    if(q.type==="mcq") answer=q.options[q.answer];
    else if(q.type==="tf") answer=(q.answer ? (state.language==="fa"?"درست":"سم") : (state.language==="fa"?"نادرست":"ناسم"));
    else answer=(q.answer||[])[0] || "";
    const label=state.language==="fa"?"پاسخ درست: ":"سم ځواب: ";
    feedback.textContent=label+answer+(state.language==="fa"?" — پاسخ را به خاطر بسپار و ادامه بده.":" — ځواب په یاد وساته او دوام ورکړه.");
    feedback.className="challenge-feedback success";
    state.exerciseResults[id]=true;
    card.classList.add("exercise-solved","answer-revealed");
    card.querySelectorAll("button,input").forEach(el=>el.disabled=true);
    updateExerciseCompletion();
  }
  function registerWrongAnswer(id, q) {
    const attempts=(state.exerciseAttempts[id]||0)+1;
    state.exerciseAttempts[id]=attempts;
    if(attempts>3) revealExerciseAnswer(id,q);
    else {
      const remaining=4-attempts;
      const note=state.language==="fa"?` (تلاش ${digits(attempts)} از ۴)`:` ( ${digits(attempts)} له ۴ هڅو)`;
      const feedback=$(`#feedback-${id}`);
      if(feedback) feedback.textContent=(q.retry|| (state.language==="fa"?"یک بار دیگر تلاش کن.":"بیا هڅه وکړه."))+note;
      if(feedback) feedback.className="challenge-feedback error";
      $(`[data-exercise="${id}"]`)?.classList.add("exercise-retry");
    }
  }
  function bindLessonEvents(id,nextId,questions) {
    $$("[data-answer]").forEach(button=>button.addEventListener("click",()=>{
      const qid=button.dataset.qid, q=questions[Number(qid.split("-").pop())];
      const value=button.dataset.answer;
      const correct=q.type==="tf"?String(q.answer)===value:Number(value)===q.answer;
      button.classList.add(correct?"correct":"incorrect");
      if(correct) markExercise(qid,true,q.success||"آفرین!");
      else registerWrongAnswer(qid,q);
    }));
    $$("[data-check]").forEach(button=>button.addEventListener("click",()=>{
      const qid=button.dataset.check, q=questions[Number(qid.split("-").pop())], value=normalize($(`#input-${qid}`).value);
      const correct=(q.answer||[]).some(a=>normalize(a)===value);
      if(correct) markExercise(qid,true,q.success||"آفرین!");
      else registerWrongAnswer(qid,q);
    }));
    $$("[data-reveal]").forEach(button=>button.addEventListener("click",()=>{
      const qid=button.dataset.reveal, q=questions[Number(qid.split("-").pop())];
      revealExerciseAnswer(qid,q);
    }));
    $("#finishLesson").addEventListener("click",()=>{
      if(!complete(id)){if(!state.answered)return;state.completed.push(id);state.xp+=20;saveProgress();renderProgress();$("#completePanel").classList.add("show");toast(dict().completedToast||dict().lessonComplete);}
      if(nextId && !reviewOnly)renderLesson(nextId);else showView("home");
    });
    $("#replayLesson")?.addEventListener("click",()=>renderLesson(id,true));
    const variable=$("#variableInput"); if(variable)variable.addEventListener("input",()=>$("#variableOutput").textContent=variable.value||"0");
    const calc=[$("#calcA"),$("#calcB"),$("#calcOp")].filter(Boolean);
    const updateCalc=()=>{const a=Number($("#calcA").value),b=Number($("#calcB").value),op=$("#calcOp").value;const result=op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:(b===0?"∞":a/b);$("#calcResult").textContent=typeof result==="number"&&Number.isFinite(result)?String(Math.round(result*100)/100):result;};
    calc.forEach(el=>el.addEventListener("input",updateCalc));
    $$('[data-type]').forEach(button=>button.addEventListener("click",()=>{const correct=button.dataset.type==="string";$("#typeResult").textContent=correct?dict().typeCorrect:dict().typeWrong;$("#typeResult").className="demo-result "+(correct?"success":"error");$$('[data-type]').forEach(b=>b.classList.toggle("selected",b===button));}));
    $$('[data-open-exam]').forEach(button=>button.addEventListener("click",()=>renderExam(button.dataset.openExam)));
    $$('[data-open-review]').forEach(button=>button.addEventListener("click",()=>renderReview(button.dataset.openReview)));
  }
  function renderExam(chapterId){
    const questions=chapterId==="chapter-04"?EXAM_CH4[state.language]:(chapterId==="chapter-03"?EXAM_CH3[state.language]:(chapterId==="chapter-02"?EXAM_CH2[state.language]:EXAM[state.language]));
    const items=questions.map((q,i)=>{
      const id="exam-"+i;let control="";
      if(q.type==="mcq")control=`<div class="answer-options">${q.o.map((o,j)=>`<label class="exam-option"><input type="radio" name="${id}" value="${j}"> ${escapeHTML(o)}</label>`).join("")}</div>`;
      if(q.type==="tf")control=`<div class="answer-options"><label class="exam-option"><input type="radio" name="${id}" value="true"> ${state.language==="fa"?"درست":"سم"}</label><label class="exam-option"><input type="radio" name="${id}" value="false"> ${state.language==="fa"?"نادرست":"ناسم"}</label></div>`;
      if(q.type==="fill")control=`<input class="exercise-input" name="${id}" type="text" placeholder="${state.language==="fa"?"پاسخ...":"ځواب..."}">`;
      return `<article class="challenge-card exam-question"><div class="challenge-top"><span class="challenge-label">${state.language==="fa"?"پرسش":"پوښتنه"} ${digits(i+1)} / ${digits(questions.length)}</span></div><div class="challenge-question">${escapeHTML(q.q)}</div>${control}<div class="exam-result" id="result-${id}"></div></article>`;
    }).join("");
    $("#lessonContent").innerHTML=`<div class="lesson-topline"><span class="lesson-tag">${state.language==="fa"?"آزمون پایانی":"وروستۍ ازموینه"}</span><span class="reading-time">${digits(questions.length)} ${state.language==="fa"?"پرسش":"پوښتنې"}</span></div><h2>${state.language==="fa"?(chapterId==="chapter-04"?"آزمون فصل چهارم":(chapterId==="chapter-03"?"آزمون فصل سوم":(chapterId==="chapter-02"?"آزمون فصل دوم":"آزمون فصل اول"))):(chapterId==="chapter-04"?"د څلورم څپرکي ازموینه":(chapterId==="chapter-03"?"د درېیم څپرکي ازموینه":(chapterId==="chapter-02"?"د دویم څپرکي ازموینه":"د لومړي څپرکي ازموینه")))}</h2><p class="lesson-lead">${state.language==="fa"?(chapterId==="chapter-04"?"این آزمون از توابع، پارامترها و مقدار بازگشتی است. برای قبولی حداقل ۷۰٪ امتیاز بگیر. می‌توانی دوباره امتحان بدهی.":"این آزمون از مقایسه، شرط‌ها و حلقه‌ها است. برای قبولی حداقل ۷۰٪ امتیاز بگیر. می‌توانی دوباره امتحان بدهی."):(chapterId==="chapter-04"?"دا ازموینه د فنکشنونو، پارامترونو او راګرځېدونکو ارزښتونو په اړه ده. د بریا لپاره لږ تر لږه ۷۰٪ نمرې واخله. بیا یې هم ورکولای شې.":"دا ازموینه د پرتله کولو، شرطونو او حلقو په اړه ده. د بریا لپاره لږ تر لږه ۷۰٪ نمرې واخله. بیا یې هم ورکولای شې.")}</p><div class="exam-stack">${items}</div><button class="primary-button" id="submitExam">${state.language==="fa"?"ثبت پاسخ‌ها و دیدن نتیجه":"ځوابونه وسپاره او پایله وګوره"}</button><div id="examSummary" class="exam-summary" aria-live="polite"></div>`;
    $("#submitExam").addEventListener("click",()=>{
      let score=0, unanswered=0;
      questions.forEach((q,i)=>{const name="exam-"+i;let value="";if(q.type==="fill")value=normalize($(`[name="${name}"]`).value);else value=$(`input[name="${name}"]:checked`)?.value??"";
        if(value==="")unanswered++;
        const correct=value!=="" && (q.type==="fill"?(q.a||[]).some(a=>normalize(a)===value):(q.type==="tf"?String(q.a)===value:Number(value)===q.a));
        if(correct)score++;
        $(`#result-${name}`).textContent=correct?(state.language==="fa"?"درست":"سم"):(state.language==="fa"?"نیاز به مرور":"بیا بیاکتنې ته اړتیا لري");
      });
      const percent=Math.round(score/questions.length*100), passed=percent>=70;
      $("#examSummary").innerHTML=`<strong>${state.language==="fa"?(passed?"آفرین! آزمون را با موفقیت گذراندی.":"هنوز به حد نصاب نرسیدی؛ دوباره تلاش کن."):(passed?"آفرین! ازموینه دې بریالۍ کړه.":"لا تر اوسه بریالی شوی نه یې؛ بیا هڅه وکړه.")}</strong><p>${state.language==="fa"?"پاسخ درست":"سم ځوابونه"}: ${digits(score)} / ${digits(questions.length)} · ${digits(percent)}٪</p>${unanswered?`<small>${digits(unanswered)} ${state.language==="fa"?"پرسش بی‌پاسخ":"بې ځوابه پوښتنې"}</small>`:""}`;
      $("#examSummary").className="exam-summary "+(passed?"success":"error");
      localStorage.setItem("pf-exam-"+chapterId+"-"+state.language,JSON.stringify({score,percent,passed}));
      if(passed&&!state.completed.includes("exam-"+chapterId)){state.completed.push("exam-"+chapterId);state.xp+=50;saveProgress();renderProgress();toast(state.language==="fa"?"۵۰ امتیاز آزمون دریافت کردی!":"۵۰ نمرې دې ترلاسه کړې!");}
    });
    showView("lesson");
    $("#breadcrumbCurrent").textContent=state.language==="fa"?(chapterId==="chapter-04"?"آزمون پایانی فصل چهارم":(chapterId==="chapter-03"?"آزمون پایانی فصل سوم":(chapterId==="chapter-02"?"آزمون پایانی فصل دوم":"آزمون پایانی فصل اول"))):(chapterId==="chapter-04"?"د څلورم څپرکي وروستۍ ازموینه":(chapterId==="chapter-03"?"د درېیم څپرکي وروستۍ ازموینه":(chapterId==="chapter-02"?"د دویم څپرکي وروستۍ ازموینه":"د لومړي څپرکي وروستۍ ازموینه")));
  }
  function toast(message){
    const el=$("#toast");el.textContent=message;el.classList.add("show");
    clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400);
  }
  function applyLanguage(lang){
    state.language=lang;localStorage.setItem("pf-language",lang);
    document.documentElement.lang=lang;document.documentElement.dir="rtl";$("#languageSelect").value=lang;
    $$("[data-i18n]").forEach(el=>{const value=dict()[el.dataset.i18n];if(value!==undefined)el.innerHTML=value;});
    renderDashboard();
    if($("#lessonView").classList.contains("active")) renderLesson(state.currentLesson);
    else $("#breadcrumbCurrent").textContent=dict().overview;
  }
  function init(){
    loadProgress();
    $("#languageSelect").addEventListener("change",e=>applyLanguage(e.target.value));
    $("#menuToggle").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
    $("#startLearning").addEventListener("click",()=>renderLesson(lessonIds()[0]));
    $$(".nav-item").forEach(btn=>btn.addEventListener("click",()=>btn.dataset.view==="lesson"?renderLesson(state.currentLesson):showView("home")));
    $("#sidebarChapters").addEventListener("click",e=>{
      const button=e.target.closest("[data-chapter]");if(!button)return;
      const chapter=content().chapters.find(ch=>ch.id===button.dataset.chapter);
      renderLesson(chapter.lessons[0]);
    });
    $("#chapterCards").addEventListener("click",e=>{
      const button=e.target.closest("[data-open-chapter]");if(!button)return;
      const chapter=content().chapters.find(ch=>ch.id===button.dataset.openChapter);
      renderLesson(chapter.lessons[0]);
    });
    $("#lessonOutlineList").addEventListener("click",e=>{
      const exam=e.target.closest("[data-open-exam]"); if(exam){renderExam(exam.dataset.openExam);return;}
      const button=e.target.closest("[data-lesson]");if(button)renderLesson(button.dataset.lesson);
    });
    applyLanguage(state.language);
  }
  init();
})();