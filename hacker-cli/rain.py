"""Draws rain.gif: falling code that loops without a jump."""
import random
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageOps
W, H, CW, CH, N = 1280, 720, 16, 20, 80
COLS, ROWS = W // CW, H // CH
rnd = random.Random(7)
font = ImageFont.truetype("C:/Windows/Fonts/msgothic.ttc", 18)
chars = [chr(c) for c in range(0xFF66, 0xFF9E)] + list("0123456789<>*+=:|")
masks = []
for i, c in enumerate(chars):
    m = Image.new("L", (CW, CH)); ImageDraw.Draw(m).text((CW // 2, CH // 2), c, 255, font=font, anchor="mm")
    masks.append(ImageOps.mirror(m) if i < 56 else m)
LV = 15   # palette: 0 black, 1..14 greens, 15 the bright head
pal = [2, 8, 4]
for i in range(1, LV):
    t = i / (LV - 1); pal += [int(10 * t), int(24 + 190 * t), int(12 + 60 * t)]
pal += [205, 255, 215]
tiles = [[m.point(lambda v, l=l: round(v / 255 * l)) for l in range(LV + 1)] for m in masks]
drops = []
for x in range(COLS):
    if rnd.random() < .12: continue
    track = rnd.choice([56, 66, 80, 100]); drops.append((x, track, rnd.random() * track, rnd.randint(10, 26)))
glyph = [[rnd.randrange(len(chars)) for _ in range(ROWS)] for _ in range(COLS)]
turn = [[rnd.choice([0, 0, 0, 1, 2, 4]) for _ in range(ROWS)] for _ in range(COLS)]
frames = []
for f in range(N):
    im = Image.new("P", (W, H), 0); im.putpalette(pal + [0] * (768 - len(pal)))
    for x, track, start, tail in drops:
        head = int(start + f * track / N)
        for y in range(ROWS):
            d = (head - y) % track
            if d > tail: continue
            lv = LV if d == 0 else max(1, round((LV - 3) * (1 - d / (tail + 1)) ** 1.3))
            g = (glyph[x][y] + (f * turn[x][y] // 20) * 13) % len(chars)
            im.paste(tiles[g][lv], (x * CW, y * CH))
    frames.append(im)
out = Path(__file__).with_name("rain.gif")
frames[0].save(out, save_all=True, append_images=frames[1:], duration=80, loop=0, optimize=False, disposal=1)
frames[0].convert("RGB").save(Path(__file__).with_name("preview.png"))
print(out, out.stat().st_size // 1024, "KB", len(frames), "frames")
