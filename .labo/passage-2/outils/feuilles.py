# One strip per page, device and site, for the cold jury. python3 -I feuilles.py <captures> <out> A=site B=site … -- page page …
import sys, os, glob
from PIL import Image
src, out = sys.argv[1:3]; c = sys.argv.index('--'); lettres = [x.split('=') for x in sys.argv[3:c]]; pages = sys.argv[c+1:]
os.makedirs(out, exist_ok=True); n = 0
for L, site in lettres:
    for p in pages:
        for f, large, par in (('tel', 390, 4), ('ordi', 1100, 2)):
            fs = sorted(glob.glob(f'{src}/{site}/{p}-{f}-*.jpg'), key=lambda x: int(x.rsplit('-', 1)[1][:-4]))
            if not fs: continue
            for k in range(0, len(fs), par):
                ims = [Image.open(x).convert('RGB') for x in fs[k:k+par]]
                ims = [im.resize((large, round(im.height * large / im.width)), Image.LANCZOS) for im in ims]
                g = 14; W = len(ims) * large + (len(ims) + 1) * g; H = max(i.height for i in ims) + 2 * g
                s = Image.new('RGB', (W, H), (120, 120, 120)); x = g
                for im in ims: s.paste(im, (x, g)); x += large + g
                s.save(f'{out}/{L}-{p}-{f}{"" if k == 0 else "-suite"}.jpg', quality=86); n += 1
print(n, 'planches')
