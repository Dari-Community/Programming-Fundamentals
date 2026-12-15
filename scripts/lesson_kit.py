"""Shared helpers for the concept-style courses (programming and data science).

A lesson spec is a dict written in Persian and Pashto side by side; every text is a (fa, ps) pair, and a
plain string means the same text in both languages (code, numbers, names). See code_more_data.py.
"""
import hashlib, json, os

LANGS = ("fa", "ps")
DEFAULT = {
  "fa": {"duration": "۴ تا ۶ دقیقه", "ok": "درست است!", "retry": "یک بار دیگر درس را مرور کن.",
         "rev": "مرور: {}", "revIntro": "مفهوم‌ها را با معنی‌شان جفت کن و قدم‌ها را به ترتیب بچین.", "order": "قدم‌های «{}» را به ترتیب بچین."},
  "ps": {"duration": "۴ تر ۶ دقیقې", "ok": "سمه ده!", "retry": "یو ځل بیا درس وګوره.",
         "rev": "بیاکتنه: {}", "revIntro": "مفاهیم له خپلو ماناوو سره جوړ کړه او ګامونه په ترتیب کېږده.", "order": "د «{}» ګامونه په ترتیب کېږده."},
}


def tr(x, lang):
    """Pick one language from a (fa, ps) pair; plain strings are shared."""
    if isinstance(x, (tuple, list)) and len(x) == 2 and all(isinstance(v, str) for v in x):
        return x[0 if lang == "fa" else 1]
    return x


def rot(seed, n):
    return int(hashlib.md5(seed.encode()).hexdigest(), 16) % n


def question(q, lang, seed):
    """('tf', prompt, bool) | ('mcq', prompt, [options], right_index) | ('fill', prompt, answers_fa, answers_ps)."""
    d = DEFAULT[lang]
    kind = q[0]
    out = {"type": kind, "prompt": tr(q[1], lang), "success": d["ok"], "retry": d["retry"]}
    if kind == "tf":
        out["answer"] = q[2]
    elif kind == "mcq":
        opts = [tr(o, lang) for o in q[2]]
        right = opts[q[3]]
        others = [o for i, o in enumerate(opts) if i != q[3]]
        pos = rot(seed, len(opts))  # the right answer moves to a stable pseudo-random place
        out["options"] = others[:pos] + [right] + others[pos:]
        out["answer"] = pos
    elif kind == "fill":
        out["answer"] = list(q[2] if lang == "fa" else q[3])
    else:
        raise ValueError(kind)
    return out


def lesson_json(spec, lang):
    d = DEFAULT[lang]
    lid = spec["id"]
    concepts = [{"emoji": e, "term": tr(t, lang), "meaning": tr(m, lang)} for e, t, m in spec["concepts"]]
    assert len({c["term"] for c in concepts}) == len(concepts) and len({c["meaning"] for c in concepts}) == len(concepts), lid
    sections = []
    for s in spec["sections"]:
        sec = {"title": tr(s["title"], lang), "text": tr(s["text"], lang)}
        if s.get("exampleTitle"): sec["exampleTitle"] = tr(s["exampleTitle"], lang)
        if s.get("steps"): sec["steps"] = [tr(x, lang) for x in s["steps"]]
        sections.append(sec)
    out = {"title": tr(spec["title"], lang), "duration": d["duration"], "lead": tr(spec["lead"], lang), "concept": concepts, "sections": sections}
    out["challenge"] = question(spec["challenge"], lang, lid + "c")
    out["practice"] = [question(q, lang, f"{lid}p{i}") for i, q in enumerate(spec["practice"])]
    return out


def unit_json(unit_id, title_by_lang, lessons_by_lang, lang):
    """Review (concept pairs + one lesson's steps to order) and exam (every lesson's questions) for one chapter."""
    d = DEFAULT[lang]
    ls = lessons_by_lang
    pairs, seen_a, seen_b = [], set(), set()
    for k in range(3):
        for l in ls:
            if len(pairs) >= 6 or k >= len(l["concept"]): continue
            c = l["concept"][k]
            a, b = c["term"].strip(), c["meaning"].strip()
            if a.lower() in seen_a or b.lower() in seen_b or a.lower() in seen_b or b.lower() in seen_a or a.lower() == b.lower(): continue
            seen_a.add(a.lower()); seen_b.add(b.lower()); pairs.append([a, b])
    order_from = next((l, s) for l in reversed(ls) for s in l["sections"] if 3 <= len(s.get("steps", [])) <= 6)
    exam = []
    for l in ls:
        exam.append(l["challenge"])
        exam.extend(l["practice"][:2])
    return {
      "review": {"title": d["rev"].format(title_by_lang), "intro": d["revIntro"], "pairs": pairs,
                 "orderTitle": d["order"].format(order_from[1]["title"]), "order": order_from[1]["steps"]},
      "exam": [{k: v for k, v in q.items() if k not in ("success", "retry", "intro")} for q in exam],
    }


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2); f.write("\n")


def read(path):
    with open(path, encoding="utf8") as f: return json.load(f)


def build_course(root, course_id, name, sections, specs, speech=None, keep_units=()):
    """Write lessons from specs, course.json with sections, and unit files for chapters not in keep_units.

    sections: [(id, level(fa,ps), title(fa,ps), description(fa,ps), [(unit id, title(fa,ps), description(fa,ps), [3 lesson ids])])]
    """
    by_id = {s["id"]: s for s in specs}
    for s in specs:
        for lang in LANGS: write(f"{root}/lessons/{s['id']}/{lang}.json", lesson_json(s, lang))
    units, secs = [], []
    for sid, level, title, desc, chapters in sections:
        secs.append({"id": sid, "level": {"fa": tr(level, "fa"), "ps": tr(level, "ps")}, "title": {"fa": title[0], "ps": title[1]},
                     "description": {"fa": desc[0], "ps": desc[1]}, "units": [c[0] for c in chapters]})
        for uid, ut, ud, lessons in chapters:
            assert len(lessons) == 3, f"{uid} must have exactly three lessons"
            units.append({"id": uid, "title": {"fa": ut[0], "ps": ut[1]}, "description": {"fa": ud[0], "ps": ud[1]}, "lessons": lessons})
    course = {"id": course_id, "name": {"fa": name[0], "ps": name[1]}}
    if speech: course["speech"] = speech
    course["sections"] = secs
    course["units"] = units
    write(f"{root}/course.json", course)
    for u in units:
        if u["id"] in keep_units: continue
        for lang in LANGS:
            ls = [read(f"{root}/lessons/{l}/{lang}.json") for l in u["lessons"]]
            write(f"{root}/units/{u['id']}/{lang}.json", unit_json(u["id"], u["title"][lang], ls, lang))
    listed = {l for u in units for l in u["lessons"]}
    on_disk = set(os.listdir(f"{root}/lessons"))
    assert listed == on_disk, listed ^ on_disk
    return units, secs
