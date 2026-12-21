"""A bar's corner cut in the same cardboard, at night: a model with its door ajar and the light coming out. No sign, no brand, no drink.
Camera from the front, a little above, as one looks at a model on a table. Units: 1 = 10 cm; the model is about 36 cm wide."""
import sys; from paris import *
def boite(nom, x, y, z, w, d, h, mat, biseau=.014):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.name = nom; o.scale = (w, d, h); o.location = (x, y, z)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(mat)
    if biseau: m = o.modifiers.new('b', 'BEVEL'); m.width = biseau; m.segments = 2; m.limit_method = 'ANGLE'
    return o
def mur_perce(nom, w, h, ep, trous, mat):
    """A cardboard wall (x along the wall, z up, front face at y=0) with rectangular openings (x0, z0, x1, z1), cut like a model."""
    from shapely.geometry import box
    from shapely.geometry.polygon import orient
    import mathutils
    p = box(0, 0, w, h)
    for t in trous: p = p.difference(box(*t))
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = ep / 2; cu.bevel_depth = .010; cu.bevel_resolution = 2
    polys = [p] if p.geom_type == 'Polygon' else list(p.geoms)
    for q in polys:
        for anneau in [q.exterior] + list(q.interiors):
            c = list(anneau.coords)[:-1]; s = cu.splines.new('POLY'); s.points.add(len(c) - 1); s.use_cyclic_u = True
            for i, (x, z) in enumerate(c): s.points[i].co = (x, z, 0, 1)
    o = link(bpy.data.objects.new(nom, cu)); o.rotation_euler = (math.radians(90), 0, 0); cu.materials.append(mat); return o
def facade(ouverture=38, lum=60):
    c = mat_carton_mur('CartonF'); f = mat_carton_mur('CartonFonce', teinte='#D8C8A4')
    W, H, EP = 3.6, 2.5, .055
    porte = (1.36, .06, 2.06, 1.62); vg = (.24, .52, 1.16, 1.62); vd = (2.26, .52, 3.36, 1.62)
    mur = mur_perce('Mur', W, H, EP, [porte, vg, vd, (.24, 1.80, 1.16, 2.02), (1.36, 1.80, 2.06, 2.02), (2.26, 1.80, 3.36, 2.02)], c); mur.location = (-W / 2, 0, 0)
    # base, cornice, blind fascia (left blank: no name), sills
    boite('Corniche', 0, -.06, H - .02, W + .16, .20, .07, c); boite('Bandeau', 0, -.05, 2.20, W - .04, .06, .22, f); boite('Seuil', -W / 2 + 1.71, -.10, .03, .80, .22, .06, f)
    for x0, _, x1, _ in (vg, vd): boite('Appui', -W / 2 + (x0 + x1) / 2, -.05, .50, x1 - x0 + .10, .12, .045, f)
    # window bars
    for x0, z0, x1, z1 in (vg, vd):
        for k in (1, 2): boite('Montant', -W / 2 + x0 + (x1 - x0) * k / 3, .005, (z0 + z1) / 2, .030, .040, z1 - z0, c, .004)
        boite('Traverse', -W / 2 + (x0 + x1) / 2, .005, z0 + (z1 - z0) * .70, x1 - x0, .040, .030, c, .004)
    # inside: floor, back wall, a counter without anything on it, three stools, a screen on the wall (blank light)
    boite('Sol', 0, 1.3, .015, W, 2.6, .03, f); boite('Fond', 0, 2.5, H / 2, W, .05, H, c)
    for sx in (-1, 1): boite('Cote', sx * W / 2, 1.25, H / 2, .055, 2.5, H, c)
    boite('Toit', 0, 1.22, H + .03, W + .1, 2.6, .055, c)
    boite('Comptoir', .85, 1.65, .42, 1.5, .34, .84, f); boite('Plateau', .85, 1.63, .86, 1.62, .44, .05, c)
    for i, x in enumerate((.35, .85, 1.35)):
        s = disque(r=.12, ep=.04, z=.56, mat=c, nom=f'Tab{i}', biseau=.006, verts=64); s.location.x = x; s.location.y = 1.18
        p = disque(r=.022, ep=.56, z=0, mat=f, nom=f'Pied{i}', biseau=.002, verts=24); p.location.x = x; p.location.y = 1.18
    ecran = boite('Ecran', -.95, 2.44, 1.45, 1.05, .04, .60, mat_emit('Lum', '#DCE8FF', 3.2), 0)
    # the door leaf, hinged on its left, ajar toward us
    x0, z0, x1, z1 = porte
    leaf = mur_perce('Porte', x1 - x0 - .02, z1 - z0 - .02, .045, [(.10, .62, x1 - x0 - .12, z1 - z0 - .14)], c)
    piv = add_empty('Gond', (-W / 2 + x0 + .01, -.01, z0 + .01)); leaf.parent = piv; piv.rotation_euler = (0, 0, math.radians(-ouverture))
    tr = boite('TrPorte', (x1 - x0) / 2 - .01, 0, 1.02, x1 - x0 - .2, .03, .026, c, .003); tr.parent = piv
    # warm light inside, coming out through the door and the windows
    point_light('Dedans', (.1, 1.1, 1.95), power=lum, color='#FFC987', radius=.14); point_light('Dedans2', (-1.0, 1.5, 1.7), power=lum * .5, color='#FFD9A8', radius=.12)
    return piv
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; w, h, s = int(a[1]), int(a[2]), int(a[3]); reset_scene(res=(w, h))
    import scene; table(); facade(float(a[4]))
    world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=.10, rotation_deg=60)
    spot_light('Lampe', (-5.5, -7.0, 8.0), target=(0, .2, 1.0), power=2600, color='#FFE9CF', angle_deg=40, blend=1.0, radius=.7)
    area_light('Lune', (6, -7, 6), target=(0, 0, 1), power=90, color='#8FA8FF', size=5, spread_deg=120)
    cam = add_camera('Cam', loc=(-1.6, -10.5, 4.6), target=(0.05, .1, .98), lens=62, fstop=None)
    for o in bpy.data.objects:
        if o.type=='LIGHT' and o.name=='Lampe' and 'sanslampe' in a: o.hide_render=True
        if 'sansrelief' in a:
            for mt in bpy.data.materials:
                if mt.node_tree:
                    for lk in list(mt.node_tree.links):
                        if lk.to_socket.name=='Normal' and lk.to_node.type=='BSDF_PRINCIPLED': mt.node_tree.links.remove(lk)
        if 'uni' in a:
            for mt in bpy.data.materials:
                if mt.node_tree and mt.name.startswith('Carton'):
                    for lk in list(mt.node_tree.links):
                        if lk.to_socket.name=='Base Color': mt.node_tree.links.remove(lk)
        if 'sansbiseau' in a:
            for m in list(o.modifiers): o.modifiers.remove(m)
    rendu(a[0], w, h, s, exposure=.35)
