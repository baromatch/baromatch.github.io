"""Supporters cut in cardboard, seen from behind: outlines only (metres, x to the right, z up, feet at 0). Each figure is a pile of
flat layers, from the board that carries everything to the scarf on top. No face is ever drawn: they look at the match, we look at them."""
import math, random
import numpy as np
from shapely.geometry import Polygon, Point, LineString, MultiPolygon, box
from shapely.ops import unary_union
from shapely import affinity as af

# ---------------------------------------------------------------- drawing tools
def courbe(pts, n=12, ferme=True):
    """A smooth line through the points (centripetal Catmull-Rom)."""
    P = [np.array(p, float) for p in pts]; N = len(P); out = []
    if not ferme: P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; rng = range(1, N)
    else: rng = range(N)
    g = (lambda i: P[i % N]) if ferme else (lambda i: P[i])
    for i in rng:
        a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2); t0 = 0; t1 = t0 + max(1e-6, np.linalg.norm(b - a)) ** .5; t2 = t1 + max(1e-6, np.linalg.norm(c - b)) ** .5; t3 = t2 + max(1e-6, np.linalg.norm(d - c)) ** .5
        for t in np.linspace(t1, t2, n, endpoint=False):
            A1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; A3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
            B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    if not ferme: out.append(P[-2])
    return [tuple(p) for p in out]
def forme(pts, n=12): return Polygon(courbe(pts, n)).buffer(0)
def poly(*pts): return Polygon(pts).buffer(0)
def lisse(g, r=.012): return g.buffer(r, 8).buffer(-2 * r, 8).buffer(r, 8)
def u(*g): return unary_union([x for x in g if x is not None])
def membre(joints, rayons, plat=False, n=16):
    """A limb: a smooth line through the joints, its radius going from one to the next. plat: cut straight at the end (a sleeve)."""
    C = np.array(courbe(joints, n, False)); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; dj = [d[min(len(d) - 1, i * n)] for i in range(len(joints))]; r = np.interp(d, dj, rayons)
    T = np.gradient(C, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.c_[-T[:, 1], T[:, 0]]
    q = [Polygon([C[i] + N[i] * r[i], C[i] - N[i] * r[i], C[i + 1] - N[i + 1] * r[i + 1], C[i + 1] + N[i + 1] * r[i + 1]]).buffer(.0005) for i in range(len(C) - 1)] + [Point(C[i]).buffer(r[i], 16) for i in range(0, len(C) - (0 if not plat else n // 3), 3)]
    return unary_union(q)
def tourne(g, a, o): return af.rotate(g, a, origin=o)
def miroir(g): return af.scale(g, -1, 1, origin=(0, 0))
def ellipse(cx, cy, a, b, rot=0): return af.rotate(af.scale(Point(cx, cy).buffer(1, 48), a, b), rot)
def ondule(cx, cy, r, bosses, amp, graine=0):
    """A curly head: a circle with soft bumps."""
    rd = random.Random(graine); ph = [rd.uniform(0, 6.28) for _ in range(3)]; out = []
    for i in range(240):
        a = 2 * math.pi * i / 240; k = 1 + amp * abs(math.sin(a * bosses / 2 + ph[0])) + .012 * math.sin(3 * a + ph[1]); out.append((cx + r[0] * k * math.cos(a), cy + r[1] * k * math.sin(a)))
    return Polygon(out)

# ---------------------------------------------------------------- hands (small, but they carry the gesture)
def main_ouverte(p, angle, k=1.0, ecart=1.0):
    """An open hand: a palm and five fingers; angle: where the fingers point (90 = up)."""
    g = [ellipse(0, .040, .037, .046)]
    for x, a, l in ((-.026, 13, .070), (-.009, 4, .082), (.009, -4, .080), (.025, -13, .066)): g.append(tourne(LineString([(x, .062), (x, .062 + l)]).buffer(.0092, 8), a * ecart, (x, .05)))
    g.append(tourne(LineString([(.028, .022), (.062, .062)]).buffer(.0105, 8), 0, (0, 0))); m = lisse(unary_union(g), .0022); m = af.scale(m, k, k, origin=(0, 0)); return af.translate(af.rotate(m, angle - 90, origin=(0, 0)), *p)
def poing(p, angle, k=1.0):
    g = [ellipse(0, .040, .041, .046)] + [Point(x, .070).buffer(.0135) for x in (-.027, -.009, .009, .027)] + [LineString([(.03, .02), (.043, .055)]).buffer(.012)]
    m = lisse(unary_union(g), .003); m = af.scale(m, k, k, origin=(0, 0)); return af.translate(af.rotate(m, angle - 90, origin=(0, 0)), *p)
def doigts(p, angle=0, k=1.0):
    """Four fingers folded over an edge."""
    g = [LineString([(x, 0), (x, -.040)]).buffer(.0098, 8) for x in (-.030, -.0105, .009, .028)] + [box(-.038, -.004, .036, .022)]
    m = lisse(unary_union(g), .002); m = af.scale(m, k, k, origin=(0, 0)); return af.translate(af.rotate(m, angle, origin=(0, 0)), *p)

def main_tenue(p, angle=0, sens=1):
    """A hand closed on the edge of a scarf, seen from behind: the back of the hand, four knuckles, the thumb underneath."""
    g = [forme([(-.036, .024), (.034, .026), (.042, .000), (.036, -.028), (.012, -.042), (-.018, -.042), (-.038, -.024), (-.043, .002)], 8)] + [ellipse(x, y, .0112, .0125) for x, y in ((-.028, .028), (-.0095, .034), (.0095, .034), (.027, .029))]
    g.append(LineString([(.030, -.012), (.020, -.046)]).buffer(.0098, 8)); m = lisse(unary_union(g), .0016); m = af.scale(m, sens, 1, origin=(0, 0)); return af.translate(af.rotate(m, angle, origin=(0, 0)), *p)
def main_posee(p):
    """A hand resting on the back of a seat: its back, and the fingers that come over the edge, towards us."""
    g = [forme([(-.068, .030), (-.030, .040), (.010, .036), (.040, .022), (.046, .006), (.020, -.004), (-.024, -.004), (-.050, .000), (-.072, -.002)], 8)]
    for x, l, a in ((-.022, .034, -3), (-.002, .042, 0), (.017, .040, 3), (.035, .030, 7)): g.append(tourne(LineString([(x, .008), (x, -l)]).buffer(.0088, 8), a, (x, 0)))
    return af.translate(lisse(unary_union(g), .0016), *p)

# ---------------------------------------------------------------- a head from behind; its hair is cut in another board
TETE = [(0, 1.752), (.052, 1.738), (.080, 1.692), (.083, 1.640), (.076, 1.590), (.058, 1.548), (.0, 1.528), (-.058, 1.548), (-.076, 1.590), (-.083, 1.640), (-.080, 1.692), (-.052, 1.738)]
def oreilles(): return u(*[tourne(ellipse(s * .086, 1.622, .0135, .031), -s * 8, (s * .086, 1.622)) for s in (-1, 1)])
def coiffure(quoi, graine=0):
    """Returns the hair, and what goes over it (a tie, a pompon, a rib)."""
    calotte = [(0, 1.768), (.056, 1.752), (.086, 1.702), (.0885, 1.655), (.080, 1.618)]
    def sym(bas): d = calotte + bas; return forme(d + [(-x, y) for x, y in reversed(d) if x > 0], 10)
    if quoi == 'court': return sym([(.074, 1.572), (.052, 1.546), (.020, 1.543)]), []
    if quoi == 'ras': return sym([(.070, 1.600), (.045, 1.584), (.015, 1.582)]), []
    if quoi == 'chauve': return None, []
    if quoi == 'boucles': return ondule(0, 1.672, (.118, .122), 15, .055, graine), []
    if quoi == 'afro': return ondule(0, 1.690, (.152, .150), 21, .035, graine), []
    if quoi == 'carre': return forme(calotte + [(.098, 1.590), (.101, 1.530), (.094, 1.512), (.040, 1.506), (-.040, 1.506), (-.094, 1.512), (-.101, 1.530), (-.098, 1.590)] + [(-x, y) for x, y in reversed(calotte) if x > 0], 10), []
    if quoi == 'long':
        d = [(.094, 1.590), (.104, 1.500), (.108, 1.400), (.098, 1.312), (.060, 1.292), (.018, 1.302), (-.022, 1.286), (-.064, 1.300), (-.102, 1.318), (-.112, 1.400), (-.106, 1.500), (-.096, 1.590)]
        return forme(calotte + d + [(-x, y) for x, y in reversed(calotte) if x > 0], 10), []
    if quoi == 'chignon': h = sym([(.066, 1.585), (.040, 1.556), (.012, 1.550)]); b = ondule(0, 1.795, (.050, .044), 9, .05, graine); return u(h, b), [('attache', lisse(box(-.030, 1.752, .030, 1.766), .004))]
    if quoi == 'queue':
        h = sym([(.066, 1.585), (.040, 1.558), (.012, 1.552)]); q = forme([(-.020, 1.708), (.022, 1.708), (.046, 1.640), (.050, 1.540), (.036, 1.440), (.008, 1.385), (-.014, 1.440), (-.028, 1.540), (-.036, 1.640)], 10); return h, [('queue', q), ('attache', lisse(box(-.026, 1.690, .028, 1.712), .005))]
    if quoi == 'tresses':
        h = sym([(.072, 1.585), (.040, 1.552), (.012, 1.548)]); t = []
        for s in (-1, 1): t += [ellipse(s * (.058 + .004 * i), 1.545 - .034 * i, .0205 - .0008 * i, .024, s * (18 if i % 2 else -18)) for i in range(7)]
        return u(h, lisse(unary_union(t), .002)), [('attache', u(*[ellipse(s * .083, 1.318, .012, .010) for s in (-1, 1)]))]
    if quoi == 'bonnet':
        h = forme([(0, 1.822), (.058, 1.806), (.092, 1.750), (.0985, 1.690), (.097, 1.632), (0, 1.622), (-.097, 1.632), (-.0985, 1.690), (-.092, 1.750), (-.058, 1.806)], 10)
        rib = forme([(.099, 1.690), (.103, 1.660), (.100, 1.622), (0, 1.611), (-.100, 1.622), (-.103, 1.660), (-.099, 1.690), (0, 1.680)], 10); return h, [('rib', rib), ('pompon', ondule(0, 1.852, (.044, .042), 13, .07, graine))]
    raise ValueError(quoi)
def nuque_sous(quoi):       # the hair seen under a beanie
    return forme([(.086, 1.640), (.076, 1.572), (.040, 1.545), (-.040, 1.545), (-.076, 1.572), (-.086, 1.640), (0, 1.66)], 8)

# ---------------------------------------------------------------- one person
class Perso:
    """bras: ((elbow, wrist, hand), (…)) for the left then the right, given for the right side (x > 0) and mirrored."""
    def __init__(s, nom, x, y, taille=1.75, carrure=1.0, taille_fine=.0, tete='court', penche=0, peau='claire', cheveux='brun', haut='uni', couleur='nuit', bas='nuit', bras=None, manches='courtes', echarpe=None, dos=None, assis=False, graine=1, epaules=0.0, hanches=1.0, attache='corail', appui=1, jeu=.0, col=None, assise=.62):
        s.__dict__.update({k: v for k, v in locals().items() if k != 's'}); s.couches = []; s.tenue = None; s.construire()
    def met(s, nom, g, mat, niveau, art=None): s.couches.append(dict(nom=nom, g=g, mat=mat, niveau=niveau, art=art))
    def construire(s):
        c, f, up = s.carrure, s.taille_fine, s.epaules
        # neck and back, the skin under the cloth
        buste = lisse(u(poly((.054, 1.60), (.056, 1.520), (.088, 1.484), (.150 * c, 1.456 + up), (.205 * c, 1.425 + up), (.226 * c, 1.36), (.180 * c, 1.28), ((.168 - f) * c, 1.10), (.172 * c, .92), (0, .90)), miroir(poly((.054, 1.60), (.056, 1.520), (.088, 1.484), (.150 * c, 1.456 + up), (.205 * c, 1.425 + up), (.226 * c, 1.36), (.180 * c, 1.28), ((.168 - f) * c, 1.10), (.172 * c, .92), (0, .90)))), .012)
        bras_g, manche_g, mains, poignets = [], [], [], []; S = (.186 * c, 1.405 + up)
        for cote, b in zip((-1, 1), s.bras or (None, None)):
            if b is None: b = ((.248 * c, 1.150), (.262 * c, .905), ('bas',))
            coude, poignet, m = b; m1 = (lambda g: miroir(g)) if cote < 0 else (lambda g: g)
            bras_g.append(m1(membre([S, coude, poignet], [.060, .046, .031])))
            if m[0] == 'ouverte': mains.append(m1(main_ouverte(poignet, m[1], 1.0, m[2] if len(m) > 2 else 1)))
            elif m[0] == 'poing': mains.append(m1(poing(poignet, m[1])))
            elif m[0] == 'dossier': s.tenue = m1(main_posee((poignet[0] + .044, m[1])))
            elif m[0] == 'bas': mains.append(m1(ellipse(poignet[0] + .004, poignet[1] - .055, .034, .062, 4)))
            if s.manches == 'courtes':
                k = .70; mi = tuple(np.array(S) + (np.array(coude) - S) * k); man = membre([S, tuple(np.array(S) + (np.array(coude) - S) * k * .5), mi], [.076, .077, .076], plat=True); manche_g.append(m1(man))
                t = (np.array(mi) - S) / np.linalg.norm(np.array(mi) - S); n = np.array((-t[1], t[0])) * .12; bout = max((np.array(q) - S) @ t for q in man.exterior.coords); a0, a1 = np.array(S) + t * (bout - .024), np.array(S) + t * (bout + .02); poignets.append(m1(poly(*[tuple(v) for v in (a0 + n, a0 - n, a1 - n, a1 + n)])))
            else:
                a = np.array(poignet) + (np.array(coude) - poignet) * .06; manche_g.append(m1(membre([S, coude, tuple(a)], [.080, .064, .047], plat=True)))
        # legs
        h = s.hanches
        if s.assis:
            jambes = lisse(u(ellipse(0, .918, .206 * h, .078), poly((-.185 * h, .93), (.185 * h, .93), (.180 * h, 1.0), (-.180 * h, 1.0)), *[membre([(k * .105, .90), (k * (.112 + s.jeu), .66), (k * (.118 + s.jeu * 1.5), .415)], [.078, .058, .046]) for k in (-1, 1)]), .012)
            chauss = u(*[lisse(poly((k * (.120 + s.jeu * 1.5) - .044, .335), (k * (.120 + s.jeu * 1.5) + .044, .335), (k * (.120 + s.jeu * 1.5) + .038, .425), (k * (.120 + s.jeu * 1.5) - .038, .425)), .012) for k in (-1, 1)])
        else:
            a = s.appui; pied = {-1: (.092 if a < 0 else .150), 1: (.092 if a > 0 else .150)}; gen = {-1: (.094 if a < 0 else .148), 1: (.094 if a > 0 else .148)}
            jambes = lisse(u(*[membre([(k * .090 * h, .93), (k * gen[k], .50), (k * pied[k], .080)], [.098 * h, .069, .051]) for k in (-1, 1)], poly((-.176 * h, 1.0), (.176 * h, 1.0), (.180 * h, .87), (-.180 * h, .87))), .012)
            chauss = u(*[lisse(poly((k * pied[k] - .047, .0), (k * pied[k] + .047, .0), (k * pied[k] + .040, .090), (k * pied[k] - .040, .090)), .012) for k in (-1, 1)])
        # the top: a loose shirt, its sleeves
        hem = .872 if s.assis else .862
        def cote(k): return [(k * .070, 1.512), (k * .150 * c, 1.474 + up), (k * .212 * c, 1.442 + up), (k * .236 * c, 1.36), (k * .206 * c, 1.270), (k * (.198 - f * .8) * c, 1.10), (k * .205 * max(c, h), .94), (k * .207 * max(c, h), hem)]
        torse = Polygon(cote(1) + [(0, hem - .010)] + list(reversed(cote(-1))) + [(0, 1.494)]).buffer(0); haut = lisse(u(torse, *manche_g), .010)
        tete = u(forme(TETE, 10), oreilles()); ch, sur = coiffure(s.tete, s.graine); o = (0, 1.53); R = lambda g: tourne(g, s.penche, o) if g is not None else None
        corps = lisse(u(buste, R(tete), *bras_g, *mains, haut, jambes, chauss), .004)
        s.met('corps', corps, 'peau-' + s.peau, 0)
        s.met('jambes', jambes, s.bas, 1); 
        if chauss: s.met('chaussures', chauss, 'creme', 2)
        s.met('haut', haut, s.couleur, 2, dict(motif=s.haut, manches=manche_g, poignets=poignets, torse=torse, hem=hem, graine=s.graine, dos=s.dos, second=s.col, longues=s.manches == 'longues', c=c))
        if s.tete == 'bonnet': s.met('nuque', R(nuque_sous(0)), 'poil-' + s.cheveux, 1)
        if ch is not None: s.met('cheveux', R(ch), ('poil-' + s.cheveux) if s.tete != 'bonnet' else s.attache, 3)
        for n, g in sur: s.met(n, R(g), {'queue': 'poil-' + s.cheveux, 'attache': s.attache, 'rib': 'rib-' + s.attache, 'pompon': 'pompon-' + s.attache}[n], 4 if n != 'rib' else 4)
        if s.manches == 'longues' and s.haut == 'capuche':      # a hood lying on the back
            s.met('capuche', lisse(forme([(0, 1.545), (.088, 1.530), (.118, 1.470), (.092, 1.392), (0, 1.352), (-.092, 1.392), (-.118, 1.470), (-.088, 1.530)], 10), .004), s.couleur, 3)
        if s.tenue is not None: s.met('tenue', s.tenue, 'peau-' + s.peau, 6)
        if s.echarpe: s.echarpes(s.echarpe)
    def echarpes(s, e):
        quoi, club = e[0], e[1]
        if quoi == 'cou':       # around the neck, one tail down the back
            tour = forme([(.100, 1.548), (.118, 1.512), (.096, 1.478), (0, 1.464), (-.096, 1.478), (-.118, 1.512), (-.100, 1.548), (0, 1.530)], 10); dx = e[2] if len(e) > 2 else .03
            pan = Polygon([(dx - .056, 1.50), (dx + .056, 1.50), (dx + .064, 1.10), (dx - .050, 1.10)]); s.met('pan', u(pan, franges(dx - .050, dx + .064, 1.10, .045)), 'echarpe-v-' + club, 5, dict(bas=1.10)); s.met('tour', tour, 'echarpe-h-' + club, 6)
        if quoi == 'levee':     # held above the head by both hands
            (xg, zg), (xd, zd), deborde = e[2], e[3], e[4]; h = .150; L = xd - xg; fl = .035; X = np.linspace(xg - deborde, xd + deborde, 60)
            def z(x):
                t = (x - xg) / L; b = zg + (zd - zg) * t
                return b - fl * 4 * t * (1 - t) if 0 <= t <= 1 else b - 1.1 * (min(abs(x - xg), abs(x - xd))) ** 1.35
            top = [(x, z(x)) for x in X]; bot = [(x, z(x) - h) for x in X]; g = Polygon(top + bot[::-1]).buffer(0)
            pts = []
            for bord, sens in ((0, -1), (-1, 1)):
                x0, z0 = top[bord]; pente = math.atan2(top[bord][1] - top[1 if bord == 0 else -2][1], sens * abs(X[1] - X[0]))
                for i in range(9): zz = z0 - h * (i + .5) / 9; a = math.atan2(top[bord][1] - top[1 if bord == 0 else -2][1], abs(X[1] - X[0])); pts.append(LineString([(x0 - sens * .004, zz), (x0 + sens * .045 * math.cos(a), zz + .045 * math.sin(a))]).buffer(.0058, 4))
            s.met('echarpe', u(g, *pts), 'echarpe-x-' + club, 5, dict(X=X, top=[p[1] for p in top], h=h)); s.met('doigts', u(main_tenue((xg, zg - .016), 10, 1), main_tenue((xd, zd - .016), -10, -1)), 'peau-' + s.peau, 6, dict(mains=[(xg, zg - .016, 10), (xd, zd - .016, -10)]))
def franges(x0, x1, z, l, n=9): return u(*[LineString([(x0 + (x1 - x0) * (i + .5) / n, z + .004), (x0 + (x1 - x0) * (i + .5) / n + .002 * (-1) ** i, z - l)]).buffer((x1 - x0) / n * .36, 4) for i in range(n)])
