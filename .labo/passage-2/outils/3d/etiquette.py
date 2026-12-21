"""A cardboard hang tag, blank, its cotton string in a loose loop. etiquette.py -- out w h samples exposure"""
from objets import *
L, HT, R = 1.86, 2.20, .085      # the tag; its two upper corners are cut
COUPE, TROU = .43, .072
def contour():
    x, y = L / 2, HT / 2; bas = [p for p in rect(L, HT, R, 6) if p[1] < 0]; return [(x, y - COUPE), (x - COUPE * .92, y), (-x + COUPE * .92, y), (-x, y - COUPE)] + bas
def adoucir(pts, r=.05, seg=4):
    """Rounds the corners of a polygon a little (scissors never leave a needle)."""
    out = []; n = len(pts)
    for i in range(n):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % n]); u, v = (a - b), (c - b); ang = u.angle(v) if u.length and v.length else math.pi
        if ang > math.radians(165) or min(u.length, v.length) < r * 1.2: out.append(tuple(b)); continue
        p, q = b + u.normalized() * r, b + v.normalized() * r
        for k in range(seg + 1): t = k / seg; w = p * (1 - t) ** 2 + b * 2 * t * (1 - t) + q * t ** 2; out.append((w.x, w.y))
    return out
def lisse(pts, n=700):
    """Catmull-Rom through the points, resampled at a constant step."""
    P = [Vector(p) for p in pts]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; c = []
    for i in range(1, len(P) - 2):
        for k in range(60):
            t = k / 60; a, b, d, e = P[i - 1], P[i], P[i + 1], P[i + 2]; c.append(.5 * ((2 * b) + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3))
    c.append(P[-2]); s = [0]
    for i in range(1, len(c)): s.append(s[-1] + (c[i] - c[i - 1]).length)
    out, j = [], 0
    for k in range(n):
        g = s[-1] * k / (n - 1)
        while j < len(s) - 2 and s[j + 1] < g: j += 1
        out.append(c[j].lerp(c[j + 1], 0 if s[j + 1] == s[j] else (g - s[j]) / (s[j + 1] - s[j])))
    return out, s[-1]
def mat_coton():
    m = mat_pbr('Coton', base='#EFE6D3', rough=.96, spec=.08, sheen=.35); return add_bump(m, scale=90, strength=.35, distance=.004)
def ficelle(pts, r=.030, brins=3, tour=.17, mat=None, nom='Ficelle', n=900, duvet=0, graine=1):
    """A twisted cotton string: three strands wound around the path, with a few loose fibres."""
    c, long = lisse(pts, n); cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r * .62; cu.bevel_resolution = 3; cu.materials.append(mat); haut = Vector((0, 0, 1)); al = random.Random(graine); f = bpy.data.curves.new(nom + 'Duvet', 'CURVE'); f.dimensions = '3D'; f.bevel_depth = .0016; f.bevel_resolution = 0; f.materials.append(mat)
    reperes = []
    for i, p in enumerate(c):
        t = (c[min(i + 1, n - 1)] - c[max(i - 1, 0)]).normalized(); u = t.cross(haut); u = u.normalized() if u.length > .05 else Vector((1, 0, 0)); reperes.append((p, u, t.cross(u).normalized()))
    for b in range(brins):
        s = cu.splines.new('POLY'); s.points.add(n - 1)
        for i, (p, u, v) in enumerate(reperes):
            a = 2 * math.pi * (b / brins + long * i / (n - 1) / tour); q = p + (u * math.cos(a) + v * math.sin(a)) * r * .56; s.points[i].co = (*q, 1); s.points[i].radius = 1 + .10 * bruitage.noise(q * 9)
    for k in range(duvet):
        i = al.randrange(5, n - 6); p, u, v = reperes[i]; a = al.uniform(0, 6.28); d = (u * math.cos(a) + v * math.sin(a)); t = (reperes[i + 3][0] - p).normalized(); l = al.uniform(.02, .075); q0 = p + d * r * .9; q1 = q0 + (d * .7 + t * al.uniform(-1, 1)) * l * .6; q2 = q1 + (t * al.uniform(-1, 1) + d * al.uniform(-.3, .5)) * l * .7; s = f.splines.new('POLY'); s.points.add(2)
        for j, q in enumerate((q0, q1, q2)): q.z = max(q.z, .004); s.points[j].co = (*q, 1)
    o = link(bpy.data.objects.new(nom, cu)); link(bpy.data.objects.new(nom + 'Duvet', f)); return o
def noeud(c, d, r, mat, tours=2.3):
    """The knot that closes the loop: a short coil of the same string."""
    d = Vector(d).normalized(); u = d.cross(Vector((0, 0, 1))).normalized(); v = d.cross(u); n = 26
    ficelle([tuple(Vector(c) + d * r * 2.1 * tours * (k / n - .5) + (u * math.cos(2 * math.pi * tours * k / n) + v * math.sin(2 * math.pi * tours * k / n)) * r * 1.75) for k in range(n + 1)], r=r, mat=mat, nom='Noeud', n=260, duvet=6, tour=.11)
if __name__ == '__main__':
    a = args(); w, h, s = int(a[1]), int(a[2]), int(a[3]); reset_scene(res=(w, h)); table(catcher=True); yt = HT / 2 - .245; top = HT / 2; ep = .062; dy = -.52
    tag = piece('Etiquette', main_levee(adoucir(contour()), .005, .2, 4), ep, mat_imprime('Tag', None, decalage=(.22, .61)), biseau=.011, trous=[cercle(TROU, 56, 0, yt)])
    # the reinforcing ring, punched in a darker board and glued around the hole
    ann = piece('Oeillet', main_levee(cercle(.158, 90, .004, yt - .003), .004, .06, 2), .022, mat_imprime('Oeillet', None, teinte='#CDB184', decalage=(.5, .2)), biseau=.006, trous=[cercle(TROU + .004, 56, 0, yt)], z=ep)
    m = mat_coton(); z = ep + .022; r = .0205
    # one loop through the hole: it goes over the upper edge, wanders, and comes back under the tag
    corde = [(.012, yt - .09, r), (.010, yt - .035, .040), (.004, yt + .012, z + .006), (-.004, yt + .085, z + r + .012), (-.018, top - .03, z + r - .004), (-.045, top + .10, .055), (-.13, top + .25, r + .012), (-.30, top + .43, r), (-.36, top + .62, r + .03), (-.22, top + .79, r + .075), (.06, top + .86, r + .10), (.36, top + .79, r + .07), (.52, top + .62, r + .02), (.47, top + .43, r), (.30, top + .29, r), (.14, top + .17, r), (.07, top + .06, r), (.04, top - .08, r), (.015, yt - .04, r)]
    ficelle(corde, r=r, mat=m, duvet=90, tour=.118, n=1300)
    k = Vector((.47, top + .715, r + .06)); noeud(k, (.62, -.75, 0), r, m)
    ficelle([k + Vector((.0, .0, .02)), k + Vector((.10, .055, .02)), k + Vector((.24, .10, -.045)), k + Vector((.40, .085, -.06))], r=r, mat=m, duvet=22, tour=.118, n=260, nom='Bout1', graine=4)
    ficelle([k + Vector((.0, .0, -.01)), k + Vector((.10, -.01, -.01)), k + Vector((.22, -.06, -.055)), k + Vector((.31, -.15, -.06))], r=r, mat=m, duvet=22, tour=.118, n=260, nom='Bout2', graine=5)
    lampe(cible=(0, .3, 0), loc=(-2.0, 5.0, 4.8), power=3500, rayon=.38, angle=58); ambiance(bleu=420, appoint=240); cam_oblique(3.46, hauteur=40, centre=(.03, .405)); bpy.context.view_layer.update()
    p0, p1 = image_de((-L / 2 + .12, top - COUPE - .02, ep)), image_de((L / 2 - .12, -top + .10, ep)); j = {'taille': [900, 900], 'imprimable': {'x': round(p0[0], 2), 'y': round(p0[1], 2), 'l': round(p1[0] - p0[0], 2), 'h': round(p1[1] - p0[1], 2)}, 'etiquette': boite_de(tag)}; json.dump(j, open('rendus/etiquette.json', 'w'), indent=1); print(json.dumps(j))
    rendu(a[0], w, h, s, transparent=True, exposure=float(a[4]))
