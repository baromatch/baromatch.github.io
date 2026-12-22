"""A flat drawing of the picture, to judge the cut-outs and the composition before any render: apercu.py out.png [w h largeur zc]"""
import sys
from troupe import *
from encres import encre
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
COUL = {'peau-claire': '#EBD6B0', 'peau-miel': '#CFA574', 'peau-brune': '#9C7049', 'peau-ebene': '#6B4A33', 'poil-noir': '#1D1815', 'poil-brun': '#3B2A20', 'poil-chatain': '#6A4A31', 'poil-roux': '#A35A2C', 'poil-gris': '#8F8B84', 'alvene': '#0F8B7E', 'orvele': '#3A3FA8', 'nuit': '#23262F', 'jean': '#3C4A63', 'creme': '#EFE3C8', 'corail': '#FF7F66', 'anis': '#C6E45A', 'rib-corail': '#E86B53', 'pompon-corail': '#F6E9CF'}
D, ZC = 6.5, 1.5
def rendre(out, W=1000, H=1250, large=3.95, zc=1.42, ss=2, persos=None, xc=0.0, devant=True, quoi='', EZ=1.6):
    W *= ss; H *= ss; k = W / large; img = Image.new('RGB', (W, H), '#0A0B10')
    def ecran(x, z, y): s = D / (D + y); return (W / 2 + (x * s - xc) * k, H / 2 - (ZC + (z - ZC) * s - zc) * k)
    def rectangle(x0, z0, x1, z1, y, c): d.polygon([ecran(x0, z0, y), ecran(x1, z0, y), ecran(x1, z1, y), ecran(x0, z1, y)], fill=c)
    d = ImageDraw.Draw(img); rectangle(-6, 0, 6, 3.6, 2.7, '#3E4356'); rectangle(-6, -6, 6, .06, 2.7, '#8d8069'); l, e = (.75, EZ) if quoi == 'tel' else (.81, EZ); rectangle(-l - .035, e - l * .571 - .035, l + .035, e + l * .571 + .035, 2.44, '#15171d'); rectangle(-l, e - l * .571, l, e + l * .571, 2.43, '#7FCBA0')
    rectangle(-2.4, 0, 2.4, .05, 2.0, '#8d7654')
    def masque(g, x, y, e):
        m = Image.new('L', (W, H), 0); dm = ImageDraw.Draw(m)
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            if p.is_empty or p.geom_type != 'Polygon': continue
            dm.polygon([ecran(x * E + q * e, r * e + dz, y) for q, r in p.exterior.coords], fill=255)
            for i in p.interiors: dm.polygon([ecran(x * E + q * e, r * e + dz, y) for q, r in i.coords], fill=0)
        return m
    for p in sorted(persos or troupe(), key=lambda p: -p.y):
        e = E * p.taille / 1.75; dz = (p.assise - .842 * p.taille / 1.75) * E if p.assis else 0
        for c in sorted(p.couches, key=lambda c: c['niveau']):
            m = masque(c['g'], p.x, p.y, e); o = ImageChops.offset(m.filter(ImageFilter.GaussianBlur((7 if c['niveau'] == 0 else 2.5) * ss)), 0, int(1.6 * ss)).point(lambda v: int(v * .45)); img.paste('#0b0a08', (0, 0), o)
            im, b = encre(c); x0, y0 = ecran(p.x * E + b[0] * e, b[3] * e + dz, p.y); x1, y1 = ecran(p.x * E + b[2] * e, b[1] * e + dz, p.y); t = im.resize((max(1, round(x1 - x0)), max(1, round(y1 - y0))), Image.LANCZOS); f = Image.new('RGB', (W, H)); f.paste(t, (round(x0), round(y0))); img.paste(f, (0, 0), m)
            d = ImageDraw.Draw(img)
    # the seat kept
    for (x0, z0, x1, z1) in ((-.156, .06 + .70 * E, .156, .06 + 1.10 * E), (-.16, .06 + .59 * E, .16, .06 + .62 * E), (-.16, .06, -.125, .06 + .62 * E), (.125, .06, .16, .06 + .62 * E)): rectangle(x0, z0, x1, z1, .35, '#FFB13D')
    cx, cy = ecran(0, .06 + .885 * E, .34); r = .105 * k * D / (D + .34); d.ellipse([cx - r, cy - r, cx + r, cy + r], fill='#F6EBD2', outline='#0F8B7E', width=int(r * .12))
    if not devant: img.resize((W // ss, H // ss), Image.LANCZOS).save(out); return
    # the front
    m = Image.new('L', (W, H), 255); dm = ImageDraw.Draw(m); dm.polygon([ecran(-1.55, .36, 0), ecran(1.55, .36, 0), ecran(1.55, 1.92, 0), ecran(-1.55, 1.92, 0)], fill=0)
    f = Image.new('RGB', (W, H), '#0A0B10'); df = ImageDraw.Draw(f); df.polygon([ecran(-2.4, 0, 0), ecran(2.4, 0, 0), ecran(2.4, 2.86, 0), ecran(-2.4, 2.86, 0)], fill='#3a3226'); df.polygon([ecran(-1.62, .30, 0), ecran(1.62, .30, 0), ecran(1.62, 1.98, 0), ecran(-1.62, 1.98, 0)], fill='#5a4d39'); df.polygon([ecran(-1.4, 2.14, 0), ecran(1.4, 2.14, 0), ecran(1.4, 2.62, 0), ecran(-1.4, 2.62, 0)], fill='#a08c69')
    img.paste(f, (0, 0), m); d = ImageDraw.Draw(img); fo = ImageFont.truetype(POLICE, int(.36 * k)); fo.set_variation_by_axes([96, 800, 80]); d.text(ecran(0, 2.38, 0), 'Ce soir', font=fo, fill='#14120f', anchor='mm')
    for x in (-.517, .517): rectangle(x - .014, .36, x + .014, 1.92, 0, '#6b5c45')
    img.resize((W // ss, H // ss), Image.LANCZOS).save(out)
import os; POLICE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bricolage.ttf')
if __name__ == '__main__': rendre(sys.argv[1], *[float(v) if i > 1 else int(v) for i, v in enumerate(sys.argv[2:6])])
