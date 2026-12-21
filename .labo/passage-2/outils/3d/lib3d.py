"""lib3d: helpers for cinematic ads in Blender 5.2 (bpy 5.2.3, Python 3.13), headless, CPU or GPU.
Units are metres, Z up, the camera usually looks along +Y. Colours are sRGB hex strings."""
import bpy, bmesh, math, os, re, time, random
from mathutils import Vector
from bpy_extras import anim_utils

DATAFILES = bpy.utils.system_resource('DATAFILES')

# ---------------------------------------------------------------- colour / scene
def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

def hexcol(h, a=1.0):
    h = h.lstrip('#')
    return tuple(srgb_to_linear(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)

def rgb(h):
    return hexcol(h)[:3]

def reset_scene(res=(1080, 1920), fps=24, frames=(1, 72)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.fps = fps
    sc.frame_start, sc.frame_end = frames
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_depth = '16'
    return sc

def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob

def gpu_available():
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
            try:
                prefs.compute_device_type = kind
            except TypeError:
                continue
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                return kind
    except Exception:
        pass
    return None

# max samples, adaptive threshold, OIDN quality. Render time ~ pixels x samples.
QUALITY = {'draft': (16, 0.10, 'FAST'), 'preview': (32, 0.05, 'BALANCED'),
           'final': (64, 0.03, 'HIGH'), 'master': (256, 0.01, 'HIGH')}

def setup_cycles(quality='preview', look='AgX - Medium High Contrast', exposure=0.0, motion_blur=True, shutter=0.5):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    kind = gpu_available()
    c.device = 'GPU' if kind else 'CPU'
    c.samples, c.adaptive_threshold, c.denoising_quality = QUALITY[quality]
    c.use_adaptive_sampling = True
    c.adaptive_min_samples = max(8, c.samples // 8)
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.denoising_prefilter = 'ACCURATE'
    c.use_animated_seed = False        # same noise pattern each frame -> no denoiser "boiling"
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 8, 3, 4
    c.transmission_bounces, c.transparent_max_bounces, c.volume_bounces = 8, 8, 0
    c.caustics_reflective = c.caustics_refractive = False
    c.blur_glossy = 1.0
    c.sample_clamp_indirect = 6.0      # kills fireflies
    c.use_light_tree = True
    sc.render.use_persistent_data = True
    sc.render.use_motion_blur = motion_blur
    sc.render.motion_blur_shutter = shutter
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = look       # 'AgX - Punchy' for saturated brand colours
    sc.view_settings.exposure = exposure
    return kind or 'CPU'

# ---------------------------------------------------------------- world
def bundled_hdri(name='interior'):
    """CC0 HDRIs shipped inside bpy: city courtyard forest interior night studio sunrise sunset."""
    return os.path.join(DATAFILES, 'studiolights', 'world', name + '.exr')

def world_setup(color='#0A0B10', strength=1.0, hdri=None, hdri_strength=0.2, rotation_deg=0.0):
    """HDRI lights and reflects; the camera itself sees the flat colour (clean dark backgrounds)."""
    w = bpy.data.worlds.new('World')
    bpy.context.scene.world = w
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    flat = nt.nodes.new('ShaderNodeBackground')
    flat.inputs['Color'].default_value = hexcol(color)
    flat.inputs['Strength'].default_value = strength
    if not hdri:
        nt.links.new(flat.outputs[0], out.inputs['Surface'])
        return w
    tc, mp, env = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeMapping'), nt.nodes.new('ShaderNodeTexEnvironment')
    env.image = bpy.data.images.load(hdri, check_existing=True)
    mp.inputs['Rotation'].default_value[2] = math.radians(rotation_deg)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
    nt.links.new(mp.outputs[0], env.inputs['Vector'])
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs['Strength'].default_value = hdri_strength
    nt.links.new(env.outputs['Color'], bg.inputs['Color'])
    lp, mix = nt.nodes.new('ShaderNodeLightPath'), nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
    nt.links.new(bg.outputs[0], mix.inputs[1])
    nt.links.new(flat.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs['Surface'])
    return w

# ---------------------------------------------------------------- materials
def _p(mat):
    return mat.node_tree.nodes['Principled BSDF']

def mat_pbr(name, base='#808080', rough=0.5, metal=0.0, coat=0.0, coat_rough=0.03, spec=0.5, transmission=0.0,
            ior=1.45, emission=None, emission_strength=0.0, sheen=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    p = _p(m)
    p.inputs['Base Color'].default_value = hexcol(base) if isinstance(base, str) else base
    for k, v in (('Roughness', rough), ('Metallic', metal), ('IOR', ior), ('Specular IOR Level', spec),
                 ('Coat Weight', coat), ('Coat Roughness', coat_rough), ('Transmission Weight', transmission),
                 ('Sheen Weight', sheen), ('Alpha', alpha)):
        p.inputs[k].default_value = v
    if emission:
        p.inputs['Emission Color'].default_value = hexcol(emission) if isinstance(emission, str) else emission
        p.inputs['Emission Strength'].default_value = emission_strength
    return m

def mat_glass(name, tint='#FFFFFF', rough=0.02, ior=1.5):
    return mat_pbr(name, base=tint, rough=rough, transmission=1.0, ior=ior)

def mat_emit(name, color='#FFFFFF', strength=5.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    nt.nodes.clear()
    out, em = nt.nodes.new('ShaderNodeOutputMaterial'), nt.nodes.new('ShaderNodeEmission')
    em.inputs['Color'].default_value = hexcol(color)
    em.inputs['Strength'].default_value = strength
    nt.links.new(em.outputs[0], out.inputs['Surface'])
    return m

def _image(nt, path):
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path, check_existing=True)
    tex.interpolation = 'Cubic'
    tex.extension = 'EXTEND'
    return tex

def mat_screen(name, image_path, nits=1.5, coat_rough=0.04):
    """Phone/TV screen: the image glows under a glossy glass coat that catches reflections."""
    m = mat_pbr(name, base='#000000', rough=0.4, coat=1.0, coat_rough=coat_rough)
    tex = _image(m.node_tree, image_path)
    m.node_tree.links.new(tex.outputs['Color'], _p(m).inputs['Emission Color'])
    _p(m).inputs['Emission Strength'].default_value = nits
    return m

def mat_image(name, image_path, rough=0.6, coat=0.0, gain=1.0):
    """Printed surface (coaster, poster, label). gain < 1 tames bright paper."""
    m = mat_pbr(name, rough=rough, coat=coat)
    nt = m.node_tree
    out = _image(nt, image_path).outputs['Color']
    if gain != 1.0:
        mix = nt.nodes.new('ShaderNodeMix')
        mix.data_type, mix.blend_type = 'RGBA', 'MULTIPLY'
        mix.inputs['Factor'].default_value = 1.0
        nt.links.new(out, mix.inputs['A'])
        mix.inputs['B'].default_value = (gain, gain, gain, 1.0)
        out = mix.outputs['Result']
    nt.links.new(out, _p(m).inputs['Base Color'])
    return m

def add_bump(mat, scale=40.0, strength=0.05, distance=0.001, roughness_var=0.0, detail=6.0):
    """Micro-surface + roughness variation: the cheapest cure for the plastic CG look."""
    nt, p = mat.node_tree, _p(mat)
    tc, noise, bump = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeBump')
    noise.inputs['Scale'].default_value = scale
    noise.inputs['Detail'].default_value = detail
    nt.links.new(tc.outputs['Object'], noise.inputs['Vector'])
    bump.inputs['Strength'].default_value = strength
    bump.inputs['Distance'].default_value = distance
    nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    if roughness_var:
        r = p.inputs['Roughness'].default_value
        mr = nt.nodes.new('ShaderNodeMapRange')
        mr.inputs['To Min'].default_value, mr.inputs['To Max'].default_value = max(0, r - roughness_var), min(1, r + roughness_var)
        nt.links.new(noise.outputs['Fac'], mr.inputs['Value'])
        nt.links.new(mr.outputs['Result'], p.inputs['Roughness'])
    return mat

def mat_wood(name, dark='#120A06', light='#2E1C10', rough=0.32, coat=0.7, scale=1.6, stretch=12.0):
    """Procedural varnished wood (bar counter, floor): stretched rings + grain bump."""
    m = mat_pbr(name, base=dark, rough=rough, coat=coat, coat_rough=0.08)
    nt, p = m.node_tree, _p(m)
    tc, mp, wave, ramp, bump = (nt.nodes.new(t) for t in ('ShaderNodeTexCoord', 'ShaderNodeMapping', 'ShaderNodeTexWave',
                                                          'ShaderNodeValToRGB', 'ShaderNodeBump'))
    mp.inputs['Scale'].default_value = (scale, scale * stretch, scale)
    wave.wave_type = 'RINGS'
    for k, v in (('Scale', 3.0), ('Distortion', 8.0), ('Detail', 4.0), ('Detail Scale', 1.5)):
        wave.inputs[k].default_value = v
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = hexcol(dark), hexcol(light)
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.08, 0.0005
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector'])
    nt.links.new(mp.outputs[0], wave.inputs['Vector'])
    nt.links.new(wave.outputs['Fac'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], p.inputs['Base Color'])
    nt.links.new(wave.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], p.inputs['Normal'])
    return m

# ---------------------------------------------------------------- geometry
def mesh_object(name, bm, mats=()):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = link(bpy.data.objects.new(name, me))
    for m in mats:
        ob.data.materials.append(m)
    return ob

def shade_smooth(ob):
    for p in ob.data.polygons:
        p.use_smooth = True
    return ob

def apply_modifiers(ob):
    me = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.clear()
    old, ob.data = ob.data, me
    bpy.data.meshes.remove(old)
    return ob

def bevel(ob, width=0.002, segments=4, angle=30):
    """Real objects have rounded edges that catch light: razor CG edges are the #1 amateur tell."""
    mod = ob.modifiers.new('bevel', 'BEVEL')
    mod.width, mod.segments, mod.limit_method = width, segments, 'ANGLE'
    mod.angle_limit = math.radians(angle)
    mod.harden_normals = True
    return mod

def rounded_rect_bm(w, h, r, seg=12):
    bm = bmesh.new()
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / seg)), cy + r * math.sin(math.radians(a0 + 90 * i / seg)), 0)
                for i in range(seg + 1)]
    bm.faces.new([bm.verts.new(p) for p in pts])
    return bm

def add_rounded_slab(name, w, h, depth, r, edge=0.0015, mats=()):
    """Phone body, card, TV, counter, wall: rounded rectangle extruded along +Z, edges bevelled."""
    bm = rounded_rect_bm(w, h, r)
    bm.faces.ensure_lookup_table()
    ext = bmesh.ops.extrude_face_region(bm, geom=[bm.faces[0]])
    bmesh.ops.translate(bm, verts=[e for e in ext['geom'] if isinstance(e, bmesh.types.BMVert)], vec=(0, 0, depth))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_object(name, bm, mats)
    if edge:
        bevel(ob, width=edge, segments=5, angle=60)
    return shade_smooth(ob)

def add_screen_plane(name, w, h, r, mat):
    """Rounded screen whose UVs map 0..1 onto the image (image aspect must equal w:h)."""
    bm = rounded_rect_bm(w, h, r)
    uv = bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for l in f.loops:
            l[uv].uv = (l.vert.co.x / w + 0.5, l.vert.co.y / h + 0.5)
    return mesh_object(name, bm, [mat])

def add_phone(name='Phone', screen_image=None, body=(0.0715, 0.147, 0.008), corner=0.0105, frame='#2A2B30',
              back='#16171C', screen_nits=1.5):
    """Generic smartphone, no brand features. Origin at the back centre, screen faces +Z.
    Standing on a counter facing a camera at -Y: rotation_euler=(radians(78),0,0), z = h/2*sin(78deg)."""
    w, h, d = body
    frame_m = add_bump(mat_pbr(name + '_frame', base=frame, metal=1.0, rough=0.28), scale=900, strength=0.02, roughness_var=0.05)
    back_m = mat_pbr(name + '_back', base=back, rough=0.18, coat=1.0, coat_rough=0.12)
    bezel_m = mat_pbr(name + '_bezel', base='#030304', rough=0.05, coat=1.0, coat_rough=0.02)
    ob = add_rounded_slab(name, w, h, d, corner, edge=0.0016, mats=[frame_m, back_m, bezel_m])
    for p in ob.data.polygons:
        p.material_index = 1 if p.normal.z < -0.9 else (2 if p.normal.z > 0.9 else 0)
    smat = mat_screen(name + '_screen', screen_image, nits=screen_nits) if screen_image else mat_pbr(name + '_screen', base='#000000', rough=0.05, coat=1.0)
    scr = add_screen_plane(name + '_screen', w - 0.0038, h - 0.0038, corner - 0.0019, smat)
    scr.location.z = d + 0.00015
    scr.parent = ob
    bump = add_rounded_slab(name + '_cam', 0.030, 0.030, 0.0016, 0.007, edge=0.0006, mats=[back_m])
    bump.location = (-w / 2 + 0.019, h / 2 - 0.019, -0.0016)
    bump.parent = ob
    lens_m = mat_pbr(name + '_lens', base='#050507', rough=0.02, coat=1.0, metal=0.2)
    for dx, dy in ((-0.006, 0.006), (0.006, 0.006), (-0.006, -0.006)):
        lens = add_disc(name + '_lens', 0.0042, 0.0012, mats=[lens_m], verts=48, edge=0)
        lens.location = (bump.location.x + dx, bump.location.y + dy, -0.0028)
        lens.parent = ob
    return ob, scr

def add_football(name='Football', radius=0.11, seam=0.012, groove=0.007, panel='#DCD8CF', pent='#121318',
                 seam_col='#2A2A2E', subdiv=4, smooth_iters=2):
    """Classic 32-panel ball (truncated icosahedron): stitched grooves, pillowed panels, leather bump."""
    phi = (1 + 5 ** 0.5) / 2
    pts = {(round(p[0] * sx, 6), round(p[1] * sy, 6), round(p[2] * sz, 6))
           for a, b, c in ((0, 1, 3 * phi), (1, 2 + phi, 2 * phi), (phi, 2, 2 * phi + 1))
           for p in ((a, b, c), (b, c, a), (c, a, b)) for sx in (1, -1) for sy in (1, -1) for sz in (1, -1)}
    bm = bmesh.new()
    for p in pts:
        bm.verts.new(p)
    bmesh.ops.convex_hull(bm, input=list(bm.verts))
    bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(1.0), verts=list(bm.verts), edges=list(bm.edges))
    for f in bm.faces:
        f.material_index = 1 if len(f.verts) == 5 else 0
    for f in bmesh.ops.inset_individual(bm, faces=list(bm.faces), thickness=seam * 2.0, depth=0.0, use_even_offset=True)['faces']:
        f.material_index = 2
    mats = [mat_pbr(name + '_w', base=panel, rough=0.42, coat=0.35, coat_rough=0.25),
            mat_pbr(name + '_b', base=pent, rough=0.42, coat=0.35, coat_rough=0.25), mat_pbr(name + '_s', base=seam_col, rough=0.7)]
    for m in mats[:2]:
        add_bump(m, scale=1400, strength=0.12, distance=0.0004, roughness_var=0.06)
    ob = mesh_object(name, bm, mats)
    mod = ob.modifiers.new('sub', 'SUBSURF')
    mod.subdivision_type = 'SIMPLE'      # Catmull-Clark would eat the panels (no support loops)
    mod.levels = mod.render_levels = subdiv
    apply_modifiers(ob)
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    r = {}
    for v in bm.verts:
        m = {f.material_index for f in v.link_faces}
        r[v.index] = 1 - groove if m == {2} else (1 - groove * 0.45 if 2 in m else 1.0)
    for _ in range(smooth_iters):        # round the panel edges: pillow look
        r = {v.index: 0.5 * r[v.index] + 0.5 * sum(r[e.other_vert(v).index] for e in v.link_edges) / len(v.link_edges) for v in bm.verts}
    for v in bm.verts:
        v.co = v.co.normalized() * radius * r[v.index]
    bm.to_mesh(ob.data)
    bm.free()
    return shade_smooth(ob)

def add_disc(name, radius, depth, mats=(), verts=128, edge=0.0004):
    bpy.ops.mesh.primitive_cylinder_add(radius=radius, depth=depth, vertices=verts)
    ob = bpy.context.object
    ob.name = name
    for m in mats:
        ob.data.materials.append(m)
    if edge:
        bevel(ob, width=edge, segments=3, angle=40)
    return shade_smooth(ob)

def uv_project_top(ob):
    """Planar UVs from above (XY bounds -> 0..1): printed tops of coasters, labels, slabs."""
    me = ob.data
    xs, ys = [v.co.x for v in me.vertices], [v.co.y for v in me.vertices]
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name='UVMap')
    for loop in me.loops:
        co = me.vertices[loop.vertex_index].co
        uv.data[loop.index].uv = ((co.x - min(xs)) / (max(xs) - min(xs)), (co.y - min(ys)) / (max(ys) - min(ys)))

def add_text(name, body, font_path=None, size=0.1, extrude=0.0, bevel_depth=0.0, mat=None, upright=True):
    """3D text centred on its origin. Upright = standing in XZ, readable from a camera at -Y."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body, cu.size, cu.extrude, cu.bevel_depth, cu.bevel_resolution = body, size, extrude, bevel_depth, 4
    cu.align_x, cu.align_y = 'CENTER', 'CENTER'
    if font_path:
        cu.font = bpy.data.fonts.load(font_path, check_existing=True)
    ob = link(bpy.data.objects.new(name, cu))
    if upright:
        ob.rotation_euler = (math.radians(90), 0, 0)
    if mat:
        cu.materials.append(mat)
    return ob

SVG_PX = 0.000282222   # Blender's SVG importer: 1 px = 1/90 inch, and it flips Y against the viewBox height

def import_svg(path, px_m=0.001, origin_px=(0.0, 0.0), extrude_m=0.004, bevel_m=0.0005, mat=None, keep=None, upright=True):
    """Import an SVG (logo outlines) at px_m metres per SVG px, with SVG point origin_px at the world origin.
    Filled paths only: strokes import as hairline curves, so rebuild strokes in 3D. keep(obj) filters curves.
    Returns the curve objects (one per path), standing upright facing -Y."""
    bpy.ops.preferences.addon_enable(module='io_curve_svg')
    vb_h = float(re.search(r'viewBox="[\d.\-]+ [\d.\-]+ [\d.\-]+ ([\d.\-]+)"', open(path).read()).group(1))
    before = set(bpy.data.objects)
    bpy.ops.import_curve.svg(filepath=path)
    s = px_m / SVG_PX
    out = []
    for o in sorted((o for o in bpy.data.objects if o not in before and o.type == 'CURVE'), key=lambda o: o.name):
        if keep and not keep(o):
            bpy.data.objects.remove(o)
            continue
        o.data.extrude, o.data.bevel_depth, o.data.bevel_resolution = extrude_m / 2 / s, bevel_m / s, 3
        o.data.materials.clear()
        if mat:
            o.data.materials.append(mat)
        o.scale = (s, s, s)
        ox, oy = origin_px[0] * SVG_PX * s, (vb_h - origin_px[1]) * SVG_PX * s
        if upright:
            o.rotation_euler = (math.radians(90), 0, 0)
            o.location = (-ox, 0, -oy)
        else:
            o.location = (-ox, -oy, 0)
        out.append(o)
    return out

def liquid_level_nodes(level_from, level_to, f0, f1, wavelength=0.1, amplitude=0.002, period=3.2, ease='overshoot'):
    """Geometry nodes for a liquid inside a sphere mesh: z = min(z, level + travelling wave).
    Add to a UV sphere (radius slightly under the glass inner wall): ob.modifiers.new('lvl','NODES').node_group = ...
    Keep level_from >= -radius, and hide the object (scale ~0) while the vessel is meant to be empty."""
    ng = bpy.data.node_groups.new('LiquidLevel', 'GeometryNodeTree')
    ng.interface.new_socket(name='Geometry', in_out='INPUT', socket_type='NodeSocketGeometry')
    ng.interface.new_socket(name='Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = ng.nodes, ng.links
    gi, go, pos, sep, t = (N.new(k) for k in ('NodeGroupInput', 'NodeGroupOutput', 'GeometryNodeInputPosition',
                                               'ShaderNodeSeparateXYZ', 'GeometryNodeInputSceneTime'))
    L.new(pos.outputs['Position'], sep.inputs['Vector'])
    def op(kind, a, b=None, vb=0.0):
        m = N.new('ShaderNodeMath')
        m.operation = kind
        L.new(a, m.inputs[0])
        if b is not None:
            L.new(b, m.inputs[1])
        else:
            m.inputs[1].default_value = vb
        return m.outputs[0]
    sec = t.outputs['Seconds']
    w1 = op('SINE', op('ADD', op('MULTIPLY', sep.outputs['X'], vb=2 * math.pi / wavelength), op('MULTIPLY', sec, vb=2 * math.pi / period)))
    w2 = op('SINE', op('SUBTRACT', op('MULTIPLY', sep.outputs['Y'], vb=2 * math.pi / (wavelength * 0.7)), op('MULTIPLY', sec, vb=2 * math.pi / (period * 0.8))))
    lv = N.new('ShaderNodeValue')
    surf = op('ADD', lv.outputs[0], op('ADD', op('MULTIPLY', w1, vb=amplitude), op('MULTIPLY', w2, vb=amplitude * 0.45)))
    comb, sp = N.new('ShaderNodeCombineXYZ'), N.new('GeometryNodeSetPosition')
    L.new(sep.outputs['X'], comb.inputs['X'])
    L.new(sep.outputs['Y'], comb.inputs['Y'])
    L.new(op('MINIMUM', sep.outputs['Z'], surf), comb.inputs['Z'])
    L.new(gi.outputs[0], sp.inputs['Geometry'])
    L.new(comb.outputs[0], sp.inputs['Position'])
    ea, cmp, ss = N.new('GeometryNodeInputMeshEdgeAngle'), N.new('FunctionNodeCompare'), N.new('GeometryNodeSetShadeSmooth')
    cmp.data_type, cmp.operation, ss.domain = 'FLOAT', 'LESS_THAN', 'EDGE'
    cmp.inputs['B'].default_value = math.radians(35)        # crisp rim between wall and surface
    L.new(ea.outputs['Unsigned Angle'], cmp.inputs['A'])
    L.new(sp.outputs[0], ss.inputs['Geometry'])
    L.new(cmp.outputs[0], ss.inputs['Selection'])
    L.new(ss.outputs[0], go.inputs[0])
    lv.outputs[0].default_value = level_from
    animate(lv.outputs[0], 'default_value', f0, f1, level_from, level_to, ease=ease)
    return ng

# ---------------------------------------------------------------- lights / camera
def look_at(ob, target):
    target = Vector(target.location if hasattr(target, 'location') else target)
    ob.rotation_euler = (target - ob.location).to_track_quat('-Z', 'Y').to_euler()
    return ob

def _light(kind, name, loc, power, color):
    ld = bpy.data.lights.new(name, kind)
    ld.energy, ld.color = power, rgb(color)
    ob = link(bpy.data.objects.new(name, ld))
    ob.location = loc
    return ob

def area_light(name, loc, target=(0, 0, 0), power=50.0, color='#FFFFFF', size=0.5, size_y=None, spread_deg=180.0):
    """spread_deg 20-35 = honeycomb grid: lights the subject, not the floor."""
    ob = _light('AREA', name, loc, power, color)
    ob.data.shape, ob.data.size, ob.data.size_y, ob.data.spread = 'RECTANGLE', size, size_y or size, math.radians(spread_deg)
    return look_at(ob, target)

def light_only(light_ob, objects, name=None):
    """Light linking (Cycles): this light reaches only these objects, like a flag on set.
    Typical use: a rim light on a glass that must not wash the floor in front of it."""
    col = bpy.data.collections.new(name or light_ob.name + '_receivers')
    for o in objects:
        col.objects.link(o)
    light_ob.light_linking.receiver_collection = col
    return col

def point_light(name, loc, power=10.0, color='#FFFFFF', radius=0.05):
    ob = _light('POINT', name, loc, power, color)
    ob.data.shadow_soft_size = radius
    return ob

def spot_light(name, loc, target=(0, 0, 0), power=100.0, color='#FFFFFF', angle_deg=40, blend=0.4, radius=0.05):
    ob = _light('SPOT', name, loc, power, color)
    ob.data.spot_size, ob.data.spot_blend, ob.data.shadow_soft_size = math.radians(angle_deg), blend, radius
    return look_at(ob, target)

def add_empty(name, loc=(0, 0, 0)):
    e = link(bpy.data.objects.new(name, None))
    e.location = loc
    return e

def add_camera(name='Cam', loc=(0, -1, 0.3), target=(0, 0, 0), lens=50.0, fstop=2.8, focus=None):
    """Full-frame 36 mm sensor (fits the longer side). focus: distance (m) or an object/empty to animate."""
    cd = bpy.data.cameras.new(name)
    cd.lens, cd.sensor_fit, cd.sensor_width, cd.clip_start, cd.clip_end = lens, 'AUTO', 36.0, 0.01, 200
    cd.dof.use_dof = fstop is not None
    if fstop:
        cd.dof.aperture_fstop, cd.dof.aperture_blades = fstop, 7     # polygonal bokeh, like a real lens
    if isinstance(focus, (int, float)):
        cd.dof.focus_distance = focus
    elif focus is not None:
        cd.dof.focus_object = focus
    ob = link(bpy.data.objects.new(name, cd))
    ob.location = loc
    look_at(ob, target)
    bpy.context.scene.camera = ob
    return ob

def aim_camera(cam, target_empty):
    """The camera tracks an empty: animate (and shake) the empty, not the rotation."""
    c = cam.constraints.new('TRACK_TO')
    c.target, c.track_axis, c.up_axis = target_empty, 'TRACK_NEGATIVE_Z', 'UP_Y'
    return c

# ---------------------------------------------------------------- animation
def cubic_bezier(x1, y1, x2, y2):
    """CSS cubic-bezier -> f(t). Reuse the brand's own motion curves when it has them."""
    def bez(t, a, b): return 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3
    def f(x):
        if x <= 0: return 0.0
        if x >= 1: return 1.0
        lo, hi = 0.0, 1.0
        for _ in range(40):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if bez(mid, x1, x2) < x else (lo, mid)
        return bez((lo + hi) / 2, y1, y2)
    return f

EASE = {'linear': lambda t: t, 'standard': cubic_bezier(.4, 0, .2, 1), 'in_out': cubic_bezier(.65, 0, .35, 1),
        'out': cubic_bezier(.16, 1, .3, 1), 'in': cubic_bezier(.55, 0, 1, .45),
        'overshoot': cubic_bezier(.22, 1.3, .42, 1), 'settle': cubic_bezier(.65, 0, .2, 1),
        'pop': cubic_bezier(.2, 1.6, .4, 1)}

def fcurves_of(id_data):
    """Blender 5.x has no Action.fcurves: F-curves live in the slot's channelbag."""
    ad = id_data.animation_data
    if not ad or not ad.action:
        return []
    cb = anim_utils.action_get_channelbag_for_slot(ad.action, ad.action_slot)
    return list(cb.fcurves) if cb else []

def animate(target, path, f0, f1, v0, v1, ease='in_out'):
    """Bake an eased tween as one LINEAR key per frame: exact easing, no Bezier-handle surprises.
    target: object, light/camera data, or a node socket (path 'default_value'). Chain calls for holds."""
    e = EASE[ease] if isinstance(ease, str) else ease
    for f in range(f0, f1 + 1):
        k = e((f - f0) / max(1, f1 - f0))
        val = v0 + (v1 - v0) * k if not hasattr(v0, '__len__') else [a + (b - a) * k for a, b in zip(v0, v1)]
        setattr(target, path, val)
        target.keyframe_insert(data_path=path, frame=f)
    for fc in fcurves_of(target.id_data):
        for kp in fc.keyframe_points:
            kp.interpolation = 'LINEAR'

def add_shake(ob, path='location', strength=0.0012, scale=26.0, seed=1):
    """Handheld micro-shake with F-curve noise. With aim_camera, shake the aim empty's location."""
    if not fcurves_of(ob):
        ob.keyframe_insert(data_path=path, frame=bpy.context.scene.frame_start)
    for fc in fcurves_of(ob):
        if fc.data_path == path:
            n = fc.modifiers.new('NOISE')
            n.strength, n.scale, n.phase = strength, scale, seed * 7.3 + fc.array_index * 13.1

# ---------------------------------------------------------------- compositor / render
def setup_compositor(bloom=0.5, threshold=1.0, size=0.6, fog=0.0, dispersion=0.012):
    """Glare from real HDR values (before the view transform) + subtle lens dispersion.
    Blender 5.x: scene.compositing_node_group + NodeGroupOutput; Glare settings are input sockets,
    Strength and Size are 0..1 factors, menus take Title Case ('Bloom', 'Fog Glow', 'High')."""
    sc = bpy.context.scene
    ng = bpy.data.node_groups.new('Comp', 'CompositorNodeTree')
    sc.compositing_node_group = ng
    ng.interface.new_socket(name='Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    last = ng.nodes.new('CompositorNodeRLayers').outputs['Image']
    for kind, strength, thr, q in (('Bloom', bloom, threshold, 'High'), ('Fog Glow', fog, threshold * 2, 'Medium')):
        if strength:
            g = ng.nodes.new('CompositorNodeGlare')
            g.inputs['Type'].default_value, g.inputs['Quality'].default_value = kind, q
            g.inputs['Threshold'].default_value, g.inputs['Strength'].default_value, g.inputs['Size'].default_value = thr, strength, size
            ng.links.new(last, g.inputs['Image'])
            last = g.outputs['Image']
    if dispersion:
        ld = ng.nodes.new('CompositorNodeLensdist')
        ld.inputs['Type'].default_value = 'Radial'
        ld.inputs['Dispersion'].default_value = dispersion
        ld.inputs['Fit'].default_value = True
        ng.links.new(last, ld.inputs['Image'])
        last = ld.outputs['Image']
    ng.links.new(last, ng.nodes.new('NodeGroupOutput').inputs['Image'])
    return ng

def render_still(path, frame=None):
    sc = bpy.context.scene
    if frame is not None:
        sc.frame_set(frame)
    sc.render.filepath = path
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f'[still] {path} {time.time() - t:.1f}s', flush=True)

def render_frames(out_dir, start=None, end=None):
    """Resumable: frames already on disk are skipped, so a killed job restarts where it stopped."""
    sc = bpy.context.scene
    os.makedirs(out_dir, exist_ok=True)
    for f in range(sc.frame_start if start is None else start, (sc.frame_end if end is None else end) + 1):
        path = os.path.join(out_dir, f'{f:04d}.png')
        if os.path.exists(path) and os.path.getsize(path) > 0:
            continue
        sc.frame_set(f)
        sc.render.filepath = path
        t = time.time()
        bpy.ops.render.render(write_still=True)
        with open(os.path.join(out_dir, 'progress.log'), 'a') as fh:
            fh.write(f'{f} {time.time() - t:.1f}s\n')

def save_blend(path):
    """Packed, self-contained .blend: renders on any machine (GPU) with the same result.
    Frames go to '<name>_frames/' next to the .blend: blender -b shot.blend -a -- --cycles-device OPTIX"""
    name = os.path.splitext(os.path.basename(path))[0]
    bpy.context.scene.render.filepath = f'//{name}_frames/'   # one folder per shot: shots never overwrite each other
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True)
