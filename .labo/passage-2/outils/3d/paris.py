"""Paris cut in cardboard: the twenty arrondissements as separate pieces, the Seine as the gap, the two islands. The height of
each piece follows the real hills (Montmartre, Belleville and Menilmontant highest, then the Butte-aux-Cailles, Montsouris,
Sainte-Genevieve, Chaillot). Same plan as the site's (contenu/plan-paris.json)."""
import sys; from scene import *
from shapely.geometry import Polygon, LineString, MultiPolygon
from shapely.ops import unary_union
GEO = json.load(open('/home/user/baromatch.github.io/generateur/contenu/plan-paris.json'))
U = 1 / 100.0                       # plan units -> scene units (970 -> 9.7)
CX, CY = 505, 416                   # centre of the plan
HAUTEURS = {18: .46, 20: .44, 19: .38, 5: .27, 14: .27, 13: .27, 16: .27, 17: .20, 9: .20, 10: .18, 6: .18, 8: .17, 11: .18, 15: .15, 12: .15, 7: .14, 1: .14, 2: .16, 3: .15, 4: .14}
def points(d, pas=14):
    out = []; polys = []; toks = re.findall(r'[MLCZz]|-?\d+(?:\.\d+)?', d); i = 0; cur = (0, 0); cmd = None
    while i < len(toks):
        if toks[i].isalpha(): cmd = toks[i]; i += 1
        if cmd in 'Zz': polys.append(out); out = []; continue
        if cmd == 'M':
            if out: polys.append(out); out = []
            cur = (float(toks[i]), float(toks[i + 1])); i += 2; out.append(cur); cmd = 'L'
        elif cmd == 'L': cur = (float(toks[i]), float(toks[i + 1])); i += 2; out.append(cur)
        elif cmd == 'C':
            a, b, c = [(float(toks[i + 2 * k]), float(toks[i + 2 * k + 1])) for k in range(3)]; i += 6
            for t in [k / pas for k in range(1, pas + 1)]:
                u = 1 - t; out.append(tuple(u ** 3 * cur[j] + 3 * u * u * t * a[j] + 3 * u * t * t * b[j] + t ** 3 * c[j] for j in (0, 1)))
            cur = c
    if out: polys.append(out)
    return [p for p in polys if len(p) > 1]
SEINE = LineString(points(GEO['seineExt'])[0]).buffer(9.5, cap_style=2)
def morceaux(jeu=3.2, rond=3.0):
    r = {}
    for n, d in GEO['cells'].items():
        p = Polygon(points(d)[0]).buffer(0).difference(SEINE).buffer(-jeu - rond, join_style=1).buffer(rond, join_style=1, quad_segs=5).simplify(.25)
        r[int(n)] = [g for g in (p.geoms if isinstance(p, MultiPolygon) else [p]) if g.area > 220]
    return r
def iles():
    return [Polygon(points(GEO[k])[0]).buffer(-.8).buffer(.6) for k in ('cite', 'stlouis')]
def extruder(poly, h, mat, nom, biseau=.022):
    bm = bmesh.new(); c = list(poly.exterior.coords)[:-1]
    f = bm.faces.new([bm.verts.new(((x - CX) * U, -(y - CY) * U, 0)) for x, y in c])
    if f.normal.z < 0: f.normal_flip()
    bm.normal_update(); e = bmesh.ops.extrude_face_region(bm, geom=[f])
    bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, h)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_object(nom, bm, [mat]); m = ob.modifiers.new('b', 'BEVEL'); m.width = biseau; m.segments = 3; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50)
    return ob
def paris(lever=None, de=.5, mat=None):
    mat = mat or mat_carton('CartonParis', echelle=.13, relief=.7); obs = {}
    for n, ps in morceaux().items():
        for i, p in enumerate(ps):
            o = extruder(p, HAUTEURS[n], mat, f'A{n}_{i}'); obs.setdefault(n, []).append(o)
            if lever == n: o.location.z = de
    for i, p in enumerate(iles()): extruder(p, .10, mat, f'Ile{i}')
    return obs
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]
    w, h, s = int(a[1]), int(a[2]), int(a[3])
    reset_scene(res=(w, h)); table(); lampe(cible=(-.6, .8, 0), loc=(-6, 11, 17), power=15000, rayon=.9, angle=46); ambiance(bleu=420, appoint=260); paris()
    cam_oblique(float(a[4]) if len(a) > 4 else 11.6, hauteur=90, centre=(0, 0))
    rendu(a[0], w, h, samples=s)
