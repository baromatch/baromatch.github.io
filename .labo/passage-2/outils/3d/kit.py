"""The press kit, laid flat on the table: kit.py -- <large|haut> w h samples [exposure]"""
from objets import *
def carte(nom, w, h, art, mat=None, ep=.062, r=.05, graine=1, **k):
    return piece(nom, main_levee(rect(w, h, r), .005, .3, graine), ep, mat or mat_imprime('M' + nom, art, decalage=(graine * .23, graine * .37), **k), biseau=.010)
def feuille(nom, w, h, art, graine=3, poids=None):
    """The poster: unfolded, so two creases cross it; its south-east corner lifts a little."""
    def forme(x, y):
        u, v = x / (w / 2), y / (h / 2)
        pli = .085 * abs(v) * (1 - .3 * abs(u)) + .050 * abs(u) * (1 - .4 * abs(v))
        coin = max(0.0, (x / w + .5) * 1.0 + (.5 - y / h) * 1.0 - 1.62)           # 0 .. .38 at the corner
        z = pli + 1.42 * coin ** 2 + .004 * bruitage.noise(Vector((x * 1.3, y * 1.3, graine)))
        if poids:                                # something heavy lies here: the sheet is flat under it, and stays low around it
            d = math.hypot(x - poids[0], y - poids[1]) / poids[2]; z *= min(1.0, max(0.0, (d - .98) / .9)) ** .8
        return .004 + max(0, z)
    return piece(nom, rect(w, h, .012, 3), .008, mat_imprime('M' + nom, art, support='papier', echelle=.24, satin=.18, relief=.5, plis=(('Y', .5, .0022, .016), ('X', .5, .003, .012))), biseau=0, maille=.055, forme=forme)
def objets(haut=False):
    o = {}
    o['affiche'] = [feuille('Affiche', 3.26, 3.26 * 1752 / 1240, 'affiche', poids=(1.10, -1.43, 1.13) if haut else None)]
    m = mat_imprime('MLogo', 'logo', creux=.010, relief=.8); d = [carte(f'Logo{i}', 3.9, 3.9 * 880 / 1680, None if i < 3 else 'logo', mat=m if i == 3 else mat_carton(f'L{i}'), graine=11 + i) for i in range(4)]
    o['logo'] = d
    s = []
    for i in range(3): s.append(piece(f'Bock{i}', cercle(1.13), .062, mat_carton(f'B{i}') if i < 2 else mat_imprime('MBock', 'sous-bock', satin=.25), biseau=.012))
    o['sous-bock'] = s
    o['film'] = [carte('Film', 1.62, 2.70, 'film', graine=5) if haut else carte('Film', 1.38, 2.30, 'film', graine=5)]
    o['telephone'] = [telephone_reel('/home/user/baromatch.github.io/img/appli/ta-soiree-600.webp', nits=.80)]
    o['demo'] = [carte('Demo', 1.62, 1.62 * 230 / 1300, 'etiquette', ep=.03, r=.02, graine=8)]
    o['couleurs'] = [carte('Past' + n, .48, .72, 'pastille-' + n, r=.03, graine=20 + i) for i, n in enumerate(('nuit', 'ambre', 'creme'))]
    return o
def pile(obs, x, y, rot, dx, z=0.0, ep=.062):
    r = random.Random(dx)
    for i, ob in enumerate(obs):
        haut = i == len(obs) - 1; j = 0 if haut else .035
        poser(ob, x + r.uniform(-j, j), y + r.uniform(-j, j), rot + (0 if haut else r.uniform(-2.2, 2.2)), z + i * ep)
def disposer_large(o):
    g = .27; H = 4.606; x0 = -(3.26 + g + 3.9 + g + 1.62) / 2; y0 = H / 2
    poser(o['affiche'][0], x0 + 1.63, 0, .5)
    xc = x0 + 3.26 + g + 1.95; pile(o['logo'], xc, y0 - 1.0215, -.7, 4)
    yb = -H / 2 + 1.13; pile(o['sous-bock'], xc - 1.95 + 1.13, yb, -7, 9)
    poser(o['film'][0], xc + 1.95 - .69 - .04, yb, 1.2)
    xt = xc + 1.95 + g + .81; poser(o['telephone'][0], xt, y0 - 1.68, 0)
    reflet([(xt - .1, y0 + .2), (xt + 1.2, y0 + .2), (xt + 1.2, y0 - 2.6)], force=5.0)
    poser(o['demo'][0], xt, y0 - 3.36 - .16 - .143, .4)
    for i, p in enumerate(o['couleurs']): poser(p, xt + (i - 1) * .57, -H / 2 + .36, (-1.2, .8, -.5)[i])
def disposer_haut(o):
    g = .23; W, H = 5.79, 6.92; x0, y0 = -W / 2, H / 2
    pile(o['logo'], x0 + 1.95, y0 - 1.0215, -.7, 4)
    poser(o['affiche'][0], x0 + 1.63, y0 - 2.043 - g - 2.303, .5)
    xt = x0 + 3.9 + .27 + .81; poser(o['telephone'][0], xt, y0 - 1.68, 0); poser(o['demo'][0], xt, y0 - 3.36 - .15 - .143, .4)
    reflet([(xt - .1, y0 + .2), (xt + 1.2, y0 + .2), (xt + 1.2, y0 - 2.6)], force=5.0)
    poser(o['film'][0], xt, -H / 2 + 1.35 + .06, .8)
    for i, p in enumerate(o['couleurs']): poser(p, x0 + 3.26 + .20 + .25, y0 - 2.043 - g - .36 - i * .86, (-1.2, .8, -.5)[i])
    pile(o['sous-bock'], x0 + 2.73, -H / 2 + .92, -7, 9, z=.022)
def lumiere(cible=(-.1, .6, 0), loc=(-3.4, 8.6, 10.5), p=12500, r=.9, angle=52, bleu=520, appoint=300, hdri=.10):
    lampe(cible=cible, loc=loc, power=p, rayon=r, angle=angle); ambiance(bleu=bleu, appoint=appoint, hdri=hdri)
if __name__ == '__main__':
    a = args(); quoi, w, h, s = a[0], int(a[1]), int(a[2]), int(a[3]); reset_scene(res=(w, h)); table_fine(); o = objets(quoi == 'haut')
    L = json.loads(a[5]) if len(a) > 5 else {}
    if quoi == 'large': disposer_large(o); lumiere(**{**dict(loc=(-3.6, 9.6, 6.6), cible=(.35, .45, 0), p=16500, angle=48, r=.55, bleu=600), **L}); cam_oblique(10.9, hauteur=40, centre=(0, -.08))
    else: disposer_haut(o); lumiere(**{**dict(loc=(-3.6, 9.6, 6.6), cible=(.2, .45, 0), p=16500, angle=48, r=.55, bleu=600), **L}); cam_oblique(7.5, hauteur=40, centre=(0, -.14))
    boites = {k: boite_de(*v) for k, v in o.items()}
    try: j = json.load(open('rendus/kit.json'))
    except Exception: j = {}
    j[quoi] = {'taille': [1600, 1000] if quoi == 'large' else [900, 1100], 'objets': boites}; json.dump(j, open('rendus/kit.json', 'w'), indent=1)
    if s: rendu(a[6] if len(a) > 6 else f'bruts/kit-{quoi}.png', w, h, s, exposure=float(a[4]) if len(a) > 4 else .45)
