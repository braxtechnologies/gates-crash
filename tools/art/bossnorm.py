"""Turn a generated 6 x 3 boss sheet on magenta into the game's boss sheet.
Every figure is cut out, scaled so the first pose stands 320 px tall, and placed in a 580 x 450 cell
with its feet centred on (290, 430). Airborne poses (jump, fall, knocked out) are centred instead.
usage: bossnorm.py RAW.png OUT.webp"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage
raw, out = sys.argv[1], sys.argv[2]
COLS, ROWS, CW, CH, FX, FY, TALL = 6, 3, 580, 450, 290, 430, 320
a = np.asarray(Image.open(raw).convert('RGB')).astype(np.float32)
r, g, b = a[..., 0], a[..., 1], a[..., 2]
m = np.minimum(r, b) - g
alpha = np.clip(1 - (m - 60) / 90, 0, 1)
spill = np.clip(m, 0, None) * (alpha < 1)
rgba = np.dstack([r - spill, g, b - spill, alpha * 255]).clip(0, 255).astype(np.uint8)
H, W = alpha.shape
lab, n = ndimage.label(alpha > .35)
idx = np.arange(1, n + 1)
cy, cx = np.array(ndimage.center_of_mass(alpha, lab, idx)).T
area = ndimage.sum(alpha > .35, lab, idx)
cell_of = np.zeros(n + 1, int) - 1
cell_of[1:] = np.clip((cy // (H / ROWS)).astype(int), 0, ROWS - 1) * COLS + np.clip((cx // (W / COLS)).astype(int), 0, COLS - 1)
cell_of[1:][area < 12] = -1                                  # specks
cellmap = cell_of[lab]
figs = []
for c in range(COLS * ROWS):
    mask = cellmap == c
    ys, xs = np.where(mask)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    f = rgba[y0:y1, x0:x1].copy(); f[..., 3] = np.where(mask[y0:y1, x0:x1], f[..., 3], 0)
    # also keep the soft edge pixels around the figure
    grow = ndimage.binary_dilation(mask[y0:y1, x0:x1], iterations=2)
    f[..., 3] = np.where(grow, rgba[y0:y1, x0:x1, 3], 0)
    figs.append(f)
scale = TALL / figs[0].shape[0]
sheet = Image.new('RGBA', (COLS * CW, ROWS * CH), (0, 0, 0, 0))
AIR = {14: 'jump', 15: 'mid', 17: 'mid'}
notes = []
for c, f in enumerate(figs):
    h, w = f.shape[:2]
    pm = f.astype(np.float32); pm[..., :3] *= pm[..., 3:4] / 255
    im = Image.fromarray(pm.astype(np.uint8), 'RGBa').resize((max(1, round(w * scale)), max(1, round(h * scale))), Image.LANCZOS).convert('RGBA')
    al = np.asarray(im)[..., 3]
    kind = AIR.get(c)
    if kind == 'mid': px, py = FX - im.width // 2, FY - 150 - im.height // 2
    elif kind == 'jump': px, py = FX - im.width // 2, FY - 14 - im.height
    else:
        band = al[int(im.height * .88):] > 60
        cols = np.where(band.any(0))[0]
        foot = (cols.min() + cols.max()) / 2 if len(cols) else im.width / 2
        px, py = round(FX - foot), FY - im.height
    if px < 0 or py < 0 or px + im.width > CW or py + im.height > CH: notes.append((c, px, py, im.size))
    cellimg = Image.new('RGBA', (CW, CH), (0, 0, 0, 0)); cellimg.alpha_composite(im, (max(0, px), max(0, py))) if px >= 0 and py >= 0 else cellimg.paste(im, (px, py), im)
    sheet.alpha_composite(cellimg, (c % COLS * CW, c // COLS * CH))
z = np.asarray(sheet).copy(); z[z[..., 3] < 10] = 0
Image.fromarray(z, 'RGBA').save(out, quality=90, alpha_quality=100, method=6)
print(out.split('/')[-1], 'components', n, 'scale %.2f' % scale, 'overflow', notes)
