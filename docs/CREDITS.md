# Credits

## Sounds (`public/sfx/*.mp3`)

All game sounds are original. They are synthesized from scratch by [`scripts/sfx/gen.py`](../scripts/sfx/gen.py)
(numpy + ffmpeg): a rubab-like plucked string (Karplus-Strong), bells, marimba, a small brass section, a zirbaghali
goblet drum (dum and tak) and a room reverb. No samples or third-party recordings are used, so they are covered by
this repository's licence (see `LICENSE.md`). Run `python3 scripts/sfx/gen.py` to rebuild them.

The interface sounds (`tap`, `select`, `tick`, `correct`, `wrong`) were redesigned in December 2026 after learner
feedback that they sounded harsh on phones: they are now clean, soft, modern UI sounds made only of sine and soft
triangle tones with a gentle attack, no reverb, saturation or noise, loudness-normalised with a -1 dBFS peak ceiling
and encoded as 44.1 kHz mono MP3 at 128 kbps. `tap` is a ~30 ms muted click, `select` a gentle wooden pop, `tick` a
faint high pop, `correct` a ~250 ms rising two-note chime and `wrong` a soft low two-note "bonk". Rebuild just these
with `python3 scripts/sfx/gen.py tap select tick correct wrong`.

**The Barfi motif (sound identity).** Barfi's positive sounds share one signature: three notes rising
**D5 - G5 - B5** (a fourth, then a major third), short-short-long, in a warm mallet voice (a marimba-like body with a
faint kalimba tine overtone), over a soft rubab pluck mixed low, with a quick rubab grace note from a semitone below
into the last note (A#5 - B5) as a small Afghan/Persian ornament. `tap`, `select` and `tick` are the same mallet as a
soft pop; `correct` is the motif's first two notes; `combo1` … `combo4` play the motif and land on its octave, a step
higher and fuller each tier (in D, E, G and A); `win` and `streak` are the whole motif as a fanfare. All original,
synthesized in `scripts/sfx/gen.py` (no samples), loudness-normalised, no clipping, 44.1 kHz mono MP3 at 128 kbps.

| File | Used for |
| --- | --- |
| `tap`, `select`, `tick` | button taps, choosing an answer, counting numbers |
| `correct`, `wrong`, `match` | answers and matched pairs |
| `combo1` … `combo4` | combo celebration at 5, 10, 15 and 20+ in a row |
| `energy` | energy won by a combo (every 5 in a row) or a refill: an electric charge-up into a bell ding |
| `win`, `lose` | lesson complete fanfare, out of energy / failed exam |
| `levelup`, `streak`, `achievement`, `goal`, `claim` | level up, streak milestone, achievement, daily goal, rewards |
| `break` | a combo of 5 or more broke |

## Images

Character and mascot artwork in `public/img/` belongs to the Barfi project.

## Illustrated icons (`src/components/art.ts`)

The 76 game-style icons that replace emoji across the app are original. They were drawn by hand for Barfi as SVG on a
64×64 grid (soft gradients, a darker base for the "pressed button" look and a white shine), with no third-party icon
set, font or tracing used. They are dedicated to the public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), so anyone may reuse them. The one-colour UI glyphs
(navigation, close, check, ...) in `ICONS` in `src/components/ui.tsx` are also original.

| Group | Icons |
| --- | --- |
| Game | flame, flame-out, shield, bolt, gem, trophy, crown, sparkles, star, target, hourglass, party |
| Badges | paw, calendar, calendar-check, laptop, globe, whirl, books, mountain, volcano, gradcap, brain |
| Leagues and medals | league-bronze … league-diamond, medal-gold, medal-silver, medal-bronze |
| Shop | theme-sunset, theme-night, theme-garden, flower, bow, headphones, snowflake |
| Courses and learning | letters, chart, book, notebook, pencil, chat, bug, compass, repeat, flag, cards, diagram, teacher |
| Choices | seedling, sprout, tree, briefcase, phone, rocket, dice |
| Settings and system | speaker, speaker-off, mic, turtle, bell, bell-off, vibrate, moon, sun, lock, palette, gear, cloud, install, wifi, arrow-up, arrow-down |

Emoji are still used inside sentences where a picture cannot go: the text of a browser notification, and the iOS
install hint, which names the system's own share button. Emoji that lesson content brings along, such as a concept's
emoji, are shown as they are.
