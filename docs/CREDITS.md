# Credits

## Sounds (`public/sfx/*.mp3`)

All game sounds are original. They are synthesized from scratch by [`scripts/sfx/gen.py`](../scripts/sfx/gen.py)
(numpy + ffmpeg). No samples or third-party recordings are used, so they are covered by this repository's licence
(see `LICENSE.md`). Run `python3 scripts/sfx/gen.py` to rebuild them (then bump `SFX_VERSION` in `src/lib/sound.ts`).

**Sound set v3 (December 2026): the Barfi motif everywhere.** Learners found the earlier interface sounds tiny,
harsh and forgettable on the iPhone speaker, so the whole set was rebuilt around one key, one motif and one voice:

- **Key:** G major pentatonic (G A B D E).
- **Motif:** **D5 → G5 → B5** rising (a fourth, then a major third: "ba-ar-FI"), short-short-long.
- **Voice, the "Barfi chime":** a sine fundamental with a short FM mallet strike (harmonic 2:1, so warm, not clangy),
  a quieter octave and twelfth that fade fast, and a soft low body an octave or two below in the 200–400 Hz range
  that still carries on a phone speaker. 6 ms rounded attack, 150–400 ms decay, a release to exactly zero (no
  clicks). A soft rubab pluck (Karplus-Strong) and a rubab grace note from a semitone below into the motif's last
  note (A♯5 → B5) appear on the big moments as a small Afghan/Persian ornament.
- **Mastering:** low-pass at about 3.6 kHz (no raw square or saw anywhere), a gentle stereo width from two short early
  reflections (mono-safe), a light room only on the big moments, loudness-normalised per sound, -1 dBFS peak
  ceiling, no saturation. 48 kHz (the iPhone hardware rate) stereo MP3, 128 kbps.

| Sound | Built from |
| --- | --- |
| `tap` | one soft note, D5 over a D4 body |
| `select` | the motif's middle note, G5 over G4 |
| `tick` | a tiny, quiet B5 |
| `correct` | the motif's first two notes, D5 → G5, with a faint octave sparkle |
| `wrong` | a gentle falling minor third, G4 → E4 (the relative minor), darker and softer; not a buzzer |
| `match` / `break` | a B5 + D6 dyad / the motif falling back down (B5 G5 D5) |
| `combo1` … `combo4` | the motif landing on its octave, a step higher and fuller each tier (D, E, G, A) |
| `win` | the full motif, slower, landing on D6 over a G chord, with the rubab grace note and a sparkle |
| `streak` | the motif, answered a fourth higher, landing on G6 |
| `goal`, `levelup`, `achievement` | the motif as an arpeggio; a pentatonic run into the motif in thirds; the motif in thirds |
| `lose` | B4 A4 G4 E4, slow and gentle |
| `energy`, `claim` | a quick pentatonic run up into a bright chime; a small B5 D6 G6 sparkle |

In the app (`src/lib/sound.ts`) every sound goes through a master gain and a limiter, so overlapping sounds never clip.

| File | Used for |
| --- | --- |
| `tap`, `select`, `tick` | button taps, choosing an answer, counting numbers |
| `correct`, `wrong`, `match` | answers and matched pairs |
| `combo1` … `combo4` | combo celebration at 5, 10, 15 and 20+ in a row |
| `energy` | energy won by a combo (every 5 in a row) or a refill |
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
