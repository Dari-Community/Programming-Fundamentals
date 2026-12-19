// Interactive demos and chapter diagrams, shown as "try it" cards inside lessons.
import { artHtml } from "./components/art";
import type { Demo, Lang } from "./content/schema";
import { demoStrings } from "./content";
import { polishFor } from "./i18n/polish";

/* eslint-disable @typescript-eslint/no-explicit-any */
let state: { language: Lang } = { language: "fa" };
let root: ParentNode = document;
const $ = (s: string): any => root.querySelector(s);
const $$ = (s: string, r: ParentNode = root): any[] => [...r.querySelectorAll(s)];
const dict = () => demoStrings[state.language];
  const escapeHTML = (value: unknown) => String(value).replace(/[&<>"']/g, (c: string) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"} as Record<string, string>)[c]);
  function demoMarkup(demo?: Demo) {
    if(!demo) return "";
    const d=dict();
    if(demo.type==="variable") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><label>${escapeHTML(demo.label)}</label><input id="variableInput" type="number" value="100" min="0"><div class="demo-output">savings = <strong id="variableOutput">100</strong></div></div>`;
    if(demo.type==="types") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><div class="demo-value">“${escapeHTML(demo.value)}”</div><div class="demo-buttons"><button data-type="number">${d.numberType}</button><button data-type="string">${d.stringType}</button><button data-type="boolean">${d.booleanType}</button></div><div class="demo-result" id="typeResult" aria-live="polite"></div></div>`;
    if(demo.type==="calculator") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><div class="calculator-row"><input id="calcA" type="number" value="20" aria-label="${escapeHTML(polishFor(state.language).firstNumber)}"><select id="calcOp" aria-label="${escapeHTML(polishFor(state.language).operator)}"><option value="+">+</option><option value="-">−</option><option value="*">×</option><option value="/">÷</option></select><input id="calcB" type="number" value="30" aria-label="${escapeHTML(polishFor(state.language).secondNumber)}"><span>=</span><strong id="calcResult">50</strong></div></div>`;
    if(demo.type==="sequence") return `<div class="interactive-demo"><strong>${escapeHTML(demo.title)}</strong><p>${escapeHTML(demo.description)}</p><div class="sequence-demo"><span>۱. ${state.language==="fa"?"جوراب":"جرابې"}</span><span>۲. ${state.language==="fa"?"کفش":"بوټان"}</span><span>۳. ${state.language==="fa"?"بستن بندها":"د تسمو تړل"}</span></div></div>`;
    return "";
  }
  function chapterDiagramMarkup(chapterId: string) {
    const fa=state.language==="fa";
    const t=(f: string,p: string)=>fa?f:p;
    const title=({"chapter-01":t("نقشهٔ اجرای دستورها","د لارښوونو د اجرا نقشه"),"chapter-02":t("درون یک متغیر چه می‌گذرد؟","په متغیر کې څه پېښېږي؟"),"chapter-03":t("تصمیم‌گیری با شرط","د شرط له لارې پرېکړه"),"chapter-04":t("ورودی، تابع و خروجی","ننوتنه، فنکشن او وتنه"),"chapter-05":t("کار با آرایه به‌صورت زنده","له ارې سره ژوندی کار")} as Record<string, string>)[chapterId];
    const intro=({"chapter-01":t("قدم‌ها را انتخاب کن تا ببینی هر دستور چگونه به قدم بعدی می‌رسد.","ګامونه وټاکه او وګوره چې هره لارښوونه څنګه بل ګام ته رسېږي."),"chapter-02":t("مقدار را تغییر بده؛ نام متغیر ثابت می‌ماند اما دادهٔ درون آن عوض می‌شود.","ارزښت بدل کړه؛ د متغیر نوم ثابت پاتې کېږي، خو دننه معلومات بدلېږي."),"chapter-03":t("یک عدد وارد کن و ببین شرط چگونه مسیر اجرای برنامه را انتخاب می‌کند.","یو عدد ولیکه او وګوره چې شرط څنګه د پروګرام لاره ټاکي."),"chapter-04":t("دو ورودی بده و اجرای تابع و مقدار بازگشتی را دنبال کن.","دوه ارزښتونه ورکړه او د فنکشن اجرا او بېرته ورکړل شوی ارزښت تعقیب کړه."),"chapter-05":t("عنصر اضافه کن، آن را انتخاب کن و با index جایگاهش را ببین.","عنصر ورزیات کړه، وټاکه یې او د index له لارې یې ځای وګوره.")} as Record<string, string>)[chapterId];
    // Only these chapters have a diagram; any other chapter (the Python ones, for example) gets no "try it" card
    // instead of an empty one titled "undefined".
    if(!title||!intro) return "";
    let body="";
    if(chapterId==="chapter-01") body=`<div class="diagram-flow" data-sequence><button class="diagram-node active" data-step="0"><b>01</b><strong>${t("دریافت مسئله","ستونزه پېژندل")}</strong></button><span>←</span><button class="diagram-node" data-step="1"><b>02</b><strong>${t("نوشتن دستور","لارښوونې لیکل")}</strong></button><span>←</span><button class="diagram-node" data-step="2"><b>03</b><strong>${t("اجرای دستور","لارښوونې اجرا")}</strong></button><span>←</span><button class="diagram-node" data-step="3"><b>04</b><strong>${t("دیدن نتیجه","پایله کتل")}</strong></button></div><p class="diagram-feedback" id="diagramFeedback" aria-live="polite">${t("ابتدا مسئله را مشخص می‌کنیم.","لومړی ستونزه روښانه کوو.")}</p><div class="diagram-controls"><button type="button" data-step-prev disabled>${t("قدم قبلی","مخکینی ګام")}</button><button type="button" data-step-next>${t("قدم بعدی","بل ګام")}</button></div>`;
    if(chapterId==="chapter-02") body=`<div class="diagram-variable"><div class="diagram-box"><small>VARIABLE</small><strong>score</strong></div><span class="diagram-arrow">←</span><div class="diagram-box diagram-value"><small>${t("مقدار فعلی","اوسنی ارزښت")}</small><strong id="diagramVarValue">10</strong></div></div><label class="diagram-label" for="diagramVarInput">${t("مقدار تازه را وارد کن","نوی ارزښت ولیکه")}</label><input id="diagramVarInput" class="diagram-input" type="number" value="10"><p class="diagram-code">score = <strong id="diagramVarCode">10</strong></p><p class="diagram-feedback" id="diagramFeedback" aria-live="polite">${t("نام score به متغیر اشاره می‌کند؛ مقدار آن قابل تغییر است.","score نوم متغیر ته اشاره کوي؛ ارزښت یې بدلېدای شي.")}</p>`;
    if(chapterId==="chapter-03") body=`<label class="diagram-label" for="diagramConditionInput">${t("سن را وارد کن","عمر ولیکه")}</label><input id="diagramConditionInput" class="diagram-input" type="number" min="0" max="120" value="20"><div class="diagram-condition"><div class="diagram-question">${t("آیا سن حداقل ۱۸ است؟","ایا عمر لږ تر لږه ۱۸ دی؟")}</div><div class="diagram-branches"><div class="diagram-branch" id="diagramTrue"><b>TRUE</b><strong>${t("اجازهٔ ورود","د ننوتلو اجازه")}</strong></div><div class="diagram-branch" id="diagramFalse"><b>FALSE</b><strong>${t("عدم اجازه","د ننوتلو اجازه نشته")}</strong></div></div></div><p class="diagram-feedback" id="diagramFeedback" aria-live="polite">${t("شرط بررسی می‌شود...","شرط ارزول کېږي...")}</p>`;
    if(chapterId==="chapter-04") body=`<div class="diagram-function"><div class="diagram-inputs"><label>${t("ورودی اول","لومړی ارزښت")}<input class="diagram-input" id="diagramFnA" type="number" value="4"></label><label>${t("ورودی دوم","دویم ارزښت")}<input class="diagram-input" id="diagramFnB" type="number" value="6"></label></div><div class="diagram-function-core"><small>FUNCTION</small><strong>add(a, b)</strong><span>${t("دو مقدار را جمع می‌کند","دوه ارزښتونه سره جمع کوي")}</span></div><div class="diagram-return"><small>RETURN</small><strong id="diagramFnResult">10</strong></div></div><p class="diagram-code">return a + b;</p><p class="diagram-feedback" id="diagramFeedback" aria-live="polite">${t("تابع دو ورودی را دریافت و نتیجه را برمی‌گرداند.","فنکشن دوه ارزښتونه اخلي او پایله بېرته ورکوي.")}</p>`;
    if(chapterId==="chapter-05") body=`<div class="diagram-array" id="diagramArray"><button class="array-cell selected" data-index="0"><small>0</small><strong>${polishFor(state.language).fruits[0]}</strong></button><button class="array-cell" data-index="1"><small>1</small><strong>${polishFor(state.language).fruits[1]}</strong></button><button class="array-cell" data-index="2"><small>2</small><strong>${polishFor(state.language).fruits[2]}</strong></button></div><div class="diagram-array-tools"><input id="diagramArrayInput" class="diagram-input" type="text" maxlength="18" placeholder="${t("نام عنصر تازه","د نوي عنصر نوم")}"><button type="button" id="diagramArrayAdd">${t("افزودن عنصر +","عنصر زیات کړه +")}</button><button type="button" id="diagramArrayRemove">${t("حذف انتخاب‌شده","ټاکل شوی حذف کړه")}</button></div><p class="diagram-feedback" id="diagramFeedback" aria-live="polite">${t("عنصر صفر انتخاب شده است.","صفرم عنصر ټاکل شوی دی.")}</p>`;
    return `<section class="chapter-diagram" aria-label="${escapeHTML(title)}"><div class="diagram-heading"><span>${artHtml("diagram", "art diagram-art")}</span><div><strong>${title}</strong><p>${intro}</p></div></div>${body}<div class="diagram-caption">${t("نمودار تعاملی · خودت امتحان کن","متقابل ډیاګرام · خپله یې وازمویه")}</div></section>`;
  }
  function bindChapterDiagram(chapterId: string) {
    const fa=state.language==="fa", t=(f: string,p: string)=>fa?f:p;
    const feedback=$("#diagramFeedback");
    if(chapterId==="chapter-01"){
      const notes=fa?["ابتدا مسئله را مشخص می‌کنیم.","راه‌حل را به دستورهای روشن تبدیل می‌کنیم.","کمپیوتر دستورها را به ترتیب اجرا می‌کند.","در پایان نتیجه را بررسی می‌کنیم."]:["لومړی ستونزه روښانه کوو.","حل په روښانه لارښوونو بدلوو.","کمپیوټر لارښوونې په ترتیب اجرا کوي.","په پای کې پایله ګورو."];
      let step=0; const nodes=$$("[data-step]");
      const update=()=>{nodes.forEach((n: any,i: number)=>n.classList.toggle("active",i===step));feedback.textContent=notes[step];$("[data-step-prev]").disabled=step===0;$("[data-step-next]").disabled=step===3;};
      nodes.forEach((n: any)=>n.addEventListener("click",()=>{step=Number(n.dataset.step);update();}));
      $("[data-step-prev]").addEventListener("click",()=>{step=Math.max(0,step-1);update();});$("[data-step-next]").addEventListener("click",()=>{step=Math.min(3,step+1);update();});
    }
    if(chapterId==="chapter-02") $("#diagramVarInput").addEventListener("input",(e: any)=>{$("#diagramVarValue").textContent=e.target.value||"0";$("#diagramVarCode").textContent=e.target.value||"0";feedback.textContent=t(`اکنون score مقدار ${e.target.value||0} را نگهداری می‌کند.`,`اوس score د ${e.target.value||0} ارزښت ساتي.`);});
    if(chapterId==="chapter-03"){
      const update=()=>{const age=Number($("#diagramConditionInput").value),yes=age>=18;$("#diagramTrue").classList.toggle("chosen",yes);$("#diagramFalse").classList.toggle("chosen",!yes);feedback.textContent=yes?t("شرط درست است؛ مسیر TRUE اجرا می‌شود.","شرط سم دی؛ TRUE لاره اجرا کېږي."):t("شرط نادرست است؛ مسیر FALSE اجرا می‌شود.","شرط ناسم دی؛ FALSE لاره اجرا کېږي.");};
      $("#diagramConditionInput").addEventListener("input",update);update();
    }
    if(chapterId==="chapter-04"){
      const update=()=>{$("#diagramFnResult").textContent=String(Number($("#diagramFnA").value||0)+Number($("#diagramFnB").value||0));};
      [$("#diagramFnA"),$("#diagramFnB")].forEach((el: any)=>el.addEventListener("input",update));
    }
    if(chapterId==="chapter-05"){
      const list=$("#diagramArray"),input=$("#diagramArrayInput");let selected=0;
      const select=(i: number)=>{selected=i;$$('.array-cell',list).forEach((el: any,index: number)=>el.classList.toggle("selected",index===selected));feedback.textContent=fa?`عنصر ${selected} انتخاب شده است؛ index آن ${selected} است.`:`${selected} عنصر ټاکل شوی؛ index یې ${selected} دی.`;};
      list.addEventListener("click",(e: any)=>{const cell=e.target.closest("[data-index]");if(cell)select(Number(cell.dataset.index));});
      $("#diagramArrayAdd").addEventListener("click",()=>{const value=input.value.trim();if(!value)return;const cell=document.createElement("button");cell.className="array-cell";cell.dataset.index=String(list.children.length);cell.innerHTML=`<small>${list.children.length}</small><strong>${escapeHTML(value)}</strong>`;list.append(cell);input.value="";select(list.children.length-1);});
      $("#diagramArrayRemove").addEventListener("click",()=>{if(!list.children.length)return;list.children[selected]?.remove();[...list.children].forEach((el: any,i: number)=>{el.dataset.index=i;el.querySelector("small").textContent=i;});selected=Math.max(0,Math.min(selected,list.children.length-1));if(list.children.length)select(selected);else feedback.textContent=t("آرایه خالی است.","اره تشه ده.");});
      select(0);
    }
  }
  function bindDemos() {
    const variable=$("#variableInput"); if(variable)variable.addEventListener("input",()=>$("#variableOutput").textContent=variable.value||"0");
    const calc=[$("#calcA"),$("#calcB"),$("#calcOp")].filter(Boolean);
    const updateCalc=()=>{const a=Number($("#calcA").value),b=Number($("#calcB").value),op=$("#calcOp").value;const result=op==="+"?a+b:op==="-"?a-b:op==="*"?a*b:(b===0?"∞":a/b);$("#calcResult").textContent=typeof result==="number"&&Number.isFinite(result)?String(Math.round(result*100)/100):result;};
    calc.forEach((el: any)=>el.addEventListener("input",updateCalc));
    $$('[data-type]').forEach((button: any)=>button.addEventListener("click",()=>{const correct=button.dataset.type==="string";$("#typeResult").textContent=correct?dict().typeCorrect:dict().typeWrong;$("#typeResult").className="demo-result "+(correct?"success":"error");$$('[data-type]').forEach((b: any)=>b.classList.toggle("selected",b===button));}));
  }
export const Interactive = {
  demo(demo: Demo | undefined, language: Lang) { state.language = language; return demoMarkup(demo); },
  diagram(chapterId: string, language: Lang) { state.language = language; return chapterDiagramMarkup(chapterId); },
  bind(container: HTMLElement, chapterId: string | undefined, language: Lang) {
    state.language = language; root = container;
    bindDemos();
    if (chapterId && container.querySelector(".chapter-diagram")) bindChapterDiagram(chapterId);
    root = document;
  },
};
