# The exact outline of each cardboard piece in the picture (paris.png: 1500 x 1240 for 10.8 units, centre (.1, -.15)), as SVG paths in
# a 1000-wide box: « haut » the top face, « piece » the whole visible piece (top face and cut edge).
import sys, json, math
sys.argv = ['x']
import types
# paris.py needs bpy only for the 3D part: load its pure functions
src = open('paris.py').read().replace('import sys; from scene import *', 'import sys, json, re, math')
src = src.split('def extruder')[0]
exec(src)
from shapely.geometry import Polygon
from shapely.ops import unary_union
W, Hh, LARG, H, CXc, CYc, ANG = 1000, 1000 * 1240 / 1500, 10.8, 90, .1, -.15, 38.0
dy = H * math.tan(math.radians(ANG))
def proj(X, Y, Z):
    s = H / (H - Z); x = (X - CXc) * s; y = (Y - (CYc - dy)) * s - dy
    return (W / 2 + x / LARG * W, Hh / 2 - y / LARG * W)
def monde(p): return ((p[0] - CX) * U, -(p[1] - CY) * U)
def chemin(poly): return ''.join('M' + 'L'.join(f'{x:.0f} {y:.0f}' for x, y in list(a.coords)[:-1]) + 'Z' for a in [poly.exterior])
out = {}
for n, ps in morceaux().items():
    h = HAUTEURS[n]; hauts, pieces = [], []
    for p in ps:
        c = [monde(q) for q in p.exterior.coords]
        haut = Polygon([proj(x, y, h) for x, y in c]); bas = Polygon([proj(x, y, 0) for x, y in c])
        quads = [Polygon([proj(*c[i], h), proj(*c[i + 1], h), proj(*c[i + 1], 0), proj(*c[i], 0)]).buffer(0) for i in range(len(c) - 1)]
        hauts.append(haut); pieces.append(unary_union([haut.buffer(0), bas.buffer(0)] + quads).buffer(.8).simplify(.5))
    lab = GEO['labels'][str(n)]; X, Y = monde(lab); cx, cy = proj(X, Y, h)
    out[n] = {'haut': ''.join(chemin(p.simplify(.4)) for p in hauts), 'piece': ''.join(chemin(p if p.geom_type == 'Polygon' else max(p.geoms, key=lambda g: g.area)) for p in pieces), 'x': round(cx), 'y': round(cy), 'h': round(h / LARG * W * math.tan(math.radians(ANG)))}
json.dump({'boite': [1000, round(Hh, 1)], 'arrondissements': out}, open('contours.json', 'w'))
print(len(out), sum(len(v['haut']) + len(v['piece']) for v in out.values()), 'octets de chemins', out[18])
