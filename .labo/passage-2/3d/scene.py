"""Cardboard objects on a bar table under one lamp. Plan-oblique view: the camera looks straight down from the south with a
shifted lens, so every top face keeps its true plan (a circle stays a circle) and the south edge shows its thickness.
Units: 1 = 10 cm."""
import os, sys, math, json, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from lib3d import *
from mathutils import Matrix

def cam_oblique(largeur, hauteur=40.0, angle=38.0, centre=(0, 0)):
    """largeur: width of the plane z=0 seen by the frame. Returns the camera. Image x/y map linearly to world x/y at z=0;
    a point at height z moves up by z*tan(angle) in world units (minus a tiny perspective)."""
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('Cam'); cd.sensor_fit = 'HORIZONTAL'; cd.sensor_width = 36
    cd.lens = 36 * hauteur / largeur; cd.clip_end = 500; cd.clip_start = .1
    ob = link(bpy.data.objects.new('Cam', cd))
    dy = hauteur * math.tan(math.radians(angle))
    ob.location = (centre[0], centre[1] - dy, hauteur); ob.rotation_euler = (0, 0, 0)
    cd.shift_y = dy / largeur
    sc.camera = ob
    return ob

def image_socket(nt, path, vec, noncolor=False, interp='Cubic'):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path, check_existing=True); t.interpolation = interp; t.extension = 'MIRROR'
    if noncolor: t.image.colorspace_settings.name = 'Non-Color'
    nt.links.new(vec, t.inputs['Vector']); return t

def mat_carton(name='Carton', echelle=.24, gain=1.0, teinte=None, relief=.9):
    """Pulpboard: top printed colour from the texture, the cut edge darker and laminated."""
    m = mat_pbr(name, rough=.92, spec=.18); nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (echelle, echelle, echelle); mp.inputs['Location'].default_value = (.5, .5, 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    tex = image_socket(nt, HERE + '/tex/carton.png', mp.outputs[0]); rel = image_socket(nt, HERE + '/tex/carton-relief.png', mp.outputs[0], True)
    # edge: strata along z
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Normal'], sep.inputs[0])
    absz = nt.nodes.new('ShaderNodeMath'); absz.operation = 'ABSOLUTE'; L.new(sep.outputs['Z'], absz.inputs[0])
    seuil = nt.nodes.new('ShaderNodeMapRange'); seuil.inputs['From Min'].default_value, seuil.inputs['From Max'].default_value = .35, .85
    L.new(absz.outputs[0], seuil.inputs['Value'])
    mp2 = nt.nodes.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value = (2.2, 2.2, 95)
    L.new(tc.outputs['Object'], mp2.inputs['Vector'])
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.0; nz.inputs['Detail'].default_value = 5; L.new(mp2.outputs[0], nz.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .34, .68
    ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = hexcol('#8A7A5C'), hexcol('#D8C9A6')
    L.new(nz.outputs['Fac'], ramp.inputs['Fac'])
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; L.new(seuil.outputs['Result'], mix.inputs['Factor'])
    L.new(ramp.outputs['Color'], mix.inputs['A'])
    top = tex.outputs['Color']
    if teinte or gain != 1.0:
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
        L.new(top, mul.inputs['A']); c = rgb(teinte) if teinte else (1, 1, 1); mul.inputs['B'].default_value = (c[0] * gain, c[1] * gain, c[2] * gain, 1); top = mul.outputs['Result']
    L.new(top, mix.inputs['B']); L.new(mix.outputs['Result'], p.inputs['Base Color'])
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = relief; b.inputs['Distance'].default_value = .006
    L.new(rel.outputs['Color'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

def mat_carton_mur(name='CartonMur', echelle=.20, teinte=None, relief=.7):
    """The same board, box-projected: for models that stand up (walls, doors, counters). No strata: their cut edges are thin."""
    m = mat_pbr(name, rough=.92, spec=.18); nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (echelle,) * 3; mp.inputs['Location'].default_value = (.5, .5, .5)
    geo = nt.nodes.new('ShaderNodeNewGeometry'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs[0])
    def plus(a, b, k):
        q = nt.nodes.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; L.new(b, q.inputs[0]); q.inputs[1].default_value = k; L.new(a, q.inputs[2]); return q.outputs[0]
    com = nt.nodes.new('ShaderNodeCombineXYZ'); L.new(plus(sep.outputs['X'], sep.outputs['Y'], .37), com.inputs['X']); L.new(plus(sep.outputs['Z'], sep.outputs['Y'], .61), com.inputs['Y'])
    L.new(com.outputs[0], mp.inputs['Vector'])
    tex = image_socket(nt, HERE + '/tex/carton.png', mp.outputs[0]); rel = image_socket(nt, HERE + '/tex/carton-relief.png', mp.outputs[0], True)
    top = tex.outputs['Color']
    if teinte:
        mul = nt.nodes.new('ShaderNodeMix'); mul.data_type, mul.blend_type = 'RGBA', 'MULTIPLY'; mul.inputs['Factor'].default_value = 1
        L.new(top, mul.inputs['A']); mul.inputs['B'].default_value = hexcol(teinte); top = mul.outputs['Result']
    L.new(top, p.inputs['Base Color'])
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = relief; b.inputs['Distance'].default_value = .006
    L.new(rel.outputs['Color'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

def mat_table(echelle=.052, rough=.62):
    m = mat_pbr('Table', rough=.55, coat=.0, coat_rough=.35, spec=.035); nt = m.node_tree; p = nt.nodes['Principled BSDF']; L = nt.links
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (echelle, echelle * 1.5, 1); mp.inputs['Location'].default_value = (.5, .37, 0)
    L.new(tc.outputs['Object'], mp.inputs['Vector'])
    tex = image_socket(nt, HERE + '/tex/table.png', mp.outputs[0]); rel = image_socket(nt, HERE + '/tex/table-relief.png', mp.outputs[0], True)
    L.new(tex.outputs['Color'], p.inputs['Base Color'])
    b = nt.nodes.new('ShaderNodeBump'); b.inputs['Strength'].default_value = .35; b.inputs['Distance'].default_value = .01
    L.new(rel.outputs['Color'], b.inputs['Height']); L.new(b.outputs['Normal'], p.inputs['Normal'])
    return m

def table(catcher=False, taille=120):
    bpy.ops.mesh.primitive_plane_add(size=taille); ob = bpy.context.object; ob.name = 'Table'; ob.data.materials.append(mat_table())
    if catcher: ob.is_shadow_catcher = True
    return ob

def lampe(cible=(0, 0, 0), loc=(-4.5, 8.0, 13), power=5200, rayon=.75, angle=38, blend=1.0, couleur='#FFEBD2'):
    """One lamp, up north and a little west: shadows fall to the south-east, the cut edge stays in shade."""
    return spot_light('Lampe', loc, target=cible, power=power, color=couleur, angle_deg=angle, blend=blend, radius=rayon)

def ambiance(bleu=260, hdri=.10, appoint=120):
    """The dark room: a faint blue fill from the south, and a warm card that opens the cut edges."""
    world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=hdri, rotation_deg=60)
    area_light('Ciel', (6, -16, 14), target=(0, 0, 0), power=bleu, color='#8FA8FF', size=16, spread_deg=170)
    area_light('Appoint', (1.5, -9, 2.2), target=(0, 0, 0), power=appoint, color='#FFD9A8', size=5, spread_deg=80)

def disque(r=1.0, ep=.062, z=0.0, mat=None, nom='Disque', biseau=.012, verts=256):
    ob = add_disc(nom, r, ep, mats=[mat or mat_carton()], verts=verts, edge=0)
    m = ob.modifiers.new('b', 'BEVEL'); m.width = biseau; m.segments = 3; m.limit_method = 'ANGLE'; m.angle_limit = math.radians(40)
    ob.location.z = z + ep / 2
    return ob

def rendu(path, w, h, samples=96, transparent=False, exposure=0.0, look='AgX - Medium High Contrast', depth='8'):
    sc = bpy.context.scene
    setup_cycles('final', look=look, exposure=exposure, motion_blur=False)
    sc.cycles.samples = samples; sc.cycles.adaptive_threshold = .02; sc.cycles.use_animated_seed = False
    sc.render.resolution_x, sc.render.resolution_y = w, h; sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'; sc.render.image_settings.color_depth = depth
    render_still(path)
