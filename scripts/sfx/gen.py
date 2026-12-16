#!/usr/bin/env python3
"""Barfi game sounds, synthesized from scratch (no samples), so they are ours under the repo's MIT licence.

Interface sounds (tap, select, tick, correct, wrong) are clean sine/triangle tones in a soft, modern style.
Game sounds use: a rubab-like plucked string (Karplus-Strong with a sympathetic string), bells (inharmonic partials),
a marimba, a brass section (additive harmonics with a brightening envelope), a zirbaghali goblet drum
(dum and tak) and a small room reverb. Run:  python3 scripts/sfx/gen.py  (needs numpy and ffmpeg).
Writes public/sfx/*.mp3 (mono, 44.1 kHz). Pass sound names to rebuild only those.
"""
import os, subprocess, tempfile, wave
import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "public", "sfx")
rng = np.random.default_rng(7)


def note(n):  # MIDI number to Hz
    return 440.0 * 2 ** ((n - 69) / 12)


def buf(sec):
    return np.zeros(int(SR * sec))


def add(dst, src, at):
    i = int(at * SR)
    end = min(len(dst), i + len(src))
    dst[i:end] += src[: end - i]
    return dst


def t_axis(sec):
    return np.arange(int(SR * sec)) / SR


def env_ad(sec, attack=0.004, decay=0.4):
    t = t_axis(sec)
    a = np.clip(t / attack, 0, 1)
    return a * np.exp(-t / decay)


def onepole_lp(x, cutoff):
    a = np.exp(-2 * np.pi * cutoff / SR)
    y = np.empty_like(x)
    s = 0.0
    for i in range(len(x)):
        s = (1 - a) * x[i] + a * s
        y[i] = s
    return y


def rubab(freq, sec=1.6, bright=0.5, vol=1.0):
    """Plucked string (Karplus-Strong) plus a quiet sympathetic string a fifth up, like the rubab's drones."""
    def ks(f, length, damp):
        n = int(SR / f)
        line = rng.uniform(-1, 1, n)
        line = onepole_lp(line, 1500 + 7000 * bright)  # softer pluck
        out = np.empty(int(SR * length))
        idx = 0
        prev = 0.0
        for i in range(len(out)):
            v = line[idx]
            nv = damp * 0.5 * (v + prev)
            prev = v
            line[idx] = nv
            out[i] = v
            idx = (idx + 1) % n
        return out
    main = ks(freq, sec, 0.996)
    symp = ks(freq * 1.5, sec, 0.997) * 0.12
    x = main + symp
    x *= np.exp(-t_axis(sec) / (sec * 0.45))
    return x / (np.max(np.abs(x)) + 1e-9) * vol


def bell(freq, sec=1.4, vol=1.0, decay=0.6):
    t = t_axis(sec)
    partials = [(1, 1.0, 1.0), (2.0, 0.5, 0.7), (2.76, 0.35, 0.45), (5.4, 0.18, 0.25), (8.93, 0.08, 0.15)]
    x = sum(a * np.sin(2 * np.pi * freq * r * t) * np.exp(-t / (decay * d)) for r, a, d in partials)
    x *= np.clip(t / 0.002, 0, 1)
    return x / np.max(np.abs(x)) * vol


def marimba(freq, sec=0.6, vol=1.0):
    t = t_axis(sec)
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t / 0.18) + 0.25 * np.sin(2 * np.pi * freq * 3.99 * t) * np.exp(-t / 0.04) + 0.08 * np.sin(2 * np.pi * freq * 9.9 * t) * np.exp(-t / 0.015)
    x *= np.clip(t / 0.0015, 0, 1)
    return x / np.max(np.abs(x)) * vol


def brass(freq, sec=0.6, vol=1.0, attack=0.04, release=0.15, vib=0.0):
    t = t_axis(sec)
    e = np.clip(t / attack, 0, 1) * np.clip((sec - t) / release, 0, 1)
    ph = 2 * np.pi * freq * (t + vib * np.sin(2 * np.pi * 5.5 * t) / (2 * np.pi * 5.5) * np.clip(t - 0.15, 0, 1))
    x = np.zeros_like(t)
    for k in range(1, 14):
        x += np.sin(k * ph) * (e ** (0.6 + 0.35 * k)) / k ** 0.9  # high harmonics open up with loudness
    return x / (np.max(np.abs(x)) + 1e-9) * vol


def pad(freqs, sec, vol=1.0, attack=0.25):
    t = t_axis(sec)
    e = np.clip(t / attack, 0, 1) * np.clip((sec - t) / (sec * 0.5), 0, 1)
    x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.004, 0.004):
            ph = 2 * np.pi * f * (1 + det) * t
            x += np.sin(ph) + 0.3 * np.sin(2 * ph) + 0.1 * np.sin(3 * ph)
    x *= e
    return x / (np.max(np.abs(x)) + 1e-9) * vol


def dum(sec=0.5, f0=150, f1=70, vol=1.0):
    """Zirbaghali 'dum': deep membrane with a pitch drop."""
    t = t_axis(sec)
    f = f1 + (f0 - f1) * np.exp(-t / 0.05)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / 0.18)
    click = onepole_lp(rng.uniform(-1, 1, len(t)), 3000) * np.exp(-t / 0.006) * 0.5
    x = x + click
    return x / np.max(np.abs(x)) * vol


def tak(sec=0.18, vol=1.0, f=780):
    """Zirbaghali 'tak': bright rim slap."""
    t = t_axis(sec)
    n = rng.uniform(-1, 1, len(t))
    hp = n - onepole_lp(n, 1800)
    x = hp * np.exp(-t / 0.018) + 0.6 * np.sin(2 * np.pi * f * t) * np.exp(-t / 0.035)
    return x / np.max(np.abs(x)) * vol


def shimmer(sec, base=2093, count=10, vol=0.3, spread=None):
    x = buf(sec)
    spread = spread or sec * 0.6
    for i in range(count):
        f = base * 2 ** (rng.integers(0, 12) / 12 * rng.choice([1, 1, 2]) / 1.0)
        add(x, bell(f, 0.5, vol * rng.uniform(0.4, 1), decay=0.2), rng.uniform(0, spread))
    return x


def whoosh(sec, up=True, vol=0.5):
    t = t_axis(sec)
    n = rng.uniform(-1, 1, len(t))
    lo = onepole_lp(n, 600)
    hi = n - onepole_lp(n, 3000)
    mix = t / sec if up else 1 - t / sec
    x = lo * (1 - mix) + hi * mix * 0.6
    e = np.sin(np.pi * np.clip(t / sec, 0, 1)) ** 2
    return x * e / (np.max(np.abs(x * e)) + 1e-9) * vol


_IR = None


def reverb(x, wet=0.22, length=1.3):
    global _IR
    if _IR is None:
        t = t_axis(length)
        ir = rng.normal(0, 1, len(t)) * np.exp(-t / (length / 5.5))
        ir = onepole_lp(ir, 5000)
        ir[: int(0.012 * SR)] *= np.linspace(0, 1, int(0.012 * SR))
        _IR = ir / np.sqrt(np.sum(ir ** 2))
    tail = np.zeros(len(x) + len(_IR))
    n = 1 << int(np.ceil(np.log2(len(tail))))
    y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(_IR, n), n)[: len(x)]
    return x * (1 - wet) + y * wet * 1.6


def finish(x, peak_db=-1.0, fade=0.04):
    x = reverb(x) if True else x
    # trim silent tail
    thr = np.max(np.abs(x)) * 0.002
    nz = np.nonzero(np.abs(x) > thr)[0]
    x = x[: nz[-1] + 1] if len(nz) else x
    f = int(fade * SR)
    x[-f:] *= np.linspace(1, 0, f)
    x = np.tanh(x / np.max(np.abs(x)) * 1.2) / np.tanh(1.2)
    return x * 10 ** (peak_db / 20)


def _encode(name, x, kbps):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        path = f.name
    with wave.open(path, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    dst = os.path.join(OUT, f"{name}.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-codec:a", "libmp3lame", "-b:a", f"{kbps}k", "-map_metadata", "-1", "-write_xing", "0", dst], check=True)
    os.unlink(path)
    print(f"{name:12s} {len(x) / SR:4.2f}s {os.path.getsize(dst) / 1024:5.1f} kB")


def write(name, x, peak_db=-1.0, kbps=80, reverb_wet=None):
    _encode(name, finish(x, peak_db), kbps)


# ---------------- clean UI sounds (tap, select, tick, correct, wrong) ----------------
# Soft, modern interface sounds: pure sine/triangle tones with a soft attack, no plucked/brass timbre, no noise and
# no reverb, so they stay clean on a phone speaker. Each is loudness-normalised (RMS of its audible part) with a
# peak ceiling, so nothing clips; the app sets the final level per sound (GAIN in src/lib/sound.ts).


def soft_env(sec, attack, decay, release=0.01):
    """Raised-cosine attack, exponential decay and a short cosine release to exactly zero at the end."""
    t = t_axis(sec)
    a = np.where(t < attack, 0.5 - 0.5 * np.cos(np.pi * np.clip(t / attack, 0, 1)), 1.0)
    r = np.clip((sec - t) / release, 0, 1)
    return a * np.exp(-t / decay) * (0.5 - 0.5 * np.cos(np.pi * r))


def tone_sweep(f0, f1, sec, glide):
    """Sine whose pitch glides from f0 to f1 (time constant `glide`), phase-continuous."""
    t = t_axis(sec)
    f = f1 + (f0 - f1) * np.exp(-t / glide)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def tri(freq, sec, harmonics=(1, 3, 5)):
    """A soft triangle (only the first few odd harmonics, so it stays round)."""
    t = t_axis(sec)
    x = np.zeros_like(t)
    for k in harmonics:
        x += ((-1) ** ((k - 1) // 2)) * np.sin(2 * np.pi * freq * k * t) / k ** 2
    return x


def ui_wrong():
    # ~330 ms: a soft, low two-note "bonk" falling a minor third (Eb4 then C4), rounded off, never buzzy.
    # Kept above 250 Hz with a little 2nd harmonic so phone speakers still play it.
    def bonk(freq, sec):
        t = t_axis(sec)
        f = tone_sweep(freq * 1.06, freq, sec, 0.015)
        h = 0.3 * tone_sweep(freq * 2.12, freq * 2, sec, 0.015) * np.exp(-t / 0.04)
        return (f + h) * soft_env(sec, 0.006, 0.09, 0.04)
    x = buf(0.34)
    add(x, bonk(note(63), 0.14), 0)
    add(x, bonk(note(60), 0.2), 0.13)
    return x


UI_LEVEL = {"tap": -24, "select": -20, "tick": -27, "correct": -15, "wrong": -16}  # RMS dBFS of the audible part


def write_ui(name, x, kbps=128):
    """Clean path for UI sounds: remove DC, normalise loudness, cap the peak at -1 dBFS, no reverb or saturation."""
    x = x - np.mean(x)
    active = np.abs(x) > np.max(np.abs(x)) * 0.05
    rms = np.sqrt(np.mean(x[active] ** 2))
    x = x * (10 ** (UI_LEVEL[name] / 20) / rms)
    peak = np.max(np.abs(x))
    ceiling = 10 ** (-1 / 20)
    if peak > ceiling:
        x *= ceiling / peak
    _encode(name, x, kbps)


# ---------------- the Barfi motif ----------------
# Barfi's signature: three notes rising D5 - G5 - B5 (a fourth, then a major third: "ba-ar-FI"), short-short-long,
# in a warm mallet voice (marimba body with a kalimba-like tine overtone). A soft rubab pluck sits underneath, mixed
# low, and the last note is approached by a quick rubab grace note from a semitone below (A#5 -> B5), a small
# Afghan/Persian ornament. Every positive sound is built from it:
#   tap / select / tick  the same mallet as a soft pop (D6 / G5 / D7)
#   correct              the motif's first two notes, D5 -> G5
#   combo1..4            the motif plus its octave landing, a step higher and fuller each tier (D, E, G, A)
#   win, streak          the whole motif as a fanfare
MOTIF_ROOT = 74                    # D5
MOTIF = [(0, 0.0), (5, 0.1), (9, 0.2)]  # (semitones above the root, onset in seconds at normal tempo)
GRACE = 8                          # the rubab grace note: a semitone under the motif's last note


def mallet(freq, sec, vol=1.0, decay=0.3, bright=1.0):
    """Warm mallet: sine body, a marimba overtone (x3.99) and a faint kalimba tine partial (x5.95), soft attack."""
    t = t_axis(sec)
    x = np.sin(2 * np.pi * freq * t) * np.exp(-t / decay)
    x += 0.22 * bright * np.sin(2 * np.pi * freq * 3.99 * t) * np.exp(-t / 0.045)
    x += 0.07 * bright * np.sin(2 * np.pi * freq * 5.95 * t) * np.exp(-t / 0.02)
    return x * soft_env(sec, 0.002, 10.0, min(0.03, sec * 0.3)) * vol


def soft_rubab(freq, sec, vol):
    """The rubab layer: a darker pluck, low-passed so it is felt more than heard."""
    x = onepole_lp(onepole_lp(rubab(freq, sec, 0.2, 1.0), 2000), 2400)  # two gentle poles: warm, no pick noise
    return x * soft_env(sec, 0.004, 10.0, min(0.03, sec * 0.3)) * vol  # soft attack, so the pluck never clicks


def motif_voice(x, midi, at, sec=0.6, vol=1.0, rubab_vol=0.16, octave_below=0.0, harmony=None, decay=0.3):
    add(x, mallet(note(midi), sec, vol, decay), at)
    if rubab_vol:
        add(x, soft_rubab(note(midi), sec, rubab_vol * vol), at)
    if octave_below:
        add(x, mallet(note(midi - 12), sec, octave_below * vol, decay * 1.2, bright=0.5), at)
    if harmony is not None:
        add(x, mallet(note(harmony), sec, 0.35 * vol, decay, bright=0.6), at)


# A diatonic third above each motif note (in the motif's own key), for the fuller tiers.
THIRD_ABOVE = {0: 4, 5: 9, 9: 12, 12: 16}


def play_motif(x, root, at=0.0, tempo=1.0, vol=1.0, rubab_vol=0.16, octave_below=0.0, harmony=False, grace=True, last_sec=0.7):
    for i, (step, t) in enumerate(MOTIF):
        last = i == len(MOTIF) - 1
        if last and grace:
            add(x, soft_rubab(note(root + GRACE), 0.12, 0.22 * vol), at + t * tempo - 0.035)
        motif_voice(x, root + step, at + t * tempo, last_sec if last else 0.4, vol, rubab_vol, octave_below,
                    root + THIRD_ABOVE[step] if harmony else None, decay=0.38 if last else 0.22)
    return at + MOTIF[-1][1] * tempo


def soft_dum(sec=0.4, vol=0.5):
    """A round, low heartbeat under the big moments: a sine with a pitch drop, no click or noise."""
    return tone_sweep(130, 65, sec, 0.04) * soft_env(sec, 0.004, 0.14, 0.05) * vol


def m_tap():
    # ~30 ms: the motif's mallet as a muted pop on D6.
    return mallet(note(86), 0.03, 1.0, decay=0.008, bright=0.35)


def m_select():
    # ~90 ms: the same mallet, a rounder pop on G5 (the motif's middle note), with a whisper of rubab.
    x = mallet(note(79), 0.09, 1.0, decay=0.03, bright=0.6)
    return x + soft_rubab(note(79), 0.09, 0.08) * soft_env(0.09, 0.002, 10, 0.03)


def m_tick():
    return mallet(note(98), 0.025, 1.0, decay=0.005, bright=0.2)


def m_correct():
    # ~300 ms: the motif's first two notes, D5 -> G5, bright (an octave sparkle on the second note).
    x = buf(0.45)
    motif_voice(x, MOTIF_ROOT, 0.0, 0.2, 0.85, 0.08, decay=0.07)
    motif_voice(x, MOTIF_ROOT + 5, 0.09, 0.28, 1.0, 0.09, decay=0.1)
    add(x, mallet(note(MOTIF_ROOT + 17), 0.25, 0.22, decay=0.08, bright=0.4), 0.09)
    return x


COMBO_ROOT = {1: MOTIF_ROOT, 2: MOTIF_ROOT + 2, 3: MOTIF_ROOT + 5, 4: MOTIF_ROOT + 7}  # D, E, G, A


def m_combo(level):
    # The motif, then a landing on the octave; each tier a step higher and fuller.
    r = COMBO_ROOT[level]
    tempo = 0.95 - 0.05 * level
    x = buf(1.2 + 0.35 * level)
    end = play_motif(x, r, 0.0, tempo, 0.9, 0.16, octave_below=0.25 if level >= 2 else 0.0, harmony=level >= 3,
                     last_sec=0.35)
    land = end + 0.12 * tempo
    if level >= 4:  # the joyful extra: the last two notes again, an octave up, before landing
        motif_voice(x, r + 5 + 12, land, 0.25, 0.55, 0.0, decay=0.1)
        motif_voice(x, r + 9 + 12, land + 0.07, 0.25, 0.6, 0.0, decay=0.1)
        land += 0.15
    sustain = 0.6 + 0.2 * level
    motif_voice(x, r + 12, land, sustain, 1.0, 0.18, octave_below=0.35 if level >= 2 else 0.0, decay=0.45)
    chord = [r + 5, r + 9] + ([r + 5 - 12] if level >= 2 else []) + ([r + 16] if level >= 3 else [])
    for c in chord:  # the landing blooms into the motif's own chord
        add(x, mallet(note(c), sustain, 0.32, decay=0.4, bright=0.5), land + 0.01)
    if level >= 2:
        add(x, pad([note(r + 5 - 12), note(r + 9 - 12), note(r)], sustain + 0.2, 0.12 + 0.03 * level, attack=0.03), land)
    if level >= 3:
        add(x, soft_dum(0.45, 0.55), land)
        add(x, shimmer(0.6, base=note(r + 24), count=2 + 2 * level, vol=0.06, spread=0.3), land + 0.03)
    return x


def m_win():
    # Lesson complete: the whole motif, slower, doubled an octave below, landing on D6 over a G major chord.
    x = buf(2.4)
    end = play_motif(x, MOTIF_ROOT, 0.0, 1.45, 1.0, 0.2, octave_below=0.35, last_sec=0.45)
    land = end + 0.17
    motif_voice(x, MOTIF_ROOT + 12, land, 1.2, 1.0, 0.2, octave_below=0.35, decay=0.6)
    for c in (MOTIF_ROOT - 7, MOTIF_ROOT + 5, MOTIF_ROOT + 9):
        add(x, mallet(note(c), 1.2, 0.35, decay=0.55, bright=0.5), land + 0.02)
    add(x, pad([note(MOTIF_ROOT - 7), note(MOTIF_ROOT - 3), note(MOTIF_ROOT)], 1.4, 0.18, attack=0.05), land)
    add(x, soft_dum(0.5, 0.6), land)
    add(x, shimmer(0.9, base=note(98), count=8, vol=0.06, spread=0.5), land + 0.05)
    return x


def m_streak():
    # Streak milestone: the motif, answered by the motif a fourth higher (G - C - E), landing on G6. Warm, proud.
    x = buf(2.6)
    end = play_motif(x, MOTIF_ROOT, 0.0, 1.1, 0.9, 0.18, octave_below=0.3, last_sec=0.3)
    end = play_motif(x, MOTIF_ROOT + 5, end + 0.14, 1.0, 1.0, 0.18, octave_below=0.3, harmony=True, last_sec=0.3)
    land = end + 0.14
    motif_voice(x, MOTIF_ROOT + 17, land, 1.3, 1.0, 0.2, octave_below=0.35, decay=0.6)
    for c in (MOTIF_ROOT - 2, MOTIF_ROOT + 9, MOTIF_ROOT + 14):
        add(x, mallet(note(c), 1.3, 0.33, decay=0.55, bright=0.5), land + 0.02)
    add(x, pad([note(MOTIF_ROOT - 7), note(MOTIF_ROOT - 3), note(MOTIF_ROOT + 2)], 1.5, 0.18, attack=0.05), land)
    add(x, soft_dum(0.5, 0.6), land)
    add(x, shimmer(1.0, base=note(98), count=10, vol=0.06, spread=0.6), land + 0.05)
    return x


MOTIF_LEVEL = {"tap": -24, "select": -20, "tick": -27, "correct": -15,
               "combo1": -15, "combo2": -14, "combo3": -13.5, "combo4": -13, "win": -14, "streak": -14}
MOTIF_REVERB = {"correct": 0.08, "combo1": 0.14, "combo2": 0.16, "combo3": 0.18, "combo4": 0.2, "win": 0.2, "streak": 0.2}


def write_motif(name, x, kbps=128):
    """Clean path for the motif sounds: a light room (big moments only), DC removed, loudness-normalised,
    -1 dBFS peak ceiling, silent tail trimmed with a short fade. No saturation."""
    wet = MOTIF_REVERB.get(name, 0.0)
    if wet:
        x = reverb(x, wet)
    x = x - np.mean(x)
    peak = np.max(np.abs(x))
    nz = np.nonzero(np.abs(x) > peak * 0.002)[0]
    x = x[: nz[-1] + 1].copy()
    f = min(int(0.03 * SR), len(x) // 3)
    x[-f:] *= np.linspace(1, 0, f)
    x = x - np.mean(x)
    active = np.abs(x) > np.max(np.abs(x)) * 0.05
    x = x * (10 ** (MOTIF_LEVEL[name] / 20) / np.sqrt(np.mean(x[active] ** 2)))
    ceiling = 10 ** (-1 / 20)
    if np.max(np.abs(x)) > ceiling:
        x *= ceiling / np.max(np.abs(x))
    _encode(name, x, kbps)


# ---------------- the sounds ----------------
C4 = 60


def s_match():
    x = buf(0.6)
    add(x, bell(note(88), 0.5, 0.6, decay=0.25), 0)
    add(x, marimba(note(81), 0.3, 0.5), 0)
    return x


def s_energy():
    # An electric "charge-up": a buzzy rising sweep (two detuned saws through a low-pass), a crackle,
    # then a bright two-bell "ding" and a sparkle as the bolt lands.
    x = buf(1.0)
    sec = 0.24
    t = t_axis(sec)
    f = 180 + 1400 * (t / sec) ** 1.8
    ph = np.cumsum(f) / SR
    saw = ((ph % 1.0) * 2 - 1) + ((ph * 1.01 % 1.0) * 2 - 1)
    sweep = onepole_lp(saw, 2600) * np.sin(np.pi * np.clip(t / sec, 0, 1)) ** 0.7
    add(x, sweep * 0.22, 0)
    crackle = rng.uniform(-1, 1, len(t)) * (rng.uniform(0, 1, len(t)) > 0.985)
    add(x, onepole_lp(crackle, 6000) * 0.5 * (t / sec), 0)
    add(x, bell(note(88), 0.8, 0.6, decay=0.35), 0.2)
    add(x, bell(note(95), 0.7, 0.45, decay=0.3), 0.27)
    add(x, shimmer(0.5, base=2637, count=6, vol=0.18), 0.24)
    return x


def s_levelup():
    x = buf(2.4)
    add(x, whoosh(0.6, True, 0.35), 0)
    seq = [60, 64, 67, 72, 76, 79, 84]
    for i, n in enumerate(seq):
        add(x, rubab(note(n), 0.6, 0.8, 0.5), 0.3 + i * 0.06)
        add(x, bell(note(n + 12), 0.5, 0.2, decay=0.25), 0.3 + i * 0.06)
    hit = 0.3 + len(seq) * 0.06
    for s in (0, 4, 7, 12, 16, 19):
        add(x, brass(note(60 + s), 1.3, 0.4, attack=0.04, release=0.7, vib=0.005), hit)
    add(x, dum(0.8, 150, 55, 1.0), hit)
    add(x, shimmer(1.3, base=note(96), count=14, vol=0.15), hit)
    return x


def s_lose():
    # A gentle "aww": three falling brass notes, the last one sagging, over a soft dum.
    x = buf(1.8)
    for i, (n, d) in enumerate(((67, 0.3), (66, 0.3), (65, 0.9))):
        b = brass(note(n), d, 0.6, attack=0.03, release=0.25 if i == 2 else 0.06, vib=0.012 if i == 2 else 0)
        add(x, onepole_lp(b, 1800), i * 0.32)
    add(x, dum(0.6, 110, 55, 0.5), 0.64)
    return x


def s_goal():
    x = buf(1.2)
    for i, n in enumerate((79, 83, 86, 91)):
        add(x, bell(note(n), 0.8, 0.5, decay=0.35), i * 0.075)
        add(x, marimba(note(n - 12), 0.3, 0.3), i * 0.075)
    return x


def s_achievement():
    x = buf(1.6)
    for i, n in enumerate((76, 81, 88)):
        add(x, rubab(note(n), 0.8, 0.8, 0.5), i * 0.09)
        add(x, bell(note(n), 0.8, 0.4, decay=0.4), i * 0.09)
    for s in (0, 4, 7):
        add(x, brass(note(69 + s), 0.9, 0.3, attack=0.03, release=0.5), 0.28)
    add(x, shimmer(0.9, base=note(96), count=8, vol=0.14), 0.3)
    return x


def s_claim():
    # Coins and gems: quick bright bells.
    x = buf(0.8)
    for i, n in enumerate((88, 93, 96, 100)):
        add(x, bell(note(n), 0.5, 0.5, decay=0.18), i * 0.05)
    add(x, marimba(note(76), 0.3, 0.4), 0)
    return x


def s_break():
    # The combo broke (5 or more): a soft glassy fall.
    x = buf(0.6)
    for i, n in enumerate((84, 79, 74)):
        add(x, bell(note(n), 0.4, 0.4, decay=0.15), i * 0.06)
    return x


UI = {"wrong": ui_wrong}

MOTIF_SOUNDS = {"tap": m_tap, "select": m_select, "tick": m_tick, "correct": m_correct,
                **{f"combo{lvl}": (lambda lvl=lvl: m_combo(lvl)) for lvl in (1, 2, 3, 4)},
                "win": m_win, "streak": m_streak}

GAME = [
    ("match", s_match, -4, 80),
    ("energy", s_energy, -3, 80),
    ("levelup", s_levelup, -1, 72),
    ("lose", s_lose, -3, 72),
    ("goal", s_goal, -3, 80),
    ("achievement", s_achievement, -2, 80),
    ("claim", s_claim, -3, 80),
    ("break", s_break, -5, 80),
]

if __name__ == "__main__":
    # python3 scripts/sfx/gen.py            -> every sound
    # python3 scripts/sfx/gen.py tap wrong  -> only those
    import sys
    only = set(sys.argv[1:])
    for name, fn in MOTIF_SOUNDS.items():
        if not only or name in only:
            write_motif(name, fn())
    for name, fn in UI.items():
        if not only or name in only:
            write_ui(name, fn())
    for name, fn, peak, kbps in GAME:
        if not only or name in only:
            write(name, fn(), peak, kbps)
