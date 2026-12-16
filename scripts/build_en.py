"""Builds the English course: generated lesson files, course.json (CEFR sections of three-lesson chapters)
and every chapter's review and exam.

Run from the repo root: python3 scripts/build_en.py
"""
import hashlib, json, os, re, sys
sys.path.insert(0, os.path.dirname(__file__))
from en_a1_data import LESSONS as A1_LESSONS
import en_more_data
from en_course import SECTIONS as BASE_SECTIONS
from en_c1_data import C1, C1_SECTIONS
SECTIONS = BASE_SECTIONS + C1_SECTIONS
LESSONS = A1_LESSONS + [l for name in ("A1_EXTRA", "A2", "B1", "B2") for l in getattr(en_more_data, name, [])] + C1

ROOT = "content/courses/en"
T = {
  "fa": {"duration": "۳ تا ۵ دقیقه", "sec": "جمله‌ها", "secText": "این جمله‌ها را بخوان و روی 🔊 بزن تا تلفظشان را بشنوی.", "exTitle": "جملهٔ انگلیسی و معنی",
         "means": "«{}» یعنی چه؟", "toEn": "«{}» به انگلیسی کدام است؟", "heard": "چه شنیدی؟", "tf": "«{}» یعنی «{}».", "fill": "به انگلیسی بنویس: «{}»",
         "ok": "آفرین!", "retry": "یک بار دیگر کلمه‌ها را مرور کن.", "rev": "مرور: {}", "revIntro": "کلمه‌ها را با معنی‌شان جفت کن و یک جمله بساز.", "order": "این جمله را بساز: «{}»"},
  "ps": {"duration": "۳ تر ۵ دقیقې", "sec": "جملې", "secText": "دا جملې ولوله او پر 🔊 ټک وکړه چې تلفظ یې واورې.", "exTitle": "انګلیسي جمله او مانا",
         "means": "«{}» څه مانا لري؟", "toEn": "«{}» په انګلیسي کوم دی؟", "heard": "څه دې واورېدل؟", "tf": "«{}» یعنې «{}».", "fill": "په انګلیسي یې ولیکه: «{}»",
         "ok": "آفرین!", "retry": "یو ځل بیا کلمې وګوره.", "rev": "بیاکتنه: {}", "revIntro": "کلمې له خپلو ماناوو سره جوړې کړه او یوه جمله جوړه کړه.", "order": "دا جمله جوړه کړه: «{}»"},
}
LANGS = ("fa", "ps")

ABBREV = {"mr.", "mrs.", "ms.", "dr.", "st.", "vs.", "etc.", "e.g.", "i.e."}
def one_sentence(text):
    """A word-order item is one sentence: no word but the last ends with . ! ? (abbreviations aside)."""
    w = text.split()
    return all(not re.search(r'[.!?]["”’)]*$', x) or x.lower() in ABBREV for x in w[:-1])

def rot(seed, n):
    return int(hashlib.md5(seed.encode()).hexdigest(), 16) % n

def mcq(prompt, options, answer_idx, seed, extra=None, feedback=None):
    # move the right answer to a stable pseudo-random place
    right = options[answer_idx]
    others = [o for i, o in enumerate(options) if i != answer_idx]
    pos = rot(seed, len(options))
    opts = others[:pos] + [right] + others[pos:]
    q = {"type": "mcq", "prompt": prompt}
    if feedback: q.update(feedback)
    if extra: q.update(extra)
    q["options"] = opts; q["answer"] = pos
    return q

def lesson_json(spec, lang):
    lid, tfa, tps, lfa, lps, concepts, phrases = spec
    t = T[lang]; i = 0 if lang == "fa" else 1
    c = [{"emoji": e, "term": en, "meaning": (fa, ps)[i]} for e, en, fa, ps in concepts]
    ph = [{"text": en, "meaning": (fa, ps)[i]} for en, fa, ps in phrases]
    meanings = [x["meaning"] for x in c]; terms = [x["term"] for x in c]
    assert len(set(meanings)) == 4 and len(set(t_.lower() for t_ in terms)) == 4, lid
    fb = {"success": t["ok"], "retry": t["retry"]}
    return {
      "title": (tfa, tps)[i], "duration": t["duration"], "lead": (lfa, lps)[i],
      "concept": c,
      "sections": [{"title": t["sec"], "text": t["secText"], "exampleTitle": t["exTitle"], "phrases": ph}],
      "challenge": mcq(t["means"].format(terms[0]), [meanings[0], meanings[1], meanings[2]], 0, lid + "c", feedback=fb),
      "practice": [
        mcq(t["toEn"].format(meanings[1]), [terms[1], terms[2], terms[3]], 0, lid + "p0", feedback=fb),
        mcq(t["heard"], [meanings[3], meanings[0], meanings[1]], 0, lid + "p1", extra={"speak": terms[3]}, feedback=fb),
        {"type": "tf", "prompt": t["tf"].format(ph[0]["text"], ph[1]["meaning"]), **fb, "speak": ph[0]["text"], "answer": False},
        {"type": "tf", "prompt": t["tf"].format(ph[2]["text"], ph[2]["meaning"]), **fb, "speak": ph[2]["text"], "answer": True},
        {"type": "fill", "prompt": t["fill"].format(meanings[2]), **fb, "answer": [terms[2].lower()]},
      ],
    }

def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write("\n")

def read(path):
    with open(path, encoding="utf8") as f: return json.load(f)

# 1. new lessons
for spec in LESSONS:
    for lang in LANGS:
        write(f"{ROOT}/lessons/{spec[0]}/{lang}.json", lesson_json(spec, lang))

# 2. course.json
course = read(f"{ROOT}/course.json")
units, sections = [], []
for sid, level, sfa, sps, dfa, dps, chapters in SECTIONS:
    sections.append({"id": sid, "level": {"fa": level, "ps": level}, "title": {"fa": sfa, "ps": sps}, "description": {"fa": dfa, "ps": dps}, "units": [c[0] for c in chapters]})
    for cid, cfa, cps, cdfa, cdps, lessons in chapters:
        assert len(lessons) == 3, f"{cid} must have exactly three lessons"
        units.append({"id": cid, "title": {"fa": cfa, "ps": cps}, "description": {"fa": cdfa, "ps": cdps}, "lessons": lessons})
listed = [l for u in units for l in u["lessons"]]
on_disk = sorted(os.listdir(f"{ROOT}/lessons"))
assert sorted(listed) == on_disk, set(on_disk) ^ set(listed)
write(f"{ROOT}/course.json", {"id": course["id"], "name": course["name"], "speech": course["speech"], "sections": sections, "units": units})

# 3. review and exam for every chapter
for u in units:
    for lang in LANGS:
        t = T[lang]
        ls = [read(f"{ROOT}/lessons/{l}/{lang}.json") for l in u["lessons"]]
        pairs, seen_t, seen_m = [], set(), set()
        for k in (0, 1):
            for l in ls:
                if len(pairs) >= 6 or (k == 1 and len(pairs) >= 4): break
                c = l["concept"][k]
                a, b = c["term"].strip(), c["meaning"].strip()
                if a.lower() in seen_t or b.lower() in seen_m or a.lower() == b.lower(): continue
                seen_t.add(a.lower()); seen_m.add(b.lower()); pairs.append([a, b])
        phrases = [p for l in reversed(ls) for s in l["sections"] for p in s.get("phrases", [])]
        ph = next(p for p in phrases if 3 <= len(p["text"].split()) <= 7 and one_sentence(p["text"]) and p["meaning"].strip())
        exam = []
        for n, (lid, l) in enumerate(zip(u["lessons"], ls)):
            c = l["concept"]
            m = [x["meaning"] for x in c]; tr = [x["term"] for x in c]
            exam.append(mcq(t["means"].format(tr[1]), [m[1], m[2], m[3]], 0, f"{u['id']}{lid}a", extra={"speak": tr[1]}))
            if n % 2 == 0 or len(ls) <= 3:
                exam.append(mcq(t["toEn"].format(m[3]), [tr[3], tr[0], tr[2]], 0, f"{u['id']}{lid}b"))
        last = ls[-1]["sections"][0]["phrases"]
        exam.append({"type": "tf", "prompt": t["tf"].format(last[1]["text"], last[1]["meaning"]), "speak": last[1]["text"], "answer": True})
        first = ls[0]["sections"][0]["phrases"]
        exam.append({"type": "tf", "prompt": t["tf"].format(first[0]["text"], first[2]["meaning"]), "speak": first[0]["text"], "answer": False})
        fc = ls[len(ls) // 2]["concept"][0]
        exam.append({"type": "fill", "prompt": t["fill"].format(fc["meaning"]), "answer": [fc["term"].lower()]})
        write(f"{ROOT}/units/{u['id']}/{lang}.json", {
          "review": {"title": t["rev"].format(u["title"][lang]), "intro": t["revIntro"], "pairs": pairs,
                     "orderTitle": t["order"].format(ph["meaning"]), "order": ph["text"].split()},
          "exam": exam,
        })
# old chapter folders that no longer exist
for d in os.listdir(f"{ROOT}/units"):
    if d not in {u["id"] for u in units}:
        for f in os.listdir(f"{ROOT}/units/{d}"): os.remove(f"{ROOT}/units/{d}/{f}")
        os.rmdir(f"{ROOT}/units/{d}")
print(len(LESSONS), "generated lessons,", len(listed), "lessons in", len(units), "chapters,", len(sections), "sections")
