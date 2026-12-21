# See a transparent object where it will live: laid on the dark table of the site. sur-table.py out.png in.png [scale]
import sys
from PIL import Image
o = Image.open(sys.argv[2]).convert('RGBA'); t = Image.open('rendus/table.png').convert('RGB'); k = max(o.width / t.width, o.height / t.height) * 1.15; t = t.resize((round(t.width * k), round(t.height * k))); x, y = (t.width - o.width) // 2 - round(t.width * .04), (t.height - o.height) // 2 - round(t.height * .04); t = t.crop((max(0, x), max(0, y), max(0, x) + o.width, max(0, y) + o.height)); t.paste(o, (0, 0), o); t.save(sys.argv[1])
