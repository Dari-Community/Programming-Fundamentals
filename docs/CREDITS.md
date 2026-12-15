# Credits

## Sounds (`public/sfx/*.mp3`)

All game sounds are original. They are synthesized from scratch by [`scripts/sfx/gen.py`](../scripts/sfx/gen.py)
(numpy + ffmpeg): a rubab-like plucked string (Karplus-Strong), bells, marimba, a small brass section, a zirbaghali
goblet drum (dum and tak) and a room reverb. No samples or third-party recordings are used, so they are covered by
this repository's licence (see `LICENSE.md`). Run `python3 scripts/sfx/gen.py` to rebuild them.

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
