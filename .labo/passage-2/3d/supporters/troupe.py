"""Who is there tonight. x: metres from the middle of the window; y: units behind the front; both clubs in the same room."""
from gens import *
E = .78          # one metre of a real bar, in units of the model
LIBRE = ((.262, 1.150), (.232, .960), ('bas',))
FIN = ((.262, 1.150), (.232, .960), ('bas',))
def troupe(quoi='haut'):
    """haut: the front, seen from the street; ordi: the room, everybody on the right; tel: the two friends and those around them, nothing in front of the screen."""
    P = Perso; t = []; H = quoi == 'haut'; levee = lambda dx, z: (((.335, 1.655), (dx, z - .055), ('rien',)),) * 2
    a21 = (((.316, 1.170), (.150, 1.080), ('rien',)), ((.322, 1.212), (.370, 1.318), ('dossier', 1.3035))); a00 = (((.316, 1.222), (.366, 1.332), ('dossier', 1.319)), ((.296, 1.185), (.140, 1.095), ('rien',)))
    # the two friends, one shirt of each club, and the seat they keep between them
    t.append(P('ami-21', -.590, .42, 1.82, 1.05, 0, 'court', -5, 'claire', 'chatain', 'uni', 'alvene', 'nuit', a21, dos='21', assis=True, graine=1, jeu=.02))
    t.append(P('amie-00', .575, .42, 1.76, .93, .014, 'queue', 5, 'brune', 'noir', 'uni', 'orvele', 'jean', a00, dos='00', assis=True, graine=2, attache='anis'))
    if quoi == 'tel':
        poing = lambda: (((.300, 1.660), (.262, 1.905), ('poing', 92)), LIBRE)
        t.append(P('poing-g', -1.100, .80, 1.76, .95, .012, 'chignon', 3, 'miel', 'brun', 'cerceaux', 'alvene', 'nuit', poing()[::-1], graine=3, appui=-1))
        t.append(P('poing-d', 1.088, .84, 1.82, 1.04, 0, 'ras', -3, 'ebene', 'noir', 'rayures', 'orvele', 'jean', poing(), graine=6))
        t.append(P('bonnet-g', -.800, 1.26, 1.72, 1.02, 0, 'bonnet', 4, 'claire', 'chatain', 'uni', 'eau', 'jean', (LIBRE, LIBRE), manches='longues', attache='corail', graine=4))
        t.append(P('carre-d', .800, 1.28, 1.72, .90, .018, 'carre', -5, 'claire', 'roux', 'uni', 'lilas', 'nuit', (LIBRE, LIBRE), manches='longues', graine=7))
    else:
        k = 1.0 if H else .955
        t.append(P('echarpe-g', -1.27 * k, .60, 1.70, .90, .020, 'chignon', 2, 'miel', 'brun', 'cerceaux', 'alvene', 'nuit', levee(.430, 1.985), echarpe=('levee', 'alvene', (-.430, 1.985), (.430, 2.005), .20), epaules=.030, graine=3, appui=-1))
        t.append(P('bonnet-g', -.885, 1.02, 1.84, 1.04, 0, 'bonnet', -5, 'claire', 'chatain', 'uni', 'eau', 'jean', (LIBRE, LIBRE), manches='longues', attache='corail', graine=4))
        t.append(P('boucles-g', -1.72 * k, 1.05, 1.80, 1.0, 0, 'afro', 4, 'ebene', 'noir', 'uni', 'corail', 'nuit', (LIBRE, ((.380, 1.620), (.455, 1.860), ('ouverte', 82, 1.2))) if not H else (((.380, 1.620), (.455, 1.860), ('ouverte', 82, 1.2)),) * 2, graine=5, epaules=.02))
        t.append(P('grand-g', -1.30 * k, 1.45, 1.90, 1.05, 0, 'court', -3, 'miel', 'noir', 'uni', 'nuit', 'jean', (((.310, 1.660), (.250, 1.905), ('poing', 92)), LIBRE), manches='longues', graine=9))
        t.append(P('echarpe-d', 1.26 * (1 if H else .925), .64, 1.82, 1.06, 0, 'ras', -3, 'ebene', 'noir', 'rayures', 'orvele', 'jean', levee(.440, 1.985), echarpe=('levee', 'orvele', (-.440, 2.000), (.440, 1.975), .19), epaules=.030, graine=6))
        t.append(P('carre-d', .890, 1.06, 1.70, .90, .018, 'carre', 5, 'claire', 'roux', 'uni', 'lilas', 'nuit', (LIBRE, LIBRE), manches='longues', graine=7))
        t.append(P('barbe-d', 1.74 * (1 if H else .905), 1.10, 1.80, 1.05, 0, 'chauve', 3, 'miel', 'gris', 'capuche', 'nuit', 'jean', (LIBRE, ((.300, 1.655), (.262, 1.90), ('poing', 92))), manches='longues', echarpe=('cou', 'orvele', -.03), graine=8))
        t.append(P('tresses-d', 1.30 * (1 if H else .93), 1.48, 1.74, .90, .018, 'tresses', -4, 'brune', 'noir', 'uni', 'anis', 'nuit', (((.375, 1.625), (.440, 1.865), ('ouverte', 84, 1.1)), LIBRE), graine=10, epaules=.02, attache='corail'))
    if quoi == 'ordi':       # behind the counter, the one who runs the bar: the place of tonight's coaster is ready on the wall
        t.append(P('patron', -3.82, 2.44, 1.78, 1.02, 0, 'court', 4, 'brune', 'gris', 'tablier', 'jean', 'nuit', (FIN, ((.330, 1.330), (.418, 1.500), ('ouverte', 62, .8))), manches='longues', graine=31))
    # low, near the screen
    for i, (x, h, c, p, k) in enumerate(((-.52, 'boucles', 'jean', 'claire', 'roux'), (-.17, 'court', 'nuit', 'brune', 'noir'), (.19, 'long', 'jean', 'claire', 'brun'), (.55, 'court', 'nuit', 'miel', 'gris'))):
        t.append(P(f'assis-{i}', x, 1.78, 1.74 + .03 * (i % 2), 1.0 if i % 2 else .92, 0, h, (-3, 2, 4, -2)[i], p, k, 'uni', c, 'nuit', (((.272, 1.185), (.130, 1.080), ('rien',)),) * 2, manches='longues', assis=True, graine=20 + i, assise=.46))
    return t
