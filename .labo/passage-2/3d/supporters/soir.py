"""« Ce soir, 21:00 »: a bar cut in cardboard, seen from the street, its bay wide open. Everybody is there, their backs to us, the two clubs in
the same room; between the shirts 21 and 00 one seat is kept, amber: the visitor's. soir.py -- <haut|large> out w h samples exposure [json]"""
import os, sys
ICI = os.path.dirname(os.path.abspath(__file__)); K3D = os.path.dirname(ICI); sys.path[:0] = [K3D, ICI]
from bar import *
import troupe as T, encres as I
E = T.E; SOL = .06; ART2 = ICI + '/art/'
EP = {0: .030, 1: .010, 2: .011, 3: .011, 4: .009, 5: .011, 6: .010}; DOS = {0: 0, 1: .030, 2: .040, 3: .051, 4: .062, 5: .064, 6: .075}
def personne(p, i, relief=.55):
    e = E * p.taille / 1.75; dz = (p.assise - .842 * p.taille / 1.75) * E if p.assis else 0; g = add_empty('P-' + p.nom, (p.x * E, p.y, SOL + dz)); r = random.Random(i)
    for c in p.couches:
        im, b = I.encre(c); f = f'{ART2}{p.nom}-{c["nom"]}.png'; im.save(f); m = mat_imprime(nom('M'), f, satin=.16, relief=relief, decalage=(r.random(), r.random())); n = c['niveau']
        for q in (c['g'].geoms if hasattr(c['g'], 'geoms') else [c['g']]):
            if q.geom_type != 'Polygon' or q.area < 2e-5: continue
            q = q.simplify(.0007); pts = [(x * e, z * e) for x, z in list(q.exterior.coords)[:-1]]; tr = [[(x * e, z * e) for x, z in list(t.coords)[:-1]] for t in q.interiors if abs(sum(t.coords[k][0] * t.coords[k - 1][1] - t.coords[k - 1][0] * t.coords[k][1] for k in range(len(t.coords)))) > 4e-4]
            o = piece(nom(p.nom), pts, EP[n], m, biseau=.0016, trous=tr, boite=tuple(v * e for v in b)); o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, -DOS[n], 0); o.parent = g
    return g
def chaise(b, x, y, assise, mat, dossier=1.0):
    """A chair cut flat: a rear frame in one piece (legs, rung, back with its handle), a front frame, a seat."""
    e = E; Z = lambda v: v * e
    def cadre(haut, larg_b, larg_h, trous, ep=.026): return [(-larg_b / 2 * e, 0), (larg_b / 2 * e, 0), (larg_h / 2 * e, haut * e), (-larg_h / 2 * e, haut * e)], trous
    h = dossier or assise - .03; lb, lh = (.420, .400) if dossier else (.400, .350); l = .046; W = lambda z: (lb + (lh - lb) * z / h) / 2
    ext = [(-W(0), 0), (-W(0) + l, 0), (-W(.20) + l, .20), (W(.20) - l, .20), (W(0) - l, 0), (W(0), 0)]
    if dossier: hd = rect(2 * W(h) , .10, .045, 6, 0, h - .05); ext += [(W(h - .05), h - .05)] + [q for q in rect(2 * W(h), .10, .045, 8, 0, h - .05) if q[1] > h - .05] + [(-W(h - .05), h - .05)]
    else: ext += [(W(h), h), (-W(h), h)]
    tr = [[(-W(.25) + l, .25), (W(.25) - l, .25), (W(assise - .06) - l, assise - .06), (-W(assise - .06) + l, assise - .06)]]
    if dossier: z0 = assise + .080; tr += [[(-W(assise) + l, assise + .012), (W(assise) - l, assise + .012), (W(z0) - l, z0), (-W(z0) + l, z0)], rect(.130, .030, .0149, 8, 0, h - .046)]
    X = lambda q: [(a * e, c * e) for a, c in q]; s0 = b.W
    o = b.planche('Chaise', X(ext), .026, x, y - .13, SOL, mat, trous=[X(t) for t in tr], biseau=.004)
    h2 = assise - .03; ext2 = [(-W(0), 0), (-W(0) + l, 0), (-W(.20) + l, .20), (W(.20) - l, .20), (W(0) - l, 0), (W(0), 0), (W(h2), h2), (-W(h2), h2)]; tr2 = [[(-W(.25) + l, .25), (W(.25) - l, .25), (W(h2 - .05) - l, h2 - .05), (-W(h2 - .05) + l, h2 - .05)]]
    b.planche('Chaise', X(ext2), .026, x, y + .13, SOL, mat, trous=[X(t) for t in tr2], biseau=.004)
    a = piece(nom('Assise'), main_levee(rect(.40 * e, .42 * e, .05 * e, 6), .001, .1, 3), .026, b.m[mat], biseau=.005); a.location = (x, y + .012, SOL + (assise - .026 / e) * e); b.dans(a)
def ce_soir(b, x, y, z, r=.098, fente=0):
    """Tonight's coaster, hung by a string to the back of the seat: the wall is waiting for it."""
    o = piece(nom('BockDuSoir'), cercle(r, 160), .013, mat_imprime('MCeSoir', 'sous-bock', satin=.20, relief=.5), biseau=.0025); o.rotation_euler = (math.radians(90), math.radians(3.5), 0); o.location = (x, y, z); b.dans(o)
    for k in (-1, 1):
        cu = bpy.data.curves.new(nom('Ficelle'), 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0030; cu.bevel_resolution = 3; q = cu.splines.new('BEZIER'); q.bezier_points.add(2)
        for p, c in zip(q.bezier_points, ((x + k * .003, y - .016, z + r - .010), (x + k * .013, y - .009, (z + r + fente) / 2), (x + k * .021, y + .012, fente + .004))): p.co = c; p.handle_left_type = p.handle_right_type = 'AUTO'
        cu.materials.append(b.m['ficelle']); b.dans(link(bpy.data.objects.new(nom('Ficelle'), cu)))
    return o
def comptoir(b, F):
    """On the left of the room, for the laptop: the counter under its lamps, nothing on it; above, the nights kept, and the place of tonight's."""
    x0, x1 = -4.75, -1.98; y = 1.78; w = x1 - x0; b.bloc('Comptoir', (x0 + x1) / 2, y + .20, SOL + .42, w, .40, .84, 'bar'); b.bloc('Plateau', (x0 + x1) / 2, y + .18, SOL + .865, w + .10, .52, .05, 'p'); b.bloc('Pied', (x0 + x1) / 2, y - .008, SOL + .05, w, .03, .10, 'nuit')
    n = 7; e = w / n
    for i in range(n): a, c = x0 + i * e + .035, x0 + (i + 1) * e - .035; b.planche('Panneau', R4((a, SOL + .15, c, SOL + .76)), .016, 0, y - .016, 0, 'bar', trous=[R4((a + .045, SOL + .195, c - .045, SOL + .715))], biseau=.003)
    for x in (-4.20, -3.42, -2.64):
        for r, e, z, mt in ((.125, .042, .56, 'tabouret'), (.022, .56, 0, 'nuit'), (.088, .02, .0, 'nuit')): d = disque(r=r, ep=e, z=SOL + z, mat=b.m[mt], nom=nom('Tab'), biseau=.004, verts=64); d.location.x, d.location.y = x, y - .36; b.dans(d)
    for x in (-4.28, -3.40, -2.52):
        bpy.ops.mesh.primitive_cone_add(vertices=72, radius1=.185, radius2=.040, depth=.145, end_fill_type='NOTHING', location=(x, y + .10, 1.80)); o = bpy.context.object; o.name = nom('Abat'); o.data.materials.append(b.m['p']); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = .012; shade_smooth(o); b.dans(o)
        f = disque(r=.005, ep=1.6, z=1.87, mat=b.m['nuit'], nom=nom('Fil'), biseau=0, verts=12); f.location.x, f.location.y = x, y + .10; b.dans(f)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.046, location=(x, y + .10, 1.752), segments=28, ring_count=14); a = bpy.context.object; a.data.materials.append(mat_emit(nom('Bulbe'), '#FFE6C4', 24)); shade_smooth(a); b.dans(a)
        l = spot_light(nom('Lampe'), (x, y + .10, 1.69), target=(x, y + .16, 0), power=b.L.get('comptoir', 60), color='#FFEFDC', angle_deg=128, blend=.9, radius=.05); l.parent = b.g
    k = 0
    for j in range(2):
        for i in range(6):
            x, z = -4.02 + i * .335 + (.02 if j else 0), 1.60 - j * .325; k += 1
            if (j, i) == (1, 4): o = piece(nom('Place'), cercle(.112, 72), .004, b.m['salle'], biseau=0, trous=[cercle(.106, 72)]); o.data.materials[0] = b.m['trait']; o.rotation_euler = (math.radians(90), 0, 0); o.location = (x, F - .026, z); b.dans(o); continue
            d = piece(nom('Souvenir'), cercle(.112, 64), .02, mat_imprime(nom('MS'), f'mur-{(k * 3) % 5 + 2}', decalage=(k * .13, .2)), biseau=.004); d.rotation_euler = (math.radians(90), math.radians((-6, 4, -3, 5, -2, 3)[i] * (1 if j else -1)), 0); d.location = (x, F - .028, z); b.dans(d)
def fanions(b, x0, z0, x1, z1, creux, y, coul, n=11):
    pts = [(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t - creux * 4 * t * (1 - t)) for t in [i / 40 for i in range(41)]]
    cu = bpy.data.curves.new(nom('Corde'), 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0045; s = cu.splines.new('POLY'); s.points.add(40)
    for q, (x, z) in zip(s.points, pts): q.co = (x, y, z, 1)
    cu.materials.append(b.m['k']); b.dans(link(bpy.data.objects.new(nom('Corde'), cu)))
    for i in range(n):
        t = (i + .5) / n; x = x0 + (x1 - x0) * t; z = z0 + (z1 - z0) * t - creux * 4 * t * (1 - t); p = math.atan2((z1 - z0) - creux * 4 * (1 - 2 * t), x1 - x0); r = random.Random(i + n)
        o = piece(nom('Fanion'), [(-.048, 0), (0, -.125), (.048, 0)], .006, b.m[coul[i % len(coul)]], biseau=.001); o.rotation_euler = (math.radians(90 + r.uniform(-9, 9)), -p, math.radians(r.uniform(-12, 12))); o.location = (x, y, z); b.dans(o)
def horloge(b, x, z, y, r=.125):
    """Nine o'clock in the evening, to the minute."""
    def d(n, pts, ep, mat, dy, rot=0): o = piece(nom(n), pts, ep, b.m[mat], biseau=.002); o.rotation_euler = (math.radians(90), math.radians(rot), 0); o.location = (x, y - dy, z); b.dans(o); return o
    d('Horloge', cercle(r * 1.13, 72), .02, 'nuit', 0); d('Cadran', cercle(r, 72), .012, 'p', .02)
    for i in range(12): a = math.pi / 6 * i; L = .030 if i % 3 == 0 else .016; d('Trait', [((r * .90 - k * L) * math.sin(a) + s * .0042 * math.cos(a), (r * .90 - k * L) * math.cos(a) - s * .0042 * math.sin(a)) for k, s in ((0, -1), (0, 1), (1, 1), (1, -1))], .004, 'nuit', .032)
    d('Heures', [(.012, .0085), (-r * .56, .0085), (-r * .56, -.0085), (.012, -.0085)], .005, 'nuit', .034); d('Minutes', [(-.0062, -.014), (.0062, -.014), (.0062, r * .82), (-.0062, r * .82)], .005, 'nuit', .039)
def decor(m, L):
    b = Bar(m, 0); W, H = 5.0, 2.98; c = W / 2; bx = L.get('baie', 1.54); baie = (c - bx, SOL, c + bx, 2.02)
    pd = (c + 1.80, .06, c + 2.34, 1.66); vg = (c - 2.34, .62, c - 1.80, 1.66)
    b.mur(W, H, [baie, vg, pd]); b.cadre(baie, .05, .03, bas=False); b.cadre(vg); b.carreaux(vg, 2, .70, l=.020); b.appui(vg); b.soubassement(vg); b.cadre(pd, bas=False); b.porte(pd, 0, gauche=True); b.seuil(pd)
    b.seuil(baie, 'm'); b.corniche(H - .02); b.enseigne(c - 1.34, 2.17, c + 1.34, 2.67, ep=.06, art=ART2 + 'enseigne.png'); b.lampes((-1.0, 0, 1.0), p=L.get('lampes', 16), bulbe=12)
    # the bay folded away: two glazed leaves on each side, standing on the pavement
    for k in (-1, 1):
        piv = add_empty(nom('Gond'), (k * bx, -b.ep * .5, SOL + .01)); piv.parent = b.g; b.obs.append(piv); w, h = .47, 1.93; s = -k; R = lambda a, z0, d, z1: [(min(s * a, s * d), z0), (max(s * a, s * d), z0), (max(s * a, s * d), z1), (min(s * a, s * d), z1)]
        b.planche('Vantail', R(0, 0, w, h), .034, 0, 0, 0, 'c', trous=[R(.055, .42, w - .055, 1.40), R(.055, 1.45, w - .055, h - .06)], biseau=.005, parent=piv); b.planche('Moulure', R(.05, .06, w - .05, .36), .012, 0, -.012, 0, 'f', trous=[R(.085, .095, w - .085, .325)], biseau=.003, parent=piv)
        piv.rotation_euler.z = math.radians(k * L.get('vantail', 100))
    pale = m['m']; m['m'] = m['salle']; b.salle(prof=2.7, lum=0, comptoir=None, tabourets=(), ecran=(0, L.get('ez', 1.60), 1.62, .925), image=ART2 + 'ecran-jeu.png', nits=L.get('ecran', 2.1))
    m['m'] = pale
    for o in b.obs:
        if o.name.startswith('CadreEcran'): o.data.materials[0] = m['nuit']
    for x in (-1.38, 0, 1.38): l = spot_light(nom('Mur'), (x, 2.05, 2.86), target=(x * .97, 2.7, 1.35), power=L.get('mur', 30) * (.35 if x == 0 else 1), color='#FFEBD4', angle_deg=84, blend=1.0, radius=.06); l.parent = b.g
    if L.get('fanions', 1):
        fanions(b, -2.10, 2.27, -.50, 2.27, .25, 1.62, ('alvene', 'p', 'corail'), 13); fanions(b, .50, 2.27, 2.10, 2.27, .25, 1.62, ('orvele', 'p', 'anis'), 13)
    horloge(b, 1.30, 1.86, 2.675)
    for i, (x, z) in enumerate(((-1.62, 1.90), (-1.30, 1.84), (-1.00, 1.92))):
        if i == 2: d = piece(nom('Place'), cercle(.112, 72), .004, m['trait'], biseau=0, trous=[cercle(.106, 72)])      # tonight's place, still empty
        else: d = piece(nom('Souvenir'), cercle(.112, 64), .02, mat_imprime(nom('MS'), f'mur-{i + 2}', decalage=(i * .13, .2)), biseau=.004)
        d.rotation_euler = (math.radians(90), math.radians((-7, 5, -3)[i]), 0); d.location = (x, 2.672, z); b.dans(d)
    return b
def dedans(m, L):
    """The room alone, for the page: no front, the dark wall goes on to the left, the floor comes to us."""
    b = Bar(m, 0); b.L = L; b.W, b.H, b.ep = 5.0, 3.6, 0; F = 2.7; ecran = (0, L.get('ez', 1.955), 1.44, .8226) if L['quoi'] == 'tel' else (0, L.get('ez', 1.72), 1.62, .9255)
    b.bloc('Sol', -1.0, -2.6, SOL - .02, 16, 10.8, .04, 'sol'); b.bloc('Fond', -1.0, F + .03, 1.8, 16, .06, 3.7, 'salle'); b.bloc('Cimaise', -1.0, F - .012, .80, 16, .024, .045, 'salle'); b.bloc('Plinthe', -1.0, F - .015, SOL + .07, 16, .03, .14, 'salle')
    x, z, w, h = ecran; b.bloc('Cadre', x, F - .03, z, w + .07, .05, h + .07, 'nuit', .005); bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((x - w / 2, F - .058, z - h / 2), (x + w / 2, F - .058, z - h / 2), (x + w / 2, F - .058, z + h / 2), (x - w / 2, F - .058, z + h / 2))]; f = bm.faces.new(vs); uv = bm.loops.layers.uv.new('Encre')
    for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
    mt = mat_emit(nom('Lum'), '#DCE8FF', L.get('ecran', 2.1)); nt = mt.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(ART2 + 'ecran-jeu.png', check_existing=True); nt.links.new(t.outputs['Color'], [n for n in nt.nodes if n.type == 'EMISSION'][0].inputs['Color']); b.dans(mesh_object(nom('Ecran'), bm, [mt]))
    if L['quoi'] == 'ordi':
        fanions(b, -2.55, 2.44, -.58, 2.44, .33, 1.72, ('alvene', 'p', 'corail'), 15); fanions(b, .58, 2.44, 2.55, 2.44, .33, 1.72, ('orvele', 'p', 'anis'), 15); fanions(b, -5.0, 2.44, -2.55, 2.44, .33, 1.72, ('alvene', 'p', 'corail'), 19)
        horloge(b, 1.02, 1.93, F - .025); comptoir(b, F)
    for x in (-1.38, 0, 1.38): l = spot_light(nom('Mur'), (x, 2.05, 2.86), target=(x * .97, 2.7, 1.35), power=L.get('mur', 30) * (.35 if x == 0 else 1), color='#FFEBD4', angle_deg=84, blend=1.0, radius=.06); l.parent = b.g
    return b
def pour(lampe, obs):
    """This lamp lights these objects only."""
    c = bpy.data.collections.new('Pour'); lampe.light_linking.receiver_collection = c
    for o in obs: c.objects.link(o)
def scene(L, quoi='haut'):
    L['quoi'] = quoi
    m = matieres()
    for n, h in (('alvene', '#0B9099'), ('corail', '#F0667C'), ('orvele', '#3A44CC'), ('anis', '#BDEE74'), ('bar', '#CFCDCB'), ('trait', '#C9C3B4'), ('ficelle', '#F4EBD6'), ('nuit', '#1B1D26'), ('tabouret', '#5C5F6B'), ('ambre', L.get('teinte', '#FFBE2B'))): m[n] = mat_carton_mur('C' + n, teinte=h)
    m['salle'] = mat_carton_mur('MurSalle', teinte=L.get('murs', '#4A5066')); m['sol'] = mat_carton_mur('SolSalle', teinte=L.get('sol', '#CFC6B4')); b = decor(m, L) if quoi in ('haut', 'large') else dedans(m, L); t = T.troupe(quoi)
    for i, p in enumerate(t): personne(p, i)
    chaise(b, 0, .476, .62, 'ambre', 1.10); ce_soir(b, 0, .345, SOL + .872 * E, fente=SOL + (1.10 - .046) * E)
    for p in t:
        if p.assis and p.nom.startswith('ami'): chaise(b, p.x * E, p.y + .02, p.assise, 'tabouret', 0)
    if quoi in ('haut', 'large'): o = piece('Pave', rect(10, 5, .01, 2), .085, mat_imprime('Dalles', None, rainures=ART2 + 'dalles.png', prof=.016, teinte=L.get('pave', '#BDBBB6'), decalage=(.4, .2)), biseau=.012); o.location = (0, -1.6, -.025)
    # light: the match, the lamps of the room, and the one at the back that sends everyone's shadow to our feet
    s = spot_light('Fond', (L.get('fx', 0), 2.55, L.get('fz', 2.38)), target=(0, L.get('fy', -1.6), 0), power=L.get('flaque', 1500), color=L.get('fc', '#FFEBD4'), angle_deg=L.get('fa', 118), blend=.6, radius=L.get('fr', .045)); s.parent = b.g
    area_light('Salle', (0, .10, 2.34), target=(0, 1.25, .95), power=L.get('salle', 26), color='#FFF0DE', size=2.7, size_y=.22, spread_deg=170)
    if L.get('milieu'): point_light('Milieu', (0, 1.5, 2.60), power=L['milieu'], color='#FFEEDA', radius=.20)
    pour(spot_light('Place', (.10, .06, 1.98), target=(0, .33, SOL + .84 * E), power=L.get('place', 60), color='#FFF2DF', angle_deg=26, blend=.9, radius=.05), [o for o in b.obs if o.type == 'MESH' and any(q.material and q.material.name == 'Cambre' for q in o.material_slots)])
    world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=L.get('hdri', .02), rotation_deg=200); area_light('Lune', (-6, -7, 7), target=(0, 0, 1.2), power=L.get('lune', 50), color='#8FA8FF', size=4, spread_deg=120)
    spot_light('Rue', (4.2, -7.0, 6.6), target=(0, 0, 1.7), power=L.get('rue', 26), color='#FFE3C0', angle_deg=40, blend=1.0, radius=.7)
    return b
if __name__ == '__main__':
    a = args(); quoi, out, w, h, s, ex = a[0], a[1], int(a[2]), int(a[3]), int(a[4]), float(a[5]); L = json.loads(a[6]) if len(a) > 6 else {}; reset_scene(res=(w, h)); fils(); b = scene(L, quoi)
    CADRE = dict(haut=(3.62, 0, 3.24), large=(6.0, 0, 2.80), tel=(1.66, 0, 2.19), ordi=(5.0, -1.10, 2.26))[quoi]      # width of the frame at the front, its middle, its top
    D = L.get('D', 6.6); large = L.get('large', CADRE[0]); zc = L.get('zc', 1.5); xc = L.get('xc', CADRE[1]); sommet = L.get('sommet', CADRE[2]); centre = sommet - large * h / w / 2
    cam = add_camera('Cam', loc=(L.get('x', 0), -D, zc), target=(L.get('x', 0), 0, zc), lens=36 * D / large, fstop=L.get('f', 2.2), focus=D + .40); cam.data.sensor_fit = 'HORIZONTAL'; cam.data.shift_x = xc / large; cam.data.shift_y = (centre - zc) / large
    if L.get('bout'): r = bpy.context.scene.render; r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_y, r.border_max_x, r.border_min_y = L['bout'][0], 1 - L['bout'][1], L['bout'][2], 1 - L['bout'][3]
    rendu(out, w, h, s, exposure=ex)
