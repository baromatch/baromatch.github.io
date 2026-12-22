"""What the bar's screen shows at 21:00 sharp: the kick-off of Alvène - Orvèle (two invented clubs), the ball on its spot. And the paving."""
import random, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ICI = os.path.dirname(os.path.abspath(__file__))
def homographie(src, dst):
    A = []; B = []
    for (x, y), (u, v) in zip(src, dst): A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    h = np.linalg.solve(np.array(A, float), np.array(B, float)); return np.append(h, 1).reshape(3, 3)
K = 3200 / 700; W, H = 3200, 1828; FOULE = .42
Hm = homographie([(0, 0), (105, 0), (105, 68), (0, 68)], [(100, 73), (598, 73), (745, 393), (-47, 393)])
def P(u, v): q = Hm @ (u, v, 1); return (q[0] / q[2] * K, q[1] / q[2] * K)
im = Image.new('RGB', (W, H), '#1F7A4F'); d = ImageDraw.Draw(im); rd = random.Random(4)
for i in range(14): d.polygon([P(105 * i / 14, -3), P(105 * (i + 1) / 14, -3), P(105 * (i + 1) / 14, 74), P(105 * i / 14, 74)], fill='#2F9A66' if i % 2 else '#26865A')
d.rectangle([0, 0, W, 66 * K], fill='#1B2233')
for i in range(5200):       # the stands: nobody in particular, two colours of paper
    x, y = rd.uniform(0, W), rd.uniform(2, 64 * K); r = rd.uniform(3.0, 5.4); t = x / W; c = rd.choice(['#0F8B7E', '#FF7F66', '#F3E7CC'] if rd.random() > t else ['#5A60D0', '#C6E45A', '#F3E7CC']); c = tuple(int(int(c[j:j + 2], 16) * FOULE + v * (1 - FOULE)) for j, v in ((1, 27), (3, 34), (5, 51))); d.ellipse([x - r, y - r, x + r, y + r], fill=c)
d.rectangle([0, 62 * K, W, 68.5 * K], fill='#10141F')
L = lambda pts, l=9: d.line([P(*p) for p in pts], fill='#FFFFFF', width=l, joint='curve')
L([(0, 0), (105, 0), (105, 68), (0, 68), (0, 0)]); L([(52.5, 0), (52.5, 68)]); L([(52.5 + 9.15 * math.cos(a), 34 + 9.15 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 90)])
for s in (0, 1):
    X = (lambda x: x) if s == 0 else (lambda x: 105 - x)
    L([(X(0), 13.84), (X(16.5), 13.84), (X(16.5), 54.16), (X(0), 54.16)]); L([(X(0), 24.84), (X(5.5), 24.84), (X(5.5), 43.16), (X(0), 43.16)]); L([(X(11 + 9.15 * math.cos(a)), 34 + 9.15 * math.sin(a)) for a in np.linspace(-.925, .925, 24)])
def joueur(u, v, c, c2, short):
    x, y = P(u, v); k = (.62 + .55 * v / 68) * K * 3.75
    d.ellipse([x - 2.1 * k, y - .7 * k, x + 2.6 * k, y + .7 * k], fill='#1C6643'); d.rounded_rectangle([x - 1.05 * k, y - 2.9 * k, x + 1.05 * k, y], .5 * k, fill=short); d.rounded_rectangle([x - 1.45 * k, y - 5.4 * k, x + 1.45 * k, y - 2.7 * k], .8 * k, fill=c); d.rectangle([x - 1.45 * k, y - 4.3 * k, x + 1.45 * k, y - 3.7 * k], fill=c2); d.ellipse([x - .85 * k, y - 7.0 * k, x + .85 * k, y - 5.2 * k], fill='#E6CDA2')
A = [(6, 34), (22, 12), (19, 26), (19, 43), (22, 57), (34, 22), (31, 35), (34, 48), (47, 13), (51.2, 32.4), (47, 56)]; B = [(99, 34), (84, 12), (87, 26), (87, 43), (84, 57), (71, 14), (73, 28), (73, 42), (71, 56), (62.4, 28), (62.4, 41)]
for q, c, c2, sh in sorted([(p, '#0FA08F', '#FF5C5C', '#FF5C5C') for p in A] + [(p, '#4048D6', '#D3F04E', '#D3F04E') for p in B], key=lambda t: t[0][1]): joueur(*q, c, c2, sh)
x, y = P(52.5, 34); d.ellipse([x - 9, y - 9, x + 9, y + 9], fill='#FFFFFF')
im = im.resize((1600, 914), Image.LANCZOS); im.save(ICI + '/art/ecran.png')
# paving: 10 x 5 units, slabs laid in rows, their joints scored
k = 560; w, h = 10 * k, 5 * k; q = Image.new('L', (w, h), 255); d = ImageDraw.Draw(q); n = 0
for j in range(11):
    y = j * .47 * k; d.line([(0, y), (w, y)], fill=0, width=9); x = -(j % 2) * .36 * k + (j * 37 % 5) * 6
    while x < w: d.line([(x, y), (x, y + .47 * k)], fill=0, width=9); x += .74 * k
q.filter(ImageFilter.GaussianBlur(2.2)).save(ICI + '/art/dalles.png'); print('ok')
