import sys; from apercu import rendre; import troupe as T
q = sys.argv[1]
if q == 'tel': rendre('p-tel.png', 390, 845, 1.66, 2.20 - 1.66 * 845 / 390 / 2, 2, T.troupe('tel'), 0, False, 'tel', 1.93)
if q == 'ordi': rendre('p-ordi.png', 960, 600, 5.0, 2.26 - 5.0 / 1.6 / 2, 2, T.troupe('ordi'), -1.175, False, 'ordi', 1.72)
