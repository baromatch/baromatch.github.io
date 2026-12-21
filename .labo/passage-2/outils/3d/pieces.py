"""The shop's six pieces as cardboard mock-ups: boards cut along the drawings of boutique.js (320 x 320), glued one on the other.
pieces.py -- <tshirt|sweat|casquette|echarpe|tote|sousbocks> <nuit|creme|-> out w h samples exposure"""
from objets import *
from etiquette import ficelle, mat_coton, adoucir
K = 88.0; EP = .062
def XY(x, y): return ((x - 160) / K, (160 - y) / K)
def trace(d, pas=16):
    """An SVG path (M L H V Q C Z, absolute) as points of the model; the seam points appear once."""
    t = re.findall(r'[A-Za-z]|-?\d*\.?\d+', d); i = 0; c = None; p = (0, 0); out = []; n = lambda k: [float(v) for v in t[i:i + k]]
    while i < len(t):
        if t[i].isalpha(): c = t[i]; i += 1
        if c in 'Zz': continue
        if c in 'ML': a = n(2); i += 2; p = tuple(a); out.append(p)
        elif c == 'H': a = n(1); i += 1; p = (a[0], p[1]); out.append(p)
        elif c == 'V': a = n(1); i += 1; p = (p[0], a[0]); out.append(p)
        elif c == 'Q':
            a = n(4); i += 4
            for k in range(1, pas + 1): u = k / pas; out.append(tuple((1 - u) ** 2 * p[j] + 2 * u * (1 - u) * a[j] + u * u * a[2 + j] for j in (0, 1)))
            p = (a[2], a[3])
    if math.dist(out[0], out[-1]) < .01: out.pop()
    q = [XY(*v) for v in out]; s = sum(q[k - 1][0] * q[k][1] - q[k][0] * q[k - 1][1] for k in range(len(q)))
    return q if s > 0 else q[::-1]
CADRE = (*XY(0, 320), *XY(320, 0))
def couche(nom, d, z, art=None, ep=EP, trous=(), rainures=None, r=.022, graine=1, forme=None, maille=None, teinte=None, **k):
    pts = main_levee(adoucir(trace(d) if isinstance(d, str) else d, r), .005, .22, graine); m = mat_imprime('M' + nom, ART + 'pieces/' + art + '.png' if art else None, decalage=(graine * .17, graine * .29), rainures=ART + 'pieces/' + rainures + '-trait.png' if rainures else None, satin=.22, teinte=teinte, **k)
    return piece(nom, pts, ep, m, biseau=.008, trous=[adoucir(trace(t), r) for t in trous], boite=CADRE, z=z, forme=forme, maille=maille)
def ruban(pts, l):
    """A strip of width l along a path (page units), as an outline."""
    from shapely.geometry import LineString
    g = LineString(pts).buffer(l / 2, cap_style=2, join_style=1); return [XY(*p) for p in list(g.exterior.coords)[:-1]]
def sens(pts): s = sum(pts[k - 1][0] * pts[k][1] - pts[k][0] * pts[k - 1][1] for k in range(len(pts))); return pts if s > 0 else pts[::-1]
def arc(d, pas=30):
    q = trace(d, pas); return [(x * K + 160, 160 - y * K) for x, y in q]
def tshirt(c):
    o = [couche('Dos', 'M106 47 L72 62 L30 103 L60 141 L86 126 L86 283 Q160 293 234 283 L234 126 L260 141 L290 103 L248 62 L214 47 Q160 66 106 47 Z', 0, f'tshirt-{c}-dos', graine=2)]
    o.append(couche('Corps', 'M112 50 L72 64 L30 104 L60 142 L86 126 L86 282 Q160 292 234 282 L234 126 L260 142 L290 104 L248 64 L208 50 Q196 80 160 80 Q124 80 112 50 Z', EP, f'tshirt-{c}-corps', rainures='tshirt-corps', graine=3))
    o.append(couche('Col', 'M111.5 49.5 Q123.500 80 160 80 Q196.500 80 208.500 49.500 L219.500 53.500 Q204 92 160 92 Q116 92 100.500 53.500 Z', 2 * EP, f'tshirt-{c}-col', ep=.036, r=.008, graine=4)); return o
def sweat(c):
    o = [couche('Fond', 'M112 78 Q106 26 160 24 Q214 26 208 78 Q186 100 160 100 Q134 100 112 78 Z', EP, f'sweat-{c}-fond', graine=5)]
    o.append(couche('Corps', 'M104 74 L66 88 L40 150 L36 270 L64 276 L74 168 L86 156 L86 292 Q160 302 234 292 L234 156 L246 168 L256 276 L284 270 L280 150 L254 88 L216 74 Z', 0, f'sweat-{c}-corps', rainures='sweat-corps', graine=3))
    for i, d in enumerate(('M34.500 257 L66.500 263.500 L64.500 283 L33 276.500 Z', 'M285.500 257 L253.500 263.500 L255.500 283 L287 276.500 Z', 'M84 284 Q160 294 236 284 L236 303 Q160 313 84 303 Z')): o.append(couche(f'Cote{i}', d, EP, f'sweat-{c}-cotes', ep=.036, rainures='sweat-cotes', r=.03, graine=6 + i))
    o.append(couche('Poche', 'M114 214 L206 214 L220 262 L100 262 Z', EP, f'sweat-{c}-poche', ep=.046, rainures='sweat-poche', r=.045, graine=9))
    o.append(couche('Capuche', 'M110 79 Q104 25 160 23 Q216 25 210 79 Q187 102 160 102 Q133 102 110 79 Z', 2 * EP, f'sweat-{c}-capuche', trous=['M128 76 Q128 44 160 42 Q192 44 192 76 Q178 90 160 90 Q142 90 128 76 Z'], graine=10))
    m = mat_coton() if c == 'nuit' else add_bump(mat_pbr('CotonNuit', base='#23252F', rough=.96, spec=.08, sheen=.3), scale=90, strength=.35, distance=.004)
    zh, zb, r = 3 * EP + .012, EP + .013, .0125
    for k, (x0, x1, x2, y2) in enumerate(((147, 143.500, 142.200, 133), (173, 177, 176.500, 129))):
        P = lambda x, y, z: (*XY(x, y), z)
        ficelle([P(x0, 92.500, zh - .05), P(x0, 96, zh + .008), P((x0 + x1) / 2, 101, zh + .004), P(x1, 107, zb + .035), P(x1, 115, zb), P((x1 + x2) / 2 - 1.200, 124, zb), P(x2, y2, zb)], r=r, mat=m, duvet=14, tour=.075, n=420, nom=f'Cordon{k}', graine=k)
        e = piece(f'Embout{k}', rect(.036, .070, .012, 4), .024, mat_imprime(f'Embout{k}', None, teinte='#CDB184' if c == 'nuit' else '#3A3630'), biseau=.005, z=EP + .001); poser(e, *XY(x2, y2 + 2.500), 6 - 10 * k)
    return o
def casquette(c):
    o = [couche('Calotte', 'M64 196 Q60 100 160 92 Q260 100 256 196 Q160 200 64 196 Z', 0, f'casquette-{c}-calotte', rainures='casquette-calotte', graine=3, r=.03), couche('Bouton', arcs(160, 93, 7.500), EP, f'casquette-{c}-bouton', ep=.036, graine=4, r=.001)]
    o.append(couche('Visiere', 'M48 196 Q160 176 272 196 Q280 222 244 232 Q160 214 76 232 Q40 222 48 196 Z', EP, f'casquette-{c}-visiere', rainures='casquette-visiere', graine=5, r=.05, maille=.12, forme=lambda x, y: .085 * max(0, 1 - (x / 1.32) ** 2))); return o
def arcs(x, y, r, n=48): return [((x - 160 + r * math.cos(2 * math.pi * i / n)) / K, (160 - y + r * math.sin(2 * math.pi * i / n)) / K) for i in range(n)]
def echarpe(c):
    o = [couche('Echarpe', 'M34 118 H286 V202 H34 Z', 0, 'echarpe-corps', rainures='echarpe-corps', graine=3)]; r = random.Random(6)
    for k in (0, 1):
        g = [(71, 116.500), (71, 203.500), (26, 203.500)]; n = 11; pas = 87 / n
        for i in range(n):
            y1 = 203.500 - i * pas; y0 = y1 - pas; t = 17 + r.uniform(-2.5, 2.5); d = r.uniform(-1.2, 1.2); g += [(26, y1 - .5), (26 - t, y1 - .8 + d), (26 - t + r.uniform(-.6, .6), y0 + 2.900 + d), (26, y0 + 2.900)] if i < n - 1 else [(26, y1 - .5), (26 - t, y1 - .8 + d), (26 - t, y0 + .800 + d), (26, y0)]
        g.append((26, 116.500)); pts = [XY(x if k == 0 else 320 - x, y) for x, y in g]
        o.append(couche(f'Bout{k}', sens(pts), EP, 'echarpe-bouts', ep=.046, graine=7 + k, r=.006))
    return o
def tote(c):
    from shapely.geometry import Polygon, LineString
    from shapely.ops import unary_union
    sac = Polygon([(x * K + 160, 160 - y * K) for x, y in trace('M78 104 L242 104 L250 292 Q160 298 70 292 Z')]); an = arc('M119 120 Q117 38 164 38 Q207 38 205 120', 40)
    g = unary_union([sac, LineString(an).buffer(6.2, cap_style=2, join_style=1)]); dos = sens([XY(*p) for p in list(g.exterior.coords)[:-1]])
    o = [piece('TDos', main_levee(dos, .004, .2, 2), EP, mat_imprime('TDos', ART + 'pieces/tote-dos.png', decalage=(.3, .5)), biseau=.008, boite=CADRE, trous=[adoucir([XY(*p) for p in list(h.coords)[:-1]], .004) for h in g.interiors])]
    o.append(couche('Sac', 'M78 104 L242 104 L250 292 Q160 298 70 292 Z', EP, 'tote-face', rainures='tote-face', graine=3))
    a = [(119, 133), (119, 112)] + arc('M119 112 Q116 46 160 46 Q204 46 201 112', 40)[1:] + [(201, 133)] if False else None
    haut = arc('M119 112 Q116 46 160 46 Q204 46 201 112', 44); haut = haut if haut[0][0] < haut[-1][0] else haut[::-1]
    o.append(couche('Anse', sens(ruban([(119, 133)] + haut + [(201, 133)], 13.5)), 2 * EP, 'tote-anse', ep=.046, rainures='tote-anse', graine=6, r=.012, teinte='#F1E4C8')); return o
def sousbocks(c):
    o = []; r = random.Random(3); n = 6
    for i, num in enumerate(('03', '21', '12', '30', '17', '08')):
        b = piece(f'Bock{i}', main_levee(cercle(1.0, 200), .003, .1, i), EP, mat_imprime(f'Bk{i}', ART + f'pieces/sousbock-{num}.png', decalage=(i * .21, i * .13), satin=.2), biseau=.011, boite=(-1.0526, -1.0526, 1.0526, 1.0526))
        poser(b, (i - 2.5) * -.035 + r.uniform(-.015, .015), -.52 + i * .152, r.uniform(-3, 3), i * EP); o.append(b)
    return o
if __name__ == '__main__':
    a = args(); quoi, c, out, w, h, s = a[0], a[1], a[2], int(a[3]), int(a[4]), int(a[5]); reset_scene(res=(w, h)); table(catcher=True); o = {'tshirt': tshirt, 'sweat': sweat, 'casquette': casquette, 'echarpe': echarpe, 'tote': tote, 'sousbocks': sousbocks}[quoi](c)
    bpy.context.view_layer.update(); q = points_monde(o); xs = [p.x for p in q]; ys = [p.y + p.z * math.tan(math.radians(38)) for p in q]; cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    lampe(cible=(cx, cy, 0), loc=(cx - 1.9, cy + 4.9, 4.7), power=3500, rayon=.38, angle=60); ambiance(bleu=460, appoint=260); cam_oblique(3.86, hauteur=40, centre=(cx + .03, cy - .055)); print('BOITE', boite_de(*o))
    rendu(out, w, h, s, transparent=True, exposure=float(a[6]))
