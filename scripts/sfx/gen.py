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


def ui_chime(freq, sec):
    t = t_axis(sec)
    body = 0.75 * np.sin(2 * np.pi * freq * t) + 0.25 * tri(freq, sec)
    air = 0.12 * np.sin(2 * np.pi * freq * 2 * t) * np.exp(-t / 0.05)  # a touch of sparkle on the onset
    return (body + air) * soft_env(sec, 0.005, 0.11, 0.03)


def ui_tap():
    # ~30 ms: a very soft, muted click (a tiny sine pop that falls in pitch, plus a little low body).
    sec = 0.03
    x = 0.8 * tone_sweep(1500, 900, sec, 0.006) * soft_env(sec, 0.0015, 0.007, 0.006)
    x += 0.35 * tone_sweep(420, 300, sec, 0.01) * soft_env(sec, 0.002, 0.01, 0.008)
    return x


def ui_select():
    # ~90 ms: a gentle wooden pop (fast pitch drop, a quiet inharmonic overtone like a wood block).
    sec = 0.09
    x = tone_sweep(980, 620, sec, 0.012) * soft_env(sec, 0.002, 0.03, 0.02)
    x += 0.18 * tone_sweep(980 * 2.7, 620 * 2.7, sec, 0.012) * soft_env(sec, 0.0015, 0.008, 0.02)
    return x


def ui_tick():
    # ~25 ms: the faintest high pop, for counting numbers.
    sec = 0.025
    return tone_sweep(2200, 1800, sec, 0.005) * soft_env(sec, 0.001, 0.005, 0.008)


def ui_correct():
    # ~250 ms: a bright, rising two-note chime (A5 then E6, a fifth up).
    x = buf(0.26)
    add(x, ui_chime(note(81), 0.16), 0)
    add(x, ui_chime(note(88), 0.18) * 1.05, 0.08)
    x[-int(0.02 * SR):] *= np.linspace(1, 0, int(0.02 * SR))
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


# ---------------- the sounds ----------------
C4 = 60


def s_match():
    x = buf(0.6)
    add(x, bell(note(88), 0.5, 0.6, decay=0.25), 0)
    add(x, marimba(note(81), 0.3, 0.5), 0)
    return x


def s_combo(level):
    # Escalating milestone: a rubab run up a major pentatonic, then a chord hit; bigger and longer each level.
    scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24]
    root = 67 + 2 * (level - 1)
    run = scale[: 4 + level * 2 if level < 4 else len(scale)]
    step = 0.055 if level < 3 else 0.045
    dur = 1.2 + 0.25 * level
    x = buf(dur + 0.4)
    if level >= 2:
        add(x, whoosh(0.35 + 0.05 * level, True, 0.25 + 0.05 * level), 0)
    t0 = 0.05 if level >= 2 else 0
    for i, s in enumerate(run):
        add(x, rubab(note(root + s), 0.6, 0.7, 0.45), t0 + i * step)
    hit = t0 + len(run) * step
    chord = [0, 4, 7, 12] + ([16] if level >= 2 else []) + ([19, 24] if level >= 3 else [])
    for s in chord:
        add(x, brass(note(root - 12 + s), 0.55 + 0.1 * level, 0.35, attack=0.02, release=0.3, vib=0.003), hit)
        add(x, bell(note(root + 12 + s), 0.9, 0.18, decay=0.4), hit)
    add(x, dum(0.5, 160, 70, 0.8), hit)
    if level >= 2:
        add(x, tak(0.2, 0.5), hit - 0.11); add(x, tak(0.2, 0.4), hit - 0.055)
    if level >= 3:
        add(x, dum(0.5, 150, 65, 0.6), hit + 0.22); add(x, tak(0.2, 0.5), hit + 0.33)
    add(x, shimmer(0.9, base=note(96), count=4 + 3 * level, vol=0.13, spread=0.5), hit)
    if level >= 4:
        add(x, pad([note(root - 12 + s) for s in (0, 7, 16)], 1.0, 0.3, attack=0.05), hit)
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


def fanfare(notes, chord_root, final_len=1.0, drums=True):
    x = buf(sum(d for _, d in notes) + final_len + 0.6)
    at = 0.0
    for n, d in notes:
        add(x, brass(note(n), d * 0.95, 0.55, attack=0.02, release=0.05), at)
        add(x, brass(note(n - 12), d * 0.95, 0.3, attack=0.02, release=0.05), at)
        add(x, rubab(note(n), 0.5, 0.8, 0.3), at)
        if drums:
            add(x, tak(0.15, 0.35), at)
        at += d
    for s in (0, 4, 7, 12, 16):
        add(x, brass(note(chord_root + s), final_len, 0.4, attack=0.03, release=0.5, vib=0.004), at)
    add(x, pad([note(chord_root - 12), note(chord_root - 5)], final_len + 0.2, 0.3, attack=0.05), at)
    if drums:
        add(x, dum(0.7, 160, 60, 1.0), at)
    add(x, shimmer(final_len, base=note(96), count=10, vol=0.15, spread=final_len * 0.6), at)
    return x


def s_win():
    # Lesson complete: a short festive fanfare (attan-style dum-tak under brass and rubab).
    return fanfare([(67, 0.11), (72, 0.11), (76, 0.11), (79, 0.22), (76, 0.11)], 72, 1.1)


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


def s_streak():
    # Streak milestone: a whoosh of fire into a bold chord.
    x = buf(2.0)
    add(x, whoosh(0.5, True, 0.5), 0)
    for i, n in enumerate((69, 73, 76, 81)):
        add(x, brass(note(n), 0.18, 0.45, attack=0.02, release=0.05), 0.35 + i * 0.09)
    for s in (0, 4, 7, 12):
        add(x, brass(note(69 + s), 1.0, 0.4, attack=0.03, release=0.5, vib=0.005), 0.71)
    add(x, dum(0.7, 160, 60, 1.0), 0.71)
    add(x, shimmer(1.0, base=note(96), count=10, vol=0.15), 0.71)
    return x


def s_break():
    # The combo broke (5 or more): a soft glassy fall.
    x = buf(0.6)
    for i, n in enumerate((84, 79, 74)):
        add(x, bell(note(n), 0.4, 0.4, decay=0.15), i * 0.06)
    return x


UI = {"tap": ui_tap, "select": ui_select, "tick": ui_tick, "correct": ui_correct, "wrong": ui_wrong}

GAME = [
    ("match", s_match, -4, 80),
    *[(f"combo{lvl}", (lambda lvl=lvl: s_combo(lvl)), -1, 72) for lvl in (1, 2, 3, 4)],
    ("energy", s_energy, -3, 80),
    ("win", s_win, -1, 72),
    ("levelup", s_levelup, -1, 72),
    ("lose", s_lose, -3, 72),
    ("goal", s_goal, -3, 80),
    ("achievement", s_achievement, -2, 80),
    ("claim", s_claim, -3, 80),
    ("streak", s_streak, -1, 72),
    ("break", s_break, -5, 80),
]

if __name__ == "__main__":
    # python3 scripts/sfx/gen.py            -> every sound
    # python3 scripts/sfx/gen.py tap wrong  -> only those
    import sys
    only = set(sys.argv[1:])
    for name, fn in UI.items():
        if not only or name in only:
            write_ui(name, fn())
    for name, fn, peak, kbps in GAME:
        if not only or name in only:
            write(name, fn(), peak, kbps)
