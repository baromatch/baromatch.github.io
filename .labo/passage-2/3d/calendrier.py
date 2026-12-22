"""A tear-off calendar in cardboard, seen from above: a base, a thick block of sheets, a board that holds them, two staples; the top sheet is blank.
calendrier.py -- out w h samples exposure"""
from objets import *
BW, BH, W, H, EB, EL = 2.26, 2.62, 1.96, 2.02, .085, .34          # base, sheets, thickness of the base and of the block
XC, YC = 0.0, -.13                                                # centre of the block on the base
def mat_liasse():
    """The edge of a block of paper: hundreds of sheets."""
    m = mat_pbr('Liasse', rough=.9, spec=.12); nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links; N = nt.nodes.new; tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1.4, 1.4, 330); L.new(tc.outputs['Object'], mp.inputs['Vector']); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = 3; L.new(mp.outputs[0], nz.inputs['Vector'])
    r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .36, .60; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = hexcol('#9C937F'), hexcol('#F6F0E2'); L.new(nz.outputs['Fac'], r.inputs['Fac']); L.new(r.outputs['Color'], p.inputs['Base Color']); return m
def dechire(w, prof, graine, n=150):
    """What is left of a torn sheet under the board: a straight top, a ragged bottom."""
    r = random.Random(graine); pts = [(w / 2, .10), (-w / 2, .10)]; y = 0
    for i in range(n + 1):
        t = i / n; y = -prof * (.45 + .55 * abs(bruitage.noise(Vector((t * 5, graine, 0))) * 2)) - .012 * bruitage.noise(Vector((t * 60, graine, 4))) - (.008 * r.random()); pts.append((-w / 2 + t * w, y))
    return pts
def agrafe(x, y, z, l=.20, r=.0085):
    m = mat_pbr('Acier', base='#C9CCD2', metal=1.0, rough=.32); cu = bpy.data.curves.new('Agrafe', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = r; cu.bevel_resolution = 4; cu.materials.append(m); s = cu.splines.new('POLY'); P = [(-l / 2, 0, -.02), (-l / 2, 0, r * .6), (-l / 2 + .014, 0, r * 1.5), (l / 2 - .014, 0, r * 1.5), (l / 2, 0, r * .6), (l / 2, 0, -.02)]; s.points.add(len(P) - 1)
    for i, q in enumerate(P): s.points[i].co = (*q, 1)
    o = link(bpy.data.objects.new('Agrafe', cu)); o.location = (x, y, z); o.rotation_euler.z = math.radians(random.Random(x).uniform(-3, 3)); return o
def calendrier():
    o = [piece('Base', main_levee(rect(BW, BH, .07, 6), .006, .3, 2), EB, mat_imprime('CBase', None, decalage=(.2, .5), teinte='#EBDDBB'), biseau=.011)]
    ml = mat_liasse(); r = random.Random(8); n = 7; e = (EL - .012) / n
    for i in range(n): b = piece(f'Bloc{i}', rect(W, H, .010, 2), e, ml, biseau=.0025, z=EB + i * e); poser(b, XC + r.uniform(-.008, .008), YC + r.uniform(-.008, .008), r.uniform(-.18, .18)); o.append(b)
    papier = lambda nom, d, **k: mat_imprime(nom, None, support='papier', decalage=d, relief=.55, **k); z = EB + EL - .012
    dessous = piece('Suivante', rect(W, H, .010, 2), .004, papier('PSuivante', (.3, .2), teinte='#F4ECDC'), biseau=0, z=z); poser(dessous, XC + .006, YC - .008, .12); o.append(dessous)
    def forme(x, y): c = max(0.0, (x / W + .5) + (.5 - y / H) - 1.58); return .003 + .62 * c ** 1.75 + .0035 * bruitage.noise(Vector((x * 1.4, y * 1.4, 2)))
    dessus = piece('Feuille', rect(W, H, .010, 2), .004, papier('PFeuille', (.1, .6)), biseau=0, maille=.045, forme=forme, z=z + .005); poser(dessus, XC, YC, 0); o.append(dessus)
    yb = YC + H / 2 - .175; zt = z + .010
    for i, (p, g) in enumerate(((.085, 3), (.055, 11), (.030, 17))): d = piece(f'Talon{i}', dechire(W - .01, p, g), .004, papier(f'PTalon{i}', (.2 * i, .1), teinte='#FBF6EA'), biseau=0, z=zt + i * .005); poser(d, XC + r.uniform(-.006, .006), yb - .185, 0); o.append(d)
    barre = piece('Barre', main_levee(rect(W + .07, .37, .022, 4), .005, .25, 6), .052, mat_imprime('CBarre', None, decalage=(.6, .3), teinte='#D5BC8E'), biseau=.010, z=zt + .015); poser(barre, XC, yb, .25); o.append(barre)
    for x in (-.58, .58): o.append(agrafe(XC + x, yb + .02, zt + .067))
    return o, z
if __name__ == '__main__':
    a = args(); out, w, h, s, ex = a[0], int(a[1]), int(a[2]), int(a[3]), float(a[4]); reset_scene(res=(w, h)); fils(); table(catcher=True); o, z = calendrier()
    lampe(cible=(0, .15, 0), loc=(-2.0, 4.9, 4.7), power=3500, rayon=.38, angle=58); ambiance(bleu=420, appoint=240); cam_oblique(3.28, hauteur=40, centre=(.02, .13)); bpy.context.view_layer.update()
    haut = YC + H / 2 - .175 - .185 - .10; p0, p1 = image_de((XC - W / 2 + .04, haut, z + .008)), image_de((XC + W / 2 - .04, YC - H / 2 + .04, z + .008)); f0, f1 = image_de((XC - W / 2, haut + .10, z + .008)), image_de((XC + W / 2, YC - H / 2, z + .008))
    bt = lambda p, q: {'x': round(p[0], 2), 'y': round(p[1], 2), 'l': round(q[0] - p[0], 2), 'h': round(q[1] - p[1], 2)}; c = image_de((XC + W / 2 - .30 * W, YC - H / 2, z)); d = image_de((XC + W / 2, YC - H / 2 + .30 * H, z))
    j = {'taille': [900, 900], 'imprimable': bt(p0, p1), 'feuille': bt(f0, f1), 'coin_souleve': {'x': round(c[0], 2), 'y': round(d[1], 2), 'l': round(d[0] - c[0], 2), 'h': round(c[1] - d[1], 2)}, 'calendrier': boite_de(*o)}; r = j['feuille']; j['coins'] = [[r['x'], r['y']], [round(r['x'] + r['l'], 2), r['y']], [round(r['x'] + r['l'], 2), round(r['y'] + r['h'], 2)], [r['x'], round(r['y'] + r['h'], 2)]]; json.dump(j, open('rendus/calendrier.json', 'w'), indent=1); print(json.dumps(j)); rendu(out, w, h, s, transparent=True, exposure=ex)
