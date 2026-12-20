"""Family Faceoff track 2, "Zarakai": heavy electronic bass anthem with chanted made-up words.

128 BPM, F minor, 32 bars (exactly 60 s), loops seamlessly.
Vocals come from espeak-ng (apt-get install espeak-ng) and are pitched, distorted and vocoded here.
The words are invented: Zarakai, Voltani, Dhanu, Shivora, Ekaloom, Mirakoh, Yamavey, Takeshma.
"""
import os, subprocess, tempfile, wave
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve, resample, resample_poly

SR = 44100
BPM = 128
BEAT = 60 / BPM
BAR = 4 * BEAT
S16 = BEAT / 4
BARS = 32
LOOP = BARS * BAR
TAIL = 3.0
N = int((LOOP + TAIL) * SR)
T = np.arange(N) / SR
rng = np.random.default_rng(21)

drums = np.zeros((2, N))   # not ducked
music = np.zeros((2, N))   # ducked by the kick
send = np.zeros((2, N))    # reverb send
kicks = []

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def hz(m): return 440 * 2 ** ((m - 69) / 12)
NOTE = {'C': 0, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'Gb': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
def midi(n): return 12 * (int(n[-1]) + 1) + NOTE[n[:-1]]

def put(bus, sig, t, pan=0.0, gain=1.0, rev=0.0):
    i = int(round(t * SR))
    if i >= N: return
    sig = sig[:N - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for ch, g in ((0, l), (1, r)):
        bus[ch, i:i + len(sig)] += sig * g * gain
        send[ch, i:i + len(sig)] += sig * g * gain * rev

def saw(f, n, ph=0.0):
    t = np.arange(n) / SR
    return 2 * ((t * f + ph) % 1) - 1

def fade(x, a=0.003, r=0.01):
    n = len(x); e = np.ones(n)
    na, nr = int(a * SR), int(r * SR)
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return x * e

# ---------------- harmony ----------------
CHORDS = {'Fm': ['F', 'Ab', 'C'], 'Db': ['Db', 'F', 'Ab'], 'Eb': ['Eb', 'G', 'Bb'], 'C': ['C', 'E', 'G']}
PROG = (['Fm', 'Fm', 'Db', 'Eb'] * 7) + ['Fm', 'Db', 'Eb', 'C']
ROOT2 = {'Fm': midi('F2'), 'Db': midi('Db2'), 'Eb': midi('Eb2'), 'C': midi('C2')}
def section(b): return ['groove', 'drop', 'break', 'drop2'][b // 8]

# ---------------- drums ----------------
def kick(hard=1.0):
    n = int(0.5 * SR); t = np.arange(n) / SR
    f = 42 + 150 * np.exp(-t * 32)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6)
    click = hp(rng.standard_normal(n), 3000) * np.exp(-t * 400) * 0.35
    return np.tanh(2.6 * hard * s) * 0.95 + click

def clap():
    n = int(0.35 * SR); t = np.arange(n) / SR
    noise = bp(rng.standard_normal(n), 900, 7000)
    env = sum(np.exp(-np.clip(t - d, 0, None) * 120) * (t >= d) for d in (0, 0.011, 0.022)) + np.exp(-np.clip(t - .03, 0, None) * 16) * (t >= .03)
    return noise * env * 0.55

def snare():
    n = int(0.25 * SR); t = np.arange(n) / SR
    return 0.5 * np.sin(2 * np.pi * 200 * t) * np.exp(-t * 30) + bp(rng.standard_normal(n), 1800, 9000) * np.exp(-t * 18)

def hat(open_=False):
    n = int((0.22 if open_ else 0.045) * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 8000, 4) * np.exp(-t * (12 if open_ else 80))

def crash():
    n = int(3 * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 3500) * np.exp(-t * 1.3) * 0.5

def boom():
    n = int(2 * SR); t = np.arange(n) / SR
    f = 30 + 60 * np.exp(-t * 3)
    return np.tanh(2 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 1.6))

K, KH, CL, SN, HC, HO, CR, BM = kick(), kick(1.4), clap(), snare(), hat(), hat(True), crash(), boom()

for b in range(BARS):
    t0, sec = b * BAR, section(b)
    quiet = sec == 'break' and b < 20
    if b in (0, 8, 24):
        put(drums, CR, t0, 0.3, 0.6, 0.4)
    if b in (8, 24):
        put(drums, BM, t0, 0, 0.9, 0.1)
    drop_gap = b in (7, 23)        # the last half bar before a drop goes silent
    # kick
    if not quiet:
        steps = [0, 4, 8, 12] if sec != 'break' else [0, 10]
        for s in steps:
            if drop_gap and s >= 8:
                continue
            put(drums, KH if sec == 'drop2' else K, t0 + s * S16, 0, 1.0, 0.03)
            kicks.append(t0 + s * S16)
    # clap / snare
    if sec in ('groove', 'drop', 'drop2') and not drop_gap:
        for s in (4, 12):
            put(drums, CL, t0 + s * S16, 0, 0.9, 0.3)
    if sec == 'break' and b >= 20 and b < 22:
        put(drums, CL, t0 + 8 * S16, 0, 0.8, 0.4)
    # hats
    if not quiet and not drop_gap:
        for s in range(16):
            if s % 4 == 2:
                put(drums, HO, t0 + s * S16, 0.3, 0.22, 0.1)
            elif sec in ('drop', 'drop2') or s % 2 == 0:
                put(drums, HC, t0 + s * S16, -0.3, 0.12 if s % 2 else 0.16, 0.05)
    # snare roll into each drop
    if b in (6, 7, 22, 23):
        first = b in (6, 22)
        steps = range(0, 16, 2) if first else range(16)
        for s in steps:
            if not first and s >= 12:
                continue
            k = (b % 2 * 16 + s) / 32
            put(drums, snare(), t0 + s * S16, 0, 0.25 + 0.55 * k, 0.3)
        if not first:
            for s in (12, 13, 14):   # 32nd notes
                for h in (0, .5):
                    put(drums, SN, t0 + (s + h) * S16, 0, 0.7, 0.3)

# ---------------- sidechain ducking from the kicks ----------------
since = np.full(N, 10.0)
for k in kicks:
    i = int(k * SR); j = min(N, i + int(0.6 * SR))
    since[i:j] = np.minimum(since[i:j], np.arange(j - i) / SR)
duck = 1 - 0.78 * np.exp(-since / 0.08)

# ---------------- sub bass ----------------
sub = np.zeros(N)
for b, c in enumerate(PROG):
    if section(b) == 'break' and b < 20:
        continue
    if b in (7, 23):
        dur = BAR / 2
    else:
        dur = BAR
    n = int(dur * SR)
    f = hz(ROOT2[c] - 12)
    x = np.sin(2 * np.pi * f * np.arange(n) / SR)
    i = int(b * BAR * SR)
    sub[i:i + n] += fade(x, 0.004, 0.02) * 0.4
put(music, np.tanh(1.3 * sub), 0, 0, 1, 0)

# ---------------- wobble / growl bass ----------------
raw = np.zeros(N)
lfo = np.zeros(N)
RATES = {'groove': [0.5, 0.5, 0.5, 1], 'drop': [1, 2, 1, 4], 'drop2': [2, 4, 3, 6], 'break': [1, 1, 1, 1]}
for b, c in enumerate(PROG):
    sec = section(b)
    if sec == 'break' and b < 20:
        continue
    beats = 2 if b in (7, 23) else 4
    n = int(beats * BEAT * SR)
    f = hz(ROOT2[c])
    x = (saw(f, n) + saw(f * 1.008, n, .3) + saw(f * .992, n, .6)) / 3 + 0.5 * np.sign(np.sin(2 * np.pi * f * 2 * np.arange(n) / SR))
    i = int(b * BAR * SR)
    raw[i:i + n] += fade(x, 0.003, 0.01)
    for beat in range(beats):
        rate = RATES[sec][beat]
        m = int(BEAT * SR); tt = np.arange(m) / SR
        j = i + beat * m
        shape = (1 - np.cos(2 * np.pi * rate * tt / BEAT)) / 2
        lfo[j:j + m] = (0.25 + 0.75 * shape) if sec != 'groove' else 0.15 + 0.35 * shape
cuts = np.geomspace(90, 6500, 9)
bank = np.stack([lp(raw, c, 4) for c in cuts])
pos = np.clip(lfo, 0, 1) * (len(cuts) - 1)
lo = np.floor(pos).astype(int); hi = np.minimum(lo + 1, len(cuts) - 1); fr = pos - lo
wob = bank[lo, np.arange(N)] * (1 - fr) + bank[hi, np.arange(N)] * fr
grit = np.where(T >= 24 * BAR, 5.0, 3.0)   # the second drop is dirtier
wob = lp(np.tanh(grit * wob), 7000) * 0.5
wob = hp(wob, 70)                           # leave the lowest octave to the sub
put(music, wob, 0, -0.05, 1, 0.05)
put(music, np.roll(wob, int(0.012 * SR)), 0, 0.05, 0.35, 0)

# ---------------- pads ----------------
for b, c in enumerate(PROG):
    n = int(BAR * 1.02 * SR); t = np.arange(n) / SR
    x = np.zeros(n)
    for note in CHORDS[c]:
        f = hz(midi(note + '4'))
        for d in (0.994, 1, 1.006):
            x += saw(f * d, n, rng.uniform())
    x = lp(x, 1400 if section(b) != 'break' else 2600) * np.minimum(1, t / 0.08) * np.minimum(1, (n / SR - t) / 0.1)
    put(music, x * (0.035 if section(b) != 'break' else 0.05), b * BAR, 0, 1, 0.5)

# ---------------- arp (breakdown and second drop) ----------------
for b, c in enumerate(PROG):
    if section(b) not in ('break', 'drop2'):
        continue
    notes = [midi(n + '5') for n in CHORDS[c]]
    seq = [notes[0], notes[1], notes[2], notes[1] + 12, notes[2], notes[1], notes[0] + 12, notes[2]]
    for s in range(16):
        n = int(S16 * SR * 0.9); t = np.arange(n) / SR
        f = hz(seq[s % 8])
        x = np.sign(np.sin(2 * np.pi * f * t)) * 0.6 + saw(f * 1.003, n) * 0.4
        x = lp(x, 3500) * np.exp(-t * 18)
        g = 0.07 if section(b) == 'break' else 0.05
        put(music, x * g, b * BAR + s * S16, 0.4 if s % 2 else -0.4, 1, 0.35)
        put(music, x * g * 0.45, b * BAR + s * S16 + 3 * S16, -0.4 if s % 2 else 0.4, 1, 0.4)   # dotted-8th echo

# ---------------- risers and impacts ----------------
for b in (6, 22):
    n = int(2 * BAR * SR - BAR / 2 * SR); t = np.arange(n) / SR
    k = t / t[-1]
    noise = rng.standard_normal(n)
    x = (lp(noise, 1200) * (1 - k) + hp(noise, 1500) * k) * k ** 2
    sweep = np.sin(2 * np.pi * np.cumsum(200 * 12 ** k) / SR) * k ** 3 * 0.4
    put(drums, (x * 0.3 + sweep * 0.25), b * BAR, 0, 1, 0.4)

# ---------------- vocals: invented words ----------------
tmp = tempfile.mkdtemp()
def say(text, voice='it', pitch=40, speed=140, amp=180):
    path = os.path.join(tmp, 'v.wav')
    subprocess.run(['espeak-ng', '-v', voice, '-p', str(pitch), '-s', str(speed), '-a', str(amp), '-w', path, text], check=True)
    with wave.open(path) as w:
        sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    x = resample_poly(x, SR, sr)
    idx = np.where(np.abs(x) > 0.02)[0]
    x = x[idx[0]:idx[-1] + 1] if len(idx) else x
    return fade(x / (np.max(np.abs(x)) + 1e-9), 0.002, 0.02)

def shift(x, semis):
    """Pitch (and length) shift by resampling, like a sampler."""
    return resample(x, max(16, int(len(x) * 2 ** (-semis / 12))))

def f0(x):
    seg = x[len(x) // 3: len(x) // 3 + 2048]
    ac = np.correlate(seg, seg, 'full')[len(seg) - 1:]
    lo, hi = int(SR / 400), int(SR / 60)
    return SR / (lo + np.argmax(ac[lo:hi]))

def heavy(x):
    """Deep, distorted chant with an octave-down double."""
    d = shift(x, -12)
    m = np.zeros(max(len(x), len(d))); m[:len(x)] += x * 0.7; m[:len(d)] += d * 0.6
    return lp(np.tanh(2.5 * hp(m, 120)), 6500) * 0.5

def vocoder(voice, carrier):
    bands = np.geomspace(150, 7000, 17)
    out = np.zeros(len(voice))
    for a, b2 in zip(bands[:-1], bands[1:]):
        envl = lp(np.abs(bp(voice, a, b2)), 40)
        out += bp(carrier, a, b2) * envl
    return out / (np.max(np.abs(out)) + 1e-9)

ZARAKAI = heavy(say('zarakai!', pitch=35, speed=135))
VOLTANI = heavy(say('voltani', pitch=30, speed=150))
DHANU = say('dhanu dhanu!', pitch=60, speed=165, amp=200)
DHANU = lp(np.tanh(3 * hp(DHANU, 150)), 7000) * 0.6
KA = say('ka', pitch=50, speed=170)[:int(0.11 * SR)]
KAI = heavy(say('kai!', pitch=40, speed=150))
TAKESHMA = say('takeshma', voice='it+whisper', pitch=50, speed=120) * 0.8
YO = say('yo', pitch=50, speed=110)
YO_F0 = f0(YO)

def put_vocal(x, t, gain, pan=0.0, rev=0.25):
    put(music, x, t, pan, gain * 1.35, rev)
    put(music, x, t + 0.009, -pan * 0.5 - 0.15, gain * 0.35, 0)   # slight double

for b in range(BARS):
    t0, sec = b * BAR, section(b)
    if sec in ('groove', 'drop', 'drop2') and b not in (7, 23):
        if b % 2 == 0:
            put_vocal(ZARAKAI, t0, 0.62 if sec != 'groove' else 0.5)
        else:
            put_vocal(VOLTANI, t0 + 2.5 * BEAT, 0.55)
    if b in (7, 23):   # the shout right before each drop
        put_vocal(DHANU, t0 + 2 * BEAT, 0.8, 0, 0.45)
    if b in (15, 31):  # stutter: ka-ka-ka-ka-kai!
        for s in range(12, 15):
            put_vocal(KA, t0 + s * S16, 0.5)
        put_vocal(KAI, t0 + 15 * S16, 0.6)
    if b in (11, 27):
        put_vocal(TAKESHMA, t0 + 2 * BEAT, 0.45, 0.5, 0.6)

# vocoded chant in the breakdown: invented words sung over the chords
CHANT = ['shivora', 'ekaloom', 'mirakoh', 'yamavey']
for k, word in enumerate(CHANT):
    b = 16 + 2 * k
    v = say(word, pitch=45, speed=95)
    v = np.concatenate([v, np.zeros(int(0.2 * SR))])
    n = len(v); t = np.arange(n) / SR
    carrier = sum(saw(hz(midi(note + '3')) * d, n, rng.uniform()) for note in CHORDS[PROG[b]] for d in (0.997, 1.003))
    carrier = carrier + 0.4 * rng.standard_normal(n) * 0.1
    put_vocal(vocoder(v, carrier) * 0.9, b * BAR, 0.32, 0, 0.6)

# pitched "yo" chops as a melody in the second drop
MEL = ['F5', 'F5', 'Ab5', 'C6', 'Bb5', 'Ab5', 'G5', 'Eb5']
for b in range(24, 31):
    for s, note in zip((0, 3, 6, 8, 10, 11, 14, 15), MEL):
        x = shift(YO, 12 * np.log2(hz(midi(note)) / YO_F0))[:int(S16 * 1.8 * SR)]
        put(music, fade(x, 0.002, 0.03) * 0.22, b * BAR + s * S16, 0.25 if s % 2 else -0.25, 1, 0.3)

# ---------------- mix, reverb, loop wrap ----------------
music *= duck
ir_n = int(2.2 * SR); t = np.arange(ir_n) / SR
irs = [lp(rng.standard_normal(ir_n), 5500) * np.exp(-t * 2.6) for _ in range(2)]
wet = np.stack([fftconvolve(send[ch] * duck, irs[ch])[:N] for ch in range(2)]) * 0.09
mix = drums + music + wet
L = int(LOOP * SR)
out = mix[:, :L].copy()
out[:, :N - L] += mix[:, L:]
out = hp(out, 25)
low = lp(out, 120); out = out + 0.1 * low          # extra weight in the low end
out = np.tanh(1.4 * out / np.max(np.abs(out)))
out /= np.max(np.abs(out)) / 0.93
with wave.open(os.environ.get('OUT', 'zarakai.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out.T * 32767).astype('<i2').tobytes())
print('seconds', LOOP)
