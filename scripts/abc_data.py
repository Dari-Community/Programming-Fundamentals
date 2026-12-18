# English alphabet for children (Dari and Pashto): the 26 letters, their common sound and three picture words each.
# Texts are (fa, ps) pairs; a plain string is the same in both languages (English words, emoji, letters).
# Sounds are written the way a Dari or Pashto speaker would spell them; vowels are only a close guide, so the
# exercises never ask a learner to tell two vowel sounds apart.

# letter: (sound (fa, ps), [(emoji, word, meaning (fa, ps)) x 3])
LETTERS = {
  "A": (("اَ", "اَ"), [("🍎", "apple", ("سیب", "مڼه")), ("🐜", "ant", ("مورچه", "مېږی")), ("🐊", "alligator", ("تمساح", "تمساح"))]),
  "B": (("ب", "ب"), [("⚽", "ball", ("توپ", "توپ")), ("🐻", "bear", ("خرس", "ایږ")), ("🍌", "banana", ("کیله", "کېله"))]),
  "C": (("ک", "ک"), [("🐱", "cat", ("پشک", "پیشو")), ("☕", "cup", ("پیاله", "پیاله")), ("🚗", "car", ("موتر", "موټر"))]),
  "D": (("د", "ډ"), [("🐶", "dog", ("سگ", "سپی")), ("🦆", "duck", ("مرغابی", "هیلۍ")), ("🥁", "drum", ("دهل", "ډول"))]),
  "E": (("اِ", "اې"), [("🥚", "egg", ("تخم", "هګۍ")), ("🐘", "elephant", ("فیل", "فیل")), ("✉️", "envelope", ("پاکت", "لفافه"))]),
  "F": (("ف", "ف"), [("🐟", "fish", ("ماهی", "کب")), ("🐸", "frog", ("بقه", "چونګښه")), ("🌸", "flower", ("گل", "ګل"))]),
  "G": (("گ", "ګ"), [("🐐", "goat", ("بز", "وزه")), ("🍇", "grapes", ("انگور", "انګور")), ("🎁", "gift", ("تحفه", "ډالۍ"))]),
  "H": (("ه", "ه"), [("👒", "hat", ("کلاه", "خولۍ")), ("🐴", "horse", ("اسپ", "آس")), ("🏠", "house", ("خانه", "کور"))]),
  "I": (("اِ", "اِ"), [("🐛", "insect", ("حشره", "حشره")), ("🧊", "ice", ("یخ", "یخ")), ("🍦", "ice cream", ("شیریخ", "شیریخ"))]),
  "J": (("ج", "ج"), [("🧥", "jacket", ("جاکت", "جاکټ")), ("🧃", "juice", ("آب میوه", "جوس")), ("🚙", "jeep", ("جیپ", "جیپ"))]),
  "K": (("ک", "ک"), [("🪁", "kite", ("گُدی‌پران", "پتنګ")), ("🔑", "key", ("کلید", "کیلي")), ("🤴", "king", ("پادشاه", "پاچا"))]),
  "L": (("ل", "ل"), [("🦁", "lion", ("شیر", "زمری")), ("🍋", "lemon", ("لیمو", "لیمو")), ("🍃", "leaf", ("برگ", "پاڼه"))]),
  "M": (("م", "م"), [("🌙", "moon", ("مهتاب", "سپوږمۍ")), ("🐒", "monkey", ("شادی", "بیزو")), ("🐭", "mouse", ("موش", "موږک"))]),
  "N": (("ن", "ن"), [("👃", "nose", ("بینی", "پوزه")), ("9️⃣", "nine", ("نُه", "نهه")), ("📓", "notebook", ("کتابچه", "کتابچه"))]),
  "O": (("آ", "آ"), [("🐙", "octopus", ("اختاپوس", "اختاپوس")), ("🍊", "orange", ("مالته", "مالټه")), ("🫒", "olive", ("زیتون", "زیتون"))]),
  "P": (("پ", "پ"), [("✏️", "pencil", ("پنسل", "پنسل")), ("🦜", "parrot", ("طوطی", "طوطي")), ("🍐", "pear", ("ناک", "ناک"))]),
  "Q": (("کو", "کو"), [("👸", "queen", ("ملکه", "ملکه")), ("❓", "question", ("سؤال", "پوښتنه")), ("🤫", "quiet", ("آرام", "چوپ"))]),
  "R": (("ر", "ر"), [("🐰", "rabbit", ("خرگوش", "سوی")), ("🌧️", "rain", ("باران", "باران")), ("🤖", "robot", ("ربات", "روبوټ"))]),
  "S": (("س", "س"), [("☀️", "sun", ("آفتاب", "لمر")), ("⭐", "star", ("ستاره", "ستوری")), ("🐍", "snake", ("مار", "مار"))]),
  "T": (("ت", "ټ"), [("🌳", "tree", ("درخت", "ونه")), ("🍅", "tomato", ("بادنجان رومی", "رومي بانجان")), ("🚂", "train", ("ریل", "اورګاډی"))]),
  "U": (("اَ", "اَ"), [("☂️", "umbrella", ("چتری", "چترۍ")), ("⬆️", "up", ("بالا", "پورته")), ("👨", "uncle", ("کاکا", "کاکا"))]),
  "V": (("و", "و"), [("🏺", "vase", ("گلدان", "ګلدان")), ("🎻", "violin", ("ویالون", "وایلن")), ("🥦", "vegetables", ("سبزی", "سابه"))]),
  "W": (("و", "و"), [("💧", "water", ("آب", "اوبه")), ("⌚", "watch", ("ساعت", "ګړۍ")), ("🪟", "window", ("کلکین", "کړکۍ"))]),
  "X": (("کس", "کس"), [("🎶", "xylophone", ("زیلوفون", "زایلوفون")), ("🦊", "fox", ("روباه", "ګیدړ")), ("📦", "box", ("قطی", "بکس"))]),
  "Y": (("ی", "ی"), [("🪀", "yo-yo", ("یویو", "یویو")), ("💛", "yellow", ("زرد", "ژېړ")), ("🥣", "yogurt", ("ماست", "مستې"))]),
  "Z": (("ز", "ز"), [("🦓", "zebra", ("گورخر", "زیبرا")), ("🦒", "zoo", ("باغ وحش", "ژوبڼ")), ("0️⃣", "zero", ("صفر", "صفر"))]),
}

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
VOWELS = set("AEIOU")

# How each letter is introduced: its sound, with a word that starts with it (X: at the end of a word).
NOTE = {
  "C": ("گاهی هم صدای «س» می‌دهد، اما بیشتر «ک».", "کله کله «س» غږ هم کوي، خو ډېری وخت «ک»."),
  "G": ("گاهی هم صدای «ج» می‌دهد، اما بیشتر «گ».", "کله کله «ج» غږ هم کوي، خو ډېری وخت «ګ»."),
  "I": ("گاهی نام خودش «آی» را می‌گوید، مثل ice.", "کله کله خپل نوم «آی» وايي، لکه ice."),
  "Q": ("Q تقریباً همیشه با u می‌آید: qu.", "Q تقریباً تل له u سره راځي: qu."),
  "X": ("X بیشتر آخر کلمه می‌آید، مثل fox و box. اول کلمه صدای «ز» می‌دهد، مثل xylophone.",
        "X ډېری وخت د کلمې په پای کې راځي، لکه fox او box. د کلمې په پیل کې «ز» غږ کوي، لکه xylophone."),
}

# Letters that look alike, used as wrong options for big and small letters.
LOOK_LOWER = {"a": "eo", "b": "dp", "c": "eo", "d": "bq", "e": "ac", "f": "tl", "g": "qj", "h": "nk", "i": "jl", "j": "ig",
              "k": "hx", "l": "it", "m": "nw", "n": "mh", "o": "ca", "p": "qb", "q": "pg", "r": "nv", "s": "zc", "t": "fl",
              "u": "vn", "v": "uw", "w": "mv", "x": "ky", "y": "vg", "z": "sx"}
LOOK_UPPER = {"A": "HV", "B": "DP", "C": "GO", "D": "BO", "E": "FB", "F": "EP", "G": "CQ", "H": "NA", "I": "LJ", "J": "IL",
              "K": "XR", "L": "IJ", "M": "NW", "N": "MH", "O": "QC", "P": "RB", "Q": "OG", "R": "PK", "S": "ZC", "T": "FI",
              "U": "VJ", "V": "UW", "W": "MV", "X": "KY", "Y": "VX", "Z": "SN"}
# Wrong sounds for each consonant: never a second sound the letter really makes (no «س» for C, no «ج» for G).
SOUND_WRONG = {"B": "DP", "C": "BT", "D": "BT", "F": "VP", "G": "KD", "H": "MN", "J": "ZG", "K": "GT", "L": "RN", "M": "NB",
               "N": "ML", "P": "BF", "Q": "MS", "R": "LD", "S": "ZT", "T": "DS", "V": "FB", "W": "MR", "X": "SZ", "Y": "JL", "Z": "SJ"}
# Letter names that rhyme (bee, dee, ...) are never offered together when the learner listens for a letter.
RHYME = ["AHJK", "BCDEGPTVZ", "FLMNSX", "IY", "O", "QUW", "R"]

# Units: (id, letters per lesson, title (fa, ps)). Each unit has three lessons, then a review and an exam.
UNITS = [
  ("abc-1", ["AB", "CD", "E"]),
  ("abc-2", ["FG", "HI", "J"]),
  ("abc-3", ["KL", "MN", "O"]),
  ("abc-4", ["PQ", "RS", "T"]),
  ("abc-5", ["UV", "WX", "YZ"]),
]
