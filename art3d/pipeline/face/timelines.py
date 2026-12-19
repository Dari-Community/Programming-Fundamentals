"""Writes the face timelines + confetti events shared by every character (faces/timelines.json) and Barfi's
faces/barfi-faces.json. Keys are {t, face} in clip seconds; a key holds until the next (hard snap).
Face set (same names for every character): neutral smile smile_blink grin grin_blink laugh blink sad sad_blink surprised.
Blinks last 0.134 s (4 frames at 30 fps). Run: python3 pipeline/face/timelines.py"""
import json, os
B = 0.134
def blink(base, at):  # base face with a blink at `at`
    return [(at, base + '_blink' if base in ('smile', 'grin', 'sad') else 'blink'), (round(at + B, 3), base)]
def tl(*keys):
    out = []
    for k in keys:
        if isinstance(k, list): out += k
        else: out.append(k)
    out.sort(key=lambda k: k[0])
    return [{'t': round(t, 3), 'face': f} for t, f in out]

FACES = {
  # idle (loops): calm smile, blinks at irregular gaps
  'idle_1': tl((0, 'smile'), blink('smile', 1.7)),
  'idle_2': tl((0, 'smile'), blink('smile', 0.9), (1.8, 'grin'), blink('grin', 2.6), (3.3, 'smile')),
  'idle_3': tl((0, 'neutral'), blink('neutral', 1.2), (2.0, 'smile'), blink('smile', 3.1)),
  # cheer (one-shot ~3 s): open-mouth grin into a laugh at the top of the jump
  'cheer_1': tl((0, 'grin'), (0.45, 'laugh'), (1.15, 'grin'), blink('grin', 1.4), (1.9, 'laugh'), (2.5, 'grin')),
  'cheer_2': tl((0, 'grin'), (0.35, 'laugh'), (1.2, 'grin'), blink('grin', 1.45), (1.7, 'laugh'), (2.5, 'grin')),
  'cheer_3': tl((0, 'smile'), (0.3, 'grin'), blink('grin', 0.85), (1.5, 'laugh'), (2.4, 'grin'), blink('grin', 2.6)),
  # celebrate (one-shot ~4.2 s, the big one): laughs, confetti
  'celebrate_1': tl((0, 'grin'), (0.55, 'laugh'), (1.45, 'grin'), blink('grin', 1.7), (2.4, 'laugh'), (3.5, 'grin'), blink('grin', 3.8)),
  'celebrate_2': tl((0, 'grin'), (0.3, 'laugh'), (0.9, 'grin'), (1.5, 'laugh'), (2.6, 'grin'), blink('grin', 2.85), (3.2, 'laugh'), (3.9, 'grin')),
  'celebrate_3': tl((0, 'smile'), (0.25, 'grin'), (0.7, 'laugh'), (2.0, 'grin'), blink('grin', 2.3), (2.8, 'laugh'), (3.8, 'grin')),
  # wave (~2.8 s): friendly grin
  'wave_1': tl((0, 'grin'), blink('grin', 1.0), (2.2, 'smile'), blink('smile', 2.5)),
  'wave_2': tl((0, 'grin'), (0.7, 'laugh'), (1.4, 'grin'), blink('grin', 1.8), (2.5, 'smile')),
  'wave_3': tl((0, 'smile'), blink('smile', 0.8), (1.2, 'grin'), (2.2, 'smile'), blink('smile', 2.6)),
  # dance (loops): laugh/grin on the beat
  'dance_1': tl((0, 'laugh'), (0.75, 'grin'), (1.5, 'laugh'), (2.25, 'grin'), blink('grin', 2.6)),
  'dance_2': tl((0, 'grin'), (0.75, 'laugh'), (1.5, 'grin'), blink('grin', 1.9), (2.25, 'laugh')),
  'dance_3': tl((0, 'laugh'), (1.0, 'grin'), blink('grin', 1.4), (2.0, 'laugh')),
  # sad (~2.8 s, gentle): sad face, a slow blink, a brave little smile at the end
  'sad_1': tl((0, 'sad'), blink('sad', 0.95), (1.6, 'sad'), blink('sad', 2.0), (2.5, 'smile')),
  'sad_2': tl((0, 'neutral'), (0.3, 'sad'), blink('sad', 1.3), (2.6, 'smile')),
  'sad_3': tl((0, 'sad'), blink('sad', 0.7), blink('sad', 1.9), (2.6, 'smile')),
  # think (loops): neutral, blink, a smile when the idea lands (think_3's 'aha')
  'think_1': tl((0, 'neutral'), blink('neutral', 1.1), (2.0, 'smile'), blink('smile', 2.9)),
  'think_2': tl((0, 'neutral'), blink('neutral', 0.8), blink('neutral', 2.4), (3.0, 'smile')),
  'think_3': tl((0, 'neutral'), blink('neutral', 1.0), (2.05, 'grin'), (2.9, 'smile'), blink('smile', 3.2)),
  # surprised (~2.9 s): wide eyes and an open mouth, melting into a laugh
  'surprised_1': tl((0, 'neutral'), (0.08, 'surprised'), (1.5, 'laugh'), (2.2, 'grin'), blink('grin', 2.5)),
  'surprised_2': tl((0, 'smile'), blink('smile', 0.6), (1.0, 'surprised'), (2.3, 'grin')),
  'surprised_3': tl((0, 'neutral'), (0.1, 'surprised'), (1.05, 'laugh'), (2.1, 'grin'), blink('grin', 2.5)),
  # clap (~3 s): happy grin and laughs
  'clap_1': tl((0, 'grin'), (0.6, 'laugh'), (1.6, 'grin'), blink('grin', 1.9), (2.4, 'smile')),
  'clap_2': tl((0, 'grin'), (0.4, 'laugh'), (1.5, 'grin'), blink('grin', 1.75), (2.1, 'laugh'), (2.8, 'grin')),
  'clap_3': tl((0, 'smile'), (0.4, 'grin'), blink('grin', 1.15), (2.3, 'laugh'), (2.95, 'grin')),
  # encourage (~3 s): warm smile and a confident grin
  'encourage_1': tl((0, 'smile'), (0.4, 'grin'), blink('grin', 1.3), (2.4, 'smile'), blink('smile', 2.65)),
  'encourage_2': tl((0, 'grin'), (0.55, 'laugh'), (1.2, 'grin'), blink('grin', 1.6), (2.6, 'smile')),
  'encourage_3': tl((0, 'smile'), blink('smile', 0.5), (1.0, 'grin'), (2.2, 'laugh'), (2.7, 'smile')),
}
# confetti on celebrations (and the big cheers / dance start / applause finale)
EVENTS = {
  'celebrate_1': [{'t': 0.62, 'type': 'confetti'}, {'t': 2.5, 'type': 'confetti'}],
  'celebrate_2': [{'t': 1.55, 'type': 'confetti'}, {'t': 3.2, 'type': 'confetti'}],
  'celebrate_3': [{'t': 0.7, 'type': 'confetti'}, {'t': 2.8, 'type': 'confetti'}],
  'cheer_1': [{'t': 0.59, 'type': 'confetti'}],
  'cheer_2': [{'t': 0.42, 'type': 'confetti'}],
  'cheer_3': [{'t': 1.7, 'type': 'confetti'}],
  'dance_1': [{'t': 0, 'type': 'confetti', 'once': True}],
  'dance_2': [{'t': 0, 'type': 'confetti', 'once': True}],
  'dance_3': [{'t': 0, 'type': 'confetti', 'once': True}],
  'clap_3': [{'t': 2.5, 'type': 'confetti'}],
}
FILES = ['neutral', 'smile', 'smile_blink', 'grin', 'grin_blink', 'laugh', 'blink', 'sad', 'sad_blink', 'surprised']
HERE = os.path.dirname(os.path.abspath(__file__)); FD = os.path.join(HERE, '..', '..', 'faces')
shared = {'version': 2, 'about': 'Face timelines + confetti events shared by every character. Each clip lists {t, face} keys in seconds of clip time; a key holds until the next (hard snap). Faces are full 1024px replacements of the body base-colour map; files are <who>-face-<face>.jpg.',
          'base': 'neutral', 'faces_list': FILES, 'faces': FACES, 'events': EVENTS}
json.dump(shared, open(os.path.join(FD, 'timelines.json'), 'w'), indent=1)
barfi = {'version': 2, 'about': shared['about'], 'base': 'neutral', 'path': 'faces/',
         'files': {f: f'barfi-face-{f}.jpg' for f in FILES}, 'faces': FACES, 'events': EVENTS}
json.dump(barfi, open(os.path.join(FD, 'barfi-faces.json'), 'w'), indent=1)
# sanity: every key lands inside its clip, faces exist
import re, sys
sys.path.insert(0, os.path.join(HERE, '..', 'blender'))
src = open(os.path.join(HERE, '..', 'blender', 'clips.py')).read()
dur = {m.group(1): float(m.group(2)) for m in re.finditer(r"'(\w+)': \(\w+, ([\d.]+), (?:True|False)\)", src)}
assert set(dur) == set(FACES), (set(dur) ^ set(FACES))
for c, ks in FACES.items():
    assert ks[0]['t'] == 0, c
    for k in ks: assert k['face'] in FILES and k['t'] < dur[c], (c, k)
for c, ev in EVENTS.items():
    for e in ev: assert e['t'] < dur[c], (c, e)
print('OK', len(FACES), 'clips,', sum(len(v) for v in EVENTS.values()), 'confetti events')
