"""The metal table seen from close, under the pages of the districts: Paris in cardboard on the zinc, the lamp low. A frame of 1500 x 1360 plan units
starting at (-300, -300); the cardboard Paris (rendus/paris.png, 1000 x 826.7 units) lies at the origin. plateau.py out.png width [dim]"""
import sys, numpy as np
from PIL import Image, ImageFilter
out, W = sys.argv[1], int(sys.argv[2]); dim = float(sys.argv[3]) if len(sys.argv) > 3 else .128; H = round(W * 1360 / 1500); u = W / 1500; D = 'travail/3d/'
z = Image.open(D + 'rendus/zinc.png').convert('RGB').filter(ImageFilter.GaussianBlur(.8)).resize((W, W), Image.LANCZOS).crop((0, round(70 * u), W, round(70 * u) + H)); p = Image.open(D + 'rendus/paris.png').convert('RGBA'); p = Image.merge('RGBA', (*p.convert('RGB').filter(ImageFilter.MedianFilter(7)).split(), p.getchannel('A'))).resize((round(1000 * u), round(826.7 * u)), Image.LANCZOS)
f32 = np.float32; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(f32); inv = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055).astype(f32)
b = lin(np.asarray(z, dtype=f32) / 255); rng = np.random.default_rng(4)
n = np.asarray(Image.fromarray(rng.random((H, max(2, W // 240)), dtype=f32)).resize((W, H), Image.BICUBIC)) - .5; b *= (1 + (float(sys.argv[4]) if len(sys.argv) > 4 else .34) * n)[..., None]          # the brushing, at this size
a = np.asarray(p, dtype=f32); al = a[..., 3:] / 255; f = lin(a[..., :3] / 255) * np.array([dim * 1.08, dim * .97, dim * .85], dtype=f32)
x, y = round(300 * u), round(300 * u); h, w = f.shape[:2]; b[y:y + h, x:x + w] = b[y:y + h, x:x + w] * (1 - al) + f * al
v = np.clip(np.round(inv(b) * 255), 0, 255).astype('uint8'); Image.fromarray(v).save(out); print(out, v.shape, v[int(820 * u):int(900 * u), int(530 * u):int(630 * u)].reshape(-1, 3).mean(0).round())
