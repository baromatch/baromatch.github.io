"""Bar fronts cut in the same cardboard: one builder, several fronts (the sign of « enseigne », the four of « rue », the one behind « accord »).
A front stands along x, its street side looks at -y, z is up. Every part is a flat board stood up, so the window reveals show the cut."""
from objets import *
from facade import boite
NB = [0]
def nom(n): NB[0] += 1; return f'{n}{NB[0]}'
def matieres(prefixe='', teinte=None):
    t = lambda h: None if h is None and teinte is None else teinte if h is None else h
    return dict(c=mat_imprime(prefixe + 'Carton', None, teinte=t(None)), f=mat_imprime(prefixe + 'Fonce', None, teinte='#E3D4B0', decalage=(.31, .12)), p=mat_imprime(prefixe + 'Pale', None, teinte='#FFFCF4', decalage=(.62, .4)),
                k=mat_imprime(prefixe + 'Kraft', None, teinte='#CDB184', decalage=(.12, .7)), m=mat_carton_mur(prefixe + 'Mur', teinte=t(None)), mf=mat_carton_mur(prefixe + 'MurFonce', teinte='#E3D4B0'), mk=mat_carton_mur(prefixe + 'MurKraft', teinte='#CDB184'))
R4 = lambda t: [(t[0], t[1]), (t[2], t[1]), (t[2], t[3]), (t[0], t[3])]
class Bar:
    def __init__(s, m, x=0.0, y=0.0, rot=0.0): s.m = m; s.g = add_empty(nom('Bar'), (x, y, 0)); s.g.rotation_euler.z = math.radians(rot); s.obs = []; s.lum = []
    def dans(s, ob, parent=None): ob.parent = parent or s.g; s.obs.append(ob); return ob
    def planche(s, n, pts, ep, x, y, z, mat='c', trous=(), biseau=.007, parent=None, cadre=None):
        """A board stood up: pts in (x, z); its printed face looks at the street, its back is at depth y + ep."""
        o = piece(nom(n), pts, ep, s.m[mat] if isinstance(mat, str) else mat, biseau=biseau, trous=trous, boite=cadre); o.rotation_euler = (math.radians(90), 0, 0); o.location = (x, y + ep, z); return s.dans(o, parent)
    def bloc(s, n, x, y, z, w, d, h, mat='m', biseau=.010, parent=None): return s.dans(boite(nom(n), x, y, z, w, d, h, s.m[mat] if isinstance(mat, str) else mat, biseau), parent)
    # ---- the parts of a front
    def mur(s, W, H, trous, ep=.055, mat='c', z=0.0, contour=None):
        if z == 0: s.W, s.H, s.ep = W, H, ep
        return s.planche('Mur', main_levee(contour or R4((0, 0, W, H)), .004, .4, NB[0]), ep, -W / 2, -ep, z, mat, trous=[R4(t) if not isinstance(t[0], tuple) else t for t in trous])
    def cadre(s, t, l=.045, ep=.028, mat='f', bas=True):
        x0, z0, x1, z1 = t; e = l
        if not bas: return s.planche('Cadre', [(x0 - e, z0), (x0, z0), (x0, z1), (x1, z1), (x1, z0), (x1 + e, z0), (x1 + e, z1 + e), (x0 - e, z1 + e)], ep, -s.W / 2, -s.ep - ep, 0, mat, biseau=.005)
        return s.planche('Cadre', R4((x0 - e, z0 - e, x1 + e, z1 + e)), ep, -s.W / 2, -s.ep - ep, 0, mat, trous=[R4(t)], biseau=.005)
    def carreaux(s, t, nx=3, haut=.70, l=.026, mat='c'):
        """The glazing bars, cut in one piece behind the opening."""
        x0, z0, x1, z1 = t; m = .012; zs = [z0, z0 + (z1 - z0) * haut, z1] if haut else [z0, z1]; tr = []
        for i in range(nx):
            for k in range(len(zs) - 1): tr.append(R4((x0 + (x1 - x0) * i / nx + (l / 2 if i else 0), zs[k] + (l / 2 if k else 0), x0 + (x1 - x0) * (i + 1) / nx - (l / 2 if i < nx - 1 else 0), zs[k + 1] - (l / 2 if k < len(zs) - 2 else 0))))
        return s.planche('Carreaux', R4((x0 - m, z0 - m, x1 + m, z1 + m)), .022, -s.W / 2, -.020, 0, mat, trous=tr, biseau=.003)
    def appui(s, t, mat='mf'): x0, z0, x1, _ = t; return s.bloc('Appui', -s.W / 2 + (x0 + x1) / 2, -s.ep - .055, z0 - .055, x1 - x0 + .16, .13, .035, mat, .006)
    def soubassement(s, t, z0=.09, z1=None, mat='f'):
        """The panel under a window: a raised frame, as on a real shop front."""
        x0, zb, x1, _ = t; z1 = z1 or zb - .12; e = .045; return s.planche('Panneau', R4((x0 - .03, z0, x1 + .03, z1)), .020, -s.W / 2, -s.ep - .020, 0, mat, trous=[R4((x0 - .03 + e, z0 + e, x1 + .03 - e, z1 - e))], biseau=.004)
    def corniche(s, z, sail=.20, ep=.05, dents=True, mat='m', debord=.08, W=None):
        W = W or s.W; s.bloc('Corniche', 0, -s.ep - sail / 2 + .03, z + ep / 2, W + 2 * debord, sail, ep, mat); s.bloc('Corniche', 0, -s.ep - sail * .34 + .03, z - .025, W + debord, sail * .62, .04, 'mf')
        for i in range(int((W + .02) / .125) if dents else 0): n = int((W + .02) / .125); s.bloc('Dent', -W / 2 + (i + .5) * W / n, -s.ep - .035, z - .075, .055, .055, .055, 'm', .004)
    def enseigne(s, x0, z0, x1, z1, art=None, ep=.055, y=None, mat=None, r=.02, pts=None):
        y = -s.ep - ep - .02 if y is None else y; w, h = x1 - x0, z1 - z0; mt = mat or mat_imprime(nom('Enseigne'), art, decalage=(.13, .57), satin=.2, teinte='#FBF4E2')
        o = s.planche('Enseigne', main_levee(pts or rect(w, h, r, 4), .003, .3, 5), ep, -s.W / 2 + (x0 + x1) / 2, y, (z0 + z1) / 2, mt, biseau=.008, cadre=(-w / 2, -h / 2, w / 2, h / 2)); s.panneau = (o, w, h, ep); return o
    def coins(s, marge=0.0):
        """The four corners of the sign's face (top left, top right, bottom right, bottom left), in % of the picture."""
        o, w, h, ep = s.panneau; bpy.context.view_layer.update(); return [[round(v, 3) for v in image_de(o.matrix_world @ Vector((sx * (w / 2 - marge), sy * (h / 2 - marge), ep)))] for sx, sy in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    def porte(s, t, angle, bas=.38, mat='c', gauche=True, moulure=True):
        x0, z0, x1, z1 = t; w, h = x1 - x0 - .02, z1 - z0 - .015; k = 1 if gauche else -1
        piv = add_empty(nom('Gond'), (-s.W / 2 + (x0 + .01 if gauche else x1 - .01), -s.ep * .5, z0 + .005)); piv.parent = s.g; s.obs.append(piv)
        P = lambda a, b, c, d: [(k * a, b), (k * c, b), (k * c, d), (k * a, d)] if k > 0 else [(-c, b), (-a, b), (-a, d), (-c, d)]
        s.planche('Porte', P(0, 0, w, h), .042, 0, -.042, 0, mat, trous=[P(.095, h * bas, w - .095, h - .11)], biseau=.006, parent=piv)
        if moulure and bas > .2: s.planche('Moulure', P(.085, .085, w - .085, h * bas - .085), .014, 0, -.056, 0, 'f', trous=[P(.125, .125, w - .125, h * bas - .125)], biseau=.003, parent=piv)
        s.bloc('Traverse', k * w / 2, -.021, (h * bas + h - .11) / 2 + .10, w - .19, .022, .024, 'm', .003, piv); s.bloc('Poignee', k * (w - .05), -.075, h * .50, .022, .026, .20, 'mk', .006, piv)
        piv.rotation_euler.z = math.radians(-angle * k); s.gond = piv; return piv
    def seuil(s, t, mat='mf'): x0, z0, x1, _ = t; return s.bloc('Seuil', -s.W / 2 + (x0 + x1) / 2, -s.ep - .10, .025, x1 - x0 + .14, .24, .05, mat, .008)
    def store(s, x0, x1, z, sort=.42, chute=.24, plis=14, mat='c', bavolet=.10, feston=True):
        """A pleated awning, folded from one sheet; its edge is cut in scallops."""
        mt = s.m[mat] if isinstance(mat, str) else mat; bm = bmesh.new(); n = plis * 2; dx = (x1 - x0) / n; haut, bas = [], []
        for i in range(n + 1):
            e = .018 if i % 2 else -.018; X = -s.W / 2 + x0 + i * dx; haut.append(bm.verts.new((X, -s.ep - .012, z + e))); bas.append(bm.verts.new((X, -s.ep - sort, z - chute + e * 1.3)))
        for i in range(n): bm.faces.new((haut[i], haut[i + 1], bas[i + 1], bas[i]))
        o = mesh_object(nom('Store'), bm, [mt]); q = o.modifiers.new('ep', 'SOLIDIFY'); q.thickness = .014; q.offset = 0; s.dans(o); w = x1 - x0
        if bavolet:
            m = max(3, round(w / .16)); u = w / m; pts = [(0, bavolet)]
            for i in range(m):
                for a in range(9): t = math.pi * a / 8; pts.append(((i + .5 - .5 * math.cos(t)) * u, bavolet * .42 * (1 - math.sin(t)) if feston else 0))
            s.planche('Bavolet', pts + [(w, bavolet)], .014, -s.W / 2 + x0, -s.ep - sort - .010, z - chute - bavolet + .015, mt, biseau=.002)
        for x in (x0, x1):          # the two cheeks that hold it
            bm = bmesh.new(); X = -s.W / 2 + x; bm.faces.new([bm.verts.new(p) for p in ((X, -s.ep, z - .01), (X, -s.ep - sort + .01, z - chute), (X, -s.ep, z - chute))]); j = mesh_object(nom('Joue'), bm, [mt]); q = j.modifiers.new('ep', 'SOLIDIFY'); q.thickness = .012; s.dans(j)
        return o
    # ---- the room behind
    def salle(s, prof=2.5, lum=48, comptoir=(.85, 1.65, 1.5), tabourets=(.35, .85, 1.35), ecran=(-.95, 1.45, 1.05, .60), image=None, nits=2.6, suspensions=(), bulbe=26, allumee=True, toit=True, H=None):
        W, H = s.W, H or s.H
        if not allumee:     # asleep: the room is only darkness
            if 'noir' not in s.m: s.m['noir'] = mat_pbr('Noir', base='#0B0A09', rough=1, spec=0)
            for a in ((0, .55, H / 2, W - .1, .02, H - .04), (-W / 2 + .06, .28, H / 2, .02, .56, H - .04), (W / 2 - .06, .28, H / 2, .02, .56, H - .04), (0, .28, .04, W - .1, .56, .02)): s.bloc('Nuit', *a, 'noir', 0)
        s.bloc('Sol', 0, prof / 2, .015, W, prof, .03, 'mf'); s.bloc('Fond', 0, prof, H / 2, W, .05, H, 'm')
        for k in (-1, 1): s.bloc('Cote', k * (W / 2 - .0275), prof / 2, H / 2, .055, prof, H, 'm')
        if toit: s.bloc('Toit', 0, prof / 2 - .03, H + .0275, W + .06, prof + .12, .055, 'm')
        if not allumee: return
        if comptoir:
            x, y, l = comptoir; s.bloc('Comptoir', x, y, .42, l, .34, .84, getattr(s, 'comptoir', 'mf')); s.bloc('Plateau', x, y - .02, .86, l + .12, .44, .05, 'm')
            for t in tabourets:
                for r, e, z, mt in ((.12, .04, .56, 'm'), (.022, .56, 0, 'mf'), (.085, .02, .03, 'mf')): d = disque(r=r, ep=e, z=z, mat=s.m[mt], nom=nom('Tab'), biseau=.004, verts=48); d.location.x = t; d.location.y = y - .47; s.dans(d)
        if ecran:
            x, z, w, h = ecran; s.bloc('CadreEcran', x, prof - .045, z, w + .07, .04, h + .07, 'mf', .005); bm = bmesh.new(); vs = [bm.verts.new(p) for p in ((x - w / 2, prof - .068, z - h / 2), (x + w / 2, prof - .068, z - h / 2), (x + w / 2, prof - .068, z + h / 2), (x - w / 2, prof - .068, z + h / 2))]; f = bm.faces.new(vs); uv = bm.loops.layers.uv.new('Encre')
            for l, c in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))): l[uv].uv = c
            mt = mat_emit(nom('Lum'), '#DCE8FF', nits)
            if image: nt = mt.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(image, check_existing=True); nt.links.new(t.outputs['Color'], [n for n in nt.nodes if n.type == 'EMISSION'][0].inputs['Color'])
            s.dans(mesh_object(nom('Ecran'), bm, [mt]))
        for x, y, z in suspensions:
            bpy.ops.mesh.primitive_cone_add(vertices=48, radius1=.17, radius2=.035, depth=.13, end_fill_type='NOTHING', location=(x, y, z)); o = bpy.context.object; o.name = nom('Abat'); o.data.materials.append(s.m['m']); q = o.modifiers.new('e', 'SOLIDIFY'); q.thickness = .012; shade_smooth(o); s.dans(o)
            f = disque(r=.006, ep=max(.01, H - z - .06), z=z + .06, mat=s.m['mf'], nom=nom('Fil'), biseau=0, verts=12); f.location.x, f.location.y = x, y; s.dans(f)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.038, location=(x, y, z - .035), segments=24, ring_count=12); b = bpy.context.object; b.name = nom('Ampoule'); b.data.materials.append(mat_emit(nom('Fil'), '#FFE4BE', bulbe)); shade_smooth(b); s.dans(b)
        if lum:
            for (x, y, z), k, c, r in (((.1, 1.1, H - .55), 1.0, '#FFE0B8', .14), ((-W * .28, 1.5, H - .8), .5, '#FFE9CC', .12)): l = point_light(nom('Dedans'), (x, y, z), power=lum * k, color=c, radius=r); l.parent = s.g; s.lum.append(l)
    def lampes(s, xs, p=26, bulbe=16):
        """Small swan-neck lamps over the sign: a rod, a cone of board, a bulb; they light the name."""
        o, w, h, ep = s.panneau; z = o.location.z + h / 2; y = o.location.y - ep; amp = mat_emit(nom('Ampoule'), '#FFEFD2', bulbe)
        for x in xs:
            cu = bpy.data.curves.new(nom('Col'), 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .011; cu.bevel_resolution = 4; q = cu.splines.new('BEZIER'); P = [(x, -s.ep + .01, z + .035), (x, y - .09, z + .135), (x, y - .25, z + .135), (x, y - .31, z + .055)]; q.bezier_points.add(3)
            for b, c in zip(q.bezier_points, P): b.co = c; b.handle_left_type = b.handle_right_type = 'AUTO'
            cu.materials.append(s.m['mk']); s.dans(link(bpy.data.objects.new(nom('Col'), cu)))
            bpy.ops.mesh.primitive_cone_add(vertices=56, radius1=.088, radius2=.024, depth=.088, end_fill_type='NOTHING', location=(x, y - .315, z + .020)); c = bpy.context.object; c.name = nom('Cone'); c.rotation_euler.x = math.radians(-26); q = c.modifiers.new('e', 'SOLIDIFY'); q.thickness = .009; c.data.materials.append(s.m['mf']); shade_smooth(c); s.dans(c)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=.021, location=(x, y - .310, z + .010), segments=20, ring_count=10); b = bpy.context.object; b.data.materials.append(amp); shade_smooth(b); s.dans(b)
            l = spot_light(nom('LampeEnseigne'), (x, y - .33, z - .045), target=(x, y, z - h * .72), power=p, color='#FFEACB', angle_deg=128, blend=1.0, radius=.03); l.parent = s.g; s.lum.append(l)
    def terrasse(s, x, y, z=.085, angle=0, mat='m', mat2='mf'):
        """A small round table and two chairs, cut in thin board; nothing on the table."""
        def rond(r, e, zz, m, dx=0, dy=0): d = disque(r=r, ep=e, z=z + zz, mat=s.m[m], nom=nom('T'), biseau=.004, verts=48); d.location.x, d.location.y = x + dx, y + dy; s.dans(d)
        rond(.20, .028, .52, mat); rond(.018, .52, 0, mat2); rond(.12, .02, 0, mat2)
        for k, a in enumerate((angle, angle + 180 + 24)):
            t = math.radians(a); g = add_empty(nom('Chaise'), (x + .37 * math.cos(t), y + .37 * math.sin(t), z)); g.rotation_euler.z = t + math.pi / 2; g.parent = s.g; s.obs.append(g)     # its back turned away from the table
            for lx in (-.105, .105):
                for ly, h in ((.095, .32), (-.105, .70)): s.bloc('Pied', lx, ly, h / 2, .022, .022, h, mat2, .003, g)
            s.bloc('Assise', 0, 0, .33, .25, .24, .024, mat, .006, g); s.planche('Dos', [(-.115, .44), (.115, .44), (.115, .62), (.07, .70), (-.07, .70), (-.115, .62)], .022, 0, -.118, 0, 'c' if mat == 'm' else 'f', parent=g)
    def flaque(s, x=.05, cible=(-.25, -2.4), p=1100, angle=66, z=1.55, y=1.5, blend=.5, r=.10):
        """The light that leaves the room by the door and the windows and falls on the table."""
        l = spot_light(nom('Flaque'), (x, y, z), target=(cible[0], cible[1], 0), power=p, color='#FFE0B8', angle_deg=angle, blend=blend, radius=r); l.parent = s.g; s.lum.append(l); return l
