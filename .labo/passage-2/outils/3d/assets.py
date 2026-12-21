import sys; from paris import *
ANGLE = 38.0
def proj(X, Y, Z, w, h, largeur, H, cy=0.0, cx=0.0):
    dy = H * math.tan(math.radians(ANGLE)); s = H / (H - Z)
    x = (X - cx) * s; y = (Y - (cy - dy)) * s - dy
    return (w / 2 + x / largeur * w, h / 2 - y / largeur * w)
def lum_paris():
    lampe(cible=(-.4, .6, 0), loc=(-4.2, 14.4, 17), power=30000, rayon=1.5, angle=48); ambiance(bleu=520, appoint=330)
def lum_disque():
    lampe(cible=(0, .05, 0), loc=(-1.0, 4.0, 4.6), power=2350, rayon=.42, angle=54); ambiance(bleu=420, appoint=240)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; quoi, w, h, s = a[0], int(a[1]), int(a[2]), int(a[3])
    reset_scene(res=(w, h))
    if quoi == 'carton':
        table(catcher=True); lum_disque(); disque(); cam_oblique(2.4, hauteur=40, centre=(0, -.10)); rendu('rendus/carton.png', w, h, s, transparent=True, exposure=float(a[4]))
    if quoi == 'carton-table':
        table(); lum_disque(); disque(); cam_oblique(5.2, hauteur=40, centre=(.06, -.10)); rendu('carton-table.png', w, h, s, exposure=float(a[4]))
    if quoi == 'table':
        table(); lampe(cible=(0, .15, 0), loc=(-.7, 4.6, 6.2), power=4200, rayon=.5, angle=58); ambiance(bleu=240, appoint=0); cam_oblique(float(a[5]), hauteur=40, centre=(.0, 0)); rendu('rendus/table.png', w, h, s, exposure=float(a[4]))
    if quoi == 'paris':
        table(catcher=True); lum_paris(); paris(); cam_oblique(10.8, hauteur=90, centre=(.1, -.15)); rendu('rendus/paris.png', w, h, s, transparent=True, exposure=float(a[4]))
    if quoi == 'paris-table':
        table(); lum_paris(); paris(); cam_oblique(14.0, hauteur=90, centre=(.1, -.15)); rendu('paris-table.png', w, h, s, exposure=float(a[4]))
