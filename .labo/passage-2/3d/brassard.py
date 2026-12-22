"""The captain's armband: a strip of board bent into a ring, one big C printed on it. brassard.py -- out w h samples exposure"""
from objets import *
def bande(R=1.0, H=.96, ep=.040, ovale=.90, n=360):
    """The strip, closed behind by a tab slipped through a slit. u runs along the print (the C in front), v up."""
    def p(t, d, z):   # t: 0..1 along the strip, front in the middle
        a = -math.pi / 2 + (t - .5) * 2 * math.pi * 1.055; rr = R + d + (.045 if t < .06 else 0) * (1 - t / .06) * 1.0 - (.050 * (t - .94) / .06 if t > .94 else 0); f = .006 * math.sin(a * 5 + 1) + .004 * math.sin(a * 11); return (math.cos(a) * (rr + f), math.sin(a) * (rr + f) * ovale, z)
    bm = bmesh.new(); uv = bm.loops.layers.uv.new('Encre'); prof = [(ep / 2, 0), (ep / 2, H), (-ep / 2, H), (-ep / 2, 0)]; an = []
    for i in range(n + 1):
        t = i / n; dz = .010 * math.sin(t * 9) + .006 * math.sin(t * 23 + 2); an.append([bm.verts.new(p(t, d, z + (dz if z else 0) + (.004 * math.sin(t * 13) + .004 if not z else 0))) for d, z in prof])
    def face(vs, uvs, mi):
        f = bm.faces.new(vs); f.material_index = mi; f.smooth = mi < 2
        for l, q in zip(f.loops, uvs): l[uv].uv = q
    for i in range(n):
        a, b, s, t = an[i], an[i + 1], i / n, (i + 1) / n; face([a[0], b[0], b[1], a[1]], [(s, 0), (t, 0), (t, 1), (s, 1)], 0); face([a[1], b[1], b[2], a[2]], [(s, 1), (t, 1), (t, .9), (s, .9)], 2); face([a[2], b[2], b[3], a[3]], [(s, 1), (t, 1), (t, 0), (s, 0)], 1); face([a[3], b[3], b[0], a[0]], [(s, .1), (t, .1), (t, 0), (s, 0)], 2)
    for q, o in ((an[0], 1), (an[-1], -1)): face(q[::o], [(0, 0), (0, 1), (.02, 1), (.02, 0)], 2)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); ob = mesh_object('Brassard', bm); m = ob.modifiers.new('b', 'BEVEL'); m.width = .006; m.segments = 2; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(50); return ob
def mat_bande(nom, art, L=6.6, H=.96, plis=True, teinte=None):
    """The board, mapped along the strip (not across the room): fibres, ink, and the vertical scores that let it bend."""
    m = mat_pbr(nom, rough=.92, spec=.18); nt = m.node_tree; p = nt.nodes['Principled BSDF']; Lk = nt.links; N = nt.nodes.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'Encre'; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (L * .24, H * .24, 1); mp.inputs['Location'].default_value = (.1, .3, 0); Lk.new(uv.outputs[0], mp.inputs['Vector'])
    top = image_socket(nt, HERE + '/tex/carton.png', mp.outputs[0]).outputs['Color']; rel = image_socket(nt, HERE + '/tex/carton-relief.png', mp.outputs[0], True).outputs['Color']
    def mul(a, b):
        q = N('ShaderNodeMix'); q.data_type, q.blend_type = 'RGBA', 'MULTIPLY'; q.inputs['Factor'].default_value = 1; Lk.new(a, q.inputs['A'])
        if isinstance(b, tuple): q.inputs['B'].default_value = b
        else: Lk.new(b, q.inputs['B'])
        return q.outputs['Result']
    if teinte: top = mul(top, hexcol(teinte))
    if art: e = N('ShaderNodeTexImage'); e.image = bpy.data.images.load(ART + art + '.png', check_existing=True); e.interpolation = 'Cubic'; Lk.new(uv.outputs[0], e.inputs['Vector']); top = mul(top, e.outputs['Color'])
    b = N('ShaderNodeBump'); b.inputs['Strength'].default_value = .8; b.inputs['Distance'].default_value = .006; Lk.new(rel, b.inputs['Height'])
    if plis:
        sx = N('ShaderNodeSeparateXYZ'); Lk.new(uv.outputs[0], sx.inputs[0]); nj = N('ShaderNodeTexNoise'); nj.noise_dimensions = '1D'; nj.inputs['Scale'].default_value = 60; Lk.new(sx.outputs['X'], nj.inputs['W']); k = N('ShaderNodeMath'); k.operation = 'MULTIPLY_ADD'; Lk.new(sx.outputs['X'], k.inputs[0]); k.inputs[1].default_value = 46; k2 = N('ShaderNodeMath'); k2.operation = 'MULTIPLY'; Lk.new(nj.outputs['Fac'], k2.inputs[0]); k2.inputs[1].default_value = .55; Lk.new(k2.outputs[0], k.inputs[2]); fr = N('ShaderNodeMath'); fr.operation = 'PINGPONG'; Lk.new(k.outputs[0], fr.inputs[0]); fr.inputs[1].default_value = .5
        mr = N('ShaderNodeMapRange'); mr.inputs['From Min'].default_value, mr.inputs['From Max'].default_value = 0, .035; mr.interpolation_type = 'SMOOTHSTEP'; Lk.new(fr.outputs[0], mr.inputs['Value']); q = N('ShaderNodeBump'); q.inputs['Strength'].default_value = 1; q.inputs['Distance'].default_value = .010; Lk.new(mr.outputs[0], q.inputs['Height']); Lk.new(q.outputs['Normal'], b.inputs['Normal'])
        g = N('ShaderNodeMapRange'); g.inputs['To Min'].default_value, g.inputs['To Max'].default_value = .87, 1; Lk.new(mr.outputs[0], g.inputs['Value']); co = N('ShaderNodeCombineColor'); [Lk.new(g.outputs[0], co.inputs[i]) for i in range(3)]; top = mul(top, co.outputs[0])
    Lk.new(top, p.inputs['Base Color']); Lk.new(b.outputs['Normal'], p.inputs['Normal']); return m
def mat_tranche():
    m = mat_pbr('Tranche', rough=.95, spec=.1); nt = m.node_tree; p = nt.nodes['Principled BSDF']; Lk = nt.links; N = nt.nodes.new; uv = N('ShaderNodeUVMap'); uv.uv_map = 'Encre'; mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (26, 60, 1); Lk.new(uv.outputs[0], mp.inputs['Vector']); nz = N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1; nz.inputs['Detail'].default_value = 5; Lk.new(mp.outputs[0], nz.inputs['Vector'])
    r = N('ShaderNodeValToRGB'); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = .34, .68; r.color_ramp.elements[0].color, r.color_ramp.elements[1].color = hexcol('#8A7A5C'), hexcol('#D8C9A6'); Lk.new(nz.outputs['Fac'], r.inputs['Fac']); Lk.new(r.outputs['Color'], p.inputs['Base Color']); return m
if __name__ == '__main__':
    a = args(); out, w, h, s, ex = a[0], int(a[1]), int(a[2]), int(a[3]), float(a[4]); reset_scene(res=(w, h)); table(catcher=True); o = bande()
    for mt in (mat_bande('Dehors', 'brassard'), mat_bande('Dedans', None, plis=False, teinte='#EFE2C6'), mat_tranche()): o.data.materials.append(mt)
    o.rotation_euler.z = math.radians(7); world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=.08, rotation_deg=200)
    spot_light('Lampe', (-3.6, -4.6, 5.4), target=(0, 0, .4), power=2150, color='#FFEBD2', angle_deg=46, blend=1.0, radius=.34); area_light('Lune', (5, -4, 3.5), target=(0, 0, .5), power=16, color='#8FA8FF', size=4, spread_deg=120); area_light('Appoint', (1.5, -7, 1.2), target=(0, 0, .5), power=34, color='#FFD9A8', size=4)
    add_camera('Cam', loc=(-.35, -9.0, 3.75), target=(.05, .02, .40), lens=119, fstop=None); rendu(out, w, h, s, transparent=True, exposure=ex)
