"""The bar of the home page, its sign ready for a name: enseigne.py -- <nom|vide> out w h samples exposure"""
from rue import *
if __name__ == '__main__':
    a = args(); quoi, out, w, h, s, ex = a[0], a[1], int(a[2]), int(a[3]), int(a[4]), float(a[5]); L = json.loads(a[6]) if len(a) > 6 else {}; reset_scene(res=(w, h)); fils(); table_fine(); m = matieres()
    b = ouvert(m, 0, L.get('lum', 40), H=2.92, sign=(2.10, 2.68), art=ART + 'enseigne-ton-bar.png' if quoi == 'nom' else None, angle=50); trottoir(m, -2.02, 2.02, prof=1.0); b.terrasse(1.18, -.52, angle=10); b.lampes((-1.15, 0, 1.15), p=L.get('lampes', 24))
    for px in (-1.86, -.98, 1.86): potelet(px, -.90, m)
    b.flaque(x=.05, y=1.5, z=1.60, cible=(-.75, -2.5), p=L.get('flaque', 950), angle=70, r=.09); world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=.04, rotation_deg=200)
    spot_light('Lampe', (-5.0, -7.4, 7.6), target=(0, .1, 1.5), power=L.get('cle', 2300), color='#FFEBCB', angle_deg=36, blend=1.0, radius=.7); area_light('Lune', (6, -7, 6), target=(0, 0, 1), power=110, color='#8FA8FF', size=5, spread_deg=120)
    cam = add_camera('Cam', loc=(-1.9, -12.4, L.get('z', 3.2)), target=(-.05, -.10, 1.42), lens=L.get('focale', 60), fstop=None); cam.data.shift_x = L.get('dx', -.192); cam.data.shift_y = L.get('dy', -.026); bpy.context.view_layer.update()
    j = {'taille': [1200, 630], 'coins': b.coins(), 'coins_px': [[round(x * 12, 1), round(y * 6.3, 1)] for x, y in b.coins()], 'proportion': [3.36, .58]}; json.dump(j, open('rendus/enseigne.json', 'w'), indent=1); print('COINS', json.dumps(j)); rendu(out, w, h, s, exposure=ex)
