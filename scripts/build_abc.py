"""Builds the English alphabet course for children under 6 (Dari and Pashto).

Very, very easy: one letter per lesson. Each lesson opens on meeting the letter (the big letter and its small letter,
read aloud with ONE picture word, e.g. "A — apple 🍎"), then a few taps and finger tracing:
  tap the letter you hear (2 choices; 3 from unit 4) → trace the big letter with full help → tap the picture of the
  letter (2 pictures) → trace it with some help → tap its small letter (2 choices) → trace the small letter with full
  help, then with some help.
Every unit (four or five letters) ends with a short play lesson where each big letter is written without help, and
the final unit writes every small letter without help, with a few easy taps (listen, small and big, which letter
comes next). Nothing asks the child to read a word, type, or match English words with Dari or Pashto meanings.
Letters that look alike (b d p q, m n, …) or whose names rhyme (bee, dee, …) are kept apart until the final unit.

Run from the repo root: python3 scripts/build_abc.py
"""
import os, shutil, sys
sys.path.insert(0, os.path.dirname(__file__))
from lesson_kit import rot, write
from abc_data import ALPHABET, PICTURE, LOOK_UPPER, LOOK_LOWER, RHYME, UNITS

ROOT = "content/courses/abc"
LANGS = ("fa", "ps")

T = {
  "ok": ("آفرین! 🌟", "شاباس! 🌟"),
  "retry": ("اشکالی ندارد! باز هم امتحان کن.", "خبره نشته! بیا یې هڅه وکړه."),
  "duration": ("۲ تا ۳ دقیقه", "۲ تر ۳ دقیقې"),
  "listen": ("بشنو و حرف را بزن 👆", "واوره او توری ټک کړه 👆"),
  "small": ("حرف کوچکش را بزن 👆", "کوچنی توری یې ټک کړه 👆"),
  "big": ("حرف بزرگش را بزن 👆", "لوی توری یې ټک کړه 👆"),
  "next": ("بعدی کدام است؟ 👆", "بل کوم دی؟ 👆"),
  "play": ("بیا بازی کنیم! 🎈", "راځه لوبه وکړو! 🎈"),
}


def L(x, lang):
    return x[0 if lang == "fa" else 1] if isinstance(x, tuple) else x


def emoji(x):
    return PICTURE[x.upper()][0]


def word(x):
    return PICTURE[x.upper()][1]


def group_of(groups, x):
    return {i for i, g in enumerate(groups) if x in g}


def looks_alike(a, b):
    groups = LOOK_UPPER if a.isupper() else LOOK_LOWER
    return bool(group_of(groups, a) & group_of(groups, b))


def rhymes(a, b):
    return bool(group_of(RHYME, a.upper()) & group_of(RHYME, b.upper()))


def distractors(x, known, n, listen=False, allow_alike=False):
    """`n` wrong letters for `x`: letters the child already met first (newest first), then any others, never one that
    looks like `x` (unless allowed) or, when listening, whose name sounds like it; and never two alike each other."""
    lower = x.islower()
    pool = [y for y in list(reversed(known)) + list(ALPHABET[ALPHABET.index(x.upper()) + 6:] + ALPHABET) if y != x.upper()]
    out = []
    for y in pool:
        y = y.lower() if lower else y
        if y == x or y in out: continue
        if not allow_alike and looks_alike(x, y): continue
        if listen and rhymes(x, y): continue
        if any(looks_alike(y, z) or (listen and rhymes(y, z)) for z in out): continue
        out.append(y)
        if len(out) == n: break
    assert len(out) == n, (x, out)
    return out


def mcq(prompt, right, wrong, seed, quote=None, speak=None):
    opts = list(wrong)
    pos = rot(seed, len(opts) + 1)
    opts = opts[:pos] + [right] + opts[pos:]
    assert len({o.lower() for o in opts}) == len(opts), opts
    return {"type": "mcq", "prompt": prompt, "quote": quote, "speak": speak, "options": opts, "answer": pos}


# ---------------------------------------------------------------- the kinds of steps (each a function of lang)

def q_listen(x, known, n, seed):
    """The letter's name is read aloud; tap it (2 choices, 3 later). The ear is the only thing in the box above."""
    wrong = distractors(x, known, n - 1, listen=True)
    return lambda lang: mcq(L(T["listen"], lang), x, wrong, seed, quote="👂", speak=x)


def q_small(x, known, seed, allow_alike=False, wrong=None):
    """The big letter is shown (and read); tap its small letter (2 choices)."""
    wrong = wrong or distractors(x.lower(), [k.lower() for k in known], 1, allow_alike=allow_alike)
    return lambda lang: mcq(L(T["small"], lang), x.lower(), wrong, seed, quote=x, speak=x)


def q_big(x, known, seed):
    """The small letter is shown (and read); tap its big letter (2 choices)."""
    wrong = distractors(x, known, 1)
    return lambda lang: mcq(L(T["big"], lang), x, wrong, seed, quote=x.lower(), speak=x)


def q_picture(x, known, seed):
    """The letter is shown and read; tap its picture (2 pictures, no words)."""
    others = [y for y in distractors(x, known, 3) if y != x][:1]
    prompt = (f"تصویرِ {x} را بزن 👆", f"د {x} انځور ټک کړه 👆")
    return lambda lang: {**mcq(L(prompt, lang), emoji(x), [emoji(y) for y in others], seed, quote=x, speak=x),
                         "success": f"{emoji(x)} {word(x)}"}


def q_next(a, b, seed, known):
    """Two neighbouring letters in order; which one comes next (2 choices)."""
    i = ALPHABET.index(b)
    right = ALPHABET[i + 1]
    wrong = [y for y in distractors(right, known + [a, b], 3) if y not in (a, b)][:1]
    return lambda lang: mcq(L(T["next"], lang), right, wrong, seed, quote=f"{a}→{b}→?", speak=f"{a}, {b}")


def q_trace(x, level):
    """Draw the letter with a finger; help goes down with the level (1 full help, 2 some help, 3 none)."""
    def f(lang):
        if level == 3:
            prompt = ("حرفی را که شنیدی بنویس ✍️", "هغه توری چې واورېد ولیکه ✍️")
        else:
            prompt = (f"حرف {x} را بنویس ✍️", f"{x} توری ولیکه ✍️")
        return {"type": "trace", "prompt": L(prompt, lang), "letter": x, "level": level, "speak": x.upper(), "emoji": emoji(x)}
    return f


def render(q, lang, feedback=True):
    out = {k: v for k, v in q(lang).items() if v is not None}
    if feedback and out["type"] == "mcq":
        out.setdefault("success", L(T["ok"], lang))
        out["retry"] = L(T["retry"], lang)
    return out


# ---------------------------------------------------------------- lessons

def letter_lesson(x, known, unit_no):
    """One letter: meet it, then taps and tracing, easy to harder (about 8 steps)."""
    lid = f"abc-{x.lower()}"
    n = 2 if unit_no <= 3 else 3
    practice = [
        q_listen(x, known, n, lid + "l"),
        q_trace(x, 1),
        q_picture(x, known, lid + "p"),
        q_trace(x, 2),
        q_small(x, known, lid + "s"),
        q_trace(x.lower(), 1),
        q_trace(x.lower(), 2),
    ]
    e, w = PICTURE[x]
    meet = {
        "title": f"{x} {x.lower()}",
        "text": (f"این {x} است. {x} مثلِ {w} {e}", f"دا {x} دی. {x} لکه {w} {e}"),
        "letter": {"upper": x, "lower": x.lower(), "word": w, "emoji": e},
    }
    return {"id": lid, "title": (f"حرف {x}", f"{x} توری"), "lead": (f"{x} {e}", f"{x} {e}"), "sections": [meet], "practice": practice}


def play_lesson(uid, letters, known):
    """The unit's play lesson: each big letter written without help, between a few easy taps."""
    taps = [
        q_listen(letters[0], known, 2 if len(known) < 14 else 3, uid + "l"),
        q_next(letters[0], letters[1], uid + "n", known),
        q_picture(letters[2], known, uid + "p"),
        q_big(letters[3], known, uid + "b"),
    ]
    practice = []
    for i, x in enumerate(letters):
        if i < len(taps): practice.append(taps[i])
        practice.append(q_trace(x, 3))
    a, b = letters[0], letters[-1]
    return {"id": f"{uid}-play", "title": (f"بازی: {a} تا {b}", f"لوبه: له {a} تر {b}"), "lead": T["play"], "sections": [], "practice": practice}


FINAL = ["ABCD", "EFGH", "IJKL", "MNOP", "QRSTU", "VWXYZ"]


def final_lesson(k, letters):
    """The final unit: small letters written without help, with easy taps over the whole alphabet."""
    known = list(ALPHABET)
    uid = f"abc-final-{k + 1}"
    taps = [
        q_listen(letters[1], known, 3, uid + "l"),
        # Letters that look alike meet only here, once every letter is known: b and d, p and q.
        q_small(letters[0], known, uid + "s", wrong=[{"B": "d", "P": "q", "D": "b", "Q": "p"}[letters[0]]] if letters[0] in "BPDQ" else None),
        q_next(letters[1], letters[2], uid + "n", known) if ALPHABET.index(letters[2]) < 25 else q_picture(letters[2], known, uid + "p"),
        q_picture(letters[-1], known, uid + "p"),
    ]
    practice = []
    for i, x in enumerate(letters):
        if i < len(taps): practice.append(taps[i])
        practice.append(q_trace(x.lower(), 3))
    a, b = letters[0].lower(), letters[-1].lower()
    return {"id": uid, "title": (f"نوشتن {a} تا {b}", f"له {a} تر {b} لیکل"), "lead": T["play"], "sections": [], "practice": practice}


def render_lesson(spec, lang):
    sections = []
    for s in spec["sections"]:
        sec = {"title": L(s["title"], lang), "text": L(s["text"], lang)}
        if s.get("letter"): sec["letter"] = s["letter"]
        sections.append(sec)
    return {"title": L(spec["title"], lang), "duration": L(T["duration"], lang), "lead": L(spec["lead"], lang), "concept": [],
            "sections": sections, "practice": [render(q, lang) for q in spec["practice"]]}


# ---------------------------------------------------------------- units

def unit_file(uid, letters, exam, lang, order=None):
    a, b = letters[0], letters[-1]
    order = order or letters[:4]
    review = {
        "title": L((f"مرور: {a} تا {b}", f"بیاکتنه: له {a} تر {b}"), lang),
        "intro": L(("هر حرف را به تصویرش وصل کن 🔗", "هر توری له خپل انځور سره وتړه 🔗"), lang),
        "pairs": [[x, emoji(x)] for x in letters][:6],
        "orderTitle": L((f"به ترتیب بچین: {order[0]} … {order[-1]}", f"په ترتیب یې کېږده: {order[0]} … {order[-1]}"), lang),
        "order": list(order),
    }
    return {"review": review, "exam": [render(q, lang, feedback=False) for q in exam]}


def unit_exam(uid, letters, known):
    """A short, gentle check: one 2-choice tap for each letter, and one letter that comes next."""
    kinds = [q_listen, q_small, q_picture, q_big]
    qs = []
    for i, x in enumerate(letters):
        k = kinds[i % 4]
        qs.append(k(x, known, 2, f"exam-{uid}-{i}") if k is q_listen else k(x, known, f"exam-{uid}-{i}"))
    qs.append(q_next(letters[0], letters[1], f"exam-{uid}-n", known))
    return qs


def final_exam():
    known = list(ALPHABET)
    return [q_listen("M", known, 2, "fx0"), q_small("G", known, "fx1"), q_picture("S", known, "fx2"), q_big("R", known, "fx3"),
            q_next("J", "K", "fx4", known), q_listen("W", known, 3, "fx5"), q_picture("Z", known, "fx6"), q_small("B", known, "fx7", wrong=["d"])]


def main():
    specs, units = [], []
    known = []
    for no, (uid, letters) in enumerate(UNITS, 1):
        ids = []
        for x in letters:
            specs.append(letter_lesson(x, known, no))
            ids.append(specs[-1]["id"])
            known.append(x)
        specs.append(play_lesson(uid, letters, known))
        ids.append(specs[-1]["id"])
        a, b = letters[0], letters[-1]
        units.append({"id": uid, "title": {"fa": f"حرف‌های {a} تا {b}", "ps": f"له {a} تر {b} توري"},
                      "description": {"fa": "، ".join(letters[:-1]) + f" و {b}: ببین، بشنو، بزن و با انگشت بنویس.",
                                      "ps": "، ".join(letters[:-1]) + f" او {b}: وګوره، واوره، ټک کړه او په ګوته یې ولیکه."},
                      "lessons": ids})
        for lang in LANGS:
            write(f"{ROOT}/units/{uid}/{lang}.json", unit_file(uid, letters, unit_exam(uid, letters, known), lang))
    finals = [final_lesson(k, g) for k, g in enumerate(FINAL)]
    specs += finals
    units.append({"id": "abc-final", "title": {"fa": "همهٔ الفبا: A تا Z", "ps": "ټوله الفبا: له A تر Z"},
                  "description": {"fa": "همهٔ ۲۶ حرف: بشنو، بزن و حرف‌های کوچک را بدون کمک بنویس.",
                                  "ps": "ټول ۲۶ توري: واوره، ټک کړه او کوچني توري پرته له مرستې ولیکه."},
                  "lessons": [s["id"] for s in finals]})
    for lang in LANGS:
        write(f"{ROOT}/units/abc-final/{lang}.json", unit_file("abc-final", "GKMQSZ", final_exam(), lang, order="LMNO"))
    if os.path.isdir(f"{ROOT}/lessons"): shutil.rmtree(f"{ROOT}/lessons")
    for s in specs:
        for lang in LANGS: write(f"{ROOT}/lessons/{s['id']}/{lang}.json", render_lesson(s, lang))
    course = {
        "id": "abc",
        "name": {"fa": "آموزش الفبای انگلیسی برای کودکان", "ps": "د ماشومانو لپاره د انګلیسي الفبا زده کړه"},
        "speech": "en-US",
        # Pre-A1 (young learners): the difficulty curve keeps every unit at letters and words (lib/curve tierOf).
        "sections": [{"id": "abc", "level": {"fa": "Pre-A1", "ps": "Pre-A1"}, "title": {"fa": "الفبای انگلیسی", "ps": "انګلیسي الفبا"},
                      "description": {"fa": "۲۶ حرف از A تا Z: ببین، بشنو و با انگشت بنویس.", "ps": "۲۶ توري له A تر Z: وګوره، واوره او په ګوته یې ولیکه."},
                      "units": [u["id"] for u in units]}],
        "units": units,
    }
    write(f"{ROOT}/course.json", course)
    listed = {l for u in units for l in u["lessons"]}
    assert listed == set(os.listdir(f"{ROOT}/lessons")), listed ^ set(os.listdir(f"{ROOT}/lessons"))
    traces = sum(1 for s in specs for q in s["practice"] if q("fa")["type"] == "trace")
    print(len(specs), "lessons in", len(units), "units;", sum(len(s["practice"]) for s in specs), "exercises,", traces, "of them tracing")


if __name__ == "__main__":
    main()
