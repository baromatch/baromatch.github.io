# PNG renders -> AVIF + WebP for the site. Usage: encoder.py src.png out-name width quality_avif quality_webp [crop l t r b in 0..1]
import sys, os
from PIL import Image
src, nom, larg, qa, qw = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
im = Image.open(src)
if len(sys.argv) > 6:
    l, t, r, b = map(float, sys.argv[6:10]); W, H = im.size; im = im.crop((round(l * W), round(t * H), round(r * W), round(b * H)))
im = im.resize((larg, round(im.height * larg / im.width)), Image.LANCZOS)
im.save(nom + '.avif', quality=qa, speed=2, subsampling='4:2:0'); im.save(nom + '.webp', quality=qw, method=6, alpha_quality=80)
print(nom, im.size, im.mode, os.path.getsize(nom + '.avif'), os.path.getsize(nom + '.webp'))
