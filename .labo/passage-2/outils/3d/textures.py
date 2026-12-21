# Cardboard (pulpboard) and dark table textures, drawn with numpy/PIL: fibres, flecks, blotches. No photo, no third party.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
rng = np.random.default_rng(21)

def bruit(n, cellule, rng=rng):
    m = max(2, int(np.ceil(n / cellule)) + 1)
    im = Image.fromarray((rng.random((m, m)) * 255).astype('uint8')).resize((int(m * cellule), int(m * cellule)), Image.BICUBIC)
    return np.asarray(im, dtype=float)[:n, :n] / 255 - .5

def carton(n=2048, fichier='tex/carton.png', relief='tex/carton-relief.png', base=(240, 223, 184)):
    h = np.zeros((n, n))
    for c, a in ((900, .30), (260, .22), (90, .20), (30, .22), (9, .22), (3, .20)): h += bruit(n, c) * a
    # fibres: short, curved, light and dark
    f = Image.new('L', (n, n), 128); d = ImageDraw.Draw(f)
    for i in range(26000):
        x, y = rng.random(2) * n; a = rng.random() * 6.283; l = rng.gamma(2.2, 9) + 6; k = (rng.random() - .5) * .16
        pts = []
        for s in range(6):
            pts.append((x, y)); x += np.cos(a) * l / 5; y += np.sin(a) * l / 5; a += k * 2
        v = 128 + int(rng.normal(0, 40)); d.line(pts, fill=max(0, min(255, v)), width=1 if rng.random() < .82 else 2)
    f = np.asarray(f.filter(ImageFilter.GaussianBlur(.7)), dtype=float) / 255 - .5
    # flecks: a few darker specks, as in recycled pulp
    g = Image.new('L', (n, n), 0); d = ImageDraw.Draw(g)
    for i in range(520):
        x, y = rng.random(2) * n; r = rng.random() * 2.2 + .6; d.ellipse((x - r, y - r * .7, x + r, y + r * .7), fill=int(40 + rng.random() * 120))
    g = np.asarray(g.filter(ImageFilter.GaussianBlur(.6)), dtype=float) / 255
    v = 1 + h * .085 + f * .30 - g * .34
    img = np.stack([np.clip(np.array(base[i]) * v * (1 + h * (.012, .0, -.03)[i]), 0, 255) for i in range(3)], -1).astype('uint8')
    Image.fromarray(img).save(fichier)
    r = np.clip(.5 + h * .20 + f * .95 - g * .25, 0, 1)
    Image.fromarray((r * 255).astype('uint8')).save(relief)

def bois(w=3072, h=2048, fichier='tex/table.png', relief='tex/table-relief.png'):
    # Blackened oak: long grain along x, pores, planks. Dark, slightly blue, so the lamp gives it its warmth.
    y = np.arange(h)[:, None]; x = np.arange(w)[None, :]
    def fil(cx, cy, a):
        m = Image.fromarray((rng.random((int(h / cy) + 2, int(w / cx) + 2)) * 255).astype('uint8')).resize((w, h), Image.BICUBIC)
        return (np.asarray(m, dtype=float) / 255 - .5) * a
    warp = fil(900, 160, 90) + fil(300, 60, 24)
    anneaux = np.sin((y + warp) / 11.0) * .5 + np.sin((y + warp * 1.3) / 27.0) * .5
    grain = fil(420, 2.2, 1.0) + fil(160, 1.6, .7) + fil(1400, 9, .8)
    pores = Image.new('L', (w, h), 0); d = ImageDraw.Draw(pores)
    for i in range(24000):
        px, py = rng.random() * w, rng.random() * h; l = rng.gamma(2, 14) + 6
        d.line((px, py, px + l, py + (rng.random() - .5) * 1.4), fill=int(60 + rng.random() * 160), width=1)
    pores = np.asarray(pores.filter(ImageFilter.GaussianBlur(.5)), dtype=float) / 255
    v = .46 + anneaux * .13 + grain * .36 - pores * .46
    # planks
    joints = np.zeros((h, w)); teinte = np.zeros((h, w)); hp = 512
    for i in range(0, h, hp):
        teinte[i:i + hp] = (rng.random() - .5) * .22; joints[max(0, i - 2):i + 3] = 1
    v = np.clip(v + teinte - joints * .45, 0, 1)
    sombre, clair = np.array([7, 7, 10.]), np.array([64, 46, 34.])
    img = (sombre + (clair - sombre) * (v[..., None] ** 1.35)).astype('uint8')
    Image.fromarray(img).save(fichier)
    r = np.clip(.62 + anneaux * .05 + grain * .20 - pores * .5 - joints * .6, 0, 1)
    Image.fromarray((r * 255).astype('uint8')).save(relief)

if __name__ == '__main__':
    import sys
    if 'bois' not in sys.argv: carton()
    bois(); print('ok')
