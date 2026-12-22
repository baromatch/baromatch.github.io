import sys; from scene import *
reset_scene(res=(900, 700)); table(); lampe(power=9000); ambiance(bleu=260, appoint=150)
c = disque(); c.location.x = -1.15
pile = [disque(z=i * .062, nom=f'P{i}') for i in range(6)]
import random; r = random.Random(4)
for i, p in enumerate(pile): p.location.x = 1.35 + r.uniform(-.03, .03); p.location.y = -.1 + r.uniform(-.03, .03); p.rotation_euler.z = r.uniform(0, 6)
cam_oblique(6.0)
rendu('essai1.png', 900, 700, samples=int(sys.argv[-1]) if sys.argv[-1].isdigit() else 24)
