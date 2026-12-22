"""The counter: two boards of dark varnished oak, seen from above, evenly lit from the top left, seamless on its four sides (the vertical repeat
hides in the joints). The lamp's pool and the dark edges are the page's (CSS). About 3.5 px per millimetre: a 94 mm coaster is 330 px.
comptoir.py out.png [W H] [seed] [json]"""
import sys, json, numpy as np
from PIL import Image, ImageDraw, ImageFilter
out = sys.argv[1]; F = int(sys.argv[2]) if len(sys.argv) > 2 else 960; FH = int(sys.argv[3]) if len(sys.argv) > 3 else 960; seed = int(sys.argv[4]) if len(sys.argv) > 4 else 5; T = json.loads(sys.argv[5]) if len(sys.argv) > 5 else {}
S = 2; W, H = F * S, FH * S; rng = np.random.default_rng(seed); MM = 3.5 * S                       # pixels per millimetre
def bruit(cx, cy, w=W, h=H, vy=False):
    """Smooth noise, periodic along x (and along y if asked), -0.5..0.5."""
    nx, ny = max(2, round(w / cx)), max(2, round(h / cy)); g = rng.random((ny, nx)).astype('float32'); g = np.pad(g, ((2, 2), (2, 2)), mode='wrap') if vy else np.pad(np.pad(g, ((0, 0), (2, 2)), mode='wrap'), ((2, 2), (0, 0)), mode='edge')
    kx, ky = w / nx, h / ny; im = Image.fromarray(g).resize((round((nx + 4) * kx), round((ny + 4) * ky)), Image.BICUBIC); a = np.asarray(im, dtype='float32'); ox, oy = round(2 * kx), round(2 * ky); return a[oy:oy + h, ox:ox + w] - .5
def flou(a, s):
    r = max(1, int(s * 3)); k = np.exp(-.5 * (np.arange(-r, r + 1) / s) ** 2); k /= k.sum(); b = sum(v * np.roll(a, i - r, 1) for i, v in enumerate(k)); return sum(v * np.roll(b, i - r, 0) for i, v in enumerate(k))
def pas(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
x = np.arange(W, dtype='float32')[None, :]; ton = np.zeros((H, W), 'float32'); haut = np.zeros((H, W), 'float32'); joint = np.zeros((H, W), 'float32'); N = T.get('planches', 2); hb = H // N
for b in range(N):
    y = np.arange(hb, dtype='float32')[:, None]; k = 2 * np.pi * x / W; f = rng.uniform(0, 6.28, 4)
    # the board was sawn from a log: the rings are cylinders, their axis wanders under the board, the saw cuts them into long arches
    axe = (T.get('axe1', 1.35) if b % 2 else T.get('axe0', .42)) * hb; Y = (y - axe) / MM; Y = Y + bruit(1300, 420, h=hb) * 9 + bruit(420, 150, h=hb) * 2.6 + bruit(150, 40, h=hb) * .7
    Z = (17 if b % 2 == 0 else 30) + 5.2 * np.sin(k + f[0]) + 1.3 * np.sin(2 * k + f[1]) + bruit(900, 600, h=hb) * 2.4
    r = np.sqrt(Y * Y + Z * Z); t = r / T.get('cerne', 2.3) + bruit(1500, 900, h=hb) * 1.2; n = np.floor(t).astype(int); q = t - n; al = rng.random(400); force = al[np.clip(n, 0, 399)]
    tardif = np.where(q < .80, (q / .80) ** 2.6, 1 - pas(.80, 1.0, q)); anneaux = tardif * (.35 + .75 * force)
    fibres = bruit(420, 1.5, h=hb) * .50 + bruit(170, 2.2, h=hb) * .42 + bruit(1100, 5, h=hb) * .42 + bruit(60, 1.3, h=hb) * .22
    large = bruit(1300, 240, h=hb) * .30 + bruit(500, 90, h=hb) * .16
    # open pores, in the early wood of each ring: short dark dashes that follow the grain
    im = Image.new('L', (W, hb), 0); d = ImageDraw.Draw(im); tot = int(W * hb / T.get('pores', 150)); px, py = rng.random(tot) * W, rng.random(tot) * hb; lg = rng.gamma(1.7, 11, tot) * S / 2 + 4; ok = 1 - tardif[py.astype(int), px.astype(int)]; gy = np.gradient(r, axis=0); gx = np.gradient(r, axis=1); pente = np.clip(-gx / np.where(np.abs(gy) < .02, .02 * np.sign(gy + 1e-6), gy), -.35, .35)
    for i in range(tot):
        if rng.random() < .25 + .75 * ok[i]:
            p = pente[int(py[i]), int(px[i])]; v = int(60 + 195 * rng.random() ** 1.7)
            for o in (0, -W): d.line((px[i] + o, py[i], px[i] + o + lg[i], py[i] + p * lg[i]), fill=v, width=2 if v > 190 else 1)
    pores = np.asarray(im.filter(ImageFilter.GaussianBlur(.55)), dtype='float32') / 255
    c = .62 - anneaux * .30 + fibres * T.get('fibres', .40) + large * 1.25 - pores * .52 + (rng.random() - .5) * T.get('ecart', .13); a = slice(b * hb, (b + 1) * hb); ton[a] = c; haut[a] = -pores * .30 + fibres * T.get('relief', .10) - anneaux * .05 + bruit(520, 260, h=hb) * .5
    e = np.minimum(y, hb - 1 - y) / S; e = e + bruit(260, 900, h=hb) * .5; haut[a] -= 3.4 * np.exp(-np.maximum(e, 0) / 2.3); joint[a] = np.exp(-(np.maximum(e, 0) / 1.35) ** 2)
# wear: a few knocks, hair scratches in the varnish, two rubbed places
im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im); yy, xx = np.mgrid[0:H, 0:W].astype('float32')
for i in range(T.get('coups', 9)):
    a, b, ra, rb, an = rng.uniform(0, W), rng.uniform(.08, .92) * H, rng.uniform(5, 15) * S / 2, rng.uniform(3, 7) * S / 2, rng.uniform(-.6, .6); dx = (xx - a + W / 2) % W - W / 2; dy = yy - b; u, v = dx * np.cos(an) + dy * np.sin(an), -dx * np.sin(an) + dy * np.cos(an); g = np.exp(-(u / ra) ** 2 - (v / rb) ** 2); haut -= g * rng.uniform(.7, 1.6); ton -= g * .10
for i in range(T.get('rayures', 60)):
    a, b, an, l, cr = rng.uniform(0, W), rng.uniform(0, H), rng.normal(.0, .55), rng.gamma(2, 45) * S / 2 + 20, rng.normal(0, .25); p = []
    for j in range(14): p.append((a, b)); a += np.cos(an) * l / 13; b += np.sin(an) * l / 13; an += cr / 13
    for o in (0, -W): d.line([(m + o, n) for m, n in p], fill=int(rng.uniform(40, 150)), width=1)
ray = np.asarray(im.filter(ImageFilter.GaussianBlur(.6)), dtype='float32') / 255; usure = np.clip(bruit(760, 520, vy=False) * 1.6 + .25, 0, 1)
ton = ton * (1 - .05 * usure) + usure * .055 + ray * .10; haut -= ray * .18
# light: from the top left, low enough to read the relief; a satin varnish: its sheen dies in the pores and the joints
gy, gx = np.gradient(flou(haut, .7)); nx, ny = -gx, -gy; nz = 1 / np.sqrt(1 + nx * nx + ny * ny); L = np.array([-.42, -.58, .70]); L /= np.linalg.norm(L); dif = np.clip((nx * L[0] + ny * L[1] + 1 * L[2]) * nz, 0, 2) / L[2]
V = np.array([0, .616, .788]); Hh = L + V; Hh /= np.linalg.norm(Hh); hn = (nx * Hh[0] + ny * Hh[1] + Hh[2]) * nz; sat = np.exp(-((1 - np.clip(hn, 0, 1)) / .055)) ; sat = sat / np.exp(-((1 - Hh[2]) / .055)) - 1
c0, c1 = np.array(T.get('sombre', [23, 13, 7.])), np.array(T.get('clair', [158, 108, 66.])); m = np.clip(ton, 0, 1)[..., None] ** 1.25; lin = lambda c: np.where(c / 255 <= .04045, c / 255 / 12.92, ((c / 255 + .055) / 1.055) ** 2.4)
col = lin(c0) + (lin(c1) - lin(c0)) * m; col *= np.clip(dif, .25, 1.8)[..., None]; col += np.clip(sat, -.9, 2.2)[..., None] * np.array([.0052, .0048, .0044]) * (1 - .8 * joint[..., None]); col *= (1 - .93 * joint)[..., None]
col = np.clip(col, 0, 1).reshape(FH, S, F, S, 3).mean((1, 3)); lum = (col * [.2126, .7152, .0722]).sum(-1); g = T.get('moyenne', .052) / lum.mean(); col *= g; lum *= g; pl = T.get('plafond', .135); col *= (pl * (1 - np.exp(-(lum / pl) ** 1.0)) / np.maximum(lum, 1e-6))[..., None] * 1.18
v = np.where(col <= .0031308, col * 12.92, 1.055 * np.maximum(col, 1e-9) ** (1 / 2.4) - .055) * 255; im = Image.fromarray(np.clip(np.round(v), 0, 255).astype('uint8')); im.save(out)
a = lin(np.asarray(im).astype(float)); l = (a * [.2126, .7152, .0722]).sum(-1); print(out, im.size, 'moyenne', np.asarray(im).reshape(-1, 3).mean(0).round(), 'lum moy %.3f p99 %.3f max %.3f' % (l.mean(), np.percentile(l, 99), l.max()))
