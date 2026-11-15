# Generates All In's original Blackjack sound effects (card 193) as small
# 16-bit mono WAV files.
# Usage (from all-in/): python3 scripts/make-blackjack-audio.py src/assets/audio
# Needs Python 3 with numpy (no ffmpeg: WAV is written with the wave module).
# Every sound is synthesized here from noise and tones, so there is nothing
# to license; CREDITS.md lists them as CC0 team work.
import numpy as np, sys, os, wave

SR = 22050  # plenty for short effects (nothing above 9 kHz), half the file size
OUT = sys.argv[1]
rng = np.random.default_rng(193)


def t(sec):
    return np.arange(int(SR * sec)) / SR


def env(n, attack=0.004, decay=6.0):
    """Fast attack, exponential decay over n samples."""
    x = np.arange(n) / SR
    a = np.clip(x / attack, 0, 1)
    return a * np.exp(-decay * x)


def bandnoise(sec, lo, hi):
    """White noise band-passed to lo..hi Hz (FFT mask)."""
    n = int(SR * sec)
    spec = np.fft.rfft(rng.standard_normal(n))
    f = np.fft.rfftfreq(n, 1 / SR)
    spec[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(spec, n)


def tone(freq, sec, kind='sine', decay=5.0):
    x = t(sec)
    if kind == 'bell':   # two partials, bell-ish
        sig = np.sin(2 * np.pi * freq * x) + 0.35 * np.sin(2 * np.pi * freq * 2.76 * x)
    elif kind == 'tri':
        sig = 2 / np.pi * np.arcsin(np.sin(2 * np.pi * freq * x))
    else:
        sig = np.sin(2 * np.pi * freq * x)
    return sig * env(len(x), decay=decay)


def mix(length, parts):
    """parts: list of (start_seconds, signal)."""
    buf = np.zeros(int(SR * length))
    for start, sig in parts:
        s = int(SR * start)
        e = min(len(buf), s + len(sig))
        buf[s:e] += sig[: e - s]
    return buf


def save(name, sig, peak=0.8):
    sig = sig / (np.max(np.abs(sig)) or 1) * peak
    # 8ms fade out so nothing clicks at the end
    fade = min(len(sig), int(SR * 0.008))
    sig[-fade:] *= np.linspace(1, 0, fade)
    data = (sig * 32767).astype('<i2')
    with wave.open(os.path.join(OUT, name), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())
    print(name, f'{len(sig) / SR:.2f}s')


def chip_clack(sec=0.09, pitch=1.0):
    n = bandnoise(sec, 2200 * pitch, 6000 * pitch) * env(int(SR * sec), 0.001, 55)
    return n + 0.4 * tone(3100 * pitch, sec, decay=60)


# card dealt from the shoe: a short airy swish with a soft tap at the end
deal = mix(0.22, [(0, bandnoise(0.16, 1500, 7000) * np.hanning(int(SR * 0.16)) ** 1.5),
                  (0.15, bandnoise(0.05, 400, 2500) * env(int(SR * 0.05), 0.001, 70))])
save('blackjack-deal.wav', deal, 0.6)

# hole card turned over: a quick snap
flip = mix(0.12, [(0, bandnoise(0.05, 2500, 9000) * env(int(SR * 0.05), 0.001, 90)),
                  (0.035, bandnoise(0.06, 800, 3500) * env(int(SR * 0.06), 0.001, 70))])
save('blackjack-flip.wav', flip, 0.6)

# one chip set on the pile: two quick clay clacks
chip = mix(0.18, [(0, chip_clack()), (0.055, 0.6 * chip_clack(pitch=1.12))])
save('blackjack-chip.wav', chip, 0.7)

# chips swept back (Clear / Undo): a rattle of small clacks
clear = mix(0.42, [(i * 0.035 + rng.uniform(0, 0.01), (0.9 - i * 0.07) * chip_clack(0.07, rng.uniform(0.9, 1.2)))
                   for i in range(10)])
save('blackjack-clear.wav', clear, 0.6)

# your turn: a soft two-note bell
turn = mix(0.75, [(0, tone(880, 0.6, 'bell', 6)), (0.14, tone(1318.5, 0.6, 'bell', 6))])
save('blackjack-turn.wav', turn, 0.5)

# insurance offered: a questioning rising chime
insurance = mix(0.8, [(0, tone(660, 0.5, 'bell', 6)), (0.12, tone(784, 0.5, 'bell', 6)), (0.24, tone(990, 0.55, 'bell', 5))])
save('blackjack-insurance.wav', insurance, 0.5)

# hand won: a bright major arpeggio
win = mix(0.9, [(i * 0.09, tone(f, 0.55, 'tri', 6)) for i, f in enumerate([523.25, 659.25, 783.99, 1046.5])])
save('blackjack-win.wav', win, 0.55)

# blackjack: a fanfare (arpeggio up, held chord, coin sparkles)
fan = [(i * 0.08, tone(f, 0.5, 'tri', 5)) for i, f in enumerate([523.25, 659.25, 783.99, 1046.5, 1318.5])]
fan += [(0.45, tone(f, 1.0, 'tri', 2.5) * 0.6) for f in [523.25, 659.25, 783.99, 1046.5]]
fan += [(0.5 + i * 0.07, tone(rng.uniform(2500, 4200), 0.15, 'sine', 30) * 0.35) for i in range(10)]
save('blackjack-blackjack.wav', mix(1.6, fan), 0.6)

# hand lost: two falling soft notes
lose = mix(0.7, [(0, tone(392, 0.45, 'tri', 5)), (0.18, tone(311.1, 0.5, 'tri', 5))])
save('blackjack-lose.wav', lose, 0.45)

# bust: a low thud with a short downward wobble
x = t(0.5)
thud = np.sin(2 * np.pi * (110 - 50 * x) * x) * env(len(x), 0.003, 7)
bust = mix(0.5, [(0, thud), (0, bandnoise(0.12, 60, 400) * env(int(SR * 0.12), 0.002, 30))])
save('blackjack-bust.wav', bust, 0.7)

# push: one neutral note
save('blackjack-push.wav', tone(587.33, 0.45, 'bell', 7), 0.4)

# shuffle: a riffle of many quick card flicks
shuffle = mix(1.0, [(i * 0.028 + rng.uniform(0, 0.006),
                     bandnoise(0.03, 2000, 8000) * env(int(SR * 0.03), 0.001, 120) * rng.uniform(0.5, 1))
                    for i in range(32)])
save('blackjack-shuffle.wav', shuffle, 0.55)

# turn timer: a short woodblock tick
save('blackjack-tick.wav', tone(1800, 0.06, 'sine', 80) + 0.5 * tone(2700, 0.06, 'sine', 90), 0.4)
