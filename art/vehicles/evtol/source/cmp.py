# his pictures on the left, the model on the right: python cmp.py OUT.jpg view ...
import sys
from PIL import Image
v = sys.argv[2:]; m = Image.new('RGB', (1810, 512 * len(v)))
for i, k in enumerate(v):
    for x, p in ((0, f'/tmp/eref/{k}.png'), (910, f'/tmp/e_{k}.png')): m.paste(Image.open(p).convert('RGB').resize((900, 506)), (x, i * 512))
m.save(sys.argv[1], quality=90)
