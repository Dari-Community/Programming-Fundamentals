"""Builds the English alphabet course for children (Dari and Pashto): five units of letters (A–E, F–J, K–O, P–T,
U–Z), each with three short lessons, a review and an exam, then a final unit over the whole alphabet.

Kids only: no grammar and no sentences. Every letter is shown big and small, with its common sound and three
picture words (emoji), and every exercise is one the app already has (multiple choice, true or false, typing one
letter, match the pairs, put the letters in order). Listening uses the question sound (tap the card to listen).
Within a unit the lessons go from seeing a letter, to its picture words, big and small letters, sounds, then
listening and the order of the alphabet.

Run from the repo root: python3 scripts/build_abc.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from lesson_kit import rot, write
from abc_data import LETTERS, ALPHABET, VOWELS, NOTE, LOOK_LOWER, LOOK_UPPER, SOUND_WRONG, RHYME, UNITS

ROOT = "content/courses/abc"
LANGS = ("fa", "ps")
FA, PS = 0, 1

T = {
  "ok": ("آفرین! 🌟", "شاباس! 🌟"),
  "retry": ("اشکالی ندارد! یک بار دیگر ببین.", "خبره نشته! یو ځل بیا یې وګوره."),
  "duration": ("۳ تا ۵ دقیقه", "۳ تر ۵ دقیقې"),
}


def L(x, lang):
    if isinstance(x, tuple) and len(x) == 2: return x[0 if lang == "fa" else 1]
    return x


def pic(w):
    return f"{w[0]} {w[1]}"


def sound(letter):
    return LETTERS[letter][0]


def words(letter):
    return LETTERS[letter][1]


def place(right, wrong, seed):
    opts = list(wrong)
    pos = rot(seed, len(opts) + 1)
    return opts[:pos] + [right] + opts[pos:], pos


def has_letter(w, letter):
    return letter.lower() in w[1].lower() if letter == "X" else w[1].lower().startswith(letter.lower())


# ---------------------------------------------------------------- question kinds
# Each returns a spec: (type, prompt (fa, ps), options or answer, ...) rendered per language by render().

def q_recognize(letter, pool):
    wrong = [x for x in LOOK_UPPER[letter]][:2]
    return ("mcq", (f"حرف «{letter}» کدام است؟", f"«{letter}» توری کوم یو دی؟"), letter, wrong, None)


def q_picture(letter, others):
    """Which picture starts with the letter (X: which one has an x in it)."""
    target = words(letter)[0]
    wrong = [w for w in others if not has_letter(w, letter)][:2]
    prompt = (f"در کدام یک حرف «x» هست؟", f"په کوم یو کې «x» توری شته؟") if letter == "X" \
        else (f"کدام یک با «{letter}» شروع می‌شود؟", f"کوم یو په «{letter}» پیل کېږي؟")
    return ("mcq", prompt, pic(target), [pic(w) for w in wrong], None)


def q_picture_word(letter, w, others):
    wrong = [x for x in others if not has_letter(x, letter)][:2]
    prompt = (f"در کدام یک حرف «x» هست؟", f"په کوم یو کې «x» توری شته؟") if letter == "X" \
        else (f"کدام یک با «{letter}» شروع می‌شود؟", f"کوم یو په «{letter}» پیل کېږي؟")
    return ("mcq", prompt, pic(w), [pic(x) for x in wrong], None)


def q_lower(letter):
    lo = letter.lower()
    return ("mcq", (f"«{letter}» بزرگ است. کوچکش کدام است؟", f"«{letter}» لوی توری دی. کوچنی یې کوم دی؟"), lo, list(LOOK_LOWER[lo]), None)


def q_upper(letter):
    lo = letter.lower()
    return ("mcq", (f"«{lo}» کوچک است. بزرگش کدام است؟", f"«{lo}» کوچنی توری دی. لوی یې کوم دی؟"), letter, list(LOOK_UPPER[letter]), None)


def q_sound(letter):
    assert letter not in VOWELS
    right = sound(letter)
    wrong = [sound(x) for x in SOUND_WRONG[letter]]
    for lang in (FA, PS): assert right[lang] not in [w[lang] for w in wrong], letter
    return ("mcq", (f"«{letter}» چه صدایی می‌دهد؟", f"«{letter}» څه غږ کوي؟"), right, wrong, None)


def rhyme(x):
    return next(i for i, g in enumerate(RHYME) if x in g)


def q_listen_letter(letter, pool):
    """The letter is read aloud; pick it from letters whose names do not rhyme with it."""
    wrong = [x for x in pool if x != letter and rhyme(x) != rhyme(letter)]
    picked = []
    for x in wrong:
        if all(rhyme(x) != rhyme(p) for p in picked): picked.append(x)
        if len(picked) == 2: break
    assert len(picked) == 2, letter
    return ("mcq", ("گوش کن! کدام حرف را شنیدی؟", "واوره! کوم توری دې واورېد؟"), letter, picked, letter)


def q_listen_word(w, others):
    wrong = [x[0] for x in others if x[0] != w[0]][:2]
    return ("mcq", ("گوش کن! این کدام است؟", "واوره! دا کوم یو دی؟"), w[0], wrong, w[1])


def q_meaning(w, others):
    wrong = [x[2] for x in others if x[2] != w[2]][:2]
    return ("mcq", (f"«{w[1]}» یعنی چه؟", f"«{w[1]}» څه مانا لري؟"), w[2], wrong, w[1])


def q_starts(w, letter, truth):
    if letter == "X":
        return ("tf", (f"در «{pic(w)}» حرف «x» هست.", f"په «{pic(w)}» کې «x» توری شته."), truth, None, w[1])
    return ("tf", (f"«{pic(w)}» با «{letter}» شروع می‌شود.", f"«{pic(w)}» په «{letter}» پیل کېږي."), truth, None, w[1])


def q_next(letter):
    i = ALPHABET.index(letter)
    right, wrong = ALPHABET[i + 1], [ALPHABET[j] for j in (i - 1, i + 2, i - 2, i + 3) if 0 <= j < 26][:2]
    return ("mcq", (f"بعد از «{letter}» کدام حرف می‌آید؟", f"له «{letter}» وروسته کوم توری راځي؟"), right, wrong, None)


def q_before(letter):
    i = ALPHABET.index(letter)
    right, wrong = ALPHABET[i - 1], [ALPHABET[j] for j in (i + 1, i - 2, i + 2, i - 3) if 0 <= j < 26][:2]
    return ("mcq", (f"پیش از «{letter}» کدام حرف می‌آید؟", f"له «{letter}» مخکې کوم توری راځي؟"), right, wrong, None)


def q_first_letter(w):
    return ("fill", (f"اولین حرفِ «{pic(w)}» را بنویس.", f"د «{pic(w)}» لومړی توری ولیکه."), [w[1][0]], None, None)


def render(spec, lang, seed, feedback=True):
    kind, prompt, a, wrong, speak = spec
    out = {"type": kind, "prompt": L(prompt, lang)}
    if feedback: out.update({"success": L(T["ok"], lang), "retry": L(T["retry"], lang)})
    if speak: out["speak"] = speak
    if kind == "mcq":
        right = L(a, lang)
        opts, pos = place(right, [L(w, lang) for w in wrong], seed)
        assert len(opts) == 3 and len({o.lower() for o in opts}) == 3, (seed, opts)
        out["options"], out["answer"] = opts, pos
    elif kind == "tf":
        out["answer"] = a
    else:
        out["answer"] = a
    return out


# ---------------------------------------------------------------- lessons

def letter_section(letter):
    s = sound(letter)
    ws = words(letter)
    lo = letter.lower()
    first = ws[1][1] if letter == "X" else ws[0][1]
    where = (f"مثل آخرِ {first}", f"لکه د {first} په پای کې") if letter == "X" else (f"مثل اولِ {first}", f"لکه د {first} په پیل کې")
    note = NOTE.get(letter)
    text = (f"این حرف {letter} است. بزرگ: {letter}، کوچک: {lo}. صدایش «{s[0]}» است، {where[0]}." + (f" {note[0]}" if note else "") + " روی کارت‌ها بزن و گوش کن!",
            f"دا {letter} توری دی. لوی: {letter}، کوچنی: {lo}. غږ یې «{s[1]}» دی، {where[1]}." + (f" {note[1]}" if note else "") + " په کارتونو ټک وکړه او واوره!")
    phrases = [{"text": letter, "meaning": (f"حرف {letter} (کوچکش: {lo})", f"{letter} توری (کوچنی یې: {lo})")}]
    phrases += [{"text": w[1], "meaning": (f"{w[0]} {w[2][0]}", f"{w[0]} {w[2][1]}")} for w in ws]
    return {"title": f"{letter} {lo}", "text": text, "exampleTitle": (f"حرف {letter} و کلمه‌هایش", f"{letter} توری او د هغه کلمې"), "phrases": phrases}


def all_words(letters):
    return [w for x in letters for w in words(x)]


def lesson(lid, title, lead, concepts, sections, challenge, practice):
    return {"id": lid, "title": title, "lead": lead, "concepts": concepts, "sections": sections, "challenge": challenge, "practice": practice}


def letters_lesson(lid, letters, unit_letters, seen):
    """A lesson that teaches one or two new letters; the third lesson of a unit also mixes the whole unit."""
    new = list(letters)
    learned = [x for x in seen if x not in new]  # letters from earlier lessons (for wrong options and order)
    pool_words = all_words(new) + all_words(learned[-4:])
    others = lambda x: [w for w in pool_words if not has_letter(w, x)]
    rot_words = lambda x: [w for w in pool_words if w not in words(x)]
    qs = []
    challenge = q_recognize(new[0], unit_letters)
    # Easy to hard: see the letter, its pictures, hear its words, big and small, its sound, meanings, true or false,
    # then listening for the letter itself (and, in the unit's last lesson, the whole unit and the alphabet order).
    for k, x in enumerate(new):
        if k: qs.append(q_recognize(x, unit_letters))
        qs.append(q_picture(x, others(x)))
    qs.append(q_listen_word(words(new[0])[1], rot_words(new[0])))
    for x in new: qs.append(q_lower(x))
    if len(new) > 1: qs.append(q_listen_word(words(new[1])[1], rot_words(new[1])))
    for x in new:
        if x not in VOWELS: qs.append(q_sound(x))
    m = new[-1]
    qs.append(q_meaning(words(m)[2], rot_words(m)))
    t = new[0]
    qs.append(q_starts(words(t)[2], t, True))
    wrong = next(y for y in (learned[::-1] + [y for y in new if y != t] + list("BCDFGHJKLMNPRSTVWZ")) if y != t)
    w = words(wrong)[0]
    qs.append(q_starts(w, t, has_letter(w, t)))
    last = new[-1] == unit_letters[-1]
    if last:
        # The last lesson of the unit: the whole unit together (listening, big and small, alphabet order).
        group = list(unit_letters)
        qs.append(q_listen_letter(group[0], ALPHABET))
        qs.append(q_upper(group[1]))
        qs.append(q_next(group[1]))
        if len(new) == 1: qs.append(q_before(group[-1]))
        qs.append(q_first_letter(words(group[2])[0]))
    else:
        qs.append(q_listen_letter(new[-1], unit_letters + ALPHABET))
    names = " و ".join(new), " او ".join(new)
    title = (f"حرف‌های {names[0]}", f"{names[1]} توري") if len(new) > 1 else (f"حرف {new[0]}", f"{new[0]} توری")
    lead = (f"سلام! امروز {names[0]} را یاد می‌گیریم. {' '.join(words(x)[0][0] for x in new)}",
            f"سلام! نن {names[1]} زده کوو. {' '.join(words(x)[0][0] for x in new)}")
    sections = [letter_section(x) for x in new]
    if last:
        u0, u1 = unit_letters[0], unit_letters[-1]
        sections.append({"title": (f"همه با هم: {u0} تا {u1}", f"ټول یو ځای: له {u0} تر {u1}"),
                         "text": (f"حالا همهٔ حرف‌های {u0} تا {u1} را به ترتیب ببین و بشنو.", f"اوس له {u0} تر {u1} ټول توري په ترتیب وګوره او واوره."),
                         "exampleTitle": ("به ترتیب الفبا", "د الفبا په ترتیب"),
                         "phrases": [{"text": x, "meaning": (f"{x} {x.lower()} · {pic(words(x)[0])}", f"{x} {x.lower()} · {pic(words(x)[0])}")} for x in unit_letters]})
        title = (title[0] + f" و مرور {u0} تا {u1}", title[1] + f" او له {u0} تر {u1} بیاکتنه") if len(new) == 1 else title
    concepts = [(w[0], w[1], w[2]) for w in all_words(new)]
    return lesson(lid, title, lead, concepts, sections, challenge, qs)


def final_lessons():
    first, second = ALPHABET[:13], ALPHABET[13:]
    out = []
    for lid, part, title in (("abc-final-am", first, ("مرور A تا M", "له A تر M بیاکتنه")),
                             ("abc-final-nz", second, ("مرور N تا Z", "له N تر Z بیاکتنه"))):
        qs = []
        kinds = ["recognize", "picture", "lower", "listen", "sound", "upper", "word", "picture", "lower", "sound", "listen", "next", "starts"]
        for i, x in enumerate(part):
            k = kinds[i]
            if k == "sound" and x in VOWELS: k = "word"
            others = [w for y in ALPHABET if y != x for w in words(y)[:1]]
            near = [words(y)[1] for y in part if y != x]
            if k == "recognize": qs.append(q_recognize(x, part))
            elif k == "picture": qs.append(q_picture_word(x, words(x)[i % 3], others[i:] + others[:i]))
            elif k == "lower": qs.append(q_lower(x))
            elif k == "upper": qs.append(q_upper(x))
            elif k == "listen": qs.append(q_listen_letter(x, part + ALPHABET))
            elif k == "sound": qs.append(q_sound(x))
            elif k == "word": qs.append(q_listen_word(words(x)[1], near))
            elif k == "next": qs.append(q_next(x))
            elif k == "starts": qs.append(q_starts(words(x)[1], x, True))
        concepts = [words(x)[0] for x in part[::2]][:6]
        out.append(lesson(lid, title, (f"بیا همهٔ حرف‌های {part[0]} تا {part[-1]} را با هم تمرین کنیم! 🎉", f"راځه له {part[0]} تر {part[-1]} ټول توري یو ځای تمرین کړو! 🎉"),
                          concepts,
                          [{"title": (f"{part[0]} تا {part[-1]}", f"له {part[0]} تر {part[-1]}"),
                            "text": ("هر حرف را ببین، رویش بزن و نامش را بشنو.", "هر توری وګوره، په هغه ټک وکړه او نوم یې واوره."),
                            "exampleTitle": ("حرف‌ها به ترتیب", "توري په ترتیب"),
                            "phrases": [{"text": x, "meaning": (f"{x} {x.lower()} · {pic(words(x)[0])}", f"{x} {x.lower()} · {pic(words(x)[0])}")} for x in part]}],
                          q_picture_word(part[0], words(part[0])[0], [words(y)[0] for y in part[1:]]), qs))
    # The whole alphabet: big and small letters, order, listening.
    qs = [q_upper("B"), q_lower("Q"), q_next("G"), q_before("K"), q_listen_letter("R", ALPHABET), q_upper("D"), q_next("M"),
          q_before("T"), q_listen_letter("Y", ALPHABET), q_next("W"), q_first_letter(words("H")[2])]
    concepts = [words(x)[2] for x in "BFKPSW"]
    out.append(lesson("abc-final-mix", ("همهٔ الفبا: A تا Z", "ټوله الفبا: له A تر Z"),
                      ("آفرین! حالا همهٔ ۲۶ حرف را می‌شناسی. بیا یک بار دیگر تمرین کنیم! 🏆", "شاباس! اوس ټول ۲۶ توري پېژنې. راځه یو ځل بیا یې تمرین کړو! 🏆"),
                      concepts,
                      [{"title": ("الفبای انگلیسی", "انګلیسي الفبا"),
                        "text": ("الفبای انگلیسی ۲۶ حرف دارد، از A تا Z. هر حرف یک شکل بزرگ و یک شکل کوچک دارد.", "انګلیسي الفبا ۲۶ توري لري، له A تر Z. هر توری یو لوی او یو کوچنی شکل لري."),
                        "exampleTitle": ("بزرگ و کوچک", "لوی او کوچنی"),
                        "steps": [" ".join(f"{x}{x.lower()}" for x in ALPHABET[:13]), " ".join(f"{x}{x.lower()}" for x in ALPHABET[13:])]}],
                      q_recognize("Z", ALPHABET), qs))
    return out


def render_lesson(spec, lang):
    lid = spec["id"]
    concepts = [{"emoji": e, "term": t, "meaning": L(m, lang)} for e, t, m in spec["concepts"]]
    assert len({c["term"] for c in concepts}) == len(concepts) and len({c["meaning"] for c in concepts}) == len(concepts), lid
    sections = []
    for s in spec["sections"]:
        sec = {"title": L(s["title"], lang), "text": L(s["text"], lang)}
        if s.get("exampleTitle"): sec["exampleTitle"] = L(s["exampleTitle"], lang)
        if s.get("steps"): sec["steps"] = [L(x, lang) for x in s["steps"]]
        if s.get("phrases"): sec["phrases"] = [{"text": p["text"], "meaning": L(p["meaning"], lang)} for p in s["phrases"]]
        sections.append(sec)
    return {"title": L(spec["title"], lang), "duration": L(T["duration"], lang), "lead": L(spec["lead"], lang), "concept": concepts,
            "sections": sections, "challenge": render(spec["challenge"], lang, lid + "c"),
            "practice": [render(q, lang, f"{lid}p{i}") for i, q in enumerate(spec["practice"])]}


# ---------------------------------------------------------------- units

def unit_file(uid, letters, exam, lang, pairs_letters=None, order=None):
    a, b = letters[0], letters[-1]
    pl = pairs_letters or letters
    review = {
        "title": L((f"مرور: {a} تا {b}", f"بیاکتنه: له {a} تر {b}"), lang),
        "intro": L(("هر حرف را به تصویرش وصل کن، بعد حرف‌ها را به ترتیب بچین.", "هر توری له خپل انځور سره وتړه، بیا توري په ترتیب کېږده."), lang),
        "pairs": [[x, words(x)[1 if x == "X" else 0][0]] for x in pl][:6],
        "orderTitle": L((f"حرف‌ها را به ترتیب الفبا بچین: {(order or letters)[0]} تا {(order or letters)[-1]}",
                         f"توري د الفبا په ترتیب کېږده: له {(order or letters)[0]} تر {(order or letters)[-1]}"), lang),
        "order": list(order or letters),
    }
    return {"review": review, "exam": [render(q, lang, f"exam-{uid}-{i}", feedback=False) for i, q in enumerate(exam)]}


def unit_exam(letters):
    """About ten questions, easy to hard: pictures for every letter, big and small, sounds, listening, order."""
    qs = []
    for x in letters:
        w = words(x)[2]
        others = [v for y in letters if y != x for v in words(y)]
        qs.append(q_picture_word(x, w, others))
    qs.append(q_lower(letters[1]))
    qs.append(q_upper(letters[-2]))
    cons = [x for x in letters if x not in VOWELS]
    qs.append(q_sound(cons[-1]))
    qs.append(q_listen_letter(letters[2], letters + ALPHABET))
    qs.append(q_next(letters[0]))
    qs.append(q_before(letters[-1]))
    return qs


def final_exam():
    """The whole alphabet: every kind of question, letters spread from A to Z."""
    return [
        q_recognize("H", ALPHABET), q_picture_word("C", words("C")[2], [words(y)[0] for y in "ADGMS"]),
        q_picture_word("U", words("U")[0], [words(y)[0] for y in "BNRW"]), q_lower("G"), q_upper("N"),
        q_sound("J"), q_sound("V"), q_listen_word(words("Z")[0], [words(y)[0] for y in "KOE"]),
        q_listen_letter("F", ALPHABET), q_listen_letter("Q", ALPHABET), q_next("P"), q_before("E"),
        q_starts(words("X")[1], "X", True), q_starts(words("L")[0], "I", False),
    ]


def main():
    specs, units = [], []
    titles = {}
    seen = []
    for uid, lessons in UNITS:
        unit_letters = "".join(lessons)
        ids = []
        for part in lessons:
            lid = "abc-" + "-".join(x.lower() for x in part)
            specs.append(letters_lesson(lid, part, unit_letters, seen))
            seen += list(part)
            ids.append(lid)
        a, b = unit_letters[0], unit_letters[-1]
        units.append({"id": uid, "title": {"fa": f"حرف‌های {a} تا {b}", "ps": f"له {a} تر {b} توري"},
                      "description": {"fa": "، ".join(unit_letters[:-1]) + f" و {b}: حرف بزرگ و کوچک، صدا و تصویر.",
                                      "ps": "، ".join(unit_letters[:-1]) + f" او {b}: لوی او کوچني توري، غږ او انځور."},
                      "lessons": ids})
        for lang in LANGS:
            write(f"{ROOT}/units/{uid}/{lang}.json", unit_file(uid, unit_letters, unit_exam(unit_letters), lang))
    finals = final_lessons()
    specs += finals
    units.append({"id": "abc-final", "title": {"fa": "آزمون آخر: همهٔ الفبا", "ps": "وروستۍ ازموینه: ټوله الفبا"},
                  "description": {"fa": "همهٔ ۲۶ حرف از A تا Z: شناختن، صدا، تصویر، بزرگ و کوچک، ترتیب و گوش دادن.",
                                  "ps": "ټول ۲۶ توري له A تر Z: پېژندل، غږ، انځور، لوی او کوچني، ترتیب او اورېدل."},
                  "lessons": [s["id"] for s in finals]})
    for lang in LANGS:
        write(f"{ROOT}/units/abc-final/{lang}.json", unit_file("abc-final", ALPHABET, final_exam(), lang, pairs_letters="GKMQSZ", order="LMNOP"))
    for s in specs:
        for lang in LANGS: write(f"{ROOT}/lessons/{s['id']}/{lang}.json", render_lesson(s, lang))
    course = {
        "id": "abc",
        "name": {"fa": "آموزش الفبای انگلیسی برای کودکان", "ps": "د ماشومانو لپاره د انګلیسي الفبا زده کړه"},
        "speech": "en-US",
        # Pre-A1 (young learners): the difficulty curve keeps every unit at words, no sentences (lib/curve tierOf).
        "sections": [{"id": "abc", "level": {"fa": "Pre-A1", "ps": "Pre-A1"}, "title": {"fa": "الفبای انگلیسی", "ps": "انګلیسي الفبا"},
                      "description": {"fa": "۲۶ حرف از A تا Z، با صدا و تصویر.", "ps": "۲۶ توري له A تر Z، له غږ او انځور سره."},
                      "units": [u["id"] for u in units]}],
        "units": units,
    }
    write(f"{ROOT}/course.json", course)
    listed = {l for u in units for l in u["lessons"]}
    assert listed == set(os.listdir(f"{ROOT}/lessons")), listed ^ set(os.listdir(f"{ROOT}/lessons"))
    covered = {x for s in specs for x in ALPHABET if any(w[1] in [c[1] for c in s["concepts"]] for w in words(x))}
    assert covered == set(ALPHABET), set(ALPHABET) - covered
    print(len(specs), "lessons in", len(units), "units;", sum(len(s["practice"]) + 1 for s in specs), "lesson questions")


if __name__ == "__main__":
    main()
