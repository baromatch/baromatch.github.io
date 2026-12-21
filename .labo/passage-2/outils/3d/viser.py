# Where points fall in the picture, without Blender (same camera as add_camera): viser.py
import numpy as np
def camera(loc, target, lens, W, H, sx=0, sy=0):
    loc = np.array(loc, float); f = np.array(target, float) - loc; f /= np.linalg.norm(f); r = np.cross(f, [0, 0, 1]); r /= np.linalg.norm(r); u = np.cross(r, f); L = max(W, H)
    def p(P): d = np.array(P, float) - loc; z = d @ f; return (W / 2 + ((d @ r) / z * lens / 36 - sx) * L, H / 2 - ((d @ u) / z * lens / 36 - sy) * L)
    return p
if __name__ == '__main__':
    P = {'sol g': (-1.8, -.055, 0), 'sol d': (1.8, -.055, 0), 'corniche g': (-1.88, -.22, 2.95), 'corniche d': (1.88, -.22, 2.95), 'toit fond g': (-1.83, 2.53, 3.0), 'toit fond d': (1.83, 2.53, 3.0), 'enseigne hg': (-1.68, -.135, 2.68), 'enseigne bd': (1.68, -.135, 2.10), 'trottoir g': (-2.28, -1, .085), 'trottoir d': (2.28, -1, .085)}
    for nom, c in (('enseigne', camera((-1.9, -12.4, 3.35), (-.05, -.10, 1.42), 58, 1200, 630, -.215, 0)), ('enseigne b', camera((-2.1, -12.4, 2.7), (-.05, -.10, 1.42), 63, 1200, 630, -.225, .02))):
        print(nom, {k: tuple(round(float(v)) for v in c(q)) for k, q in P.items()})
    P = {'mur g': (-1.8, -.055, 0), 'mur d': (1.8, -.055, 0), 'corniche g': (-1.88, -.22, 2.87), 'corniche d': (1.88, -.22, 2.87), 'bord trottoir': (0, -1.02, .085), 'bas trottoir': (0, -1.02, 0), 'table -3': (0, -3, 0), 'table -4': (0, -4, 0), 'porte bas': (-.03, 0, .06), 'porte haut': (-.03, 0, 1.66), 'ecran g': (-1.56, 2.43, 1.53), 'ecran d': (-.40, 2.43, .87), 'comptoir g': (-.2, 1.55, .88), 'tabouret': (.02, 1.24, .59)}
    for nom, c in (('porte', camera((.10, -8.2, 1.42), (0, 0, 1.42), 70, 1170, 1500, 0, -.16)), ('porte b', camera((.16, -8.6, 1.25), (0, 0, 1.25), 88, 1170, 1500, 0, -.10))):
        print(nom, {k: tuple(round(float(v)) for v in c(q)) for k, q in P.items()})
