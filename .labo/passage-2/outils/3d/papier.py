# The paper of the poster: whiter than the board, a finer tooth. Drawn like textures.py.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from textures import bruit
rng = np.random.default_rng(7); n = 2048
h = sum(bruit(n, c, rng) * a for c, a in ((700, .35), (180, .25), (40, .2), (6, .3), (2.2, .35)))
f = Image.new('L', (n, n), 128); d = ImageDraw.Draw(f)
for i in range(9000):
    x, y = rng.random(2) * n; a = rng.random() * 6.283; l = rng.gamma(2, 6) + 4; v = 128 + int(rng.normal(0, 22)); d.line((x, y, x + np.cos(a) * l, y + np.sin(a) * l), fill=max(0, min(255, v)), width=1)
f = np.asarray(f.filter(ImageFilter.GaussianBlur(.8)), dtype=float) / 255 - .5
v = 1 + h * .035 + f * .09
Image.fromarray(np.stack([np.clip(np.array((250, 245, 233)[i]) * v, 0, 255) for i in range(3)], -1).astype('uint8')).save('tex/papier.png')
Image.fromarray((np.clip(.5 + h * .35 + f * .5, 0, 1) * 255).astype('uint8')).save('tex/papier-relief.png'); print('ok')
