# The seven door frames -> one still picture and six light crops (only what the door and its light change), AVIF + WebP.
import sys, os
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
A = [0, 10, 22, 34, 48, 62, 74]
X0, Y0 = 200, 20                                  # origin of the zoom used to read the coordinates
QUAD = [(122, 235), (321, 230), (321, 279), (122, 283)]   # the screen on the back wall, seen through the transom
def pitch(size):
    """A pitch on the bar's screen: mown stripes, halfway line, centre circle. No club, no score."""
    s = 6; w, h = 420 * s // 2, 240 * s // 2; im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for i in range(12): d.rectangle([w * i // 12, 0, w * (i + 1) // 12, h], fill=(178, 214, 186) if i % 2 else (156, 198, 168))
    lw = 9; c = (252, 255, 252); d.line([w // 2, 0, w // 2, h], fill=c, width=lw); r = h * .30
    d.ellipse([w / 2 - r, h / 2 - r, w / 2 + r, h / 2 + r], outline=c, width=lw); d.rectangle([w * .04, h * .08, w * .96, h * .92], outline=c, width=lw)
    d.rectangle([w * .04, h * .26, w * .18, h * .74], outline=c, width=lw); d.rectangle([w * .82, h * .26, w * .96, h * .74], outline=c, width=lw)
    return im.resize(size, Image.LANCZOS)
# In the model the screen is 1.05 x .60 and the transom shows only its upper band: keep that band.
def ecran(im):
    q = [(x + X0, y + Y0) for x, y in QUAD]; S = 4
    box = (min(p[0] for p in q) - 8, min(p[1] for p in q) - 8, max(p[0] for p in q) + 8, max(p[1] for p in q) + 8)
    w, h = box[2] - box[0], box[3] - box[1]
    zone = im.crop(box).convert('RGB'); a = np.asarray(zone).astype(float)
    # the mask is the lit screen itself (cold and bright), read in the picture: the frame of the window stays in front
    m = ((a[..., 2] >= a[..., 0] - 2) & (a.mean(-1) > 200)).astype(np.uint8) * 255
    m = Image.fromarray(m).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(.8))
    p = pitch((w, int(w * .60 / 1.05))).crop((0, int(w * .10), w, int(w * .10) + h))
    p = Image.blend(p, Image.new('RGB', p.size, (236, 246, 240)), .16).filter(ImageFilter.GaussianBlur(.7))
    out = im.copy(); out.paste(Image.composite(p, zone, m), box[:2]); return out
frames = [ecran(Image.open(f'rendus/porte-{a}.png').convert('RGB')) for a in A]
C = (150, 0, 1250, 1120); W = 880; k = W / (C[2] - C[0]); H = round((C[3] - C[1]) * k)
fr = [f.crop(C).resize((W, H), Image.LANCZOS) for f in frames]
diff = np.zeros((H, W))
for f in fr[1:]: diff = np.maximum(diff, np.abs(np.asarray(f).astype(int) - np.asarray(fr[0]).astype(int)).max(-1))
ys, xs = np.where(diff > 14); print('size', W, H, 'change box', xs.min(), ys.min(), xs.max(), ys.max())
bx = (max(0, xs.min() - 10) // 8 * 8, max(0, ys.min() - 10) // 8 * 8, min(W, (xs.max() + 18) // 8 * 8), min(H, (ys.max() + 18) // 8 * 8)); print('crop', bx)
for a, f in zip(A, fr):
    f.save(f'web/porte/porte-{a}.avif', quality=int(sys.argv[1]), speed=4); f.save(f'web/porte/porte-{a}.webp', quality=int(sys.argv[2]), method=6)
print({a: (os.path.getsize(f'web/porte/porte-{a}.avif'), os.path.getsize(f'web/porte/porte-{a}.webp')) for a in A})
fr[0].save('web/porte/controle-0.png'); fr[4].save('web/porte/controle-48.png')
