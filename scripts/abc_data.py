# English alphabet for children under 6 (Dari and Pashto): every letter with ONE picture word the child hears and sees.
# Nothing here is read by the child: the letter, its picture and the English word are shown big and read aloud.
# Instructions to the child are a few words in Dari or Pashto (fa, ps), always next to an icon.

ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"

# letter: (emoji, English word). X has no easy first-letter word for small children, so its word ends in x (fox).
PICTURE = {
  "A": ("🍎", "apple"), "B": ("⚽", "ball"), "C": ("🐱", "cat"), "D": ("🐶", "dog"), "E": ("🥚", "egg"),
  "F": ("🐟", "fish"), "G": ("🍇", "grapes"), "H": ("🏠", "house"), "I": ("🐛", "insect"), "J": ("🧃", "juice"),
  "K": ("🔑", "key"), "L": ("🦁", "lion"), "M": ("🌙", "moon"), "N": ("👃", "nose"), "O": ("🐙", "octopus"),
  "P": ("✏️", "pencil"), "Q": ("👸", "queen"), "R": ("🐰", "rabbit"), "S": ("☀️", "sun"), "T": ("🌳", "tree"),
  "U": ("☂️", "umbrella"), "V": ("🎻", "violin"), "W": ("⌚", "watch"), "X": ("🦊", "fox"), "Y": ("💛", "yellow"),
  "Z": ("🦓", "zebra"),
}

# Letters that look alike: never offered together while a letter is new (b/d/p/q only meet in the last unit).
LOOK_UPPER = ["BDPR", "EF", "MNW", "OQCGD", "UV", "IJLT", "KX", "SZ", "AH", "VY"]
LOOK_LOWER = ["bdpq", "mnhu", "ijlt", "aoecd", "gqy", "vwy", "ft", "nr", "sz", "kx"]
# Letter names that sound alike (bee, dee, …): never offered together when the child listens for a letter.
RHYME = ["AHJK", "BCDEGPTVZ", "FLMNSX", "IY", "QUW"]

# Units of four or five letters, each one letter per lesson, then a short play lesson (writing without help).
UNITS = [
  ("abc-1", "ABCD"),
  ("abc-2", "EFGH"),
  ("abc-3", "IJKL"),
  ("abc-4", "MNOP"),
  ("abc-5", "QRSTU"),
  ("abc-6", "VWXYZ"),
]
