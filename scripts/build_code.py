"""Builds the programming course outline: sections from basics to advanced, chapters of exactly three lessons.

New lessons come from code_more_data.py; the hand-written chapters keep their own reviews and exams.
Run from the repo root: python3 scripts/build_code.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lesson_kit import build_course, read, write, lesson_json, LANGS
import code_more_data as data
import code_web_data as web

ROOT = "content/courses/code"
old = read(f"{ROOT}/course.json")
old_units = {u["id"]: u for u in old["units"]}
specs = [s for name in ("BASICS", "PYTHON") for s in getattr(data, name, [])] + web.WEB
new_units = {**getattr(data, "UNITS", {}), **web.WEB_UNITS}  # unit id -> (title, description, lessons) for new chapters


def chapter(uid, lessons=None):
    if uid in new_units:
        t, d, ls = new_units[uid]
        return (uid, t, d, ls)
    u = old_units[uid]
    return (uid, (u["title"]["fa"], u["title"]["ps"]), (u["description"]["fa"], u["description"]["ps"]), lessons or u["lessons"])

BEGIN, MID, ADV = ("مقدماتی", "لومړنی"), ("متوسط", "منځنی"), ("پیشرفته", "پرمختللی")
SECTIONS = [
  ("basics-1", BEGIN, ("اولین برنامه‌ها", "لومړني پروګرامونه"),
   ("از اینکه برنامه چیست تا متغیر، شرط، حلقه و تابع.", "له دې چې پروګرام څه دی تر متغیر، شرط، حلقې او فنکشن پورې."),
   [chapter("chapter-01", ["what-is-programming", "instructions-sequence", "programming-languages"]), chapter("chapter-02"), chapter("chapter-03"), chapter("chapter-04")]),
  ("basics-2", BEGIN, ("داده، متن و اشکال‌یابی", "ډېټا، متن او د تېروتنو موندل"),
   ("آرایه، رشتهٔ متنی، ورودی و خروجی، خطاها و طراحی راه‌حل.", "ارې، متني سلسله، ننوت او وتنه، تېروتنې او د حل ډیزاین."),
   [chapter("chapter-05"), chapter("chapter-06"), chapter("chapter-07"), chapter("chapter-08")]),
] + web.WEB_SECTIONS + getattr(data, "PYTHON_SECTIONS", []) + [
  ("dsa-1", MID, ("ساختار داده: پایه‌ها", "ډېټا جوړښت: بنسټونه"),
   ("Big O، فهرست پیوندی، پشته و صف، جست‌وجو و مرتب‌سازی، درخت و گراف.", "Big O، تړلی لړلیک، ستک او کتار، لټون او ترتیب، ونه او ګراف."),
   [chapter(f"dsa-{i:02d}") for i in range(1, 7)]),
  ("dsa-2", MID, ("الگوهای حل مسئله", "د ستونزو د حل بېلګې"),
   ("دو اشاره‌گر، پنجرهٔ لغزان، مرتب‌سازی‌های بیشتر، مجموعه و heap.", "دوه اشاره ګر، ښوییدونکې کړکۍ، نور ترتیبونه، سېټ او heap."),
   [chapter(f"dsa-{i:02d}") for i in range(7, 12)]),
  ("dsa-3", ADV, ("الگوریتم‌های پیشرفته", "پرمختللي الګوریتمونه"),
   ("گراف‌های وزن‌دار، backtracking، الگوریتم حریصانه، برنامه‌نویسی پویا و آمادگی مصاحبه.", "وزن لرونکي ګرافونه، backtracking، حریص الګوریتم، ډینامیک پروګرام‌لیکنه او د مرکې چمتووالی."),
   [chapter(f"dsa-{i:02d}") for i in range(12, 18)]),
]
keep = set(old_units) - {"chapter-01"} - set(new_units)
units, secs = build_course(ROOT, "code", (old["name"]["fa"], old["name"]["ps"]), SECTIONS, specs, keep_units=keep | {"chapter-01"})

# chapter-01 keeps its hand-written review and exam; the new lesson adds its questions and one pair.
for lang in LANGS:
    p = f"{ROOT}/units/chapter-01/{lang}.json"
    f = read(p)
    l = read(f"{ROOT}/lessons/programming-languages/{lang}.json")
    prompts = {q["prompt"] for q in f["exam"]}
    for q in [l["challenge"], *l["practice"][:2]]:
        if q["prompt"] not in prompts:
            f["exam"].append({k: v for k, v in q.items() if k not in ("success", "retry", "intro")})
    c = l["concept"][0]
    if [c["term"], c["meaning"]] not in f["review"]["pairs"] and len(f["review"]["pairs"]) < 6:
        f["review"]["pairs"].append([c["term"], c["meaning"]])
    write(p, f)
print(len(specs), "generated lessons,", sum(len(u["lessons"]) for u in units), "lessons in", len(units), "chapters,", len(secs), "sections")
