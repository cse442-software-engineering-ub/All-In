# Generates All In's original poker audio (card 195): the looping "Poker Room"
# music for the poker pages and the table's sound effects, as MP3 files.
# Usage (from all-in/): python3 scripts/make-poker-audio.py src/assets/audio
# Needs Python 3 with numpy, and ffmpeg with libmp3lame.
# Kept separate from make-audio.py so the existing sounds come out unchanged.
import numpy as np, subprocess, sys, os
SR = 44100
OUT = sys.argv[1]
rng = np.random.default_rng(195)

def note_hz(n):  # MIDI note -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)

def place(buf, sig, start):
    """Adds sig into buf at start; a tail past the end wraps to the start so loops are seamless."""
    start = int(start) % len(buf)
    end = start + len(sig)
    if end <= len(buf):
        buf[start:end] += sig
    else:
        k = len(buf) - start
        buf[start:] += sig[:k]
        buf[:len(sig) - k] += sig[k:]

def place_clip(buf, sig, start):
    """Adds sig into buf at start, cutting anything past the end."""
    start = int(start); end = min(len(buf), start + len(sig))
    buf[start:end] += sig[:end - start]

def lowpass(x, alpha):
    """One-pole low-pass: alpha near 1 = darker."""
    y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc = alpha * acc + (1 - alpha) * v; y[i] = acc
    return y

# ---------- instruments ----------

def epiano(freq, dur, vel=0.5, tail=1.4):
    n = int(dur * SR); total = int((dur + tail) * SR)
    t = np.arange(total) / SR
    tone = (np.sin(2*np.pi*freq*t) + 0.3*np.sin(2*np.pi*2*freq*t)*np.exp(-t*3)
            + 0.1*np.sin(2*np.pi*3*freq*t)*np.exp(-t*6) + 0.04*np.sin(2*np.pi*7*freq*t)*np.exp(-t*14))
    trem = 1 + 0.08*np.sin(2*np.pi*3.8*t)
    e = np.exp(-t*1.3) * np.minimum(1, t/0.005)
    rel = np.ones(total); rel[n:] = np.exp(-np.arange(total-n)/(0.15*SR))
    return vel * tone * trem * e * rel

def upright(freq, dur, vel=0.6):
    total = int((dur + 0.2) * SR); n = int(dur*SR)
    t = np.arange(total) / SR
    tone = np.sin(2*np.pi*freq*t) + 0.3*np.sin(2*np.pi*2*freq*t)*np.exp(-t*4) + 0.1*np.sin(2*np.pi*3*freq*t)*np.exp(-t*7)
    pluck = 0.25*np.sin(2*np.pi*4*freq*t)*np.exp(-t*40)
    e = np.exp(-t*2.6) * np.minimum(1, t/0.006)
    rel = np.ones(total); rel[n:] = np.exp(-np.arange(total-n)/(0.04*SR))
    return vel * (tone + pluck) * e * rel

def vibes(freq, dur, vel=0.3):
    total = int((dur + 1.0) * SR); t = np.arange(total) / SR
    tone = np.sin(2*np.pi*freq*t) + 0.25*np.sin(2*np.pi*4*freq*t)*np.exp(-t*8)
    trem = 1 + 0.25*np.sin(2*np.pi*5.5*t)
    return vel * tone * trem * np.exp(-t*1.8) * np.minimum(1, t/0.003)

def brush(dur=0.2, vel=0.1):
    total = int(dur*SR)
    noise = np.diff(rng.standard_normal(total), prepend=0)
    return vel * noise * np.exp(-np.arange(total)/(0.05*SR))

def rim(vel=0.08):
    total = int(0.05*SR); t = np.arange(total)/SR
    return vel * (np.sin(2*np.pi*1700*t) + 0.5*rng.standard_normal(total)) * np.exp(-t*90)

# ---------- music: "Poker Room", a slow smoky minor jazz loop ----------

def poker_room():
    bpm = 84; beat = 60/bpm; bars = 16
    L = int(bars*4*beat*SR)
    keys = np.zeros(L); bs = np.zeros(L); dr = np.zeros(L); vb = np.zeros(L)
    # i - iv - bVI - V7 in C minor: Cm9, Fm9, Abmaj7, G7(b9)
    prog = [
        ([58, 62, 63, 67], 36),  # Cm9   (Bb D Eb G), bass C
        ([56, 60, 63, 67], 41),  # Fm9   (Ab C Eb G), bass F
        ([55, 60, 63, 67], 44),  # Abmaj7 (G C Eb G), bass Ab
        ([53, 56, 59, 62], 43),  # G7b9  (F Ab B D),  bass G
    ]
    swing = 0.64
    for bar in range(bars):
        chord, root = prog[bar % 4]
        t0 = bar*4*beat
        for pos, dur, vel in [(0, 1.8, 0.14), (2 + swing, 1.0, 0.09)]:
            for i, m in enumerate(chord):
                place(keys, epiano(note_hz(m), dur*beat, vel*(1 - 0.07*i)), (t0 + pos*beat)*SR)
        nxt = prog[(bar+1) % 4][1]
        walk = [root, root+3 if bar % 4 != 3 else root+4, root+7, nxt + (1 if bar % 2 else -1)]
        for b, m in enumerate(walk):
            place(bs, upright(note_hz(m), beat*0.85, 0.55), (t0 + b*beat)*SR)
        for b in range(4):
            place(dr, brush(vel=0.045 + (0.035 if b % 2 else 0)), (t0 + b*beat)*SR)
            place(dr, brush(vel=0.025), (t0 + (b + swing)*beat)*SR)
        if bar % 4 == 3:
            place(dr, rim(0.05), (t0 + 3*beat)*SR)
    # vibraphone melody, 8 bars repeated with a variation
    mel = [(0, 75, 1.5), (2, 74, 0.5), (2 + swing, 72, 1.0), (4, 72, 1.5), (6, 70, 0.5), (6 + swing, 68, 1.2),
           (8, 67, 2.0), (10 + swing, 68, 0.6), (11, 70, 0.8), (12, 71, 2.5),
           (16, 75, 1.0), (17 + swing, 77, 0.6), (18, 79, 1.5), (20, 77, 1.0), (21 + swing, 75, 0.8), (22, 72, 1.5),
           (24, 74, 1.0), (25 + swing, 72, 0.6), (26, 71, 1.0), (28, 67, 2.5)]
    for rep in range(2):
        for pos, m, d in mel:
            off = rep*32 + pos
            place(vb, vibes(note_hz(m + (12 if rep and pos >= 24 else 0)), d*beat, 0.17), off*beat*SR)
    mix = 0.75*keys + 0.95*bs + 0.55*dr + 0.7*vb
    room = np.zeros(L)
    for d, g in [(0.029, 0.28), (0.053, 0.2), (0.083, 0.14), (0.12, 0.1), (0.17, 0.06)]:
        room += g*np.roll(mix, int(d*SR))
    mix = lowpass(mix + room, 0.35)
    mix /= np.max(np.abs(mix)) + 1e-9
    return 0.5*mix

# ---------- sound effects ----------

def finish(s, peak=0.8, fade_ms=20):
    s = s / (np.max(np.abs(s)) + 1e-9) * peak
    f = int(fade_ms/1000*SR); s[-f:] *= np.linspace(1, 0, f)
    return s

def deal():
    """A card flicked across the felt: a short bright snap and a soft slide."""
    total = int(0.16*SR); t = np.arange(total)/SR
    n = rng.standard_normal(total)
    snap = np.diff(n, prepend=0) * np.exp(-t*160)
    slide = lowpass(n, 0.6) * np.exp(-((t-0.05)/0.04)**2) * 0.5
    return finish(snap + slide, 0.85)

def chips():
    """A small stack of clay chips set down: a few quick clacks."""
    total = int(0.42*SR); s = np.zeros(total)
    for k, (at, f, v) in enumerate([(0.0, 3400, 1.0), (0.045, 2900, 0.8), (0.08, 3700, 0.7), (0.13, 3100, 0.55), (0.2, 3500, 0.35)]):
        n = int(0.07*SR); t = np.arange(n)/SR
        click = (np.sin(2*np.pi*f*t) + 0.6*np.sin(2*np.pi*f*1.48*t) + 0.5*rng.standard_normal(n)) * np.exp(-t*85)
        thud = 0.6*np.sin(2*np.pi*240*t)*np.exp(-t*60)
        place_clip(s, v*(click + thud), int(at*SR))
    return finish(s, 0.75)

def fold():
    """Cards pushed away: a soft papery swish."""
    total = int(0.32*SR); t = np.arange(total)/SR
    n = rng.standard_normal(total)
    swish = np.diff(lowpass(n, 0.3), prepend=0) * np.sin(np.pi*np.minimum(t/0.3, 1))**2
    return finish(swish, 0.55, 40)

def check():
    """Two knuckle knocks on the table."""
    total = int(0.36*SR); s = np.zeros(total)
    for at, v in [(0.0, 1.0), (0.14, 0.85)]:
        n = int(0.12*SR); t = np.arange(n)/SR
        knock = (np.sin(2*np.pi*150*t) + 0.5*np.sin(2*np.pi*320*t)) * np.exp(-t*45) + 0.3*lowpass(rng.standard_normal(n), 0.5)*np.exp(-t*120)
        place_clip(s, v*knock, int(at*SR))
    return finish(s, 0.8)

def bell(freq, dur, vel=0.5):
    total = int(dur*SR); t = np.arange(total)/SR
    tone = np.sin(2*np.pi*freq*t) + 0.35*np.sin(2*np.pi*2.76*freq*t)*np.exp(-t*7) + 0.15*np.sin(2*np.pi*5.4*freq*t)*np.exp(-t*12)
    return vel*tone*np.exp(-t*5)*np.minimum(1, t/0.002)

def your_turn():
    """Your turn: a soft two-note bell, up a fifth."""
    total = int(0.7*SR); s = np.zeros(total)
    place_clip(s, bell(note_hz(76), 0.7, 0.5), 0)
    place_clip(s, bell(note_hz(83), 0.6, 0.45), int(0.11*SR))
    return finish(s, 0.6, 60)

def tick():
    """The last seconds of the turn timer: a short woodblock tick."""
    total = int(0.07*SR); t = np.arange(total)/SR
    s = (np.sin(2*np.pi*1250*t) + 0.4*np.sin(2*np.pi*2600*t)) * np.exp(-t*110)
    return finish(s, 0.5, 5)

def write_mp3(sig, name, kbps):
    raw = os.path.join(OUT, name + '.f32')
    np.clip(sig, -1, 1).astype('<f4').tofile(raw)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
                    '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], check=True)
    os.remove(raw)

write_mp3(poker_room(), 'poker-room', 112)
write_mp3(deal(), 'poker-deal', 96)
write_mp3(chips(), 'poker-chips', 96)
write_mp3(fold(), 'poker-fold', 96)
write_mp3(check(), 'poker-check', 96)
write_mp3(your_turn(), 'poker-turn', 96)
write_mp3(tick(), 'poker-tick', 96)
