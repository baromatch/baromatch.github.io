# Prints a flat artwork on a blank face of a finished picture: perspective, then multiply, exactly what the page does with CSS (matrix3d + mix-blend-mode).
# imprimer.py picture.png corners.json artwork.png out.png [key of the corners, default « coins »] (corners in %: top left, top right, bottom right, bottom left)
import sys, json, numpy as np
from PIL import Image
src, js, art, dst = sys.argv[1:5]; cle = sys.argv[5] if len(sys.argv) > 5 else 'coins'
im = Image.open(src).convert('RGB'); W, H = im.size; S = 3; a = Image.open(art).convert('RGB'); w, h = a.size; q = [(x / 100 * W * S, y / 100 * H * S) for x, y in json.load(open(js))[cle]]
A, B = [], []                                   # output pixel -> artwork pixel
for (x, y), (u, v) in zip(q, ((0, 0), (w, 0), (w, h), (0, h))): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
c = np.linalg.solve(np.array(A, float), np.array(B, float)); x0, y0 = int(min(p[0] for p in q) // S) - 2, int(min(p[1] for p in q) // S) - 2; x1, y1 = int(max(p[0] for p in q) // S) + 3, int(max(p[1] for p in q) // S) + 3
ox, oy = x0 * S, y0 * S; k = c.copy(); k[2] += c[0] * ox + c[1] * oy; k[5] += c[3] * ox + c[4] * oy; n = 1 + c[6] * ox + c[7] * oy; k = k / n     # the same transform, seen from the corner of the crop
enc = a.transform(((x1 - x0) * S, (y1 - y0) * S), Image.PERSPECTIVE, tuple(k), Image.BICUBIC, fillcolor=(255, 255, 255)).resize((x1 - x0, y1 - y0), Image.BOX)
p = np.asarray(im).astype(float).copy(); z = p[y0:y1, x0:x1]; e = np.asarray(enc).astype(float) / 255; p[y0:y1, x0:x1] = z * (e * .965 + .035); Image.fromarray(np.clip(np.round(p), 0, 255).astype('uint8')).save(dst); print(dst, (x0, y0, x1, y1))
