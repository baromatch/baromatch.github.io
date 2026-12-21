"""« Accord écrit »: a sheet, two ruled lines, a pencil, and the small bar front behind, open, its light on the paper. accord.py -- out w h samples exposure"""
from rue import *
def crayon_bois(L=1.52, ap=.0365, alpha=11.0, nr=132, ns=300):
    """A hexagonal pencil, sharpened with a real sharpener (the paint stops in six scallops). It lies along +x, its point at x = 0."""
    ta = math.tan(math.radians(alpha)); st = [L * (i / ns) ** 1.7 for i in range(ns + 1)]; bm = bmesh.new(); an = []
    for x in st:
        a = []
        for k in range(nr): t = 2 * math.pi * k / nr; R = ap / math.cos((t + math.pi / 6) % (math.pi / 3) - math.pi / 6); R = min(R, ap * 1.115); r = min(R, max(.0035, x * ta)); a.append((bm.verts.new((x, r * math.sin(t), r * math.cos(t))), x * ta < R, x * ta < .0135))
        an.append(a)
    for i in range(ns):
        for k in range(nr):
            q = (an[i][k], an[i][(k + 1) % nr], an[i + 1][(k + 1) % nr], an[i + 1][k]); f = bm.faces.new([v[0] for v in q]); f.material_index = 2 if q[0][2] else 1 if q[0][1] else 0; f.smooth = True
    f = bm.faces.new([v[0] for v in an[-1]]); f.material_index = 1; bm.faces.new([v[0] for v in reversed(an[0])]).material_index = 2; bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    laque = add_bump(mat_pbr('Laque', base='#171C30', rough=.30, coat=.35, coat_rough=.18, spec=.4), scale=60, strength=.05, distance=.002); bois = add_bump(mat_pbr('Cedre', base='#D9AE7C', rough=.8, spec=.2), scale=70, strength=.4, distance=.003); mine = mat_pbr('Mine', base='#1B1B1E', rough=.42, spec=.45)
    o = mesh_object('Crayon', bm, [laque, bois, mine]); o.data.set_sharp_from_angle(angle=math.radians(28)); return o
def feuille_accord(w=2.10, h=2.97):
    def forme(x, y):
        u, v = x / w + .5, y / h + .5; coin = max(0.0, (1 - u) + v - 1.55); bas = max(0.0, u + (1 - v) - 1.66); return .006 + .60 * coin ** 2.2 + .55 * bas ** 2 + .004 * bruitage.noise(Vector((x * 1.1, y * 1.1, 3)))
    return piece('Feuille', rect(w, h, .008, 2), .006, mat_imprime('MFeuille', 'accord', support='papier', satin=.15, relief=.45), biseau=0, maille=.055, forme=forme)
if __name__ == '__main__':
    a = args(); out, w, h, s, ex = a[0], int(a[1]), int(a[2]), int(a[3]), float(a[4]); L = json.loads(a[5]) if len(a) > 5 else {}; reset_scene(res=(w, h)); table_fine(); m = matieres(); b = ouvert(m, 0, L.get('lum', 40)); b.g.location = (1.02, .95, 0); b.g.rotation_euler.z = math.radians(-9)
    b.flaque(x=.05, y=1.5, z=1.60, cible=(-.55, -2.5), p=L.get('flaque', 620), angle=70, r=.09)
    f = feuille_accord(); poser(f, -1.02, -1.62, 13); c = crayon_bois(); c.rotation_euler = (math.radians(8), 0, math.radians(26)); c.location = (-1.02, -2.14, .046)
    world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=.05, rotation_deg=200)
    spot_light('Lampe', (-5.2, -3.6, 7.2), target=(-.9, -1.3, 0), power=L.get('cle', 2100), color='#FFEBD2', angle_deg=44, blend=1.0, radius=.55); area_light('Lune', (6, -7, 6), target=(0, 0, 1), power=90, color='#8FA8FF', size=5, spread_deg=120)
    cam = add_camera('Cam', loc=(-1.55, -8.9, 5.15), target=(.12, -.32, .70), lens=L.get('focale', 52), fstop=L.get('f', .55), focus=9.0); rendu(out, w, h, s, exposure=ex)
