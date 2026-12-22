"""The cardboard objects of the site: printed cards, sheets, string, real phone... on the same table, under the same lamp (scene.py).
Units: 1 = 10 cm in the scene; a coaster has a radius of 1."""
import sys, random
from scene import *
from bpy_extras.object_utils import world_to_camera_view
from mathutils import noise as bruitage
ART = HERE + '/art/'

# ---------------------------------------------------------------- outlines (lists of (x, y), counter-clockwise)
def rect(w, h, r=.05, seg=6, cx=0, cy=0):
    if r <= 0: return [(cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2), (cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2)]
    out = []
    for x, y, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1): a = math.radians(a0 + 90 * i / seg); out.append((cx + x + r * math.cos(a), cy + y + r * math.sin(a)))
    return out
def cercle(r, n=160, cx=0, cy=0): return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]
def main_levee(pts, a=.006, pas=.35, graine=0):
    """A cut that is not perfect: the outline is walked in short steps and drifts by a few hundredths."""
    out = []
    for i, p in enumerate(pts):
        q = pts[(i + 1) % len(pts)]; d = math.dist(p, q); n = max(1, int(d / pas))
        for k in range(n): out.append((p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n))
    def b(x, y, s): return bruitage.noise(Vector((x * 1.7 + graine * 9.1, y * 1.7 - graine * 5.3, s + graine)))
    return [(x + a * b(x, y, 1.3), y + a * b(x, y, 7.9)) for x, y in out]

# ---------------------------------------------------------------- a flat piece, cut from a board, with a printable top
def piece(nom, pts, ep, mats, biseau=.010, maille=None, forme=None, trous=(), z=0.0, boite=None):
    """pts: the outline; ep: thickness; maille: size of the grid (for a sheet that bends); forme(x, y) -> height; trous: outlines of
    holes; boite: (x0, y0, x1, y1) of the print (default: the outline's bounds). The top carries the UVs of the print."""
    bm = bmesh.new()
    if trous:
        from mathutils.geometry import tessellate_polygon
        boucles = [pts] + [list(reversed(t)) for t in trous]; plat = [p for b in boucles for p in b]
        vs = [bm.verts.new((x, y, 0)) for x, y in plat]
        for t in tessellate_polygon([[Vector((x, y, 0)) for x, y in b] for b in boucles]):
            try: bm.faces.new([vs[i] for i in t])
            except ValueError: pass
    else: bm.faces.new([bm.verts.new((x, y, 0)) for x, y in pts])
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    if maille:
        for axe, a, b in ((0, min(xs), max(xs)), (1, min(ys), max(ys))):
            n = max(1, round((b - a) / maille))
            for k in range(1, n):
                co = [0, 0, 0]; no = [0, 0, 0]; co[axe] = a + (b - a) * k / n; no[axe] = 1
                bmesh.ops.bisect_plane(bm, geom=list(bm.verts) + list(bm.edges) + list(bm.faces), plane_co=co, plane_no=no)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    for f in bm.faces:
        if f.normal.z < 0: f.normal_flip()
    e = bmesh.ops.extrude_face_region(bm, geom=list(bm.faces))
    bmesh.ops.translate(bm, verts=[v for v in e['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, ep))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    x0, y0, x1, y1 = boite or (min(xs), min(ys), max(xs), max(ys)); uv = bm.loops.layers.uv.new('Encre')
    for f in bm.faces:
        for l in f.loops: l[uv].uv = ((l.vert.co.x - x0) / (x1 - x0), (l.vert.co.y - y0) / (y1 - y0))
    if forme:
        for v in bm.verts: v.co.z += forme(v.co.x, v.co.y)
    ob = mesh_object(nom, bm, mats if isinstance(mats, (list, tuple)) else [mats])
    if biseau: m = ob.modifiers.new('b', 'BEVEL'); m.width = biseau; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50)
    if maille or forme: shade_smooth(ob); ob.data.set_sharp_from_angle(angle=math.radians(35))
    ob.location.z = z
    return ob
def poser(ob, x, y, rot=0.0, z=None):
    ob.location.x, ob.location.y = x, y; ob.rotation_euler.z = math.radians(rot)
    if z is not None: ob.location.z = z
    return ob

# ---------------------------------------------------------------- inks
def mat_imprime(nom, art, echelle=.24, creux=0.0, gain=1.0, teinte=None, relief=.8, satin=.30, support='carton', force=1.0, decalage=(0, 0), plis=(), tranche=None, rainures=None, prof=.016):
    """The board (or paper) with an ink on its top. art: white = no ink. creux: letterpress, the ink sits in the board. satin: how
    much smoother the ink is than the board."""
    papier = support == 'papier'
    m = mat_pbr(nom, rough=.92, spec=.18); nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links; N = nt.nodes.new
    tc = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (echelle,) * 3; mp.inputs['Location'].default_value = (.5 + decalage[0], .5 + decalage[1], 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    tex = image_socket(nt, HERE + ('/tex/papier.png' if papier else '/tex/carton.png'), mp.outputs[0]); rel = image_socket(nt, HERE + ('/tex/papier-relief.png' if papier else '/tex/carton-relief.png'), mp.outputs[0], True)
    top = tex.outputs['Color']
    def mul(a, b, f=1.0):
        q = N('ShaderNodeMix'); q.data_type, q.blend_type = 'RGBA', 'MULTIPLY'; q.inputs['Factor'].default_value = f; L.new(a, q.inputs['A'])
        if isinstance(b, tuple): q.inputs['B'].default_value = b
        else: L.new(b, q.inputs['B'])
        return q.outputs['Result']
    if teinte or gain != 1.0: c = rgb(teinte) if teinte else (1, 1, 1); top = mul(top, (c[0] * gain, c[1] * gain, c[2] * gain, 1))
    haut = rel.outputs['Color']; bosse = None
    if art:
        uvn = N('ShaderNodeUVMap'); uvn.uv_map = 'Encre'; enc = N('ShaderNodeTexImage'); enc.image = bpy.data.images.load(art if '/' in art else ART + art + '.png', check_existing=True); enc.interpolation = 'Cubic'; enc.extension = 'EXTEND'
        L.new(uvn.outputs[0], enc.inputs['Vector']); encre = enc.outputs['Color']
        # the ink never covers perfectly: the highest fibres stay a little bare
        if force != 1.0:
            q = N('ShaderNodeMix'); q.data_type = 'RGBA'; q.inputs['Factor'].default_value = force; q.inputs['A'].default_value = (1, 1, 1, 1); L.new(encre, q.inputs['B']); encre = q.outputs['Result']
        top = mul(top, encre)
        gris = N('ShaderNodeRGBToBW'); L.new(enc.outputs['Color'], gris.inputs[0]); inv = N('ShaderNodeMapRange'); inv.inputs['From Min'].default_value, inv.inputs['From Max'].default_value = 1.0, .25; inv.inputs['To Min'].default_value, inv.inputs['To Max'].default_value = 0, 1; L.new(gris.outputs[0], inv.inputs['Value'])
        ro = N('ShaderNodeMapRange'); ro.inputs['To Min'].default_value, ro.inputs['To Max'].default_value = .92, .92 - satin; L.new(inv.outputs[0], ro.inputs['Value']); L.new(ro.outputs[0], p.inputs['Roughness'])
        sp = N('ShaderNodeMapRange'); sp.inputs['To Min'].default_value, sp.inputs['To Max'].default_value = .18, .055; L.new(inv.outputs[0], sp.inputs['Value']); L.new(sp.outputs[0], p.inputs['Specular IOR Level'])
        if creux:
            bosse = N('ShaderNodeBump'); bosse.invert = True; bosse.inputs['Strength'].default_value = 1.0; bosse.inputs['Distance'].default_value = creux; L.new(inv.outputs[0], bosse.inputs['Height'])
    # the cut edge: laminated strata for the board, plain for the paper
    geo = N('ShaderNodeNewGeometry'); sep = N('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Normal'], sep.inputs[0])
    seuil = N('ShaderNodeMapRange'); seuil.inputs['From Min'].default_value, seuil.inputs['From Max'].default_value = .35, .85; L.new(sep.outputs['Z'], seuil.inputs['Value'])
    if papier: bord = tex.outputs['Color']
    else:
        mp2 = N('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (2.2, 2.2, 95); L.new(tc.outputs['Object'], mp2.inputs['Vector'])
        nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 5; L.new(mp2.outputs[0], nz.inputs['Vector'])
        ramp = N('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .34, .68
        ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = hexcol('#8A7A5C'), hexcol('#D8C9A6'); L.new(nz.outputs['Fac'], ramp.inputs['Fac']); bord = ramp.outputs['Color']
        if tranche: bord = mul(bord, hexcol(tranche))
    mix = N('ShaderNodeMix'); mix.data_type = 'RGBA'; L.new(seuil.outputs['Result'], mix.inputs['Factor']); L.new(bord, mix.inputs['A']); L.new(top, mix.inputs['B']); L.new(mix.outputs['Result'], p.inputs['Base Color'])
    b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = relief; b.inputs['Distance'].default_value = .006 if not papier else .0025
    L.new(haut, b.inputs['Height'])
    dessous = bosse
    if rainures:        # lines scored with a blunt blade: they sink
        uvr = N('ShaderNodeUVMap'); uvr.uv_map = 'Encre'; tr = N('ShaderNodeTexImage'); tr.image = bpy.data.images.load(rainures if '/' in rainures else ART + rainures + '.png', check_existing=True); tr.image.colorspace_settings.name = 'Non-Color'; tr.interpolation = 'Cubic'; tr.extension = 'EXTEND'; L.new(uvr.outputs[0], tr.inputs['Vector'])
        q = N('ShaderNodeBump'); q.inputs['Strength'].default_value = 1; q.inputs['Distance'].default_value = prof; L.new(tr.outputs['Color'], q.inputs['Height'])
        if dessous: L.new(dessous.outputs['Normal'], q.inputs['Normal'])
        dessous = q
    for axe, place, largeur, prof in plis:      # a crease: axis of the print it crosses ('X' or 'Y'), where (0..1), width, depth
        uvp = N('ShaderNodeUVMap'); uvp.uv_map = 'Encre'; sx = N('ShaderNodeSeparateXYZ'); L.new(uvp.outputs[0], sx.inputs[0])
        d = N('ShaderNodeMath'); d.operation = 'SUBTRACT'; L.new(sx.outputs[axe], d.inputs[0]); d.inputs[1].default_value = place
        d2 = N('ShaderNodeMath'); d2.operation = 'DIVIDE'; L.new(d.outputs[0], d2.inputs[0]); d2.inputs[1].default_value = largeur
        d3 = N('ShaderNodeMath'); d3.operation = 'MULTIPLY'; L.new(d2.outputs[0], d3.inputs[0]); L.new(d2.outputs[0], d3.inputs[1])
        d4 = N('ShaderNodeMath'); d4.operation = 'ADD'; L.new(d3.outputs[0], d4.inputs[0]); d4.inputs[1].default_value = 1
        d5 = N('ShaderNodeMath'); d5.operation = 'DIVIDE'; d5.inputs[0].default_value = 1; L.new(d4.outputs[0], d5.inputs[1])
        q = N('ShaderNodeBump'); q.inputs['Strength'].default_value = 1; q.inputs['Distance'].default_value = abs(prof); q.invert = prof < 0; L.new(d5.outputs[0], q.inputs['Height'])
        if dessous: L.new(dessous.outputs['Normal'], q.inputs['Normal'])
        dessous = q
    if dessous: L.new(dessous.outputs['Normal'], b.inputs['Normal'])
    L.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

# ---------------------------------------------------------------- the table seen from close: the same wood, with its pores
def table_fine(catcher=False, taille=120, grain=.34, spec=.10, rough=.46):
    ob = table(catcher=catcher, taille=taille); m = ob.data.materials[0]; nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links; N = nt.nodes.new
    base = p.inputs['Base Color'].links[0].from_socket; bosse = p.inputs['Normal'].links[0].from_node
    tc = N('ShaderNodeTexCoord'); outs = []
    for sx, sy, d in ((1.6, 46, 4), (5.5, 120, 3)):
        mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (sx, sy, 1); L.new(tc.outputs['Object'], mp.inputs['Vector'])
        nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = d; nz.inputs['Roughness'].default_value = .62; L.new(mp.outputs[0], nz.inputs['Vector']); outs.append(nz.outputs['Fac'])
    a = N('ShaderNodeMath'); a.operation = 'ADD'; L.new(outs[0], a.inputs[0]); L.new(outs[1], a.inputs[1])
    mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = .72, 1.28; mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = 1 - grain * 1.5, 1 + grain * 1.25; L.new(a.outputs[0], mr.inputs['Value'])
    mul = N('ShaderNodeMix'); mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'; mul.inputs['Factor'].default_value = 1; L.new(base, mul.inputs['A']); L.new(mr.outputs[0], mul.inputs['B']); L.new(mul.outputs['Result'], p.inputs['Base Color'])
    b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = .5; b.inputs['Distance'].default_value = .006; L.new(a.outputs[0], b.inputs['Height']); L.new(bosse.outputs['Normal'], b.inputs['Normal']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    p.inputs['Specular IOR Level'].default_value = spec; p.inputs['Roughness'].default_value = rough
    return ob
def reflet(pts, z=12.0, force=1.4, couleur='#DDE6FF'):
    """A dim white card out of the frame: only polished things (a phone's glass) see it. pts: where its reflection falls, on the table."""
    dy = z * math.tan(math.radians(38)); bm = bmesh.new(); bm.faces.new([bm.verts.new((x, y + dy, z)) for x, y in pts]); ob = mesh_object('Reflet', bm, [mat_emit('Reflet', couleur, force)])
    ob.visible_camera = ob.visible_diffuse = ob.visible_shadow = False
    return ob

# ---------------------------------------------------------------- the real phone (dark body, no brand feature), lying flat
def telephone_reel(ecran, w=1.62, h=3.36, ep=.165, r=.255, nits=1.15):
    cadre = mat_pbr('TelCadre', base='#3A3C44', metal=1.0, rough=.30); verre = mat_pbr('TelVerre', base='#020203', rough=.10, coat=0.0, spec=.35)
    corps = piece('Telephone', rect(w, h, r, 20), ep, cadre, biseau=0); corps.modifiers.clear()
    m = corps.modifiers.new('b', 'BEVEL'); m.width = .05; m.segments = 6; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50); shade_smooth(corps); corps.data.set_sharp_from_angle(angle=math.radians(60))
    g = piece('TelGlace', rect(w - .055, h - .055, r - .0275, 20), .010, verre, biseau=.004, z=ep - .002); g.parent = corps
    me = mat_pbr('TelEcran', base='#000000', rough=.12, spec=.35); nt = me.node_tree; p = nt.nodes['Principled BSDF']; uvn = nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map = 'Encre'
    im = nt.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(ecran, check_existing=True); im.interpolation = 'Cubic'; im.extension = 'EXTEND'; nt.links.new(uvn.outputs[0], im.inputs['Vector']); nt.links.new(im.outputs['Color'], p.inputs['Emission Color']); p.inputs['Emission Strength'].default_value = nits
    hw = w - .125; hh = hw * 1298 / 600
    if hh > h - .125: hh = h - .125; hw = hh * 600 / 1298
    e = piece('TelEcran', rect(hw, hh, r - .07, 20), .002, me, biseau=0, z=ep + .009); e.parent = corps
    o = piece('TelOeil', cercle(.026, 40), .001, mat_pbr('TelOeil', base='#050507', rough=.05, spec=.5), biseau=0, z=ep + .0115); o.location.y = hh / 2 - .085; o.parent = corps
    for y, l in ((.62, .34), (.10, .56)):
        t = piece('TelTouche', rect(.030, l, .013, 6), .055, cadre, biseau=.008, z=ep / 2 - .0275); t.location.x = w / 2 + .008; t.location.y = y; t.parent = corps
    return corps

# ---------------------------------------------------------------- where things are in the picture
def points_monde(obs):
    dg = bpy.context.evaluated_depsgraph_get(); out = []
    for o in obs:
        ev = o.evaluated_get(dg); me = ev.to_mesh(); out += [ev.matrix_world @ v.co for v in me.vertices]; ev.to_mesh_clear()
    return out
def image_de(p): c = world_to_camera_view(bpy.context.scene, bpy.context.scene.camera, Vector(p)); return (c.x * 100, (1 - c.y) * 100)
def boite_de(*obs):
    bpy.context.view_layer.update(); q = [image_de(p) for p in points_monde(obs)]; xs, ys = [a for a, _ in q], [b for _, b in q]
    return {'x': round(min(xs), 2), 'y': round(min(ys), 2), 'l': round(max(xs) - min(xs), 2), 'h': round(max(ys) - min(ys), 2)}
def args(): return sys.argv[sys.argv.index('--') + 1:]
def fils(n=int(os.environ.get("FILS", 2))): r = bpy.context.scene.render; r.threads_mode = 'FIXED'; r.threads = n     # the machine is shared
