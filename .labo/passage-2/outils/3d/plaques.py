"""Plates for the pictures that travel (1200 x 630): the same table, lamp and blank cardboard, with the exact place of each top face
printed in plaques.json, so that the generator prints on them."""
import sys; from assets import *
W, Hh = 1200, 630
def cercle(o, larg, H, c=(0, 0)):
    v = o.matrix_world @ Vector((0, 0, .031)); x, y = proj(v.x, v.y, v.z, W, Hh, larg, H, c[1], c[0]); s = H / (H - v.z)
    return [round(x, 1), round(y, 1), round(s / larg * W, 1)]
def lampe_sur(x, y, p=1.0): lampe(cible=(x, y, 0), loc=(x - 1.0, y + 4.2, 5.2), power=2900 * p, rayon=.5, angle=60, blend=1.0); ambiance(bleu=300, appoint=200)
def un(px=905, py=322, r=292):
    larg = W / r; d = disque(); d.location.x = (px - 600) / r; d.location.y = (315 - py) / r - .048 + 0; d.rotation_euler.z = 1.1
    lampe_sur(d.location.x - .15, d.location.y + .1); cam_oblique(larg, hauteur=40); return larg, [d]
def deux(r=168):
    larg = W / r; ds = []
    a = disque(nom='A'); a.location.x, a.location.y = (752 - 600) / r, (315 - 198) / r - .048
    b = disque(nom='B'); b.location.x, b.location.y = (1008 - 600) / r, (315 - 430) / r - .048; b.rotation_euler.z = 2.2
    lampe_sur(1.55, .0, 1.25); cam_oblique(larg, hauteur=40); return larg, [a, b]
def trois(r=150):
    larg = W / r; ps = ((742, 170), (1042, 192), (878, 450)); ds = []
    for i, (x, y) in enumerate(ps):
        d = disque(nom=f'D{i}'); d.location.x, d.location.y = (x - 600) / r, (315 - y) / r - .048; ds.append(d)
    for i, d in enumerate(ds): d.rotation_euler.z = i * 1.9
    lampe_sur(1.95, .05, 1.6); cam_oblique(larg, hauteur=40); return larg, ds
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:]; quoi, k, s = a[0], float(a[1]), int(a[2]); reset_scene(res=(W, Hh)); table()
    f = 'rendus/plaque-%s.png' % quoi
    if quoi in ('un', 'deux', 'trois'):
        larg, ds = {'un': un, 'deux': deux, 'trois': trois}[quoi](); bpy.context.view_layer.update()
        try: j = json.load(open('plaques.json'))
        except Exception: j = {}
        j[quoi] = [cercle(d, larg, 40) for d in ds]; json.dump(j, open('plaques.json', 'w')); print('CERCLES', quoi, j[quoi])
    if quoi == 'paris':
        lum_paris(); paris(); cam_oblique(17.6, hauteur=90, centre=(-3.95, -.12))
    rendu(f, int(W * k), int(Hh * k), s, exposure=.45)
