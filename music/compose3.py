"""Family Faceoff track 3: "Foster City vs Jersey City", a friendly diss track.

140 BPM half-time, G minor, 56 bars (exactly 96 s), loops seamlessly.
Rap verses trade between Jersey City (deep voice) and Foster City (higher voice);
the hooks and bridge are sung by a female voice, tuned to the melody and blended with a vocoder.
Needs espeak-ng and librosa.
"""
import os, subprocess, tempfile, wave
import numpy as np
import librosa
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly

SR = 44100
BPM = 140
BEAT = 60 / BPM
BAR = 4 * BEAT
S16 = BEAT / 4
rng = np.random.default_rng(140)

# ---------------- song map ----------------
SECTIONS = [('intro', 4), ('v1', 8), ('hook', 8), ('v2', 8), ('hook', 8), ('bridge', 4), ('v3', 8), ('outro', 8)]
SEC = []
for name, n in SECTIONS:
    SEC += [(name, i) for i in range(n)]
BARS = len(SEC)
LOOP = BARS * BAR
N = int((LOOP + 3.0) * SR)
T = np.arange(N) / SR

PROG = ['Gm', 'Eb', 'Bb', 'F']
HOOK_PROG = ['Gm', 'Eb', 'Bb', 'F', 'Gm', 'Eb', 'Bb', 'D']
CH = {'Gm': ['G', 'Bb', 'D'], 'Eb': ['Eb', 'G', 'Bb'], 'Bb': ['Bb', 'D', 'F'], 'F': ['F', 'A', 'C'], 'D': ['D', 'F#', 'A']}
NOTE = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'A': 9, 'Bb': 10, 'B': 11}
def midi(n): return 12 * (int(n[-1]) + 1) + NOTE[n[:-1]]
def hz(m): return 440 * 2 ** ((m - 69) / 12)
def chord_at(b):
    name, i = SEC[b]
    return HOOK_PROG[i % 8] if name in ('hook', 'outro') else PROG[i % 4]

drums = np.zeros((2, N)); music = np.zeros((2, N)); vox = np.zeros((2, N)); send = np.zeros((2, N))
kicks = []

def lp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def saw(f, n, ph=0.0): return 2 * ((np.arange(n) / SR * f + ph) % 1) - 1
def fade(x, a=0.003, r=0.01):
    e = np.ones(len(x)); na, nr = int(a * SR), min(len(x), int(r * SR))
    if na: e[:na] = np.linspace(0, 1, na)
    if nr: e[-nr:] *= np.linspace(1, 0, nr)
    return x * e
def put(bus, sig, t, pan=0.0, gain=1.0, rev=0.0):
    i = int(round(t * SR))
    if i >= N or i < 0: return
    sig = sig[:N - i]
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    for ch, g in ((0, l), (1, r)):
        bus[ch, i:i + len(sig)] += sig * g * gain
        send[ch, i:i + len(sig)] += sig * g * gain * rev

# ---------------- drums: half-time trap ----------------
def kick():
    n = int(0.5 * SR); t = np.arange(n) / SR
    f = 45 + 140 * np.exp(-t * 30)
    return np.tanh(2.4 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 6)) + hp(rng.standard_normal(n), 3000) * np.exp(-t * 400) * 0.3
def snare():
    n = int(0.4 * SR); t = np.arange(n) / SR
    return 0.5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t * 22) + bp(rng.standard_normal(n), 1200, 9000) * np.exp(-t * 11) * 0.9
def clap():
    n = int(0.35 * SR); t = np.arange(n) / SR
    e = sum(np.exp(-np.clip(t - d, 0, None) * 110) * (t >= d) for d in (0, .01, .02)) + np.exp(-np.clip(t - .03, 0, None) * 14) * (t >= .03)
    return bp(rng.standard_normal(n), 900, 7000) * e * 0.5
def hat(open_=False):
    n = int((0.2 if open_ else 0.04) * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 8000, 4) * np.exp(-t * (12 if open_ else 85))
def crash():
    n = int(3 * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 3500) * np.exp(-t * 1.3) * 0.5
K, SN, CL, HC, HO, CR = kick(), snare(), clap(), hat(), hat(True), crash()

for b, (name, i) in enumerate(SEC):
    t0 = b * BAR
    if i == 0 and name != 'intro':
        put(drums, CR, t0, 0.3, 0.5, 0.4)
    if name == 'intro' or name == 'bridge':
        if name == 'intro' and i >= 2:
            for s in range(0, 16, 4 if i == 2 else 2):
                put(drums, HC, t0 + s * S16, 0.3, 0.12, 0.1)
        continue
    big = name in ('hook', 'outro')
    for s in ([0, 7, 10] if not big else [0, 6, 7, 10, 14]):
        put(drums, K, t0 + s * S16, 0, 1, 0.03); kicks.append(t0 + s * S16)
    put(drums, SN, t0 + 8 * S16, 0, 0.75, 0.3)
    put(drums, CL, t0 + 8 * S16, 0.1, 0.6, 0.3)
    for s in range(16):          # 16th hats with 32nd-note rolls
        roll = (i % 2 == 1 and s in (12, 13)) or (i % 4 == 3 and s in (6, 7, 14, 15))
        put(drums, HC, t0 + s * S16, -0.3, 0.13 if s % 2 else 0.19, 0.05)
        if roll:
            put(drums, HC, t0 + (s + .5) * S16, -0.3, 0.12, 0.05)
    if big and i % 2:
        put(drums, HO, t0 + 14 * S16, 0.3, 0.2, 0.1)

# kick ducking for the music bus
since = np.full(N, 10.0)
for k in kicks:
    a = int(k * SR); z = min(N, a + int(0.5 * SR))
    since[a:z] = np.minimum(since[a:z], np.arange(z - a) / SR)
duck = 1 - 0.6 * np.exp(-since / 0.09)

# ---------------- 808 bass that follows the kick ----------------
for b, (name, i) in enumerate(SEC):
    if name in ('intro', 'bridge'):
        continue
    f = hz(midi(CH[chord_at(b)][0] + '1'))
    for s, d in ([(0, 6), (7, 3), (10, 6)] if name not in ('hook', 'outro') else [(0, 6), (6, 1), (7, 3), (10, 4), (14, 2)]):
        n = int(d * S16 * SR); t = np.arange(n) / SR
        glide = f * (1 + 0.5 * np.exp(-t * 40))
        x = np.sin(2 * np.pi * np.cumsum(glide) / SR)
        x = np.tanh(2.2 * x) * np.exp(-t * 1.2)
        put(music, fade(x, .002, .02) * 0.5, b * BAR + s * S16, 0, 1, 0)

# ---------------- heavy reese / growl in hooks and outro ----------------
raw = np.zeros(N); lfo = np.zeros(N)
for b, (name, i) in enumerate(SEC):
    if name not in ('hook', 'outro'):
        continue
    f = hz(midi(CH[chord_at(b)][0] + '2'))
    n = int(BAR * SR); a = int(b * BAR * SR)
    raw[a:a + n] += fade((saw(f, n) + saw(f * 1.012, n, .3) + saw(f * .988, n, .7)) / 3 + 0.4 * np.sign(np.sin(2 * np.pi * f * 2 * np.arange(n) / SR)), .003, .01)
    for beat in range(4):
        m = int(BEAT * SR); tt = np.arange(m) / SR
        rate = [1, 2, 1, 3][beat] if name == 'hook' else [2, 4, 2, 6][beat]
        lfo[a + beat * m:a + (beat + 1) * m] = 0.2 + 0.8 * (1 - np.cos(2 * np.pi * rate * tt / BEAT)) / 2
cuts = np.geomspace(100, 6000, 9)
bank = np.stack([lp(raw, c, 4) for c in cuts])
pos = lfo * (len(cuts) - 1); lo = np.floor(pos).astype(int); hi = np.minimum(lo + 1, len(cuts) - 1); fr = pos - lo
reese = bank[lo, np.arange(N)] * (1 - fr) + bank[hi, np.arange(N)] * fr
reese = hp(lp(np.tanh(3.5 * reese), 7000), 90) * 0.32
put(music, reese, 0, -0.1, 1, 0.05); put(music, np.roll(reese, int(.011 * SR)), 0, 0.15, 0.4, 0)

# ---------------- supersaw chords, plucks and pads ----------------
for b, (name, i) in enumerate(SEC):
    c = chord_at(b); t0 = b * BAR
    notes = [midi(x + '4') for x in CH[c]]
    if name in ('hook', 'outro'):
        for s, d in ((0, 3), (3, 3), (6, 2), (8, 3), (11, 3), (14, 2)):
            n = int(d * S16 * SR * 0.9)
            x = sum(saw(hz(m) * dt, n, rng.uniform()) for m in notes + [notes[0] - 12] for dt in (.993, 1, 1.007))
            put(music, lp(x, 4200) * np.exp(-np.arange(n) / SR * 4) * 0.032, t0 + s * S16, rng.uniform(-.4, .4), 1, 0.3)
    else:
        n = int(BAR * 1.02 * SR); t = np.arange(n) / SR
        x = sum(saw(hz(m) * dt, n, rng.uniform()) for m in notes for dt in (.995, 1.005))
        x = lp(x, 1300) * np.minimum(1, t / .15) * np.minimum(1, (n / SR - t) / .15)
        put(music, x * (0.03 if name not in ('intro', 'bridge') else 0.045), t0, 0, 1, 0.5)
        if name in ('v1', 'v2', 'v3'):   # dark bell plucks
            for s in (0, 3, 6, 10):
                m = notes[[0, 2, 1, 2][[0, 3, 6, 10].index(s)]] + 12
                n2 = int(0.5 * SR); t2 = np.arange(n2) / SR
                x2 = (np.sin(2 * np.pi * hz(m) * t2) + 0.3 * np.sin(2 * np.pi * hz(m) * 3.01 * t2)) * np.exp(-t2 * 7)
                put(music, x2 * 0.08, t0 + s * S16, 0.35, 1, 0.45)

# risers into each hook and the outro
for b, (name, i) in enumerate(SEC):
    if i == 0 and name in ('hook', 'outro'):
        n = int(2 * BAR * SR); t = np.arange(n) / SR; k = t / t[-1]
        x = hp(rng.standard_normal(n), 1500) * k ** 2 * 0.25 + np.sin(2 * np.pi * np.cumsum(150 * 10 ** k) / SR) * k ** 3 * 0.15
        put(drums, x, (b - 2) * BAR, 0, 1, 0.4)

# ---------------- voices ----------------
tmp = tempfile.mkdtemp()
def say(text, voice, pitch, speed, amp=180):
    p = os.path.join(tmp, 'v.wav')
    subprocess.run(['espeak-ng', '-v', voice, '-p', str(pitch), '-s', str(speed), '-a', str(amp), '-w', p, text], check=True)
    with wave.open(p) as w:
        sr = w.getframerate(); x = np.frombuffer(w.readframes(w.getnframes()), '<i2') / 32768
    x = resample_poly(x, SR, sr)
    idx = np.where(np.abs(x) > 0.02)[0]
    x = x[idx[0]:idx[-1] + 1] if len(idx) else x
    return x / (np.max(np.abs(x)) + 1e-9)

def rap_line(text, voice, pitch, length):
    """Speak a line, retuning the speaking rate until it fills `length` seconds."""
    sp = 230
    for _ in range(4):
        x = say(text, voice, pitch, sp)
        d = len(x) / SR
        if abs(d - length) < 0.06:
            break
        sp = int(np.clip(sp * d / length, 120, 450))
    if len(x) / SR > length * 1.04:
        x = librosa.effects.time_stretch(x, rate=len(x) / SR / length)
    return x

def rapper(x, deep):
    x = hp(x, 110 if deep else 160)
    if deep:
        x = x + 0.35 * lp(x, 600)
    y = np.tanh(2.0 * x) * 0.55
    return fade(y, .003, .03)

JC = dict(voice='en-us', pitch=22)          # Jersey City: deep
FC = dict(voice='en-us+m7', pitch=62)       # Foster City: higher
def rap(b0, lines):
    for k, (who, text) in enumerate(lines):
        v = JC if who == 'JC' else FC
        x = rapper(rap_line(text, v['voice'], v['pitch'], BAR * 0.92), who == 'JC')
        pan = -0.15 if who == 'JC' else 0.15
        put(vox, x, (b0 + k) * BAR + 0.02, pan, 0.95, 0.12)
        put(vox, x, (b0 + k) * BAR + 0.035, -pan, 0.3, 0)   # double

V1 = [('JC', 'Yo! Jersey City calling, PATH train rolling deep'),
      ('JC', 'Foster City quiet, whole town fast asleep'),
      ('JC', 'Manhattan in our window, skyline every night'),
      ('JC', 'You got ducks in a lagoon and you are in bed by nine, right?'),
      ('JC', 'India Square is spicy, dosa on Newark Ave'),
      ('JC', 'Your big night out is a walk around the bay. How sad!'),
      ('JC', 'We built different, Hudson in our veins'),
      ('JC', 'You just ride a bike, while we ride the trains!')]
V2 = [('FC', 'Foster City answering, sunshine on the bay'),
      ('FC', 'Jersey, check the weather, it is been snowing since May'),
      ('FC', 'Silicon Valley neighbors, building what is next'),
      ('FC', 'You are stuck on the turnpike sending angry texts'),
      ('FC', 'Lagoons at the sunset, paddle boards and peace'),
      ('FC', 'Your parking is a war zone, someone call the police!'),
      ('FC', 'We are calm, we are sunny, we are doing just fine'),
      ('FC', 'While you are sitting in the Holland Tunnel line!')]
V3 = [('JC', 'Pizza by the slice, best bagels on the coast'),
      ('FC', 'Bay weather all year, now who is bragging the most?'),
      ('JC', 'Liberty in our backyard, lady with the torch'),
      ('FC', 'Golden Gate is down the road, sitting on our porch'),
      ('JC', 'East coast hustle, never gonna stop'),
      ('FC', 'West coast chill, but we are still on top'),
      ('JC', 'Alright, Foster City, you are cool, I guess'),
      ('FC', 'Family Faceoff night. Put it to the test!')]

# ---------------- sung female parts ----------------
SINGER = dict(voice='en-us+Annie', pitch=60)
def sing(word, note, beats):
    x = say(word, SINGER['voice'], SINGER['pitch'], 120)
    try:
        f, vf, _ = librosa.pyin(x, fmin=120, fmax=600, sr=SR, frame_length=2048)
        f0 = np.nanmedian(f[vf]) if np.any(vf) else 220.0
    except Exception:
        f0 = 220.0
    target = hz(midi(note))
    x = librosa.effects.pitch_shift(x, sr=SR, n_steps=12 * np.log2(target / f0))
    length = beats * BEAT * 0.97
    rate = len(x) / SR / length
    x = librosa.effects.time_stretch(x, rate=float(np.clip(rate, 0.25, 3.0)))[:int(length * SR)]
    n = len(x); t = np.arange(n) / SR
    # vocoder layer: the same word on a clean saw at the exact note, for a smooth in-tune tone
    car = sum(saw(target * d, n, rng.uniform()) for d in (0.996, 1, 1.004)) * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * t))
    bands = np.geomspace(180, 8000, 18); voc = np.zeros(n)
    for a, b2 in zip(bands[:-1], bands[1:]):
        voc += bp(car, a, b2) * lp(np.abs(bp(x, a, b2)), 50)
    voc /= np.max(np.abs(voc)) + 1e-9
    y = hp(0.6 * x / (np.max(np.abs(x)) + 1e-9) + 0.55 * voc, 140)
    y = fade(y, 0.01, min(0.12, length / 3))
    return y

def melody(b0, phrase, gain=0.42):
    t = b0 * BAR
    for word, note, beats in phrase:
        if word:
            y = sing(word, note, beats)
            put(vox, y, t, 0, gain, 0.55)
            put(vox, y, t + 0.018, 0.4, gain * 0.25, 0.3)
        t += beats * BEAT

HOOK = [('East', 'D5', 1), ('coast', 'D5', 1), ('lights', 'F5', 2),
        ('west', 'C5', 1), ('coast', 'C5', 1), ('tide', 'Bb4', 2),
        ('two', 'G4', .5), ('little', 'Bb4', .5), ('cities', 'D5', 1), ('both', 'D5', 1), ('full', 'Eb5', .5), ('of', 'D5', .5),
        ('pride', 'C5', 3), ('', 'C5', 1),
        ('sing', 'D5', 1), ('it', 'D5', .5), ('loud', 'F5', 1.5), ('from', 'G5', 1),
        ('shore', 'F5', 1), ('to', 'D5', 1), ('shore', 'C5', 2),
        ('whose', 'Bb4', 1), ('the', 'C5', .5), ('city', 'D5', 1.5), ('we', 'C5', 1),
        ('love', 'Bb4', 1), ('more', 'A4', 3)]
BRIDGE = [('bay', 'D5', 1), ('fog', 'Eb5', 1), ('rolls', 'D5', 2),
          ('Hudson', 'C5', 1), ('glows', 'Bb4', 3),
          ('home', 'G4', 1), ('is', 'Bb4', .5), ('where', 'C5', .5), ('the', 'D5', 1), ('family', 'Eb5', 1),
          ('goes', 'D5', 4)]
INTRO = [('Foster', 'D5', 2), ('City', 'Bb4', 6), ('Jersey', 'F5', 2), ('City', 'D5', 6)]

starts = {}
for b, (name, i) in enumerate(SEC):
    if i == 0:
        starts.setdefault(name, []).append(b)
melody(starts['intro'][0], INTRO, 0.4)
rap(starts['v1'][0], V1)
for b in starts['hook']:
    melody(b, HOOK, 0.45)
rap(starts['v2'][0], V2)
melody(starts['bridge'][0], BRIDGE, 0.45)
rap(starts['v3'][0], V3)
# outro: the hook again, quieter, with crowd chant ad-libs
melody(starts['outro'][0], HOOK, 0.33)
for k in range(8):
    who = 'J. C.!' if k % 2 == 0 else 'F. C.!'
    x = rapper(say(who, 'en-us', 35 if k % 2 == 0 else 60, 170), True)
    put(vox, x, (starts['outro'][0] + k) * BAR + 3 * BEAT, -0.5 if k % 2 == 0 else 0.5, 0.45, 0.3)

# ---------------- mix ----------------
vox_env = lp(np.abs(vox[0] + vox[1]), 8)
vduck = 1 - 0.35 * np.clip(vox_env / (np.max(vox_env) + 1e-9) * 3, 0, 1)   # make room for the voices
music *= duck * vduck
ir_n = int(2.2 * SR); t = np.arange(ir_n) / SR
irs = [lp(rng.standard_normal(ir_n), 6000) * np.exp(-t * 2.8) for _ in range(2)]
wet = np.stack([fftconvolve(send[ch], irs[ch])[:N] for ch in range(2)]) * 0.08
mix = drums + music + vox * 1.1 + wet
L = int(LOOP * SR)
out = mix[:, :L].copy(); out[:, :N - L] += mix[:, L:]
out = hp(out, 25)
out = np.tanh(1.3 * out / np.max(np.abs(out)))
out /= np.max(np.abs(out)) / 0.93
with wave.open(os.environ.get('OUT', 'diss.wav'), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((out.T * 32767).astype('<i2').tobytes())
print('seconds', round(LOOP, 3))
