# The last touch on an opaque render: its four edges melt into the site's night (#0A0B10), so that the picture has no border on the page;
# and, for the models lit from inside, the small glow a lens gives around a bright window.
# Usage: fin.py bruts/x.png rendus/x.png left top right bottom (width of each fade, in % of the picture; 0 = none) [gain] [glow 0..1]
import sys, numpy as np
from PIL import Image, ImageFilter
src, dst = sys.argv[1:3]; g, h, d, b = [float(v) / 100 for v in sys.argv[3:7]]; gain = float(sys.argv[7]) if len(sys.argv) > 7 else 1; lueur = float(sys.argv[8]) if len(sys.argv) > 8 else 0
im = np.asarray(Image.open(src).convert('RGB')).astype(float) * gain; H, W = im.shape[:2]; x, y = np.meshgrid((np.arange(W) + .5) / W, (np.arange(H) + .5) / H)
if lueur:
    l = (im * [.2126, .7152, .0722]).sum(-1, keepdims=True); clair = np.clip((l - 150) / 105, 0, 1) * np.clip(im, 0, 255); halo = np.zeros_like(im); clair = Image.fromarray(clair.astype('uint8'))
    for r, k in ((.006, .5), (.018, .32), (.05, .18)): halo += np.asarray(clair.filter(ImageFilter.GaussianBlur(r * W))).astype(float) * k
    im = 255 - (255 - np.clip(im, 0, 255)) * (255 - halo * lueur) / 255
def s(t): t = np.clip(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10)
m = np.ones((H, W))
for d0, v in ((g, x), (h, y), (d, 1 - x), (b, 1 - y)):
    if d0: m *= s(v / d0)
nuit = np.array([10, 11, 16.]); rng = np.random.default_rng(3); k = np.clip(im.max(-1, keepdims=True) / 60, 0, 1)
sol = np.maximum(im, nuit * (1 - k) + im * k)       # the darkest blacks are lifted to the night too: one black in the whole page
out = nuit + (sol - nuit) * m[..., None]; out += (rng.random((H, W, 1)) - .5) * .9 * m[..., None]
Image.fromarray(np.clip(np.round(out), 0, 255).astype('uint8')).save(dst); print(dst, W, H, [tuple(Image.open(dst).getpixel(p)) for p in ((0, 0), (W - 1, H // 2), (W // 2, 0), (W // 2, H - 1))])
