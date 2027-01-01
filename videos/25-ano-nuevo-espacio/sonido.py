"""Mezcla efectos de sonido suaves (hechos por código) debajo de la voz: voz_sola.wav -> voz.wav.
Uso: python sonido.py   (dentro de la carpeta del video)"""
import re, json, wave, numpy as np
R = 44100
def leer(f):
    w = wave.open(f); return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
v = leer("voz_sola.wav"); n = len(v); fx = np.zeros(n + R * 4); rg = np.random.default_rng(25)
js = open("words.js", encoding="utf-8").read(); W = json.loads(re.search(r"WORDS=(\[.*?\]);\n", js, re.S).group(1))
M = json.loads(re.search(r"MARKS=(\{.*?\});", js).group(1)); nm = lambda x: re.sub(r"\W", "", x.lower())
T = lambda p, s: next(a / 1000 for x, a, _ in W if nm(x) == p.lower() and a / 1000 >= M[s] - .05)
def pon(t, x, g):
    i = max(0, int(t * R)); x = x[:len(fx) - i]; fx[i:i + len(x)] += x * g
def banda(x, a, b):
    F = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / R); F *= 1 / (1 + (a / np.maximum(f, 1)) ** 4) / (1 + (f / b) ** 4); y = np.fft.irfft(F, len(x)); return y / (abs(y).max() + 1e-9)
def trueno(d=1.3, hondo=1.):
    t = np.arange(int(d * R)) / R; g = banda(rg.normal(size=len(t)), 35, 420) * np.exp(-t * 5); s = np.sin(2 * np.pi * (58 * hondo * t - 16 * t * t)) * np.exp(-t * 7)
    c = np.zeros(len(t))
    for _ in range(45):
        i = int(R * rg.uniform(.15, d * .8)); k = min(260, len(t) - i); c[i:i + k] += rg.normal(size=k) * np.exp(-np.arange(k) / 45) * rg.uniform(.2, 1) * np.exp(-i / R * 1.8)
    return (g + .8 * s + .28 * banda(c, 1800, 9000)) * np.minimum(t / .004, 1)
def viento(d, pico=.6):
    t = np.linspace(0, 1, int(d * R)); e = np.where(t < pico, (t / pico) ** 2, ((1 - t) / (1 - pico)) ** 1.5); return banda(rg.normal(size=len(t)), 250, 2600) * e
def campana(f=392, d=3.):
    t = np.arange(int(d * R)) / R; return sum(a * np.sin(2 * np.pi * f * k * t) * np.exp(-t * q) for k, a, q in [(.5, .5, 1), (1, 1, 1.4), (1.19, .5, 2), (2, .45, 2.8), (2.74, .25, 4), (4.1, .12, 6)]) / 2.2
def tic(f=2200, d=.05):
    t = np.arange(int(d * R)) / R; return (np.sin(2 * np.pi * f * t) + .6 * rg.normal(size=len(t))) * np.exp(-t * 110)
def bip(f=1320, d=.11):
    t = np.arange(int(d * R)) / R; return np.sin(2 * np.pi * f * t) * np.minimum(1, np.minimum(t, d - t) / .01)
def fondo(a, b, g):  # zumbido grave del espacio
    t = np.arange(int((b - a) * R)) / R; e = np.minimum(1, np.minimum(t, (b - a) - t) / .5)
    pon(a, (np.sin(2 * np.pi * 55 * t) + .7 * np.sin(2 * np.pi * 82.6 * t + np.sin(t * .7)) + .35 * np.sin(2 * np.pi * 165.2 * t) * (.6 + .4 * np.sin(t * .9))) * e, g)
al = T("alguien", "S1"); en = T("en", "S6"); a27 = T("2027", "S6"); pe = T("pero", "S6"); ben = T("él", "S5"); cr = T("cruzando", "S5"); nu = T("nuevo", "S7"); gi = T("gigante", "S4")
for t, g in [(0, .30), (.28, .2), (.72, .2), (1.12, .24), (1.5, .2), (1.85, .22), (2.2, .28), (2.5, .26)]: pon(t, trueno(), g)
pon(al - .75, viento(1.1, .65), .30); fondo(al, M["S4"], .045); fondo(T("así", "S4"), ben, .045); fondo(cr, en, .045); fondo(pe, M["S8"] + 3, .04)
for t, g in [(.1, .17), (.55, .17), (1.05, .17)]: pon(M["S4"] + t, trueno(), g)
pon(gi - .45, trueno(1.6, .85), .34)
mi = T("miles", "S5")
for t in np.linspace(mi, ben - .1, 26): pon(t + rg.uniform(-.04, .04), trueno(.5, 1.4), .035)
L = int((cr - ben + .2) * R); ch = np.zeros(L)
for _ in range(620):
    i = rg.integers(0, L - 400); ch[i:i + 300] += rg.normal(size=300) * np.exp(-np.arange(300) / 30) * rg.uniform(.1, 1)
pon(ben, banda(ch, 2500, 12000) * np.minimum(1, np.arange(L) / 3000), .13); pon(cr - .1, viento(1.5, .5), .13)
pon(en + .25, campana(), .22); pon(a27 - .15, tic(1500), .2); pon(a27 + .05, tic(900, .08), .24); pon(a27, trueno(), .17); pon(a27 + .3, trueno(), .14)
for k in (0, .16): pon(pe - .1 + k, bip(), .05)
pon(nu, campana(784, 1.5), .09); pon(nu + .3, viento(1.3, .7), .13)
pon(M["S8"] + .1, viento(.5, .3), .12); pon(M["S8"] + .15, trueno(.4, 1.8), .14)
y = v * 1.0 + fx[:n]; y *= min(1, .97 / abs(y).max())
w = wave.open("voz.wav", "w"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((y * 32767).astype(np.int16).tobytes()); w.close()
db = lambda x: 20 * np.log10(np.sqrt(np.mean(x ** 2)) + 1e-9); print("voz %.1f dB · efectos %.1f dB" % (db(v), db(fx[:n])))
for a in range(0, int(n / R), 4): print(a, "%.0f %.0f" % (db(v[a * R:(a + 4) * R]), db(fx[a * R:min(n, (a + 4) * R)])), end=" | ")
