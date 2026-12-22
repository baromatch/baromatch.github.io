"""What the screen shows: jeu.py. 1) ecran-jeu.png, a moment of play filmed from the stand: Alvène (green and coral) crosses, the ball is in the air, Orvèle
(blue and yellow-green) defends its box. 2) ecran.png, the whole pitch at kick-off, the same players. No brand on the boards, no real club."""
import random, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ICI = os.path.dirname(os.path.abspath(__file__)); W, H = 3200, 1828
ALV = dict(m='#0FA08F', b='#FF5C5C', c='#FF5C5C'); ORV = dict(m='#4048D6', b='#D3F04E', c='#D3F04E'); GAR_A = dict(m='#8D93A6', b='#8D93A6', c='#8D93A6'); GAR_O = dict(m='#20242F', b='#20242F', c='#20242F')
class Stade:
    def __init__(s, oeil, cible, champ):
        s.o = np.array(oeil, float); f = np.array(cible, float) - s.o; s.f = f / np.linalg.norm(f); r = np.cross(s.f, (0, 0, 1)); s.r = r / np.linalg.norm(r); s.u = np.cross(s.r, s.f); s.k = W / 2 / math.tan(math.radians(champ / 2)); s.im = Image.new('RGB', (W, H), '#2A9463'); s.d = ImageDraw.Draw(s.im)
    def p(s, x, y, z=0.0):          # x along the pitch, y from the far line to us (0..68), z up
        v = np.array((x, -y, z), float) - s.o; q = v @ s.f; return (W / 2 + (v @ s.r) / q * s.k, H / 2 - (v @ s.u) / q * s.k)
    def ech(s, x, y): v = np.array((x, -y, 0), float) - s.o; return s.k / (v @ s.f)
    def poly(s, pts, c): s.d.polygon([s.p(*q) for q in pts], fill=c)
    def ligne(s, pts, l=.16, c='#FFFFFF'):
        for a, b in zip(pts, pts[1:]): s.d.line([s.p(*a), s.p(*b)], fill=c, width=max(6, round(l * s.ech((a[0] + b[0]) / 2, (a[1] + b[1]) / 2))), joint='curve')
    def pelouse(s, n=18):
        for i in range(-3, n + 3): s.poly([(105 * i / n, -4), (105 * (i + 1) / n, -4), (105 * (i + 1) / n, 90), (105 * i / n, 90)], '#35A66F' if i % 2 else '#2B9562')
    def tribune(s, y=-5.5, haut=26, g=.42):
        a, b = s.p(-60, y), s.p(170, y); s.d.polygon([a, b, (W, -50), (0, -50)], fill='#1B2233'); s.d.rectangle([0, 0, W, min(a[1], b[1])], fill='#1B2233'); rd = random.Random(4); bas = lambda x: a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
        for _ in range(5600):
            x = rd.uniform(0, W); m = bas(x) - 34; yy = rd.uniform(2, max(3, m)); r = rd.uniform(3.2, 5.8); t = x / W; c = rd.choice(['#0F8B7E', '#F0606A', '#F3E7CC'] if rd.random() > t else ['#5A60D0', '#C6E45A', '#F3E7CC']); c = tuple(int(int(c[j:j + 2], 16) * g + v * (1 - g)) for j, v in ((1, 27), (3, 34), (5, 51))); s.d.ellipse([x - r, yy - r, x + r, yy + r], fill=c)
        s.d.polygon([(0, bas(0) - 30), (W, bas(W) - 30), (W, bas(W) + 6), (0, bas(0) + 6)], fill='#10141F')
    def lignes(s):
        L = s.ligne; seg = lambda a, b, n=14: [(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) for i in range(n + 1)]
        for a, b in (((0, 0), (105, 0)), ((105, 0), (105, 68)), ((105, 68), (0, 68)), ((0, 68), (0, 0)), ((52.5, 0), (52.5, 68))): L(seg(a, b, 24))
        L([(52.5 + 9.15 * math.cos(a), 34 + 9.15 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 90)])
        for X in ((lambda x: x), (lambda x: 105 - x)):
            for q in ([(X(0), 13.84), (X(16.5), 13.84), (X(16.5), 54.16), (X(0), 54.16)], [(X(0), 24.84), (X(5.5), 24.84), (X(5.5), 43.16), (X(0), 43.16)]): [L(seg(a, b)) for a, b in zip(q, q[1:])]
            L([(X(11 + 9.15 * math.cos(a)), 34 + 9.15 * math.sin(a)) for a in np.linspace(-.925, .925, 24)])
    def but(s, x=105):
        g, d = (x, 30.34), (x, 37.66); k = 1 if x > 50 else -1
        for i in range(9): y = g[1] + (d[1] - g[1]) * i / 8; s.d.line([s.p(x, y, 2.44), s.p(x + k * 2.0, y, 1.6), s.p(x + k * 2.4, y, 0)], fill='#CFE3DA', width=3)
        for z, dx in ((2.44, 0), (1.6, 2.0), (.8, 2.2), (0, 2.4)): s.d.line([s.p(x + k * dx, g[1], z), s.p(x + k * dx, d[1], z)], fill='#CFE3DA', width=3)
        s.d.line([s.p(x, g[1], 0), s.p(x, g[1], 2.44), s.p(x, d[1], 2.44), s.p(x, d[1], 0)], fill='#FFFFFF', width=max(9, round(.16 * s.ech(x, 34))), joint='curve')
    def joueur(s, x, y, T, dir=1, phase=0.0, saut=0.0, g=1.55, peau='#C99A72', bras=0.0):
        """A small cut-out player: shirt, shorts, socks, running (phase), in the air (saut)."""
        e = s.ech(x, y) * g; X, Y = s.p(x, y); d = s.d; P = lambda a, b: (X + dir * a * e, Y - (b + saut / g) * e); lg = lambda pts, l, c: (d.line([P(*q) for q in pts], fill=c, width=max(3, round(l * e)), joint='curve'), [d.ellipse([P(*q)[0] - l * e / 2, P(*q)[1] - l * e / 2, P(*q)[0] + l * e / 2, P(*q)[1] + l * e / 2], fill=c) for q in pts])
        d.ellipse([X - .55 * e, Y - .13 * e, X + .75 * e, Y + .13 * e], fill='#1D7A4C')
        a = .42 * math.sin(phase); b = -.42 * math.sin(phase + .5)
        for w in (b, a):        # legs: thigh in the skin, sock in the second colour
            gen = (w * .55, .50 + .06 * abs(w)); pied = (w * 1.05 - (.12 if w < 0 else 0), .04 + (.20 if w < -.2 else 0)); lg([(0, .86), gen], .17, peau); lg([gen, pied], .15, T['c'])
        lg([(.04, 1.36), (.04 + .26 * (1 if a < 0 else -1), 1.10 + bras * .5), (.04 + .34 * (1 if a < 0 else -1), .98 + bras)], .11, peau)
        d.polygon([P(-.20, .98), P(.20, .98), P(.24, .72), P(.02, .70), P(-.24, .72)], fill=T['b']); d.polygon([P(-.25, 1.47), P(.27, 1.47), P(.22, .93), P(-.21, .93)], fill=T['m']); lg([(-.18, 1.40), (.20, 1.40)], .16, T['m'])
        d.polygon([P(-.235, 1.27), P(.25, 1.27), P(.24, 1.14), P(-.23, 1.14)], fill=T['b']) if T in (ALV,) else [d.polygon([P(q, 1.45), P(q + .07, 1.45), P(q + .06, .95), P(q, .95)], fill=T['b']) for q in ((-.13, .08) if T is ORV else ())]
        lg([(.04, 1.36), (.04 - .28 * (1 if a < 0 else -1), 1.12 + bras), (.04 - .34 * (1 if a < 0 else -1), 1.02 + bras * 1.6)], .11, peau); c = P(.03, 1.66); r = .155 * e; d.ellipse([c[0] - r, c[1] - r * 1.08, c[0] + r, c[1] + r * 1.08], fill=peau); d.pieslice([c[0] - r, c[1] - r * 1.12, c[0] + r, c[1] + r * 1.0], 180, 360, fill='#2A1E18')
    def ballon(s, x, y, z=.12, r=.26):
        X, Y = s.p(x, y); e = s.ech(x, y); s.d.ellipse([X - r * e, Y - r * .35 * e, X + r * e, Y + r * .35 * e], fill='#1D7A4C'); X, Y = s.p(x, y, z); s.d.ellipse([X - r * e, Y - r * e, X + r * e, Y + r * e], fill='#FFFFFF')
        for a in (.4, 2.5, 4.6): s.d.ellipse([X + .5 * r * e * math.cos(a) - .22 * r * e, Y + .5 * r * e * math.sin(a) - .22 * r * e, X + .5 * r * e * math.cos(a) + .22 * r * e, Y + .5 * r * e * math.sin(a) + .22 * r * e], fill='#2A3040')
    def fini(s, nom): s.im.resize((1600, 914), Image.LANCZOS).save(ICI + '/art/' + nom); print(nom)
PEAUX = ['#C99A72', '#8A5A3C', '#E3BE98', '#6B4530', '#B9825C']
def moment():
    s = Stade((83.5, -101, 27), (87.6, -31.5, 0), 34.5); s.pelouse(); s.tribune(); s.lignes(); s.but()
    J = [(93.0, 55.5, ALV, 1, 1.2, 0, 0), (97.4, 34.5, ALV, 1, 2.6, .55, .35), (89.0, 40.0, ALV, 1, 1.5, 0, 0), (95.6, 23.0, ALV, 1, 1.9, 0, .1), (80.5, 30.0, ALV, 1, 1.4, 0, 0), (75.0, 47.0, ALV, 1, 1.0, 0, 0), (70.5, 20.0, ALV, 1, .6, 0, 0),
         (96.0, 51.5, ORV, -1, 1.5, 0, .1), (99.2, 37.0, ORV, -1, 2.3, .25, .3), (98.2, 28.6, ORV, -1, 1.0, 0, .1), (92.6, 33.0, ORV, 1, 1.7, 0, 0), (91.2, 19.5, ORV, 1, 1.2, 0, 0), (85.0, 44.8, ORV, 1, 1.5, 0, 0), (84.0, 24.0, ORV, 1, .9, 0, 0), (76.5, 36.5, ORV, 1, 1.6, 0, 0), (103.8, 33.6, GAR_O, -1, .5, 0, .25)]
    for i, j in enumerate(sorted(J, key=lambda j: j[1])): s.joueur(*j[:6], g=1.72, peau=PEAUX[i % 5], bras=j[6])
    s.ballon(94.6, 41.5, 4.4, .34); s.fini('ecran-jeu.png')
if __name__ == '__main__': moment()
