# Scored lines (black on white) for shutters, slates, paving, and the small picture of the screen: a pitch, no team, no score.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
def grille(nom, w, h, f):
    im = Image.new('L', (w, h), 255); f(ImageDraw.Draw(im)); im.filter(ImageFilter.GaussianBlur(1.2)).save(f'art/{nom}.png')
def lames(d):
    for i in range(1, 16): d.line((40, i * 64, 472, i * 64), fill=0, width=9)
    d.rectangle((28, 30, 484, 994), outline=0, width=8)
def ardoises(d):
    for j in range(1, 7): d.line((0, j * 128, 2400, j * 128), fill=0, width=9)
    for j in range(7):
        for i in range(-1, 25): x = i * 100 + (50 if j % 2 else 0); d.line((x, j * 128, x, (j + 1) * 128), fill=0, width=7)
def dalles(d):
    d.line((0, 300, 6400, 300), fill=0, width=9)
    for i in range(33): d.line((i * 200, 0, i * 200, 300), fill=0, width=8); d.line((i * 200 + 100, 300, i * 200 + 100, 640), fill=0, width=8)
grille('volet-trait', 512, 1024, lames); grille('ardoise-trait', 2400, 896, ardoises); grille('dalle-trait', 6400, 640, dalles)
# the pitch, seen from the stand
W, H = 960, 548; k = 2; im = Image.new('RGB', (W * k, H * k), '#1E6B4A'); d = ImageDraw.Draw(im)
def P(x, y):  # x -52..52, y 0 (near touchline) .. 68 (far)
    t = y / 68; e = 1 / (1 + .62 * t); return ((W / 2 + x * 10.6 * e) * k, (H * .985 - (1 - e) / (1 - 1 / 1.62) * H * .80) * k)
for i in range(-6, 6): d.polygon([P(i * 9, 0), P(i * 9 + 9, 0), P(i * 9 + 9, 68), P(i * 9, 68)], fill='#2C8A5F' if i % 2 else '#247A53')
def ligne(ps, l=5): d.line([P(*p) for p in ps], fill='#EAF4EC', width=l * k // 2, joint='curve')
ligne([(-52, 0), (52, 0), (52, 68), (-52, 68), (-52, 0)]); ligne([(0, 0), (0, 68)]); ligne([(9.15 * np.cos(a), 34 + 9.15 * np.sin(a)) for a in np.linspace(0, 6.2832, 60)])
for s in (-1, 1): ligne([(s * 52, 14), (s * 35.5, 14), (s * 35.5, 54), (s * 52, 54)]); ligne([(s * 52, 25), (s * 46.5, 25), (s * 46.5, 43), (s * 52, 43)])
d.rectangle((0, 0, W * k, P(0, 71)[1]), fill='#2A3245'); r = np.random.default_rng(4)
for i in range(1500): x, y = r.random() * W * k, r.random() * P(0, 72)[1]; c = int(70 + r.random() * 90); d.ellipse((x - 3, y - 3, x + 3, y + 3), fill=(c, c + 4, c + 16))
for i in range(20): # small figures, two plain shirts
    x, y = r.uniform(-44, 44), r.uniform(5, 63); a, b = P(x, y); s = 1 / (1 + .62 * y / 68) * 9 * k; d.ellipse((a - s * .55, b - s * .1, a + s * .9, b + s * .16), fill='#1B5F42'); d.rounded_rectangle((a - s * .30, b - s * 1.7, a + s * .30, b), s * .25, fill='#F4EFE4' if i % 2 else '#22305E'); d.ellipse((a - s * .24, b - s * 2.15, a + s * .24, b - s * 1.65), fill='#6B4A36')
im.resize((W, H), Image.LANCZOS).save('art/terrain.png'); print('ok')
