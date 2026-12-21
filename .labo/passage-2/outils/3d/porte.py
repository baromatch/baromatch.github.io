"""The bar from the pavement, at night, its door wide open: one goes in with the eyes, the match is in the doorway, one stool is amber (the
visitor's place), the nights kept hang on the wall. For « À propos ». porte.py -- out w h samples exposure [json]"""
from rue import *
def facade_ouverte(m, L):
    b = Bar(m, 0); W, H = 3.60, 2.84; p, vg, vd = (1.40, .06, 2.14, 1.66), (.22, .50, 1.20, 1.66), (2.34, .50, 3.38, 1.66); t = [(.22, 1.80, 1.20, 1.99), (1.40, 1.80, 2.14, 1.99), (2.34, 1.80, 3.38, 1.99)]
    b.mur(W, H, [p, vg, vd] + t)
    for v in (vg, vd): b.carreaux(v, 2, .76, l=.020); b.cadre(v); b.appui(v); b.soubassement(v)
    for v in t: b.cadre(v, .026, .016, 'c')
    b.cadre(p, bas=False); b.seuil(p); b.enseigne(.12, 2.11, W - .12, 2.61, ep=.06); b.corniche(H - .02); b.porte(p, L.get('angle', 106)); b.lampes((-1.15, 0, 1.15), p=L.get('lampes', 20), bulbe=14)
    m['comptoir'] = mat_carton_mur('MurComptoir', teinte='#F3EAD6'); b.comptoir = 'comptoir'
    b.salle(prof=2.5, lum=L.get('lum', 40), comptoir=(.36, 1.70, 2.35), tabourets=(), ecran=(-.095, 1.285, .90, .514), image=ART + 'terrain.png', nits=L.get('ecran', 1.5), suspensions=((.92, 1.30, 1.46),), bulbe=20)
    m['ambre'] = mat_carton_mur('Ambre', teinte='#F0B41A')
    for i, x in enumerate((-.09, .62, 1.14, -.62)):
        for r, e, z, mt in ((.135, .045, .57, 'm'), (.022, .57, 0, 'mf'), (.095, .022, .03, 'mf')): d = disque(r=r, ep=e, z=z, mat=m['ambre' if i == 0 else mt], nom=nom('Tab'), biseau=.004, verts=56); d.location.x = x; d.location.y = 1.22; b.dans(d)
    for i in range(6): d = piece(nom('Souvenir'), cercle(.118, 64), .02, mat_imprime(nom('MS'), f'mur-{i + 1}', decalage=(i * .13, .2), gain=1.0), biseau=.004); d.rotation_euler = (math.radians(90), math.radians((-7, 4, -3, 5, -6, 3)[i]), 0); d.location = (-1.60 + (i % 3) * .285, 2.47, 1.40 - (i // 3) * .285); b.dans(d)
    return b
if __name__ == '__main__':
    a = args(); out, w, h, s, ex = a[0], int(a[1]), int(a[2]), int(a[3]), float(a[4]); L = json.loads(a[5]) if len(a) > 5 else {}; reset_scene(res=(w, h)); fils(); table_fine(spec=.045); m = matieres(); b = facade_ouverte(m, L); trottoir(m, -4.6, 4.6, prof=1.02)
    for px in (-1.42, 1.42): potelet(px, -.90, m)
    b.flaque(x=-.02, y=1.0, z=1.70, cible=(-.03, -1.9), p=L.get('flaque', 520), angle=84, r=.08); world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=.03, rotation_deg=200)
    spot_light('Lampe', (-4.6, -7.6, 7.2), target=(0, .1, 1.6), power=L.get('cle', 1000), color='#FFEBCB', angle_deg=36, blend=1.0, radius=.6); area_light('Lune', (6, -7, 6), target=(0, 0, 1), power=L.get('lune', 60), color='#8FA8FF', size=5, spread_deg=120)
    cam = add_camera('Cam', loc=(L.get('x', .20), -9.2, L.get('z', 1.60)), target=(0, 0, L.get('z', 1.60)), lens=66, fstop=None); cam.data.shift_y = -.175; bpy.context.view_layer.update()
    j = {'taille': [w, h], 'coins': b.coins()}; json.dump(j, open('rendus/porte-ouverte.json', 'w'), indent=1); print('COINS', json.dumps(j)); rendu(out, w, h, s, exposure=ex)
