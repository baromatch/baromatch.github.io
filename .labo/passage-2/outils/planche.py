# Contact sheet: python3 -I planche.py out.png cols width file file ...
import sys
from PIL import Image
out, cols, width = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ims = [Image.open(f).convert('RGB') for f in sys.argv[4:]]
ims = [im.resize((width, round(im.height * width / im.width)), Image.LANCZOS) for im in ims]
g = 12
rows = [ims[i:i+cols] for i in range(0, len(ims), cols)]
W = cols * width + (cols + 1) * g
H = sum(max(im.height for im in r) for r in rows) + (len(rows) + 1) * g
sheet = Image.new('RGB', (W, H), (128, 128, 128))
y = g
for r in rows:
    x = g
    for im in r:
        sheet.paste(im, (x, y)); x += width + g
    y += max(im.height for im in r) + g
sheet.save(out)
print(out, sheet.size)
