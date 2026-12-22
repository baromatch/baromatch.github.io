"""The cardboard Paris without its two islands: at this scale they touched the left bank and chewed it. The Seine is one clean band again.
paris_net.py -- out w h samples exposure [x0 y0 x1 y1 of the frame, 0..1]: same table, lamp and eye as assets.py paris."""
from assets import *
import paris as P
P.iles = lambda: []
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; out, w, h, s, ex = a[0], int(a[1]), int(a[2]), int(a[3]), float(a[4]); reset_scene(res=(w, h)); table(catcher=True); lum_paris(); P.paris(); cam_oblique(10.8, hauteur=90, centre=(.1, -.15)); r = bpy.context.scene.render
    if len(a) > 5: x0, y0, x1, y1 = map(float, a[5:9]); r.use_border = r.use_crop_to_border = True; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = x0, x1, 1 - y1, 1 - y0
    r.threads_mode = 'FIXED'; r.threads = int(os.environ.get('FILS', 2)); rendu(out, w, h, s, transparent=True, exposure=ex)
