"""« Le zinc »: an empty bar counter of brushed sheet zinc under the lamp, at night. Not a photograph and not a flat gradient: a height field (brushing, hand
scratches, soft dents, one soldered seam) lit point by point with an anisotropic metal (GGX), the lamp of the other pictures (north), a cold fill.
zinc.py out.png [size=900]"""
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
out = sys.argv[1]; F = int(sys.argv[2]) if len(sys.argv) > 2 else 900; S = 2; N = F * S; rng = np.random.default_rng(23)
def bruit(cx, cy, n=N):
    m = rng.random((int(n / cy) + 3, int(n / cx) + 3)).astype('float32'); im = Image.fromarray(m).resize((int(m.shape[1] * cx), int(m.shape[0] * cy)), Image.BICUBIC); return np.asarray(im, dtype='float32')[:n, :n] - .5
y, x = np.mgrid[0:N, 0:N].astype('float32') / N * 4 - 2; y = -y          # the picture is 4 units wide; y goes north
def flou(a, k=(.06, .24, .40, .24, .06)): return sum(w * np.roll(sum(v * np.roll(a, j - 2, 1) for j, v in enumerate(k)), i - 2, 0) for i, w in enumerate(k))
u = 4 / N                                                                # one pixel, in units
# ---- height field (in units)
h = np.zeros((N, N), 'float32')
h += bruit(900, 760) * .0042 + bruit(300, 270) * .0008                                         # the sheet is not flat: slow waves
for k in range(9):                                                                             # shallow knocks
    a, b, r = rng.uniform(-1.7, 1.7), rng.uniform(-1.6, 1.6), rng.uniform(.05, .15); h -= .00075 * rng.uniform(.4, 1) * np.exp(-((x - a) ** 2 + (y - b) ** 2) / r ** 2)
brosse = bruit(520, 1.25) * .60 + bruit(170, 1.9) * .45 + bruit(1100, 3.6) * .55 + bruit(2400, 11) * .5                    # brushing, along the counter
usure = np.clip(bruit(300, 260) * 1.5 + bruit(90, 80) * .6 + .5, 0, 1)                            # where the cloth and the hands went most
h += brosse * .00042 * (.6 + .6 * usure)
im = Image.new('L', (N, N), 0); d = ImageDraw.Draw(im)
def rayure(x0, y0, ang, l, courbe, f, w=1):
    p = []; q = 26
    for i in range(q + 1): p.append((x0, y0)); x0 += np.cos(ang) * l / q; y0 += np.sin(ang) * l / q; ang += courbe / q
    d.line(p, fill=int(f), width=w)
for k in range(330): rayure(rng.uniform(-100, N), rng.uniform(0, N), rng.normal(0, .16) + (np.pi if rng.random() < .5 else 0), rng.gamma(2, 70) + 20, rng.normal(0, .10), rng.uniform(35, 140))
for k in range(46): rayure(rng.uniform(0, N), rng.uniform(0, N), rng.uniform(0, 6.28), rng.gamma(2, 60) + 20, rng.normal(0, .5), rng.uniform(50, 150))
for k in range(5): rayure(rng.uniform(.12, .7) * N, rng.uniform(.2, .8) * N, rng.normal(.30, .22), rng.uniform(220, 480), rng.normal(0, .22), rng.uniform(120, 185), 2)
ray = np.asarray(im.filter(ImageFilter.GaussianBlur(.75)), dtype='float32') / 255; h -= ray * .0015
# the seam: two sheets, one fold rolled flat and soldered; its line wanders by a hair
sx = .58 + .0040 * np.interp(y[:, 0], np.linspace(-2, 2, 11), rng.normal(0, 1, 11))[:, None]; t = (x - sx) / (.027 * (1 + .10 * bruit(4000, 60))); joint = np.where(np.abs(t) < 1, np.sqrt(np.clip(1 - t * t, 0, 1)), 0); joint = flou(joint)
h += joint * .0165 + .0016 * (1 / (1 + np.exp(-(x - sx) / .012)))                              # the right sheet lies a hair higher
soude = np.exp(-((x - sx - .040) / .022) ** 2) * (.5 + bruit(24, 34) * 1.4 + bruit(9, 11) * .8); h += np.clip(soude, 0, 1) * .0011
# ---- normals
gy, gx = np.gradient(h, u); nx, ny = -gx, gy; nz = 1 / np.sqrt(1 + nx * nx + ny * ny); nx, ny = nx * nz, ny * nz
# ---- light: V towards the viewer (south, 38 degrees), the lamp to the north
A = np.radians(38); V = np.array([0, -np.sin(A), np.cos(A)], 'float32'); cible = np.array([.17, .20, 0]); D = 3.7; lampe0 = cible + D * np.array([-.10, np.sin(A), np.cos(A)])
rug = np.clip(.44 + (1 - usure) * .12 + bruit(90, 60) * .04 + np.clip(soude, 0, 1) * .10 - joint * .13, .22, .8); ax, ay = np.clip(rug * .62, .12, 1) ** 2 * 1.10, np.clip(rug * 1.12, .2, 1) ** 2 * 1.10
def ggx(L):
    H = L + V[None, None]; H /= np.linalg.norm(H, axis=-1, keepdims=True); nl = np.clip(nx * L[..., 0] + ny * L[..., 1] + nz * L[..., 2], 0, 1); nv = np.clip(ny * V[1] + nz * V[2], .05, 1); hn = nx * H[..., 0] + ny * H[..., 1] + nz * H[..., 2]
    tx = H[..., 0] - hn * nx; ty = H[..., 1] - hn * ny; D_ = 1 / (np.pi * ax * ay * ((tx / ax) ** 2 + (ty / ay) ** 2 + hn ** 2) ** 2); k = rug ** 2 / 2; G = 1 / ((nl * (1 - k) + k) * (nv * (1 - k) + k)); return D_ * G * .25 * nl, nl
spec = np.zeros((N, N), 'float32'); dif = np.zeros((N, N), 'float32'); P = np.stack([x, y, h], -1)
for i in range(5):                                                                               # the lamp has a size: five points of it
    o = lampe0 + .33 * np.array([np.cos(i * 1.2566), np.sin(i * 1.2566) * np.cos(A), -np.sin(i * 1.2566) * np.sin(A)]); L = o[None, None] - P; r2 = (L ** 2).sum(-1); L = (L / np.sqrt(r2)[..., None]).astype('float32'); s, n = ggx(L); w = D * D / r2; spec += s * w / 5; dif += n * w / 5
Lf = np.broadcast_to(np.array([.42, -.55, .72], 'float32') / np.linalg.norm([.42, -.55, .72]), P.shape); sf, nf = ggx(Lf)
tole = 1 + (x > sx) * -.06 + bruit(420, 330) * .22 + bruit(120, 90) * .10; tole = tole * (1 + .62 * ray) * (1 + brosse * .34) * (1 - .42 * np.exp(-((x - sx - .046) / .026) ** 2) * (x > sx)) * (1 - .30 * np.exp(-((x - sx + .036) / .010) ** 2))
zinc = np.array([.505, .560, .640]); chaud = np.array([1.0, .945, .87]); froid = np.array([.50, .62, 1.0])
c = (spec * tole)[..., None] * zinc * chaud * 1.0 + (dif * tole * .055)[..., None] * zinc * chaud + ((sf * .10 + nf * .020) * tole)[..., None] * zinc * froid
# ---- develop: a soft shoulder, the peak held under the limit for white text, then the four edges melt into the night
c = np.asarray(c, dtype='float64'); c = np.stack([np.asarray(Image.fromarray(c[..., i].astype('float32')).resize((F, F), Image.BOX)) for i in range(3)], -1)
lum = (c * [.2126, .7152, .0722]).sum(-1); g = float(sys.argv[3]) if len(sys.argv) > 3 else .165 / np.percentile(lum, 97); c *= g; lum *= g; plafond = .155; c *= (plafond * (1 - np.exp(-lum / plafond)) / np.maximum(lum, 1e-6))[..., None]; w = np.clip(lum / np.percentile(lum, 99.5), 0, 1)[..., None] ** 2 * .75; ton = np.array([1.085, .995, .885]); c *= 1 + (ton - 1) * w      # the heart of the light keeps the lamp's warmth
Y, X = np.mgrid[0:F, 0:F] / (F - 1) * 2 - 1; r = np.sqrt((X / 1.0) ** 2 + ((Y + .04) / .98) ** 2); f = lambda t: np.clip(t, 0, 1) ** 3 * (np.clip(t, 0, 1) * (6 * np.clip(t, 0, 1) - 15) + 10); m = f((1.02 - r) / .80) * f((1 - np.abs(X)) / .22) * f((1 - np.abs(Y)) / .22)
nuit = np.array([10, 11, 16]) / 255; nl = np.where(nuit <= .04045, nuit / 12.92, ((nuit + .055) / 1.055) ** 2.4); c = nl + c * m[..., None]
v = np.where(c <= .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055) * 255 + (rng.random((F, F, 1)) - .5) * .8 * m[..., None]; Image.fromarray(np.clip(np.round(v), 0, 255).astype('uint8')).save(out)
a = np.asarray(Image.open(out)).astype(float) / 255; l = (np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4) * [.2126, .7152, .0722]).sum(-1); print(out, 'luminance max %.3f p99 %.3f moy %.4f ; contraste du texte #F7F7F9 au pic %.2f' % (l.max(), np.percentile(l, 99), l.mean(), (.9296 + .05) / (l.max() + .05)), a[0, 0] * 255, a[F // 2, 0] * 255)
