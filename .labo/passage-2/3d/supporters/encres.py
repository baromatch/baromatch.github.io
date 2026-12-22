"""The inks: each layer of a figure gets the picture printed on it (white = bare board). One colour ink for the cloth, a second one for
the pattern, and a few scored lines (creases, seams, hair) so that the paper reads as cloth."""
import os
from gens import *
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops
PM = 1100; SS = 2
ICI = os.path.dirname(os.path.abspath(__file__))
CORAIL = '#F0667C'; ANIS = '#BDEE74'; SARCELLE = '#0B9099'; INDIGO = '#3A44CC'
CLUB = {'alvene': (SARCELLE, CORAIL), 'orvele': (INDIGO, ANIS)}
TISSU = {'alvene': SARCELLE, 'orvele': INDIGO, 'corail': CORAIL, 'anis': ANIS, 'nuit': '#262A36', 'jean': '#4A5D80', 'creme': '#F3E7CC', 'gris': '#8C8E98', 'brique': '#8A4A3C', 'eau': '#6FC4CF', 'lilas': '#8890F2'}
PEAU = {'claire': '#F0DCB6', 'miel': '#CBA184', 'brune': '#976B52', 'ebene': '#694838'}
POIL = {'noir': '#221C19', 'brun': '#45301F', 'chatain': '#74502F', 'roux': '#5A2A2C', 'gris': '#7E7A74', 'blond': '#857B6C'}
class Encre:
    def __init__(s, g, fond='#FFFFFF'):
        x0, z0, x1, z1 = g.bounds; m = .01; s.b = (x0 - m, z0 - m, x1 + m, z1 + m); s.k = PM * SS; s.im = Image.new('RGB', (max(4, round((s.b[2] - s.b[0]) * s.k)), max(4, round((s.b[3] - s.b[1]) * s.k))), fond); s.d = ImageDraw.Draw(s.im)
    def e(s, x, z): return ((x - s.b[0]) * s.k, (s.b[3] - z) * s.k)
    def aplat(s, g, c):
        if g is None or g.is_empty: return
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            if p.geom_type == 'Polygon' and not p.is_empty: s.d.polygon([s.e(*q) for q in p.exterior.coords], fill=c)
    def trait(s, pts, l, c): s.d.line([s.e(*q) for q in pts], fill=c, width=max(1, round(l * s.k)), joint='curve')
    def ombre(s, traits, force=.16, l=.006, flou=.004):
        """Creases: soft dark strokes, multiplied."""
        m = Image.new('L', s.im.size, 0); d = ImageDraw.Draw(m)
        for pts in traits: d.line([s.e(*q) for q in pts], fill=255, width=max(1, round(l * s.k)), joint='curve')
        m = m.filter(ImageFilter.GaussianBlur(flou * s.k)).point(lambda v: 255 - int(v * force)); s.im = ImageChops.multiply(s.im, Image.merge('RGB', (m, m, m))); s.d = ImageDraw.Draw(s.im)
    def texte(s, t, x, z, h, c, axes=(96, 800, 75)):
        f = ImageFont.truetype(ICI + '/bricolage.ttf', 1000); f.set_variation_by_axes(list(axes)); b = f.getbbox(t, anchor='ls'); f = ImageFont.truetype(ICI + '/bricolage.ttf', round(1000 * h * s.k / (b[3] - b[1]))); f.set_variation_by_axes(list(axes)); b = f.getbbox(t, anchor='ls'); X, Y = s.e(x, z)
        s.d.text((X - (b[0] + b[2]) / 2, Y - (b[1] + b[3]) / 2), t, font=f, fill=c, anchor='ls')
    def fini(s): return s.im.resize((max(2, s.im.width // SS), max(2, s.im.height // SS)), Image.LANCZOS), s.b
def arc(x0, x1, z, creux, n=16): return [(x0 + (x1 - x0) * i / n, z - creux * (1 - (2 * i / n - 1) ** 2)) for i in range(n + 1)]
def fonce(c, k): c = c.lstrip('#'); return '#%02x%02x%02x' % tuple(int(int(c[i:i + 2], 16) * k) for i in (0, 2, 4))
def encre(c):
    """The picture printed on a layer: (image, bounds)."""
    g, m, a = c['g'], c['mat'], c['art']; x0, z0, x1, z1 = g.bounds; tete = m.split('-')
    if tete[0] in ('peau', 'poil'):
        e = Encre(g, (PEAU if tete[0] == 'peau' else POIL)[tete[1]])
        if tete[0] == 'poil':
            rd = random.Random(int(abs(x0 * 1e4))); cx = (x0 + x1) / 2; T = []
            for i in range(13): t = (i + .5) / 13 * 2 - 1; T.append([(cx + t * (x1 - x0) * .10, z1 - .006), (cx + t * (x1 - x0) * .42, (z0 + z1) / 2 + rd.uniform(-.01, .01)), (cx + t * (x1 - x0) * .40 + rd.uniform(-.006, .006), z0 + .01)])
            e.ombre([courbe(t, 8, False) for t in T], .34, .0035, .0016)
        elif c['nom'] == 'doigts' and a:        # the gaps between the fingers, scored
            for x, z, ang in a['mains']:
                co, si = math.cos(math.radians(ang)), math.sin(math.radians(ang)); e.ombre([[(x + dx * co - dy * si, z + dx * si + dy * co) for dy in (.040, .020, .002)] for dx in (-.0190, .0, .0185)], .62, .0030, .0010)
        elif c['nom'] == 'corps': e.ombre([arc(-.040, .040, 1.515, .006)], .0)
        return e.fini()
    if tete[0] == 'rib': e = Encre(g, TISSU[tete[1]]); e.ombre([[(x0 + (x1 - x0) * i / 15, z0), (x0 + (x1 - x0) * i / 15, z1)] for i in range(1, 15)], .42, .004, .0014); return e.fini()
    if tete[0] == 'pompon': return Encre(g, '#FFF7E6').fini()
    if tete[0] == 'echarpe':
        p, q = CLUB[tete[2]]; e = Encre(g, p)
        if tete[1] == 'x':
            X, top, h = a['X'], a['top'], a['h']; L = X[-1] - X[0]
            if tete[2] == 'alvene':        # bands across
                for t in (.0, .115, .23, .345, .5, .655, .77, .885, 1.0):
                    w = .055 if t in (0, 1.0) else .046; xa = X[0] + L * t - w * L / 2; e.aplat(box(xa, z0 - .1, xa + w * L, z1 + .1), q)
                e.aplat(box(x0 - .1, z0 - .1, X[0] + .02, z1 + .1), q); e.aplat(box(X[-1] - .02, z0 - .1, x1 + .1, z1 + .1), q)
            else:                          # one band all along
                for b0, b1, k in ((.30, .70, q), (.45, .55, p)): e.aplat(Polygon([(x, z - h * b0) for x, z in zip(X, top)] + [(x, z - h * b1) for x, z in reversed(list(zip(X, top)))]), k)
                e.aplat(box(x0 - .1, z0 - .1, X[0] + .012, z1 + .1), q); e.aplat(box(X[-1] - .012, z0 - .1, x1 + .1, z1 + .1), q)
            e.ombre([[(x, z - h * f) for x, z in zip(X[8:-8], top[8:-8])] for f in (.22, .80)], .20, .006, .006)
        elif tete[1] == 'v':
            if tete[2] == 'alvene': [e.aplat(box(x0 - .1, z, x1 + .1, z + .030), q) for z in np.arange(a['bas'] + .035, 1.5, .078)]
            else: [e.aplat(box(x0 - .1, z, x1 + .1, z + h), q) for z, h in ((a['bas'] + .045, .020), (a['bas'] + .085, .045), (a['bas'] + .150, .020), (a['bas'] + .30, .020))]
            e.aplat(box(x0 - .1, z0 - .1, x1 + .1, a['bas'] + .004), q)
        else:
            if tete[2] == 'alvene': [e.aplat(poly((x, z0 - .1), (x + .024, z0 - .1), (x + .034, z1 + .1), (x + .010, z1 + .1)), q) for x in np.arange(x0 + .01, x1, .062)]
            else: e.aplat(Polygon(arc(x0 - .02, x1 + .02, z0 + .052, .018) + arc(x0 - .02, x1 + .02, z0 + .026, .018)[::-1]), q)
            e.ombre([arc(x0 + .01, x1 - .01, z0 + .034, .02), arc(x0 + .02, x1 - .02, z0 + .014, .012)], .28, .005, .004)
        return e.fini()
    base = TISSU[m]; e = Encre(g, base); rd = random.Random(hash((c['nom'], round(x0, 3))) % 9999)
    if c['nom'] == 'jambes':
        if m == 'jean' and z0 > -.01 and not c.get('assis'):
            for k in (-1, 1): e.trait([(k * .040, .905), (k * .128, .915), (k * .124, .822), (k * .084, .792), (k * .044, .814), (k * .040, .905)], .0032, '#C99A5B')
        e.ombre([[(0, z1), (0, max(z0, .80))]] + [courbe([(k * .02, .80 - i * .012), (k * .07, .775 - i * .016), (k * .13, .785 - i * .02)], 6, False) for k in (-1, 1) for i in (0, 1)] + [courbe([(k * .06, .52), (k * .10, .505), (k * .145, .515)], 6, False) for k in (-1, 1)] + [courbe([(k * .07, .13), (k * .10, .115), (k * .14, .13)], 6, False) for k in (-1, 1)], .42, .005, .003); return e.fini()
    if c['nom'] == 'chaussures': e.aplat(box(x0 - .1, z0, x1 + .1, z0 + .024), '#FFFFFF'); e.trait([(x0, z0 + .026), (x1, z0 + .026)], .004, '#8C8678'); return e.fini()
    if c['nom'] in ('capuche', 'cheveux', 'attache'):
        if c['nom'] == 'capuche': e.ombre([arc(x0 + .02, x1 - .02, z1 - .045, .05), [(0, z1 - .06), (0, z0)]], .5, .005, .003)
        if c['nom'] == 'cheveux': e.ombre([courbe([(t * .03, z1), (t * .085, (z0 + z1) / 2), (t * .090, z0)], 8, False) for t in np.linspace(-1, 1, 9)], .30, .004, .002)      # a knitted hat
        return e.fini()
    if c['nom'] == 'haut':
        p = base; q = {'alvene': CORAIL, 'orvele': ANIS, 'eau': '#3E9A90', 'lilas': '#6A71C8', 'corail': SARCELLE, 'anis': '#3A3FA8', 'nuit': '#3A3F4F', 'creme': '#E4D4B0', 'jean': '#3E4F70', 'gris': '#73757F', 'brique': '#6E392D'}[a['second'] or m]; man = u(*a['manches'])
        if a['motif'] == 'cerceaux': [e.aplat(Polygon(arc(x0 - .02, x1 + .02, z + .030, .016) + arc(x0 - .02, x1 + .02, z - .030, .016)[::-1]), q) for z in np.arange(.915, 1.44, .124)]
        if a['motif'] == 'rayures': [e.aplat(poly((x - .019, z0 - .1), (x + .019, z0 - .1), (x * 1.06 + .021, z1 + .1), (x * 1.06 - .021, z1 + .1)), q) for x in np.arange(-.228, .24, .076)]
        if a['motif'] in ('cerceaux', 'rayures'): e.aplat(man.difference(a['torse'].buffer(-.016)), p)
        for w, mg in zip(a['poignets'], a['manches']): e.aplat(w.intersection(mg.buffer(.004)), q)
        col = Polygon(arc(-.082, .082, 1.520, .020) + arc(-.100, .100, 1.494, .026)[::-1]); e.aplat(col, q if not a['longues'] else fonce(p, .8))
        T = []
        for k in (-1, 1):
            T += [courbe([(k * .150 * a['c'], 1.405), (k * .128 * a['c'], 1.33), (k * .150 * a['c'], 1.24)], 8, False), courbe([(k * .196 * a['c'], 1.10 + rd.uniform(-.03, .03)), (k * .130, 1.07 + rd.uniform(-.03, .03)), (k * .085, 1.085)], 8, False), courbe([(k * .198, .985), (k * .125, .960 + rd.uniform(-.01, .02)), (k * .060, .982)], 8, False)]
        e.ombre(T, .30, .006, .005); e.ombre([arc(x0, x1, a['hem'] + .022, .0)], .25, .003, .0012)
        if a['motif'] == 'tablier':      # an apron, tied behind
            for k in (-1, 1): e.trait([(k * .050, 1.50), (k * .078, 1.40), (k * .150, 1.22), (k * .205, 1.075)], .016, '#F3E7CC')
            e.trait([(-.22, 1.070), (0, 1.052), (.22, 1.070)], .018, '#F3E7CC'); [e.aplat(forme([(k * .004, 1.052), (k * .045, 1.080), (k * .062, 1.052), (k * .040, 1.030)], 8), '#F3E7CC') or e.trait([(k * .006, 1.050), (k * .022, 1.00), (k * .030, .945)], .014, '#F3E7CC') for k in (-1, 1)]
        if a['dos']: e.texte(a['dos'], 0, 1.195, .240, '#FFFFFF')
        return e.fini()
    return e.fini()
