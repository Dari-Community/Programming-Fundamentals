#!/usr/bin/env python3
"""Barfi game sounds, synthesized from scratch (no samples), so they are ours under the repo's MIT licence.

Every sound is built from the Barfi motif (D5-G5-B5 in G major pentatonic) in one warm "Barfi chime" voice, with a
soft rubab (Karplus-Strong) layer and grace note on the big moments. See the sound set v3 notes further down and
docs/CREDITS.md. Run:  python3 scripts/sfx/gen.py  (needs numpy and ffmpeg).
Writes public/sfx/*.mp3 (stereo, 48 kHz). Pass sound names to rebuild only those.
After changing the sounds, bump SFX_VERSION in src/lib/sound.ts.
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


# ======================================================================================================
# Barfi sound set v3 (December 2026): fuller, warmer, catchier, and clean on the iPhone speaker.
#
# One key, one motif, one voice:
#   key    G major pentatonic (G A B D E). Nothing outside it except the rubab grace note, a small ornament.
#   motif  D5 -> G5 -> B5 rising (a fourth, then a major third: "ba-ar-FI"), short-short-long.
#   voice  the "Barfi chime": a sine fundamental with a short FM mallet strike (harmonic 2:1, so it is warm, not
#          clangy), a quieter octave and twelfth that fade fast, and a soft low body an octave or two below
#          (200-400 Hz) that still carries on a phone speaker. 6 ms raised-cosine attack, 150-400 ms decay, a
#          cosine release to exactly zero (no clicks). Every sound is low-passed (~3.6 kHz, 4th order), gets a
#          gentle stereo width from two short early reflections, is loudness-normalised and peak-limited to -1 dBFS
#          with no saturation. Rendered at 48 kHz (the iPhone hardware rate) and encoded as stereo MP3.
# Derived sounds:
#   tap      one soft note (D5 over a D4 body)           select  the motif's middle note (G5 over G4)
#   tick     a tiny, quiet B5                            correct the motif's first two notes, D5 -> G5
#   wrong    a gentle falling minor third, G4 -> E4 (the relative minor), darker and softer, never a buzzer
#   match    a B5 + D6 dyad                              break   the motif falling back down, B5 G5 D5, soft
#   combo1-4 the motif landing on its octave, a step higher and fuller each tier (D, E, G, A)
#   win      the full motif, slower, landing on D6 over a G chord, with a rubab grace note and a sparkle
#   streak   the motif, answered a fourth higher, landing on G6     goal  the motif as a quick arpeggio to D6
#   levelup  a pentatonic run G4..G5 into the motif and a chord      lose  B4 A4 G4 E4, slow and gentle
#   energy   a quick pentatonic run up into a bright chime            claim a little B5 D6 G6 sparkle
#   achievement  the motif in thirds with a sparkle
# ======================================================================================================

SR = 48000  # the iPhone's hardware rate: no resampling on device


def soft_env(sec, attack, decay, release=0.02):
    """Raised-cosine attack, exponential decay and a short cosine release to exactly zero at the end."""
    t = t_axis(sec)
    a = np.where(t < attack, 0.5 - 0.5 * np.cos(np.pi * np.clip(t / attack, 0, 1)), 1.0)
    r = np.clip((sec - t) / max(release, 1e-4), 0, 1)
    return a * np.exp(-t / decay) * (0.5 - 0.5 * np.cos(np.pi * r))


def body_freq(freq, lo=200.0, hi=400.0):
    """The low body layer: the same pitch class, an octave or two down, inside 200-400 Hz."""
    f = freq
    while f > hi:
        f /= 2
    return f if f >= lo else f * 2


def chime(freq, sec=0.35, vol=1.0, decay=0.22, bright=1.0, body=0.35, attack=0.006):
    """The Barfi chime (see the header). Mono; stereo width is added once per sound in master()."""
    t = t_axis(sec)
    strike = bright * 1.1 * np.exp(-t / 0.025)                       # FM index: a short mallet strike
    fund = np.sin(2 * np.pi * freq * t + strike * np.sin(2 * np.pi * 2 * freq * t))
    x = fund * np.exp(-t / decay)
    x += 0.22 * np.sin(2 * np.pi * 2 * freq * t) * np.exp(-t / (decay * 0.45))   # octave
    x += 0.07 * bright * np.sin(2 * np.pi * 3 * freq * t) * np.exp(-t / (decay * 0.25))  # twelfth (a fifth up)
    if body:
        bf = body_freq(freq)
        x += body * np.sin(2 * np.pi * bf * t) * np.exp(-t / (decay * 1.4))
    return x * soft_env(sec, attack, 10.0, min(0.04, sec * 0.3)) * vol


def soft_rubab(freq, sec, vol):
    """The rubab layer: a darker Karplus-Strong pluck, low-passed so it is felt more than heard."""
    x = onepole_lp(onepole_lp(rubab(freq, sec, 0.2, 1.0), 2000), 2400)
    return x * soft_env(sec, 0.004, 10.0, min(0.03, sec * 0.3)) * vol


def sparkle(sec, notes=(91, 95, 98), count=6, vol=0.06, spread=0.4):
    """Tiny high chimes from the key (G6 B6 D7), no body, very quiet: the "sparkle" on big moments."""
    x = buf(sec)
    for _ in range(count):
        n = notes[rng.integers(0, len(notes))]
        add(x, chime(note(n), 0.35, vol * rng.uniform(0.5, 1.0), decay=0.09, bright=0.4, body=0), rng.uniform(0, spread))
    return x


def soft_dum(sec=0.45, vol=0.4):
    """A round low heartbeat under the big moments (G3 -> G2 glide), no click or noise. Felt on headphones."""
    t = t_axis(sec)
    f = 98 + (196 - 98) * np.exp(-t / 0.04)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * soft_env(sec, 0.005, 0.13, 0.05) * vol


# ---- mastering ----

def lowpass(x, fc, order=4):
    """Zero-phase Butterworth-shaped low-pass in the frequency domain (smooth, no ringing at these settings)."""
    n = 1 << int(np.ceil(np.log2(len(x) + SR // 10)))
    X = np.fft.rfft(x, n)
    f = np.fft.rfftfreq(n, 1 / SR)
    X *= 1 / np.sqrt(1 + (f / fc) ** (2 * order))
    return np.fft.irfft(X, n)[: len(x)]


def delay(x, sec):
    d = int(sec * SR)
    return np.concatenate([np.zeros(d), x])[: len(x)]


def widen(x, amount=0.14):
    """Gentle stereo: a short early reflection on each side (11 ms left, 17 ms right). Mono-safe at this level."""
    left = x + amount * lowpass(delay(x, 0.011), 2500)
    right = x + amount * lowpass(delay(x, 0.017), 2500)
    return np.stack([left, right], axis=1)


def room(x, wet):
    """A light room (the old reverb IR), only on the big moments."""
    return reverb(x, wet) if wet else x


def master(x, level_db, lp=3600, wet=0.0, width=0.14):
    """DC out, room, low-pass, stereo width, trim the silent tail, loudness-normalise, -1 dBFS peak ceiling."""
    x = x - np.mean(x)
    x = room(x, wet)
    x = lowpass(x, lp)
    peak = np.max(np.abs(x))
    nz = np.nonzero(np.abs(x) > peak * 0.003)[0]
    x = x[: nz[-1] + 1].copy()
    f = min(int(0.03 * SR), len(x) // 3)
    x[-f:] *= 0.5 + 0.5 * np.cos(np.linspace(0, np.pi, f))  # cosine fade to zero
    st = widen(x, width)
    st -= st.mean(axis=0)
    mono = st.mean(axis=1)
    active = np.abs(mono) > np.max(np.abs(mono)) * 0.05
    st *= 10 ** (level_db / 20) / np.sqrt(np.mean(mono[active] ** 2))
    ceiling = 10 ** (-1 / 20)
    if np.max(np.abs(st)) > ceiling:
        st *= ceiling / np.max(np.abs(st))
    return st


def encode(name, st, kbps=128):
    os.makedirs(OUT, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
        path = f.name
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(st, -1, 1) * 32767).astype("<i2").tobytes())
    dst = os.path.join(OUT, f"{name}.mp3")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-ac", "2", "-ar", str(SR), "-codec:a", "libmp3lame",
                    "-b:a", f"{kbps}k", "-joint_stereo", "1", "-map_metadata", "-1", "-write_xing", "0", dst], check=True)
    os.unlink(path)
    print(f"{name:12s} {len(st) / SR:4.2f}s {os.path.getsize(dst) / 1024:5.1f} kB")


# ---- the motif ----
D4, E4, G4, A4, B4, D5, E5, G5, A5, B5, D6, E6, G6 = 62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91
MOTIF_ROOT = D5
MOTIF = [(0, 0.0), (5, 0.1), (9, 0.2)]  # (semitones above the root, onset in seconds at normal tempo)
GRACE = 8                                # the rubab grace note: a semitone under the motif's last note
THIRD_ABOVE = {0: 4, 5: 9, 9: 12, 12: 16}  # a diatonic third above each motif note


def play_motif(x, root, at=0.0, tempo=1.0, vol=1.0, rubab_vol=0.12, harmony=False, grace=True, last_sec=0.6, decay=0.2):
    for i, (step, t) in enumerate(MOTIF):
        last = i == len(MOTIF) - 1
        when = at + t * tempo
        if last and grace:
            add(x, soft_rubab(note(root + GRACE), 0.12, 0.18 * vol), when - 0.035)
        sec = last_sec if last else 0.35
        add(x, chime(note(root + step), sec, vol * (1.0 if last else 0.85), decay * (1.7 if last else 1.0)), when)
        if rubab_vol:
            add(x, soft_rubab(note(root + step), sec, rubab_vol * vol), when)
        if harmony:
            add(x, chime(note(root + THIRD_ABOVE[step]), sec, 0.32 * vol, decay, bright=0.5, body=0), when)
    return at + MOTIF[-1][1] * tempo


# ---- the sounds ----
def s_tap():
    return chime(note(D5), 0.16, 1.0, decay=0.05, bright=0.6, body=0.45)


def s_select():
    return chime(note(G5), 0.2, 1.0, decay=0.07, bright=0.7, body=0.4)


def s_tick():
    return chime(note(B5), 0.07, 1.0, decay=0.02, bright=0.3, body=0)


def s_correct():
    x = buf(0.6)
    add(x, chime(note(D5), 0.22, 0.85, decay=0.07), 0)
    add(x, chime(note(G5), 0.45, 1.0, decay=0.15), 0.09)
    add(x, chime(note(G6), 0.3, 0.12, decay=0.08, bright=0.3, body=0), 0.1)  # a little octave sparkle
    return x


def s_wrong():
    x = buf(0.6)
    add(x, chime(note(G4), 0.22, 0.9, decay=0.08, bright=0.35, body=0.3), 0)
    add(x, chime(note(E4), 0.4, 1.0, decay=0.13, bright=0.3, body=0.3), 0.12)
    return x


def s_match():
    x = buf(0.5)
    add(x, chime(note(B5), 0.3, 0.8, decay=0.09, body=0.25), 0)
    add(x, chime(note(D6), 0.35, 0.7, decay=0.1, body=0), 0.035)
    return x


def s_break():
    x = buf(0.7)
    for i, n in enumerate((B5, G5, D5)):
        add(x, chime(note(n), 0.3, 0.7 + 0.1 * i, decay=0.09, bright=0.4, body=0.25), i * 0.07)
    return x


COMBO_ROOT = {1: D5, 2: E5, 3: G5, 4: A5}


def s_combo(level):
    r = COMBO_ROOT[level]
    tempo = 0.95 - 0.05 * level
    x = buf(1.3 + 0.3 * level)
    end = play_motif(x, r, 0.0, tempo, 0.9, 0.12, harmony=level >= 3, last_sec=0.35)
    land = end + 0.12 * tempo
    if level >= 4:  # the joyful extra: the last two notes again, an octave up
        add(x, chime(note(r + 17), 0.25, 0.45, decay=0.08, body=0), land)
        add(x, chime(note(r + 21), 0.25, 0.5, decay=0.08, body=0), land + 0.07)
        land += 0.15
    sustain = 0.6 + 0.2 * level
    add(x, chime(note(r + 12), sustain, 1.0, decay=0.35, body=0.4), land)
    add(x, soft_rubab(note(r + 12), sustain, 0.12), land)
    for c in [r + 5, r + 9] + ([r + 16] if level >= 3 else []):
        add(x, chime(note(c), sustain, 0.28, decay=0.3, bright=0.4, body=0), land + 0.01)
    if level >= 2:
        add(x, soft_dum(0.45, 0.3 + 0.05 * level), land)
    if level >= 3:
        add(x, sparkle(0.6, count=2 + 2 * level, vol=0.05, spread=0.3), land + 0.03)
    return x


def s_win():
    x = buf(2.4)
    end = play_motif(x, D5, 0.0, 1.45, 1.0, 0.14, last_sec=0.45)
    land = end + 0.17
    add(x, chime(note(D6), 1.2, 1.0, decay=0.5, body=0.45), land)
    add(x, soft_rubab(note(D6), 1.0, 0.14), land)
    for c in (G4, B5, D5):
        add(x, chime(note(c), 1.2, 0.3, decay=0.45, bright=0.4, body=0), land + 0.02)
    add(x, soft_dum(0.5, 0.45), land)
    add(x, sparkle(0.9, count=8, vol=0.05, spread=0.5), land + 0.05)
    return x


def s_streak():
    x = buf(2.6)
    end = play_motif(x, D5, 0.0, 1.1, 0.9, 0.12, last_sec=0.3)
    end = play_motif(x, G5, end + 0.14, 1.0, 1.0, 0.12, harmony=True, last_sec=0.3)
    land = end + 0.14
    add(x, chime(note(G6), 1.2, 0.9, decay=0.45, body=0.45), land)
    for c in (G5, B5, D6):
        add(x, chime(note(c), 1.2, 0.3, decay=0.45, bright=0.4, body=0), land + 0.02)
    add(x, soft_dum(0.5, 0.45), land)
    add(x, sparkle(1.0, count=10, vol=0.05, spread=0.6), land + 0.05)
    return x


def s_goal():
    x = buf(1.1)
    for i, n in enumerate((D5, G5, B5, D6)):
        last = i == 3
        add(x, chime(note(n), 0.7 if last else 0.3, 1.0 if last else 0.8, decay=0.3 if last else 0.09), i * 0.075)
    add(x, sparkle(0.6, count=4, vol=0.05, spread=0.3), 0.25)
    return x


def s_levelup():
    x = buf(2.4)
    for i, n in enumerate((G4, A4, B4, D5, E5)):
        add(x, chime(note(n), 0.3, 0.55 + 0.05 * i, decay=0.08, body=0.2), i * 0.055)
    end = play_motif(x, G5 - 5, 0.3, 1.0, 1.0, 0.12, harmony=True, last_sec=0.3)  # motif on D5 again, now in thirds
    land = end + 0.13
    add(x, chime(note(G5 + 12), 1.3, 0.9, decay=0.5, body=0.45), land)
    for c in (G4, B5, D6):
        add(x, chime(note(c), 1.3, 0.3, decay=0.5, bright=0.4, body=0), land + 0.02)
    add(x, soft_dum(0.55, 0.5), land)
    add(x, sparkle(1.1, count=12, vol=0.05, spread=0.7), land + 0.05)
    return x


def s_lose():
    x = buf(1.8)
    for i, n in enumerate((B4, A4, G4, E4)):
        last = i == 3
        add(x, chime(note(n), 0.9 if last else 0.32, 0.8, decay=0.35 if last else 0.12, bright=0.3, body=0.35), i * 0.24)
    return x


def s_energy():
    x = buf(1.0)
    for i, n in enumerate((G4, A4, B4, D5, E5)):
        add(x, chime(note(n), 0.18, 0.45 + 0.07 * i, decay=0.05, bright=0.5, body=0.15), i * 0.035)
    add(x, chime(note(G5), 0.6, 1.0, decay=0.22, body=0.35), 0.18)
    add(x, chime(note(D6), 0.5, 0.45, decay=0.18, body=0), 0.215)
    add(x, sparkle(0.5, count=5, vol=0.05, spread=0.3), 0.2)
    return x


def s_claim():
    x = buf(0.8)
    for i, n in enumerate((B5, D6, G6)):
        add(x, chime(note(n), 0.35, 0.7, decay=0.1, body=0.2 if i == 0 else 0), i * 0.05)
    add(x, sparkle(0.4, count=3, vol=0.05, spread=0.2), 0.12)
    return x


def s_achievement():
    x = buf(1.6)
    end = play_motif(x, D5, 0.0, 0.9, 1.0, 0.12, harmony=True, last_sec=0.9, decay=0.25)
    add(x, sparkle(0.9, count=8, vol=0.05, spread=0.5), end + 0.05)
    return x


# name: (render, loudness in RMS dBFS of the audible part, room wet, low-pass Hz)
SOUNDS = {
    "tap":     (s_tap, -20, 0.0, 3400),
    "select":  (s_select, -19, 0.0, 3600),
    "tick":    (s_tick, -25, 0.0, 3000),
    "correct": (s_correct, -15, 0.06, 3800),
    "wrong":   (s_wrong, -17, 0.0, 2400),
    "match":   (s_match, -16, 0.05, 3800),
    "break":   (s_break, -18, 0.05, 3000),
    **{f"combo{lvl}": ((lambda lvl=lvl: s_combo(lvl)), -15 + 0.5 * (lvl - 1), 0.14 + 0.02 * lvl, 3800) for lvl in (1, 2, 3, 4)},
    "win":     (s_win, -14, 0.2, 3800),
    "streak":  (s_streak, -14, 0.2, 3800),
    "goal":    (s_goal, -15, 0.12, 3800),
    "levelup": (s_levelup, -14, 0.2, 3800),
    "lose":    (s_lose, -17, 0.12, 2600),
    "energy":  (s_energy, -15, 0.1, 3800),
    "claim":   (s_claim, -16, 0.08, 3800),
    "achievement": (s_achievement, -14.5, 0.16, 3800),
}

if __name__ == "__main__":
    # python3 scripts/sfx/gen.py            -> every sound
    # python3 scripts/sfx/gen.py tap wrong  -> only those
    import sys
    only = set(sys.argv[1:])
    for name, (fn, level, wet, lp) in SOUNDS.items():
        if not only or name in only:
            encode(name, master(fn(), level, lp, wet))
