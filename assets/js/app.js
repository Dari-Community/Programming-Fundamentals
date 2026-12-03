(() => {
  "use strict";
  const STORAGE_KEY = "programming-fundamentals-progress-v020";
  const OLD_KEY = "pf-v010-progress";
  const $ = (s, root=document) => root.querySelector(s);
  const $$ = (s, root=document) => [...root.querySelectorAll(s)];
  const state = {
    language: localStorage.getItem("pf-v010-language") || "fa",
    currentLesson: "what-is-programming",
    completed: [],
    xp: 0,
    answered: false
  };
  const dict = () => window.TRANSLATIONS[state.language];
  const content = () => window.COURSE_CONTENT[state.language];
  const lessonIds = () => Object.keys(content().lessons);
  const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const digits = value => state.language === "fa" ? String(value).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[Number(d)]) : String(value);
  const complete = id => state.completed.includes(id);

  function loadProgress() {
    try {
      let saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) {
        const old = JSON.parse(localStorage.getItem(OLD_KEY) || "{}");
        saved = { completed: old.completed ? ["what-is-programming"] : [], xp: old.completed ? 20 : 0 };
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
    const done = state.completed.length;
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
    }).join("");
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
  function renderLesson(id) {
    state.currentLesson=id;
    state.answered=false;
    const lesson=content().lessons[id], d=dict(), challenge=lesson.challenge;
    renderOutline();
    const concept=lesson.concept.map((item,i)=>`<div class="concept-step"><span class="step-icon">${item[0]}</span><strong>${escapeHTML(item[1])}</strong><small>${escapeHTML(item[2])}</small></div>${i<lesson.concept.length-1?'<span class="concept-connector">←</span>':""}`).join("");
    const sections=lesson.sections.map(section=>`<div class="lesson-section"><h3><span class="heading-marker"></span>${escapeHTML(section.title)}</h3><p>${escapeHTML(section.text)}</p><div class="example-box"><div class="example-label"><span class="example-dot"></span>${escapeHTML(section.exampleTitle)}</div><ol class="steps-list">${section.steps.map((step,i)=>`<li><span>${digits(i+1)}</span><span>${escapeHTML(step)}</span></li>`).join("")}</ol></div></div>`).join("");
    const options=challenge.options.map((option,i)=>`<button class="answer-option" data-option="${i}"><span class="answer-letter">${"ABC"[i]}</span><span>${escapeHTML(option)}</span></button>`).join("");
    const ids=lessonIds(), nextId=ids[ids.indexOf(id)+1], done=complete(id);
    $("#lessonContent").innerHTML=`
      <div class="lesson-topline"><span class="lesson-tag">${d.firstLesson} ${digits(lesson.number)}</span><span class="reading-time">◷ ${escapeHTML(lesson.duration)}</span></div>
      <h2>${escapeHTML(lesson.title)}</h2><p class="lesson-lead">${escapeHTML(lesson.lead)}</p>
      <div class="concept-visual">${concept}</div>${sections}
      ${lesson.demo?`<div class="lesson-section">${demoMarkup(lesson.demo)}</div>`:""}
      <div class="lesson-section"><h3><span class="heading-marker"></span>${d.tryIt}</h3><p>${escapeHTML(challenge.intro)}</p>
        <div class="challenge-card"><div class="challenge-top"><span class="challenge-icon">✳</span><span class="challenge-label">${d.quickChallenge}</span><span class="challenge-xp">+۲۰ XP</span></div>
        <div class="challenge-question">${escapeHTML(challenge.question)}</div><div class="answer-options">${options}</div><div class="challenge-feedback" id="challengeFeedback" aria-live="polite"></div></div>
      </div>
      <div class="lesson-complete ${done?"show":""}" id="completePanel"><div class="complete-icon">✦</div><div><strong>${d.lessonComplete}</strong><p>${d.completeDescription}</p></div><span class="complete-xp">+۲۰ XP</span></div>
      <div class="lesson-footer"><span class="footer-hint">${d.footerHint}</span><button class="primary-button" id="finishLesson" ${(!done&&!state.answered)?"disabled":""}><span>${done?(nextId?d.nextLesson:d.backToCourse):d.completeLesson}</span><span class="button-arrow">←</span></button></div>`;
    if(done){
      $("#challengeFeedback").textContent=challenge.success;
      $("#challengeFeedback").className="challenge-feedback success";
      $$(".answer-option").forEach(b=>{b.disabled=true;if(Number(b.dataset.option)===challenge.correct)b.classList.add("correct");});
    }
    bindLessonEvents(id,nextId);
    $("#breadcrumbCurrent").textContent=lesson.title;
    renderProgress();
    showView("lesson");
  }
  function bindLessonEvents(id,nextId) {
    const lesson=content().lessons[id];
    $$(".answer-option").forEach(button=>button.addEventListener("click",()=>{
      if(state.answered||complete(id)) return;
      const correct=Number(button.dataset.option)===lesson.challenge.correct;
      if(correct){
        state.answered=true;
        $$(".answer-option").forEach(b=>{b.disabled=true;if(Number(b.dataset.option)===lesson.challenge.correct)b.classList.add("correct");});
        $("#challengeFeedback").textContent=lesson.challenge.success;
        $("#challengeFeedback").className="challenge-feedback success";
        $("#finishLesson").disabled=false;
      }else{
        button.disabled=true;button.classList.add("incorrect");
        $("#challengeFeedback").textContent=lesson.challenge.retry;
        $("#challengeFeedback").className="challenge-feedback error";
      }
    }));
    $("#finishLesson").addEventListener("click",()=>{
      if(!complete(id)){
        if(!state.answered)return;
        state.completed.push(id);state.xp+=20;saveProgress();renderProgress();
        $("#completePanel").classList.add("show");
        if(nextId){renderLesson(nextId);toast(dict().completedToast||dict().lessonComplete);}
        else{
          $("#finishLesson span:first-child").textContent=dict().backToCourse;
          $("#finishLesson").disabled=false;
          $("#finishLesson").onclick=()=>showView("home");
          toast(dict().courseFinished);
        }
      }else if(nextId) renderLesson(nextId);
      else showView("home");
    });
    const variable=$("#variableInput");
    if(variable) variable.addEventListener("input",()=>$("#variableOutput").textContent=variable.value||"0");
    const calc=[$("#calcA"),$("#calcB"),$("#calcOp")].filter(Boolean);
    const updateCalc=()=>{
      const a=Number($("#calcA").value),b=Number($("#calcB").value),op=$("#calcOp").value;
      const result=op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:(b===0?"∞":a/b);
      $("#calcResult").textContent=typeof result==="number"&&Number.isFinite(result)?String(Math.round(result*100)/100):result;
    };
    calc.forEach(el=>el.addEventListener("input",updateCalc));
    $$("[data-type]").forEach(button=>button.addEventListener("click",()=>{
      const correct=button.dataset.type==="string";
      $("#typeResult").textContent=correct?dict().typeCorrect:dict().typeWrong;
      $("#typeResult").className="demo-result "+(correct?"success":"error");
      $$("[data-type]").forEach(b=>b.classList.toggle("selected",b===button));
    }));
  }
  function toast(message){
    const el=$("#toast");el.textContent=message;el.classList.add("show");
    clearTimeout(toast.timer);toast.timer=setTimeout(()=>el.classList.remove("show"),2400);
  }
  function applyLanguage(lang){
    state.language=lang;localStorage.setItem("pf-v010-language",lang);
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
      const button=e.target.closest("[data-lesson]");if(button)renderLesson(button.dataset.lesson);
    });
    applyLanguage(state.language);
  }
  init();
})();