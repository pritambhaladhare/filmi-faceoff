"""Family Faceoff battle theme: 150 BPM, D minor, 32 bars, loops seamlessly."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
BPM = 150
BEAT = 60 / BPM
BAR = 4 * BEAT
S16 = BEAT / 4
BARS = 32
LOOP = BARS * BAR
TAIL = 3.0
N = int((LOOP + TAIL) * SR)
rng = np.random.default_rng(7)

dry = np.zeros((2, N))
verb = np.zeros((2, N))   # reverb send

NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6,
        'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
def midi(n):
    name, octv = n[:-1], int(n[-1])
    return 12 * (octv + 1) + NOTE[name]
def hz(m): return 440 * 2 ** ((m - 69) / 12)

def lp(x, f, order=2): return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x)
def bp(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)

def put(sig, t, pan=0.0, gain=1.0, send=0.2):
    i = int(t * SR)
    sig = sig[: max(0, N - i)]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for ch, g in ((0, l), (1, r)):
        dry[ch, i:i + len(sig)] += sig * g * gain
        verb[ch, i:i + len(sig)] += sig * g * gain * send

def saw(f, n, phase=0.0):
    t = np.arange(n) / SR
    return 2 * ((t * f + phase) % 1) - 1

def env(n, a=0.005, d=0.1, s=0.7, r=0.05, hold=None):
    hold = n / SR if hold is None else hold
    t = np.arange(n) / SR
    e = np.where(t < a, t / a, s + (1 - s) * np.exp(-(t - a) / d))
    rel = np.clip(1 - (t - hold) / r, 0, 1)
    return e * np.where(t > hold, rel, 1)

# ---------------- harmony ----------------
CH = {'Dm': ['D', 'F', 'A'], 'Bb': ['Bb', 'D', 'F'], 'C': ['C', 'E', 'G'], 'F': ['F', 'A', 'C'],
      'A': ['A', 'C#', 'E'], 'Gm': ['G', 'Bb', 'D']}
PROG = ('Dm Dm Bb C Dm Dm Bb A '     # A: build
        'Dm Bb F C Dm Bb C A '        # B: theme
        'Bb C Dm Dm Gm Bb A A '       # C: bridge
        'Dm Bb F C Gm Bb A A').split()  # D: theme, bigger
ROOT = {c: midi(CH[c][0] + '2') for c in CH}
ROOT['Bb'] = midi('Bb1'); ROOT['C'] = midi('C2'); ROOT['A'] = midi('A1')

def tone_of(c, k, octv):
    m = midi(CH[c][k] + str(octv))
    return m

# ---------------- drums ----------------
def kick():
    n = int(0.45 * SR); t = np.arange(n) / SR
    f = 45 + 110 * np.exp(-t * 28)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7)
    click = hp(rng.standard_normal(n), 2000) * np.exp(-t * 300) * 0.3
    return np.tanh(2.2 * s) * 0.9 + click

def snare():
    n = int(0.3 * SR); t = np.arange(n) / SR
    body = np.sin(2 * np.pi * 190 * t) * np.exp(-t * 25)
    noise = bp(rng.standard_normal(n), 1500, 9000) * np.exp(-t * 14)
    return 0.6 * body + 0.9 * noise

def hat(open_=False):
    n = int((0.25 if open_ else 0.05) * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7500, 4) * np.exp(-t * (10 if open_ else 70))

def taiko():
    n = int(1.0 * SR); t = np.arange(n) / SR
    f = 62 + 40 * np.exp(-t * 18)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5)
    skin = lp(rng.standard_normal(n), 900) * np.exp(-t * 30)
    return np.tanh(1.6 * (s + 0.5 * skin))

def crash():
    n = int(2.5 * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 4000) * np.exp(-t * 1.6) * 0.5

def tom(f0):
    n = int(0.4 * SR); t = np.arange(n) / SR
    f = f0 + f0 * 0.6 * np.exp(-t * 25)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

K, SN, HC, HO, TK, CR = kick(), snare(), hat(), hat(True), taiko(), crash()

for b in range(BARS):
    t0 = b * BAR
    sec = b // 8
    intro = sec == 0 and b < 4
    if b % 8 == 0:
        put(CR, t0, 0.3, 0.55, 0.4)
    # kick: driving, syncopated
    kpat = [0, 6, 8, 11] if not intro else [0, 8]
    if sec == 2:
        kpat = [0, 3, 6, 8, 10, 12, 14]
    for s in kpat:
        put(K, t0 + s * S16, 0, 0.95, 0.05)
    # snare on 2 and 4 (half-time feel in the intro)
    for s in ([12] if intro else [4, 12]):
        put(SN, t0 + s * S16, -0.05, 0.55, 0.25)
    # hats
    for s in range(16):
        if intro and s % 2:
            continue
        acc = 0.24 if s % 4 == 2 else 0.12
        put(HO if (s == 14 and b % 2) else HC, t0 + s * S16, 0.35, acc, 0.08)
    # taiko: big hits at the top of bars, more in the bridge
    if sec in (0, 2) or b % 2 == 0:
        put(TK, t0, -0.25, 0.7, 0.35)
    if sec == 2:
        put(TK, t0 + 2 * BEAT, 0.25, 0.55, 0.35)
        put(TK, t0 + 3.5 * BEAT, -0.25, 0.45, 0.35)
    # tom fill into each section
    if b % 8 == 7:
        for i, s in enumerate([8, 10, 12, 13, 14, 15]):
            put(tom([220, 180, 150, 150, 110, 90][i]), t0 + s * S16, [-.4, -.2, 0, .1, .3, .4][i], 0.6, 0.2)
        put(SN, t0 + 15 * S16, 0, 0.35, 0.2)

# ---------------- bass: driving 8ths ----------------
for b, c in enumerate(PROG):
    t0 = b * BAR
    r = ROOT[c]
    for e in range(8):
        m = r + (12 if e in (3, 7) else 0)
        n = int(S16 * 2 * SR * 0.92)
        f = hz(m)
        x = saw(f, n) + 0.5 * saw(f * 1.005, n)
        x = lp(x, 900 if e % 2 == 0 else 650) * env(n, 0.003, 0.08, 0.55, 0.02)
        put(np.tanh(1.8 * x) * 0.55, t0 + e * 2 * S16, 0, 1, 0.03)

# ---------------- ostinato: 16th-note strings riff ----------------
OST = [0, 12, 7, 12, 3, 12, 7, 12]  # root, oct, fifth, oct, third, oct, fifth, oct (relative)
for b, c in enumerate(PROG):
    if b < 2:  # let the intro breathe for two bars
        continue
    t0 = b * BAR
    root = tone_of(c, 0, 3)
    third = tone_of(c, 1, 3)
    if third < root: third += 12
    fifth = tone_of(c, 2, 3)
    if fifth < root: fifth += 12
    rel = {0: root, 12: root + 12, 7: fifth, 3: third + 12}
    for s in range(16):
        m = rel[OST[s % 8]]
        n = int(S16 * SR * 1.6)
        f = hz(m)
        x = (saw(f, n) + saw(f * 1.004, n, .3) + saw(f * .996, n, .6)) / 3
        x = lp(x, 2600) * env(n, 0.004, 0.09, 0.0, 0.03)
        acc = 1.0 if s % 4 == 0 else 0.72
        put(x * 0.30 * acc, t0 + s * S16, -0.35 if s % 2 else 0.35, 1, 0.3)

# ---------------- power chords (distorted) ----------------
def power(m, dur):
    n = int(dur * SR)
    x = sum(saw(hz(mm) * d, n, ph) for mm in (m, m + 7, m + 12) for d, ph in ((1, 0), (1.006, .4), (.994, .7)))
    x = np.tanh(3.5 * x / 4)
    return lp(x, 3200) * env(n, 0.005, 0.25, 0.6, 0.06)
for b, c in enumerate(PROG):
    if b < 4:
        continue
    t0 = b * BAR
    m = ROOT[c] + 12
    if b // 8 == 2:   # bridge: long held chords
        put(power(m, BAR * 0.97) * 0.15, t0, -0.6, 1, 0.25)
        put(power(m, BAR * 0.97) * 0.15, t0 + 0.012, 0.6, 1, 0.25)
    else:             # chug rhythm
        for s, d in ((0, 3), (3, 3), (6, 2), (8, 3), (11, 3), (14, 2)):
            ch = power(m, S16 * d * 0.9) * 0.20
            put(ch, t0 + s * S16, -0.6, 1, 0.15)
            put(ch, t0 + s * S16 + 0.012, 0.6, 1, 0.15)

# ---------------- pad / choir ----------------
for b, c in enumerate(PROG):
    if b < 8:
        continue
    t0 = b * BAR
    n = int(BAR * 1.05 * SR)
    x = np.zeros(n)
    for k in range(3):
        f = hz(tone_of(c, k, 4))
        for d in (0.997, 1.0, 1.003):
            x += np.sin(2 * np.pi * f * d * np.arange(n) / SR + rng.uniform(0, 6)) * 0.6 + saw(f * d, n, rng.uniform()) * 0.25
    x = lp(x, 1800) * env(n, 0.25, 1.0, 0.85, 0.2, hold=BAR)
    put(x * 0.045, t0, 0, 1, 0.6)

# ---------------- lead melody ----------------
THEME = [  # (note, length in 16ths) per bar, 8 bars
    [('D5', 6), ('E5', 2), ('F5', 4), ('A5', 4)],
    [('G5', 4), ('F5', 4), ('D5', 8)],
    [('F5', 6), ('G5', 2), ('A5', 4), ('C6', 4)],
    [('Bb5', 4), ('A5', 4), ('G5', 8)],
    [('D5', 6), ('E5', 2), ('F5', 4), ('A5', 4)],
    [('D6', 8), ('C6', 4), ('Bb5', 4)],
    [('A5', 4), ('Bb5', 4), ('C6', 4), ('E5', 4)],
    [('E5', 6), ('F5', 2), ('E5', 4), ('C#5', 4)],
]
FINALE = THEME[:6] + [
    [('A5', 8), ('G5', 4), ('E5', 4)],
    [('E5', 4), ('A5', 4), ('C#6', 8)],
]
BRIDGE = [  # slow, singing line over the bridge
    [('D5', 8), ('F5', 8)], [('E5', 8), ('G5', 8)], [('F5', 16)], [('A5', 12), ('F5', 4)],
    [('G5', 8), ('Bb5', 8)], [('F5', 8), ('D5', 8)], [('E5', 16)], [('C#5', 8), ('E5', 8)],
]

def lead(m, dur, bright=1.0):
    n = int((dur + 0.08) * SR)
    t = np.arange(n) / SR
    f = hz(m)
    vib = 1 + 0.006 * np.sin(2 * np.pi * 5.5 * t) * np.clip((t - 0.15) / 0.2, 0, 1)
    ph = np.cumsum(f * vib) / SR
    x = (2 * (ph % 1) - 1) * 0.6 + np.sign(np.sin(2 * np.pi * ph)) * 0.25 + (2 * ((ph * 1.004) % 1) - 1) * 0.4
    x = np.tanh(1.5 * lp(x, 3800 * bright))
    return x * env(n, 0.012, 0.3, 0.75, 0.08, hold=dur)

def play(phrase, bar0, octave=0, gain=0.16, pan=0.0, bright=1.0, send=0.35):
    for b, notes in enumerate(phrase):
        t = (bar0 + b) * BAR
        for note, l in notes:
            d = l * S16
            put(lead(midi(note) + octave, d * 0.95, bright) * gain, t, pan, 1, send)
            t += d

play(THEME, 8, gain=0.17)
play(BRIDGE, 16, gain=0.13, bright=0.7, send=0.5)
play(FINALE, 24, gain=0.17, pan=0.15)
play(FINALE, 24, octave=-12, gain=0.11, pan=-0.2, bright=0.8)   # brass doubling
# riser into each section
for b in (7, 15, 23, 31):
    n = int(BAR * SR); t = np.arange(n) / SR
    x = hp(rng.standard_normal(n), 1500) * (t / (n / SR)) ** 2
    put(x * 0.12, b * BAR, 0, 1, 0.5)

# ---------------- reverb, loop wrap, master ----------------
ir_n = int(1.8 * SR)
t = np.arange(ir_n) / SR
irs = [lp(rng.standard_normal(ir_n), 6000) * np.exp(-t * 3.2) for _ in range(2)]
wet = np.stack([fftconvolve(verb[ch], irs[ch])[:N] for ch in range(2)]) * 0.11
mix = dry + wet
tail = N - int(LOOP * SR)
loop = mix[:, :int(LOOP * SR)].copy()
loop[:, :tail] += mix[:, int(LOOP * SR):]   # what rings past the end comes back at the start
loop = hp(loop, 30)
loop = np.tanh(1.15 * loop / np.max(np.abs(loop)) * 1.2)
loop /= np.max(np.abs(loop)) / 0.93
pcm = (loop.T * 32767).astype('<i2')
import wave
with wave.open('battle.wav', 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('seconds', LOOP)
