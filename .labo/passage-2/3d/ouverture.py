"""The bar front, its door opening: eight frames for a stop-motion driven by the scroll. ouverture.py -- <prefix> w h samples angle [angle...]"""
import sys; from facade import *
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; pre, w, h, s = a[0], int(a[1]), int(a[2]), int(a[3]); region = None
    for ang in a[4:]:
        reset_scene(res=(w, h)); table(); piv = facade(float(ang), lum=48)
        world_setup('#0A0B10', hdri=bundled_hdri('night'), hdri_strength=.04, rotation_deg=200)
        spot_light('Lampe', (-5.5, -7.0, 8.0), target=(0, .2, 1.0), power=3000, color='#FFEBCB', angle_deg=40, blend=1.0, radius=.7)
        area_light('Lune', (6, -7, 6), target=(0, 0, 1), power=110, color='#8FA8FF', size=5, spread_deg=120)
        # the light that comes out of the door, on the table in front of it
        spot_light('Flaque', (.05, 1.5, 1.55), target=(-.25, -2.4, 0), power=1100, color='#FFE0B8', angle_deg=66, blend=.5, radius=.10)
        add_camera('Cam', loc=(-1.15, -10.6, 4.1), target=(0.0, -.45, .86), lens=71, fstop=None)
        rendu(f'{pre}-{ang}.png', w, h, s, exposure=.45)
