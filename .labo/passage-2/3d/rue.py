"""A street of bars at night, cut in cardboard: four fronts, their signs blank; three sleep, one is open, its screen on.
rue.py -- <large|haut> out w h samples exposure"""
from bar import *
def arche(x0, z0, x1, z1, seg=18):
    """An opening with a round top."""
    r = (x1 - x0) / 2; cx, cz = (x0 + x1) / 2, z1 - r; return [(x0, z0), (x1, z0)] + [(cx + r * math.cos(math.pi * i / seg), cz + r * math.sin(math.pi * i / seg)) for i in range(seg + 1)]
def anneau(b, pts_out, pts_in, mat='f', ep=.028): return b.planche('Arc', pts_out, ep, -b.W / 2, -b.ep - ep, 0, mat, trous=[pts_in], biseau=.005)
def raye(m, art, echelle=.24): return mat_imprime(nom('Raye'), None, rainures=art, prof=.03, teinte=m)
def volets(b, t, mv, l=.17):
    x0, z0, x1, z1 = t
    for x in (x0 - l - .02, x1 + .02): b.planche('Volet', R4((0, 0, l, z1 - z0 + .02)), .024, -b.W / 2 + x, -b.ep - .026, z0 - .01, mv, biseau=.004)
def rampant(b, W1, W2, h, z, incl, mat, trous=(), y=None):
    """A sloping roof board (a Paris roof): W1 at the gutter, W2 at the ridge."""
    o = b.planche('Rampant', [(-W1 / 2, 0), (W1 / 2, 0), (W2 / 2, h), (-W2 / 2, h)], .05, 0, 0, z, mat, trous=trous); o.rotation_euler.x = math.radians(90 - incl); o.location.y = (-b.ep if y is None else y) + .05; return o
def lucarne(b, x, z, y, m):
    b.planche('Lucarne', [(-.17, 0), (.17, 0), (.17, .36), (0, .47), (-.17, .36)], .05, x, y, z, 'c', trous=[R4((-.095, .06, .095, .32))]); b.bloc('JoueL', x, y + .20, z + .17, .30, .32, .34, 'mf', .004)
    for s in (-1, 1): o = b.bloc('ToitL', x + s * .095, y + .13, z + .425, .235, .48, .022, 'm', .004); o.rotation_euler.y = math.radians(s * 32)
def ferme_a(m, x):
    """Two floors, a pleated awning, shutters, a roof with two dormers."""
    b = Bar(m, x); W, H = 2.95, 3.12; p = (1.98, .06, 2.62, 1.50); v = (.26, .46, 1.72, 1.50); hauts = [(.38 + i * .84, 2.32, .38 + i * .84 + .50, 2.92) for i in range(3)]
    b.mur(W, H, [p, v] + hauts); b.salle(prof=1.3, allumee=False); b.carreaux(v, 4, .72); b.cadre(v); b.cadre(p, bas=False); b.appui(v); b.soubassement(v); b.porte(p, 0, gauche=False); b.seuil(p)
    b.store(.16, 1.84, 1.72, sort=.40, chute=.22, plis=17); b.enseigne(.16, 1.78, W - .16, 2.12); b.bloc('Bandeau', 0, -.09, 2.20, W + .06, .07, .04, 'mf'); mv = raye('#D9C79E', 'volet-trait')
    for t in hauts: b.carreaux(t, 2, .60); b.appui(t, 'm'); volets(b, t, mv, .15)
    b.corniche(H, dents=False); z = H + .05; rampant(b, W + .04, W - .30, .74, z, 20, raye('#CDB98E', 'ardoise-trait'))
    for xl in (-.62, .62): lucarne(b, xl, z + .06, -.02, m)
    b.bloc('Faite', 0, .62, z + .70, W - .30, 1.0, .04, 'm'); b.bloc('Cheminee', 1.02, .55, z + .90, .30, .22, .40, 'mf'); [b.bloc('Mitron', .94 + i * .08, .55, z + 1.13, .045, .045, .08, 'mk', .004) for i in range(3)]; return b
def ferme_b(m, x):
    """Narrow, arched, a round sign on a bracket."""
    b = Bar(m, x); W, H = 2.30, 3.06; p = arche(.26, .06, .92, 1.74); v = arche(1.14, .50, 2.04, 1.74); h = [arche(.40 + i * .92, 2.10, .40 + i * .92 + .58, 2.80, 12) for i in range(2)]
    b.mur(W, H, [p, v] + h); b.salle(prof=1.3, allumee=False); e = .05; anneau(b, arche(.26 - e, .06, .92 + e, 1.74 + e), p); anneau(b, arche(1.14 - e, .50 - e, 2.04 + e, 1.74 + e), v); b.appui((1.14, .50, 2.04, 1.74)); b.soubassement((1.14, .50, 2.04, 1.74)); b.seuil((.26, .06, .92, 1.74))
    b.carreaux((1.14, .50, 2.04, 1.74), 3, .56); b.porte((.26, .06, .92, 1.74), 0)
    for t in h: anneau(b, [(a, c) for a, c in arche(min(q[0] for q in t) - .035, 2.10, max(q[0] for q in t) + .035, 2.835, 12)], [(a, c + .012 if c < 2.11 else c) for a, c in t], ep=.02); b.carreaux((min(q[0] for q in t), 2.10, max(q[0] for q in t), 2.80), 2, .5)
    b.bloc('Bandeau', 0, -.08, 1.93, W + .04, .06, .05, 'mf'); b.corniche(H, dents=True)
    g = main_levee([(0, 0), (W, 0), (W, .16), (W * .72, .22), (W / 2, .46), (W * .28, .22), (0, .16)], .004, .3, 7); b.planche('Fronton', g, .055, -W / 2, -.10, H + .05, 'c')
    b.bloc('Potence', -.09, -.30, 2.02, .026, .46, .026, 'mk', .004); d = piece(nom('Rond'), main_levee(cercle(.215, 72), .003, .08, 3), .045, m['p'], biseau=.007); d.rotation_euler = (math.radians(90), 0, math.radians(62)); d.location = (-.09, -.40, 1.76); b.dans(d); return b
def ouvert(m, x, lum=44, H=2.78, sign=(2.12, 2.58), art=None, angle=52):
    """The one that shows the match: the model of the home page, its sign a little taller."""
    b = Bar(m, x); W = 3.60; p, vg, vd = (1.36, .06, 2.06, 1.62), (.24, .52, 1.16, 1.62), (2.26, .52, 3.36, 1.62); t = [(.24, 1.78, 1.16, 1.98), (1.36, 1.78, 2.06, 1.98), (2.26, 1.78, 3.36, 1.98)]
    b.mur(W, H, [p, vg, vd] + t)
    for v in (vg, vd): b.carreaux(v, 3, .70); b.cadre(v); b.appui(v); b.soubassement(v)
    for v in t: b.cadre(v, .028, .018, 'c')
    b.cadre(p, bas=False); b.seuil(p); b.enseigne(.12, sign[0], W - .12, sign[1], ep=.06, art=art); b.corniche(H - .02); b.porte(p, angle)
    b.salle(prof=2.5, lum=lum, ecran=(-.96, .90, 1.02, .582), image=ART + 'terrain.png', nits=2.0, suspensions=((.35, 1.15, 1.98), (1.35, 1.15, 1.98))); return b
def ferme_c(m, x):
    """A gable and a wide window with small panes; the door is on the right."""
    b = Bar(m, x); W, H = 2.75, 2.62; p = (1.94, .06, 2.52, 1.56); v = (.24, .48, 1.70, 1.56); rond = [(W / 2 + .20 * math.cos(2 * math.pi * i / 40), 3.10 + .20 * math.sin(2 * math.pi * i / 40)) for i in range(40)]
    b.mur(W, H, [p, v, rond], contour=[(0, 0), (W, 0), (W, H), (W * .80, H), (W * .80, H + .34), (W * .66, H + .34), (W * .66, H + .70), (W * .5, H + .98), (W * .34, H + .70), (W * .34, H + .34), (W * .20, H + .34), (W * .20, H), (0, H)]); b.salle(prof=1.3, allumee=False)
    b.carreaux(v, 5, None); [b.bloc('Traverse', -W / 2 + .97, .004, .48 + 1.08 * k / 3, 1.46, .022, .022, 'm', .003) for k in (1, 2)]; b.cadre(v); b.cadre(p, bas=False); b.appui(v); b.soubassement(v); b.porte(p, 0, gauche=False, bas=.55); b.seuil(p)
    b.enseigne(.22, 1.86, W - .22, 2.26, pts=adoucir_enseigne(W - .44, .40)); b.bloc('Bandeau', 0, -.085, 2.46, W + .04, .06, .05, 'mf'); o = b.planche('Oeil', [(W / 2 + .26 * math.cos(2 * math.pi * i / 48), 3.10 + .26 * math.sin(2 * math.pi * i / 48)) for i in range(48)], .026, -W / 2, -.081, 0, 'f', trous=[rond])
    for q, z in ((.10, H), (.90, H), (.27, H + .34), (.73, H + .34)): b.bloc('Chaperon', -W / 2 + W * q, -.03, z + .018, W * (.20 if q in (.10, .90) else .14) + .04, .14, .036, 'mf', .005)
    return b
def adoucir_enseigne(w, h, c=.07): x, y = w / 2, h / 2; return [(x - c, y), (-x + c, y), (-x, y - c), (-x, -y + c), (-x + c, -y), (x - c, -y), (x, -y + c), (x, y - c)]
def trottoir(m, x0, x1, prof=.98):
    o = piece('Trottoir', rect(x1 - x0, prof + 1.6, .01, 2), .085, mat_imprime('Dalles', None, rainures='dalle-trait', prof=.02, teinte='#EADBB8', decalage=(.4, .2)), biseau=.012, boite=(-9.5, -(prof + 1.6) / 2, 9.5, -(prof + 1.6) / 2 + 1.9)); o.location = ((x0 + x1) / 2, -prof + (prof + 1.6) / 2, 0); return o
def potelet(x, y, m, z=.085):
    a = disque(r=.030, ep=.42, z=z, mat=m['mf'], nom=nom('Potelet'), biseau=.004, verts=28); a.location.x, a.location.y = x, y; bpy.ops.mesh.primitive_uv_sphere_add(radius=.050, location=(x, y, z + .45), segments=24, ring_count=14); s = bpy.context.object; s.data.materials.append(m['m']); shade_smooth(s)
def reverbere(x, y, m, z=.085, h=2.72):
    for r, e, zz in ((.12, .05, z), (.075, .16, z + .05), (.030, h, z + .2)): d = disque(r=r, ep=e, z=zz, mat=m['mf'], nom=nom('Mat'), biseau=.005, verts=36); d.location.x, d.location.y = x, y
    boite(nom('Bras'), x, y, z + h - .02, .34, .026, .026, m['mf'], .004); zt = z + h + .20
    for r1, r2, e, zz in ((.075, .135, .30, zt + .17), (.17, .03, .13, zt + .385)):
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=r1, radius2=r2, depth=e, location=(x, y, zz)); o = bpy.context.object; o.name = nom('Lanterne'); o.data.materials.append(m['m'])
def rue(lum=44):
    m = matieres(); trottoir(m, -9.5, 9.5); g = .035; x = -6.9; bars = {}
    for k, W, f in (('a', 2.95, ferme_a), ('b', 2.30, ferme_b), ('ouvert', 3.60, ouvert), ('c', 2.75, ferme_c)): bars[k] = f(m, x + W / 2) if k != 'ouvert' else f(m, x + W / 2, lum); x += W + g
    b = bars['ouvert']; b.flaque(x=.05, y=1.5, z=1.60, cible=(-.35, -2.6), p=1250, angle=70, r=.09)
    for px in (-6.4, -5.5, -4.6, -3.7, .15, 1.05, 2.65, 3.55, 4.45): potelet(px, -.86, m)
    reverbere(5.28, -.45, m, h=2.35); b.terrasse(.98, -.50, angle=8); return bars
def lune(x=3.45, y=.6, z=4.55, r=.40):
    """The moon of this street is a coaster on a thread."""
    d = piece('Lune', main_levee(cercle(r, 96), .002, .1, 2), .028, mat_imprime('MLune', 'lune', satin=.1), biseau=.006); d.rotation_euler = (math.radians(90), math.radians(-7), 0); d.location = (x, y, z); f = disque(r=.004, ep=3.0, z=z + r - .01, mat=mat_pbr('FilLune', base='#CFC3A8', rough=.9), nom='FilLune', biseau=0, verts=8); f.location.x, f.location.y = x, y; return d
def eclairage(lune=200, cle=260, hdri=.035):
    world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=hdri, rotation_deg=200)
    area_light('Lune', (-9, -9, 9.5), target=(-1.5, 0, 1.4), power=lune, color='#8FA8FF', size=3.2, spread_deg=110); area_light('LuneD', (10, -6, 6), target=(3, 0, 1.6), power=lune * .30, color='#8FA8FF', size=4, spread_deg=110)
    spot_light('Lampe', (-4.5, -8.0, 9.0), target=(.6, .1, 1.3), power=cle, color='#FFE9CF', angle_deg=62, blend=1.0, radius=.8)
if __name__ == '__main__':
    a = args(); quoi, out, w, h, s, ex = a[0], a[1], int(a[2]), int(a[3]), int(a[4]), float(a[5]); L = json.loads(a[6]) if len(a) > 6 else {}; reset_scene(res=(w, h)); table_fine(); bars = rue(L.pop('lum', 44)); lune() if L.pop('mois', 1) else None; eclairage(**L)
    if quoi == 'large': cam = add_camera('Cam', loc=(-.5, -21.5, 3.9), target=(-.95, 0, 1.55), lens=57, fstop=None)
    else: cam = add_camera('Cam', loc=(.15, -21.5, 3.9), target=(.62, 0, 1.36), lens=128, fstop=None)
    j = {k: b.coins() for k, b in bars.items() if hasattr(b, 'panneau')}; print('COINS', json.dumps(j)); rendu(out, w, h, s, exposure=ex)
