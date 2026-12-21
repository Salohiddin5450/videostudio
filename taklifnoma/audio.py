# Taklifnoma uchun original musiqa + ovoz effektlari (faqat numpy, mualliflik huquqi muammosi yo'q).
# Ishlatish: python3 taklifnoma/audio.py taklifnoma/audio3.wav [sfx]
# Vaqtlar template3.html animatsiyasiga moslangan (17 s).
import sys, wave
import numpy as np

SR = 44100
T = 17.0
N = int(SR * T)
rng = np.random.default_rng(5)
mus = np.zeros((N, 2))
sfx = np.zeros((N, 2))

def midi(m): return 440.0 * 2 ** ((m - 69) / 12)

def add(buf, x, t0, gain=1.0, pan=0.0):
    i = int(t0 * SR)
    if i < 0: x, i = x[-i:], 0
    if i >= N: return
    x = x[: N - i] * gain
    l, r = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    buf[i:i + len(x), 0] += x * l * 1.414
    buf[i:i + len(x), 1] += x * r * 1.414

def piano(f, dur=3.0, vel=1.0):
    t = np.arange(int(SR * dur)) / SR
    x = np.zeros_like(t)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 12000: break
        x += (1 / k ** 1.4) * np.sin(2 * np.pi * fk * t + k) * np.exp(-t * (1.1 + 0.55 * k) * (0.6 + f / 900))
    att = np.minimum(1, t / 0.004)
    return x * att * vel * 0.32

def bell(f, dur=2.5, vel=1.0):
    t = np.arange(int(SR * dur)) / SR
    x = np.zeros_like(t)
    for r, a, d in [(1, 1, 2.2), (2.76, .45, 3.5), (5.4, .25, 5), (8.93, .12, 7)]:
        x += a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d)
    return x * np.minimum(1, t / 0.002) * vel * 0.18

def pad(freqs, dur, vel=1.0):
    t = np.arange(int(SR * dur)) / SR
    x = np.zeros_like(t)
    for f in freqs:
        for det in (-0.25, 0.0, 0.25):
            for k in range(1, 6):
                x += (1 / k) * np.sin(2 * np.pi * f * k * (1 + det / 100) * t + rng.random() * 6.28) * (0.5 ** (k - 1))
    env = np.minimum(1, t / 0.9) * np.minimum(1, (dur - t) / 0.9)
    return x * env * vel * 0.018

# ---------- MUSIQA: romantik pianino, akkordlar har 1.6 s (yurak urishiga mos) ----------
C, D, E, F, G, A, B = 60, 62, 64, 65, 67, 69, 71
chords = [  # (bas, akkord notalari, melodiya)
    (C - 12, [C, E, G], [E + 12, None]),
    (B - 24, [D, G, B - 12], [D + 12, None]),
    (A - 24, [C, E, A - 12], [C + 12, E + 12]),
    (F - 24, [C, F, A - 12], [A, C + 12]),
    (C - 12, [C, E, G], [G + 12, E + 12]),
    (G - 24, [D, G, B - 12], [D + 12, B]),
    (A - 24, [C, E, A - 12], [C + 12, E + 12]),
    (F - 24, [C, F, A - 12], [F + 12, E + 12]),
    (D - 12, [D, F, A - 12], [D + 12, F + 12]),
    (G - 24, [D, G, B - 12], [D + 12, B]),
    (C - 12, [C, E, G], [C + 12, None]),
]
STEP = 1.6
for i, (bass, ch, mel) in enumerate(chords):
    t0 = i * STEP
    full = t0 >= 3.2           # kirishda yumshoqroq
    v = 1.0 if full else 0.6
    add(mus, piano(midi(bass), 3.5, 0.9 * v), t0, pan=-0.2)
    add(mus, pad([midi(n) for n in ch], STEP + 1.0, 1.0), t0 - 0.2)
    arp = ch + [ch[1] + 12] if full else ch
    for j, n in enumerate(arp):
        add(mus, piano(midi(n + 12 if not full else n), 2.0, 0.42 * v), t0 + j * STEP / len(arp), pan=0.25 - 0.15 * j)
    if full or i == 1:
        for j, m in enumerate(mel):
            if m is not None:
                add(mus, piano(midi(m + 12), 2.4, 0.55), t0 + j * STEP / 2, pan=0.1)
# kirishda musiqa qutisi uchqunlari
for k, m in enumerate([G + 24, E + 24, C + 36, G + 24, E + 36, D + 36]):
    add(mus, bell(midi(m), 2.0, 0.5), 0.4 + k * 0.45, pan=(-1) ** k * 0.4)

# ---------- SFX ----------
def onepole(x, a):
    y = np.empty_like(x); s = 0.0
    for i, v in enumerate(x):
        s += a * (v - s); y[i] = s
    return y

# dengiz to'lqinlari (fon), kirishda balandroq
sec = int(SR * T)
wn = rng.standard_normal(sec)
brown = np.cumsum(wn); brown -= np.convolve(brown, np.ones(4000) / 4000, 'same'); brown /= np.abs(brown).max()
tt = np.arange(sec) / SR
waves = 0.55 + 0.45 * np.sin(2 * np.pi * 0.11 * tt) ** 2 + 0.2 * np.sin(2 * np.pi * 0.37 * tt + 1)
hiss = onepole(rng.standard_normal(sec) * 0.3, 0.08)
sea = (brown * 0.7 + hiss) * waves
level = 0.22 - 0.15 * np.clip((tt - 2.8) / 1.2, 0, 1)
seaL = sea * level; seaR = np.roll(sea, 900) * level
sfx[:, 0] += seaL; sfx[:, 1] += seaR

# whoosh (yurak chizilganda)
def whoosh(dur=1.2, f0=0.02, f1=0.35):
    n = int(SR * dur); x = rng.standard_normal(n)
    a = np.linspace(f0, f1, n) ** 1.5
    y = np.empty(n); s1 = s2 = 0.0
    for i in range(n):
        s1 += a[i] * (x[i] - s1); s2 += a[i] * (s1 - s2); y[i] = s1 - s2 * 0.6
    t = np.arange(n) / n
    return y * np.sin(np.pi * t) ** 2 * 0.9
add(sfx, whoosh(1.3), 2.5, 0.8, pan=-0.3)

# yurak to'lganda: past "bum" + qo'ng'iroqcha
def boom(dur=1.0):
    t = np.arange(int(SR * dur)) / SR
    f = 62 * np.exp(-t * 2.2) + 38
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5) * np.minimum(1, t / 0.005)
add(sfx, boom(), 3.6, 0.55)
for k, m in enumerate([C + 36, G + 36, E + 48]):
    add(sfx, bell(midi(m), 2.5, 0.9), 3.62 + k * 0.06, pan=(k - 1) * 0.5)

# yurak urishi
def thump(f=55, dur=0.25):
    t = np.arange(int(SR * dur)) / SR
    return np.sin(2 * np.pi * f * t) * np.exp(-t * 18) * np.minimum(1, t / 0.003)
for b in [4.6, 6.2, 7.8]:
    add(sfx, thump(58), b, 0.45); add(sfx, thump(50), b + 0.18, 0.32)

# sehrli uchqun glissando (ismlar yozilganda va oxirida)
penta = [0, 2, 4, 7, 9]
def sparkle(t0, n=14, span=1.4, base=C + 24, vel=0.6):
    for k in range(n):
        m = base + 12 * (k // 5) + penta[k % 5]
        add(sfx, bell(midi(m), 1.6, vel * (0.6 + 0.4 * k / n)), t0 + span * (k / n) ** 0.85, pan=np.sin(k) * 0.7)
sparkle(6.9, 14, 1.6)
sparkle(12.5, 10, 1.4, C + 31, 0.45)

# kartochkalar "pop"
def pop(f):
    t = np.arange(int(SR * 0.12)) / SR
    return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.2 * np.exp(-t * 60))) / SR) * np.exp(-t * 35)
for k, a in enumerate([8.9, 9.2, 9.5]):
    add(sfx, pop(midi(G + 12 + 5 * k)), a + 0.05, 0.35, pan=(k - 1) * 0.6)
add(sfx, bell(midi(E + 36), 2.5, 0.8), 10.7, pan=0.2)

# ---------- reverb + miks ----------
def reverb(x, sec=2.4, wet=0.28):
    n = int(SR * sec); t = np.arange(n) / SR
    out = np.empty_like(x)
    for c in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 3.0 / sec * 2.3); ir[0] = 0
        L = len(x) + n
        y = np.fft.irfft(np.fft.rfft(x[:, c], L) * np.fft.rfft(ir, L), L)[: len(x)]
        y /= np.abs(y).max() + 1e-9
        out[:, c] = x[:, c] + wet * y * np.abs(x[:, c]).max()
    return out

if len(sys.argv) > 2 and sys.argv[2] == 'sfx':   # faqat effektlar (boshqa qo'shiq ostiga qo'yish uchun)
    mix = reverb(sfx, 1.6, 0.18)
else:
    mix = reverb(mus, 2.6, 0.35) * 0.9 + reverb(sfx, 1.6, 0.18) * 0.8
fade_in = np.minimum(1, tt / 0.5)[:, None]
fade_out = np.clip((T - tt) / 1.6, 0, 1)[:, None]
mix *= fade_in * fade_out
mix /= np.abs(mix).max() / 0.89
mix = np.tanh(mix * 1.1) / np.tanh(1.1)
pcm = (mix * 32000).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', sys.argv[1])
