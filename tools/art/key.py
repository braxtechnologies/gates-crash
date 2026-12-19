"""Turn a generated sheet on flat magenta into a transparent sheet of the game's size.
usage: key.py RAW.png OUT.webp WIDTH HEIGHT"""
import sys
import numpy as np
from PIL import Image
raw, out, W, H = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])
a = np.asarray(Image.open(raw).convert('RGB')).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
m = np.minimum(r, b) - g                      # how magenta a pixel is
alpha = np.clip(1 - (m - 60) / 90, 0, 1)      # 60 and under: solid, 150 and over: gone
spill = np.clip(m, 0, None) * (alpha < 1)     # take the magenta cast off the soft edge
r2, b2 = r - spill, b - spill
rgba = np.dstack([r2, g, b2, alpha * 255]).clip(0, 255)
pm = rgba.copy(); pm[..., :3] *= alpha[..., None]            # premultiply before scaling
im = Image.fromarray(pm.astype(np.uint8), 'RGBa').resize((W, H), Image.LANCZOS).convert('RGBA')
z = np.asarray(im).copy(); z[z[..., 3] < 10] = 0
Image.fromarray(z, 'RGBA').save(out, quality=92, alpha_quality=100, method=6)
print(out, im.size)
