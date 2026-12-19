"""Character reference strips: three enlarged frames of each fighter sheet on light grey."""
import sys
from PIL import Image
sp, r = sys.argv[1], sys.argv[2]
T = 216
for cid in ['rob', 'dominic', 'linus', 'phil', 'edward', 'richard', 'bill', 'mark', 'sam', 'jensen', 'jeff', 'elon']:
    sh = Image.open(r + '/roster/%s-moves.webp' % cid).convert('RGBA')
    cells = [0, 2, 14] if cid in ('rob', 'dominic', 'linus', 'phil', 'edward', 'richard') else [0, 11, 20]
    ref = Image.new('RGBA', (T * 4 * 3, T * 4), (235, 235, 235, 255))
    for i, c in enumerate(cells):
        t = sh.crop((c % 6 * T, c // 6 * T, c % 6 * T + T, c // 6 * T + T)).resize((T * 4, T * 4), Image.LANCZOS)
        ref.alpha_composite(t, (i * T * 4, 0))
    ref.convert('RGB').save(sp + '/ref-%s.png' % cid)
print('ok')
