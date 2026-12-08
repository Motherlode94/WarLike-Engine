#!/usr/bin/env python3
# WarLike Originals · Horreur (HOR.01): synthesises every sound of the collection from scratch (no sample, no recording):
# glottal pulses through formant filters for the voices, filtered noise for breath, steps, cloth and fire, tuned partials
# for drones and stingers. Deterministic (fixed seeds). Writes assets/free/warlike/horror/audio/<name>.ogg (mono, 44.1 kHz,
# Vorbis) and assets/free/warlike/horror/audio.json in the format of the other audio registries.
# Usage: python3 scripts/assets/build-warlike-horror-sounds.py     (needs numpy, scipy and ffmpeg with libvorbis)
import os, json, hashlib, subprocess, tempfile, wave
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
SR = 44100
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
DIR = 'assets/free/warlike/horror'
OUT = os.path.join(ROOT, DIR, 'audio')
T = lambda d: np.arange(int(SR * d)) / SR
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, 'lowpass', fs=SR, output='sos'), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, 'highpass', fs=SR, output='sos'), x)
def env(n, a=.02, r=.1, curve=1.0):
    e = np.ones(n); A = min(n, max(1, int(SR * a))); R = min(n, max(1, int(SR * r)))
    e[:A] = np.linspace(0, 1, A) ** curve; e[-R:] *= np.linspace(1, 0, R) ** curve; return e
def points(n, pts):
    """Piecewise-linear curve over n samples from [(position 0..1, value)]."""
    return np.interp(np.linspace(0, 1, n), [p for p, _ in pts], [v for _, v in pts])
def smooth_noise(rng, n, rate):
    """Slow random curve in -1..1 (rate = changes per second)."""
    k = max(2, int(n / SR * rate) + 2); return np.interp(np.linspace(0, k - 1, n), np.arange(k), rng.uniform(-1, 1, k))
def resonator(x, f, bw):
    r = np.exp(-np.pi * bw / SR); c = 2 * r * np.cos(2 * np.pi * f / SR)
    return lfilter([1 - r], [1, -c, r * r], x)
def voice(rng, d, pitch, formants, rough=.25, breath=.15, vibrato=0, drift=.08):
    """Glottal source (jittered pulse train) through parallel formants, plus breath noise."""
    n = int(SR * d); f0 = points(n, pitch) * (1 + drift * smooth_noise(rng, n, 9) + rough * .5 * smooth_noise(rng, n, 60))
    if vibrato: f0 = f0 * (1 + .04 * np.sin(2 * np.pi * vibrato * T(d)))
    ph = np.cumsum(f0) / SR; saw = 2 * (ph % 1) - 1; src = saw * (1 - rough) + rough * np.sign(np.sin(np.pi * ph)) * saw ** 2
    src = lp(src, 3200) + breath * hp(rng.normal(0, 1, n), 900) * .5
    out = np.zeros(n)
    for f, bw, g in formants: out += g * resonator(src, f, bw)
    return out
def noise_burst(rng, d, lo, hi, a=.005, r=.08, order=2): n = int(SR * d); return bp(rng.normal(0, 1, n), lo, hi, order) * env(n, a, r, 2)
def place(buf, x, at):
    i = int(SR * at); j = min(len(buf), i + len(x)); buf[i:j] += x[:j - i]; return buf
def reverb(rng, x, d=.9, mix=.25, tone=2400):
    n = int(SR * d); ir = lp(rng.normal(0, 1, n), tone) * np.exp(-np.linspace(0, 6, n)); wet = np.pad(fftconvolve(x, ir), (0, 1))
    dry = np.concatenate([x, np.zeros(n)]); return dry + mix * wet / (np.abs(wet).max() + 1e-9) * np.abs(x).max()
def loopable(x, fade=.5):
    """Cross-fades the tail into the head so the sound loops without a click."""
    f = int(SR * fade); head, body, tail = x[:f], x[f:-f], x[-f:]; w = np.linspace(0, 1, f)
    return np.concatenate([head * w + tail * (1 - w), body])
AH = [(650, 90, 1), (1080, 110, .5), (2500, 160, .15)]; OH = [(420, 80, 1), (800, 100, .45), (2400, 170, .1)]
UH = [(320, 70, 1), (700, 90, .3), (2200, 180, .06)]; EE = [(360, 80, 1), (2100, 140, .4), (2900, 200, .2)]
RR = [(480, 120, 1), (1250, 160, .55), (1700, 200, .3)]
def groan(seed, f0, f1, d, formants, rough=.3):
    rng = np.random.default_rng(seed); n = int(SR * d)
    return voice(rng, d, [(0, f0 * .9), (.3, f0), (1, f1)], formants, rough, .2) * env(n, .12, .35) * (1 + .3 * smooth_noise(rng, n, 14))
def snarl(seed, f0, d=.7):
    rng = np.random.default_rng(seed); n = int(SR * d); v = voice(rng, d, [(0, f0), (.2, f0 * 1.5), (1, f0 * .8)], RR, .6, .35)
    return v * env(n, .03, .2) * (.6 + .4 * np.sign(np.sin(2 * np.pi * 31 * T(d))))
def shriek(seed, f0, f1, d, wobble=0):
    rng = np.random.default_rng(seed); n = int(SR * d); v = voice(rng, d, [(0, f0 * .6), (.12, f0), (.7, f1), (1, f1 * .7)], EE, .45, .3, wobble)
    return hp(v, 300) * env(n, .02, .25) + .25 * noise_burst(rng, d, 2500, 7000, .02, .3)
def step(seed, lo, hi, d=.22, thump=70, drag=0):
    rng = np.random.default_rng(seed); x = np.zeros(int(SR * (d + drag + .1)))
    if drag: place(x, noise_burst(rng, drag, 900, 3800, drag * .6, .05) * .5, 0)
    place(x, noise_burst(rng, d, lo, hi, .003, d * .8), drag)
    t = T(.12); place(x, np.sin(2 * np.pi * thump * t * (1 - 1.5 * t)) * np.exp(-t * 40) * .9, drag); return x
def swish(seed, d, f0, f1, q=.5):
    rng = np.random.default_rng(seed); n = int(SR * d); nz = rng.normal(0, 1, n); f = points(n, [(0, f0), (.5, f1), (1, f0 * .8)]); out = np.zeros(n); B = 2048
    for i in range(0, n, B):
        c = f[min(n - 1, i + B // 2)]; out[i:i + B] = bp(nz, c * (1 - q / 2), c * (1 + q / 2))[i:i + B]
    return out * np.sin(np.pi * np.linspace(0, 1, n)) ** 2
def crackle(seed, d, rate=40, lo=1500, hi=9000):
    rng = np.random.default_rng(seed); n = int(SR * d); x = np.zeros(n)
    for at in np.sort(rng.uniform(0, d - .03, int(rate * d))): place(x, noise_burst(rng, rng.uniform(.004, .02), lo, hi, .0005, .01) * rng.uniform(.2, 1) ** 2, at)
    return x
def creak(seed, d, f0, f1):
    rng = np.random.default_rng(seed); n = int(SR * d); f = points(n, [(0, f0), (.4, f1), (.7, f0 * 1.2), (1, f1 * .9)]) * (1 + .1 * smooth_noise(rng, n, 25))
    ph = np.cumsum(f) / SR; stick = (ph % 1 < .18) * 1.0; x = sum(g * resonator(stick - stick.mean(), fr, 90) for fr, g in ((520, 1), (1180, .7), (2350, .4)))
    return x * env(n, .05, .2) * (.7 + .3 * smooth_noise(rng, n, 8))
def drone(seed, d, base, partials, lfo=.13):
    rng = np.random.default_rng(seed); t = T(d); x = np.zeros(len(t))
    for k, g in partials: x += g * np.sin(2 * np.pi * base * k * t * (1 + .002 * rng.uniform(-1, 1)) + rng.uniform(0, 6.28)) * (.7 + .3 * np.sin(2 * np.pi * lfo * rng.uniform(.5, 1.5) * t + rng.uniform(0, 6.28)))
    return x
def make():
    R = np.random.default_rng; S = {}
    S['groan-low-1'] = ('Râle grave 1', 'voice', groan(11, 78, 62, 1.7, OH))
    S['groan-low-2'] = ('Râle grave 2', 'voice', groan(12, 92, 70, 2.1, UH, .4))
    S['groan-high-1'] = ('Râle aigu', 'voice', groan(13, 190, 150, 1.5, AH, .35))
    S['snarl-1'] = ('Grognement d\'alerte', 'voice', snarl(21, 95))
    S['snarl-2'] = ('Grognement d\'attaque', 'voice', snarl(22, 120, .55))
    S['growl-deep'] = ('Grondement profond', 'voice', lp(snarl(23, 52, 1.6), 1400) * 1.4)
    S['shriek-short'] = ('Cri strident court', 'voice', shriek(31, 520, 760, .7))
    S['screech'] = ('Hurlement de goule', 'voice', reverb(R(32), shriek(32, 640, 980, 1.3, 11), .7, .2))
    rng = R(41); n = int(SR * 1.4); S['wheeze'] = ('Souffle sifflant', 'voice', (bp(rng.normal(0, 1, n), 900, 2600) * .6 + .4 * voice(rng, 1.4, [(0, 140), (1, 110)], UH, .7, .8)) * np.sin(np.pi * np.linspace(0, 1, n)) ** 1.5)
    rng = R(42); x = np.zeros(int(SR * 2.6))
    for at, dd, g in ((0, 1.1, 1), (1.3, 1.2, .8)): place(x, lp(rng.normal(0, 1, int(SR * dd)), 700 if g == 1 else 480) * np.sin(np.pi * np.linspace(0, 1, int(SR * dd))) ** 2 * g, at)
    S['breath-heavy'] = ('Respiration lourde', 'voice', x)
    rng = R(43); S['grunt-hit'] = ('Grognement de douleur', 'voice', voice(rng, .32, [(0, 150), (.3, 120), (1, 80)], AH, .5, .3) * env(int(SR * .32), .01, .2))
    rng = R(44); n = int(SR * 2.4); v = voice(rng, 2.4, [(0, 110), (.5, 80), (1, 48)], UH, .7, .5) * points(n, [(0, 0), (.08, 1), (.6, .5), (1, 0)])
    S['death-rattle'] = ('Râle d\'agonie', 'voice', v * (.55 + .45 * np.sign(np.sin(2 * np.pi * points(n, [(0, 24), (1, 9)]) * T(2.4)))))
    rng = R(45); n = int(SR * 2.2); S['whisper'] = ('Chuchotement', 'voice', sum(g * resonator(rng.normal(0, 1, n), f, b) for f, b, g in ((700, 200, 1), (1500, 260, .8), (2600, 300, .5))) * np.abs(smooth_noise(rng, n, 7)) ** 1.5 * env(n, .1, .3))
    rng = R(46); n = int(SR * 6); ch = sum(voice(R(46 + i), 6, [(0, f), (1, f)], OH, .08, .05, 4.5 + i * .4, .01) for i, f in enumerate((73.4, 110, 146.8)))
    S['chant-drone'] = ('Psalmodie (boucle)', 'ambience', loopable(lp(ch, 1800) * (.8 + .2 * smooth_noise(rng, n, 1))))
    rng = R(51); x = np.zeros(int(SR * .45)); place(x, noise_burst(rng, .07, 1200, 5200, .001, .05), 0); place(x, noise_burst(rng, .2, 250, 1400, .005, .15) * .8, .05)
    place(x, np.sin(2 * np.pi * 90 * T(.1)) * np.exp(-T(.1) * 45), .0); S['bite'] = ('Morsure', 'attack', x)
    S['claw-swipe'] = ('Coup de griffes', 'attack', swish(52, .32, 1400, 5200) + .5 * np.pad(crackle(53, .1, 120, 2500, 8000), (int(SR * .12), int(SR * .1)))[:int(SR * .32)])
    S['blade-swing'] = ('Lame fendant l\'air', 'attack', swish(54, .38, 900, 3600, .35))
    rng = R(55); x = np.zeros(int(SR * .6)); place(x, swish(55, .16, 800, 2600), 0); t = T(.4)
    place(x, noise_burst(rng, .09, 150, 1800, .001, .08) * 1.4 + np.sin(2 * np.pi * 62 * t[:int(SR * .09)]) * 1.2, .15); place(x, sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t * dk) for f, g, dk in ((1870, .3, 14), (3140, .2, 20), (4620, .1, 28))), .15)
    S['cleaver-chop'] = ('Coup de hachoir', 'attack', x)
    S['step-drag-1'] = ('Pas traînant 1', 'step', step(61, 200, 1600, .2, 65, .28)); S['step-drag-2'] = ('Pas traînant 2', 'step', step(62, 240, 1900, .18, 72, .22))
    S['step-bare-1'] = ('Pas nu 1', 'step', step(63, 300, 2400, .1, 85) * .8); S['step-bare-2'] = ('Pas nu 2', 'step', step(64, 340, 2800, .09, 92) * .8)
    S['step-heavy-1'] = ('Pas lourd 1', 'step', step(65, 90, 900, .26, 48) * 1.2); S['step-heavy-2'] = ('Pas lourd 2', 'step', step(66, 100, 1000, .24, 52) * 1.2)
    S['straw-rustle'] = ('Froissement de paille', 'foley', crackle(71, .9, 140, 2500, 10000) * np.sin(np.pi * np.linspace(0, 1, int(SR * .9))) + .3 * swish(72, .9, 3000, 6000))
    S['creak-wood'] = ('Craquement de bois', 'foley', creak(73, 1.1, 38, 22))
    S['door-creak'] = ('Porte qui grince', 'foley', reverb(R(74), creak(74, 2.2, 55, 30), .8, .2))
    rng = R(75); x = np.zeros(int(SR * 1.6))
    for at in np.sort(rng.uniform(0, 1.3, 26)): t = T(.18); place(x, sum(np.sin(2 * np.pi * f * t) * np.exp(-t * 30) for f in rng.uniform(1800, 6500, 3)) * rng.uniform(.2, 1), at)
    S['chain-rattle'] = ('Chaîne qui cliquette', 'foley', x)
    S['ember-crackle'] = ('Braises (boucle)', 'ambience', loopable(crackle(76, 4, 22, 900, 7000) + .25 * lp(R(77).normal(0, 1, SR * 4), 500), .4))
    rng = R(81); n = SR * 10; w = sum(bp(rng.normal(0, 1, n), c * .8, c * 1.25) * (.5 + .5 * smooth_noise(rng, n, .6)) ** 2 * g for c, g in ((260, 1), (520, .6), (1100, .3)))
    S['ambience-wind'] = ('Vent dans les ruines (boucle)', 'ambience', loopable(w, 1.2))
    d1 = drone(82, 12, 41.2, ((1, 1), (2.01, .5), (2.83, .35), (4.24, .2), (5.9, .1)))
    S['ambience-drone'] = ('Nappe d\'angoisse (boucle)', 'ambience', loopable(d1 + .15 * lp(R(83).normal(0, 1, len(d1)), 300), 1.5))
    rng = R(84); n = SR * 6; fl = sum(voice(R(84 + i), 6, [(0, f), (1, f * 1.03)], [(1400, 300, 1), (2800, 400, .5)], .1, 0, 3 + i, .15) * (.5 + .5 * smooth_noise(R(90 + i), n, 1.5)) for i, f in enumerate((182, 205, 233, 171)))
    S['flies'] = ('Mouches (boucle)', 'ambience', loopable(hp(fl, 500), .6))
    x = np.zeros(int(SR * 1.0)); t = T(.22)
    for at, g in ((0, 1), (.3, .7)): place(x, np.sin(2 * np.pi * 52 * t * (1 - .9 * t)) * np.exp(-t * 22) * g, at)
    S['heartbeat'] = ('Battement de cœur (boucle)', 'ambience', lp(x, 220) * 2)
    rng = R(85); t = T(2.2); hit = sum(g * np.sin(2 * np.pi * f * t) for f, g in ((55, 1), (58.3, .8), (82.4, .5), (116.5, .4), (123.5, .35))) * np.exp(-t * 2.2)
    place(hit, noise_burst(rng, .3, 60, 3000, .001, .28) * 1.5, 0); S['stinger-hit'] = ('Coup de tension', 'stinger', reverb(rng, hit, 1.2, .35))
    rng = R(86); n = int(SR * 2.6); ph = lambda k: np.cumsum(points(n, [(0, 220 * k), (1, 880 * k)])) / SR
    rise = sum(np.sin(2 * np.pi * ph(k)) * g for k, g in ((1, 1), (1.06, .9), (1.5, .5), (2.12, .4))) * points(n, [(0, 0), (.9, 1), (.97, 1), (1, 0)]) ** 2
    S['stinger-rise'] = ('Montée de tension', 'stinger', rise + .3 * hp(rng.normal(0, 1, n), 4000) * points(n, [(0, 0), (.95, 1), (1, 0)]) ** 3)
    rng = R(87); t = T(3.0); bell = sum(g * np.sin(2 * np.pi * 98 * k * t) * np.exp(-t * dk) for k, g, dk in ((.5, .5, .8), (1, 1, 1), (1.19, .6, 1.3), (1.5, .4, 1.6), (2, .5, 2), (2.51, .3, 2.6), (3.01, .2, 3.4)))
    S['bell-toll'] = ('Glas', 'stinger', reverb(rng, bell * env(len(t), .003, .5), 1.4, .3))
    return S
def encode(name, x):
    x = np.asarray(x, dtype=np.float64); x = x - x.mean(); x = x / (np.abs(x).max() + 1e-9) * .89
    with tempfile.TemporaryDirectory() as tmp:
        wav = os.path.join(tmp, 'a.wav')
        with wave.open(wav, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
        out = os.path.join(OUT, name + '.ogg')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libvorbis', '-q:a', '4', '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', '-serial_offset', '1', out], check=True)
    return out, len(x) / SR
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); registry = []
    for name, (label, kind, x) in make().items():
        loop = '(boucle)' in label
        if not loop: n = min(len(x), int(SR * .01)); x = np.array(x, dtype=np.float64); x[-n:] *= np.linspace(1, 0, n)
        path, d = encode(name, x); data = open(path, 'rb').read()
        registry.append({'id': 'warlike-horror-sound-' + name, 'name': label.replace(' (boucle)', ''), 'url': './' + DIR + '/audio/' + name + '.ogg', 'pack': 'warlike-horror', 'packName': 'WarLike Originals · Horreur', 'author': 'WarLike Originals', 'license': 'CC0-1.0',
                         'sourceUrl': 'https://github.com/Motherlode94/WarLike-Engine/tree/main/scripts/assets/build-warlike-horror-sounds.py', 'sha256': hashlib.sha256(data).hexdigest(), 'kind': kind, 'loop': loop, 'duration': round(d, 2), 'bytes': len(data)})
        print(name.ljust(18), kind.ljust(9), f'{d:5.2f} s', f'{len(data) / 1024:6.1f} Ko', 'boucle' if loop else '')
    json.dump(registry, open(os.path.join(ROOT, DIR, 'audio.json'), 'w'), ensure_ascii=False, indent=1); open(os.path.join(ROOT, DIR, 'audio.json'), 'a').write('\n')
    print(len(registry), 'sons')
