# Generates All In's original audio (card 146 / 152 / 196): the looping
# casino-lounge background track, the small/big Daily Bonus sounds and the
# Lucky Sevens reels-spinning sound, as MP3 files.
# Usage (from all-in/): python3 scripts/make-audio.py src/assets/audio
# Needs Python 3 with numpy, and ffmpeg with libmp3lame.
import numpy as np, subprocess, sys, os
SR = 44100
OUT = sys.argv[1]
rng = np.random.default_rng(7)

def note_hz(n):  # MIDI note -> Hz
    return 440.0 * 2 ** ((n - 69) / 12)

def env_adsr(n, a=0.01, d=0.2, s=0.5, r=0.3, total=None):
    total = total or n
    t = np.arange(total) / SR
    e = np.zeros(total)
    A, D, R = int(a*SR), int(d*SR), int(r*SR)
    hold = max(n - A - D, 0)
    seg = np.concatenate([np.linspace(0, 1, A, endpoint=False),
                          np.linspace(1, s, D, endpoint=False),
                          np.full(hold, s)])[:n]
    e[:len(seg)] = seg
    last = seg[-1] if len(seg) else 0
    rel = last * np.exp(-np.arange(min(R, total - len(seg))) / (R / 5 + 1))
    e[len(seg):len(seg)+len(rel)] = rel
    return e

def epiano(freq, dur, vel=0.5, tail=1.2):
    n = int(dur * SR); total = int((dur + tail) * SR)
    t = np.arange(total) / SR
    tone = (np.sin(2*np.pi*freq*t) + 0.35*np.sin(2*np.pi*2*freq*t)*np.exp(-t*3)
            + 0.12*np.sin(2*np.pi*3*freq*t)*np.exp(-t*5) + 0.05*np.sin(2*np.pi*7*freq*t)*np.exp(-t*12))
    trem = 1 + 0.06*np.sin(2*np.pi*4.5*t)
    e = np.exp(-t*1.6) * np.minimum(1, t/0.004)
    rel = np.ones(total); rel[n:] = np.exp(-np.arange(total-n)/(0.12*SR))
    return vel * tone * trem * e * rel

def bass(freq, dur, vel=0.6):
    total = int((dur + 0.15) * SR); n = int(dur*SR)
    t = np.arange(total) / SR
    tone = np.sin(2*np.pi*freq*t) + 0.25*np.sin(2*np.pi*2*freq*t) + 0.08*np.sin(2*np.pi*3*freq*t)
    e = np.exp(-t*2.2) * np.minimum(1, t/0.008)
    rel = np.ones(total); rel[n:] = np.exp(-np.arange(total-n)/(0.03*SR))
    return vel * tone * e * rel

def brush(dur=0.18, vel=0.12):
    total = int(dur*SR)
    noise = rng.standard_normal(total)
    # simple high-pass-ish: difference
    noise = np.diff(noise, prepend=0)
    e = np.exp(-np.arange(total)/(0.04*SR))
    return vel * noise * e

def place(buf, sig, start):
    start = int(start)
    end = start + len(sig)
    L = len(buf)
    if end <= L:
        buf[start:end] += sig
    else:  # wrap the tail to the start so the loop is seamless
        k = L - start
        buf[start:] += sig[:k]
        buf[:len(sig)-k] += sig[k:]

def lounge():
    bpm = 96; beat = 60/bpm; bars = 16
    L = int(bars*4*beat*SR)
    keys = np.zeros(L); bs = np.zeros(L); dr = np.zeros(L)
    # ii-V-I-vi in F, then a turnaround; chords as MIDI notes (voicings around middle C)
    prog = [
        ([55, 58, 62, 65], 43),  # Gm7  (G Bb D F), bass G
        ([55, 58, 60, 64], 48),  # C7   (G Bb C E),  bass C
        ([57, 60, 64, 65], 41),  # Fmaj7 (A C E F),  bass F
        ([57, 60, 62, 65], 50),  # Dm7  (A C D F),   bass D
    ]
    swing = 0.62
    for bar in range(bars):
        chord, root = prog[bar % 4]
        t0 = bar*4*beat
        # comping: on 1 and the "and" of 2 (swung)
        for pos, dur, vel in [(0, 1.4, 0.16), (1 + swing, 1.0, 0.11), (3, 0.6, 0.08)]:
            for i, m in enumerate(chord):
                place(keys, epiano(note_hz(m), dur*beat, vel*(1 - 0.08*i)), (t0 + pos*beat)*SR)
        # walking bass: root, 5th, octave-ish, approach
        walk = [root, root+7, root+12 if bar % 2 == 0 else root+10, prog[(bar+1) % 4][1] - 1]
        for b, m in enumerate(walk):
            place(bs, bass(note_hz(m), beat*0.9, 0.5), (t0 + b*beat)*SR)
        # brushes: swung eighths, accents on 2 and 4
        for b in range(4):
            place(dr, brush(vel=0.05 + (0.04 if b % 2 else 0)), (t0 + b*beat)*SR)
            place(dr, brush(vel=0.03), (t0 + (b + swing)*beat)*SR)
        # a soft melody line every other bar
        if bar % 2 == 1:
            top = chord[-1] + 12
            for j, (off, m) in enumerate([(0.0, top), (1 + swing, top - 3), (2.5, top - 5)]):
                place(keys, epiano(note_hz(m), 0.9*beat, 0.10), (t0 + off*beat)*SR)
    mix = 0.75*keys + 0.9*bs + 0.6*dr
    # gentle room: a few short echoes, wrapped so the loop stays seamless
    room = np.zeros(L)
    for d, g in [(0.031, 0.25), (0.057, 0.18), (0.089, 0.12), (0.13, 0.08)]:
        room += g*np.roll(mix, int(d*SR))
    mix = mix + room
    mix /= np.max(np.abs(mix)) + 1e-9
    return 0.5*mix

def bell(freq, dur, vel=0.5):
    total = int(dur*SR); t = np.arange(total)/SR
    tone = np.sin(2*np.pi*freq*t) + 0.4*np.sin(2*np.pi*2.76*freq*t)*np.exp(-t*6) + 0.2*np.sin(2*np.pi*5.4*freq*t)*np.exp(-t*10)
    return vel*tone*np.exp(-t*4)*np.minimum(1, t/0.002)

def small_chime():
    total = int(0.9*SR); s = np.zeros(total)
    for i, m in enumerate([84, 88, 91]):  # C6 E6 G6
        sig = bell(note_hz(m), 0.9 - i*0.08, 0.45 - i*0.05)
        place_clip(s, sig, int(i*0.07*SR))
    s /= np.max(np.abs(s)); s *= 0.55
    fade = np.ones(total); fade[-int(0.15*SR):] = np.linspace(1, 0, int(0.15*SR))
    return s*fade

def place_clip(buf, sig, start):
    end = min(len(buf), start+len(sig)); buf[start:end] += sig[:end-start]

def jackpot():
    total = int(2.6*SR); s = np.zeros(total)
    # quick rising arpeggio
    for i, m in enumerate([72, 76, 79, 84, 88, 91, 96]):
        place_clip(s, bell(note_hz(m), 0.6, 0.35), int(i*0.07*SR))
    # coin sparkles
    for k in range(18):
        start = int((0.45 + 0.08*k + rng.uniform(0, 0.03))*SR)
        place_clip(s, bell(note_hz(int(rng.choice([96, 100, 103, 108]))), 0.25, 0.12), start)
    # big major chord swell (C major) with brass-ish saw-like tone
    t = np.arange(int(1.9*SR))/SR
    chord = np.zeros_like(t)
    for m in [60, 64, 67, 72, 76]:
        f = note_hz(m)
        chord += sum(np.sin(2*np.pi*k*f*t)/k for k in range(1, 6))
    swell = np.minimum(1, t/0.12) * np.exp(-np.maximum(t-0.9, 0)*2.5)
    place_clip(s, 0.09*chord*swell, int(0.5*SR))
    s /= np.max(np.abs(s)); s *= 0.8
    fade = np.ones(total); fade[-int(0.3*SR):] = np.linspace(1, 0, int(0.3*SR))
    return s*fade

def reels_spin():
    # Lucky Sevens reels spinning (card 196): fast soft blips running up and
    # down a C-major arpeggio over a light tick, like a video slot. 3 s long;
    # the game stops it with a short fade when the last reel lands (about
    # 1.6 s), so a slow server still has sound until then. Its own random
    # numbers, so the other sounds come out the same as before.
    r = np.random.default_rng(12)
    total = int(3.0*SR); s = np.zeros(total)

    def tick(pitch, body, bright):
        n = int(0.018*SR); t = np.arange(n)/SR
        noise = r.standard_normal(n)*np.exp(-t/0.0025)
        ping = np.sin(2*np.pi*pitch*t)*np.exp(-t/0.004)
        thunk = np.sin(2*np.pi*body*t)*np.exp(-t/0.006)
        return bright*(0.55*noise + 0.6*ping) + 0.5*thunk

    notes = [84, 88, 91, 96, 91, 88]  # C6 E6 G6 C7 G6 E6
    rate = 15.0  # blips per second
    for i in range(int(3.0*rate) + 1):
        start = int(i/rate*SR)
        f = note_hz(notes[i % len(notes)])
        t = np.arange(int(0.06*SR))/SR
        blip = (np.sin(2*np.pi*f*t) + 0.3*np.sin(2*np.pi*2*f*t))*np.exp(-t/0.018)*np.minimum(1, t/0.002)
        place_clip(s, 0.5*blip, start)
        place_clip(s, 0.35*tick(3200, 220, 0.6), start)

    # a light shimmer on top: band-passed noise (4-9 kHz), pulsing 5 times a second
    spec = np.fft.rfft(r.standard_normal(total))
    f = np.fft.rfftfreq(total, 1/SR)
    shimmer = np.fft.irfft(spec/(1 + (4000/np.maximum(f, 1))**4)/(1 + (f/9000)**4), total)
    shimmer /= np.max(np.abs(shimmer))
    t = np.arange(total)/SR
    s += 0.04*shimmer*(1 + 0.5*np.sin(2*np.pi*5*t))

    s[:int(0.012*SR)] *= np.linspace(0, 1, int(0.012*SR))
    s[-int(0.3*SR):] *= np.linspace(1, 0, int(0.3*SR))**2
    # peak of -8 dBFS puts it at about -22 LUFS: under the win sound
    return s/np.max(np.abs(s))*10**(-8.1/20)

def write_mp3(sig, name, kbps):
    raw = os.path.join(OUT, name + '.f32')
    np.clip(sig, -1, 1).astype('<f4').tofile(raw)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', raw,
                    '-codec:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], check=True)
    os.remove(raw)

write_mp3(lounge(), 'casino-lounge', 112)
write_mp3(small_chime(), 'bonus-small', 96)
write_mp3(jackpot(), 'bonus-big', 96)
write_mp3(reels_spin(), 'slots-reels', 96)
