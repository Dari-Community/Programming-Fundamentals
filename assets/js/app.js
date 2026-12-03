(() => {
  const STORAGE_KEY = "pf-v010-progress";
  const state = { language: localStorage.getItem("pf-v010-language") || "fa", completed: false, answered: false, xp: 0 };
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      state.completed = Boolean(saved.completed);
      state.xp = Number(saved.xp || 0);
    } catch { state.completed = false; state.xp = 0; }
  }
  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ completed: state.completed, xp: state.xp }));
  }
  function applyLanguage(lang) {
    state.language = lang;
    localStorage.setItem("pf-v010-language", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "fa" ? "rtl" : "rtl";
    $("#languageSelect").value = lang;
    const dict = window.TRANSLATIONS[lang];
    $$("[data-i18n]").forEach(el => {
      const value = dict[el.dataset.i18n];
      if (value !== undefined) el.innerHTML = value;
    });
    $("#breadcrumbCurrent").textContent = dict[$(".nav-item.active").dataset.view === "lesson" ? "chapterTitle" : "overview"];
    renderProgress();
    if (state.answered) showFeedback(true);
  }
  function renderProgress() {
    const dict = window.TRANSLATIONS[state.language];
    const percent = state.completed ? 100 : 0;
    $("#progressPercent").textContent = state.language === "fa" ? (percent ? "۱۰۰٪" : "۰٪") : `${percent}%`;
    $("#progressBar").style.width = `${percent}%`;
    $("#chapterProgressBar").style.width = `${percent}%`;
    $("#chapterProgressText").textContent = state.completed ? (state.language === "fa" ? "۱ از ۱ درس" : "۱ له ۱ لوست") : (state.language === "fa" ? "۰ از ۱ درس" : "۰ له ۱ لوست");
    $("#xpValue").textContent = `${state.xp} XP`;
    $("#outlineCheck").textContent = state.completed ? "✓" : "○";
    if (state.completed) {
      $("#completePanel").classList.add("show");
      $("#finishLesson").disabled = true;
      $("#finishLesson").querySelector("[data-i18n]").textContent = dict.alreadyCompleted;
    }
  }
  function showView(view) {
    $("#homeView").classList.toggle("active", view === "home");
    $("#lessonView").classList.toggle("active", view === "lesson");
    $$(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.view === view));
    $$(".chapter-link").forEach(btn => btn.classList.toggle("active", view === "lesson"));
    $("#breadcrumbCurrent").textContent = window.TRANSLATIONS[state.language][view === "home" ? "overview" : "chapterTitle"];
    window.scrollTo({ top: 0, behavior: "smooth" });
    $("#sidebar").classList.remove("open");
  }
  function showFeedback(correct) {
    const feedback = $("#challengeFeedback");
    const dict = window.TRANSLATIONS[state.language];
    feedback.textContent = correct ? dict.correctFeedback : dict.wrongFeedback;
    feedback.className = `challenge-feedback ${correct ? "success" : "error"}`;
  }
  function answer(button) {
    if (state.answered || button.disabled) return;
    const correct = button.dataset.answer === "correct";
    if (correct) {
      state.answered = true;
      $$(".answer-option").forEach(option => {
        option.disabled = true;
        if (option.dataset.answer === "correct") option.classList.add("correct");
      });
      showFeedback(true);
      $("#finishLesson").disabled = false;
      $("#finishLesson").classList.add("ready");
    } else {
      button.disabled = true;
      button.classList.add("incorrect");
      showFeedback(false);
    }
  }
  function toast(message) {
    const el = $("#toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
  }

  $$(".nav-item, .chapter-link, [data-view='lesson']").forEach(btn => btn.addEventListener("click", () => showView(btn.dataset.view || "lesson")));
  $("#startLearning").addEventListener("click", () => showView("lesson"));
  $("#languageSelect").addEventListener("change", e => applyLanguage(e.target.value));
  $("#menuToggle").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
  $$(".answer-option").forEach(btn => btn.addEventListener("click", () => answer(btn)));
  $("#finishLesson").addEventListener("click", () => {
    if (!state.answered || state.completed) return;
    state.completed = true;
    state.xp = 20;
    saveProgress();
    renderProgress();
    toast(window.TRANSLATIONS[state.language].completedToast);
  });

  loadProgress();
  applyLanguage(state.language);
  renderProgress();
})();