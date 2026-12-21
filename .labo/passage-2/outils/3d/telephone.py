"""The maker's prototype: a phone cut in cardboard, five boards glued one on the other, its window blank. telephone.py -- out w h samples exposure"""
from objets import *
W, H, R, FW, FH = 1.56, 3.20, .27, 1.30, 2.812     # body, corner, window (the app's screen, 600 x 1298); the pencil lines (dessins.mjs) use the same
EP, N = .058, 5
def fente(l, h, cx, cy): return list(reversed(rect(l, h, h / 2 - .0005, 8, cx, cy)))
def telephone():
    r = random.Random(12); obs = []
    for i in range(N - 1):
        dernier = i == N - 2; m = mat_imprime(f'T{i}', None, decalage=(i * .19, i * .31), teinte='#FFFDF8' if dernier else None, gain=1.10 if dernier else 1.0, tranche='#B08F62' if i == 1 else None)
        o = piece(f'Couche{i}', main_levee(rect(W, H, R, 14), .006, .22, i + 3), EP, m, biseau=.008, z=i * EP); poser(o, r.uniform(-.020, .020), (-.022, .016, -.012, .010)[i], r.uniform(-.45, .45)); obs.append(o)
    # the top board: a frame; its window, a slit for the voice, a punched hole for the eye; its south-west corner comes unglued a little
    def coin(x, y): t = max(0.0, (-x / W + .5) + (-y / H + .5) - 1.60); return .80 * t ** 2
    cadre = piece('Cadre', main_levee(rect(W, H, R, 14), .005, .22, 9), EP, mat_imprime('TCadre', 'crayon-telephone', decalage=(.41, .07), relief=.9, teinte='#F3E7CC'), biseau=.008, maille=.10, forme=coin,
                  trous=[rect(FW, FH, .035, 4), rect(.26, .026, .012, 8, -.02, H / 2 - .095), cercle(.026, 28, .20, H / 2 - .095)], boite=(-W / 2, -H / 2, W / 2, H / 2), z=(N - 1) * EP)
    obs.append(cadre)
    # the side buttons: two slips of board pushed between the layers
    for y, l, z in ((.52, .30, 2), (.02, .52, 2)):
        b = piece(f'Bouton{y}', main_levee(rect(.12, l, .018, 4), .003, .2, int(l * 50)), EP, mat_imprime(f'B{y}', None, decalage=(y, l), teinte='#EADCBB'), biseau=.008, z=z * EP); b.location.x = -W / 2 - .008; b.location.y = y; obs.append(b)
    return obs
def fenetre():
    zt, zf = N * EP, (N - 1) * EP; a, b = image_de((-FW / 2, FH / 2, zf)), image_de((FW / 2, -FH / 2, zt)); return {'x': round(a[0], 2), 'y': round(a[1], 2), 'l': round(b[0] - a[0], 2), 'h': round(b[1] - a[1], 2)}
if __name__ == '__main__':
    a = args(); w, h, s = int(a[1]), int(a[2]), int(a[3]); reset_scene(res=(w, h)); table(catcher=True); obs = telephone()
    lampe(cible=(0, .1, 0), loc=(-2.4, 5.4, 5.2), power=4300, rayon=.40, angle=56); ambiance(bleu=420, appoint=240)
    cam_oblique(2.68, hauteur=40, centre=(.02, .055)); bpy.context.view_layer.update()
    json.dump({'taille': [700, 1000], 'ecran': fenetre(), 'telephone': boite_de(*obs), 'rayon_ecran_px': round(.035 / 2.68 * 700, 1)}, open('rendus/telephone.json', 'w'), indent=1); print(open('rendus/telephone.json').read())
    rendu(a[0], w, h, s, transparent=True, exposure=float(a[4]))
