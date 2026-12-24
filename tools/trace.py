"""Turn a picture into the vector scene of a theme.

    python tools/trace.py picture.png --out night-lake/hooks/scene.js
    python tools/trace.py picture.png --detail 950,900,300,260     sharper face (x,y,rx,ry)
    python tools/trace.py art/night-lake.svg                       wrap an SVG you drew yourself

Coordinates are in the scene's own units: the scene is always 4000 wide, y runs down.
Needs: pip install opencv-python numpy
"""
import argparse
import json
import re
import sys
from pathlib import Path

WIDTH = 4000
LIMIT = 118_000   # the app takes 131,072 characters after it rewrites the SVG; keep some room


def quantize(img, mask, colors):
    """Give every pixel the nearest of `colors` colors, found by k-means in Lab."""
    lab = cv2.cvtColor(img.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
    lab[..., 1:] *= 1.8   # hue counts for more than lightness
    pool = lab[mask]
    pick = np.random.default_rng(1).choice(len(pool), min(50_000, len(pool)), False)
    cv2.setRNGSeed(1)
    colors = min(colors, len(pick))
    _, _, centers = cv2.kmeans(pool[pick], colors, None, (3, 40, 0.2), 2, cv2.KMEANS_PP_CENTERS)
    labels = np.zeros(mask.shape, np.int32)
    best = np.full(mask.shape, 1e9, np.float32)
    for i, center in enumerate(centers):
        far = ((lab - center) ** 2).sum(2)
        near = far < best
        labels[near], best[near] = i, far[near]
    labels[~mask] = -1
    return labels


def merge(labels, mask, smallest):
    """Hand every island smaller than `smallest` pixels to its nearest neighbour."""
    keep = np.zeros(mask.shape, bool)
    for i in np.unique(labels[mask]):
        _, part, stats, _ = cv2.connectedComponentsWithStats((labels == i).astype(np.uint8), connectivity=4)
        big = stats[:, 4] >= smallest
        big[0] = False
        keep |= big[part]
    if not keep.any():
        return labels
    _, near = cv2.distanceTransformWithLabels((~keep).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    owner = np.zeros(near.max() + 1, np.int32)
    owner[near[keep]] = labels[keep]
    out = owner[near]
    out[~mask] = -1
    return out


def curve(contour, loose, offset, scale):
    """A closed outline as smooth quadratic curves, with real corners kept sharp."""
    p = ((cv2.approxPolyDP(contour, loose, True)[:, 0] + np.array(offset)) * scale).round().astype(int)
    p = p[(p != np.roll(p, 1, 0)).any(1)]
    if len(p) < 3:
        return ""
    a, b = p - np.roll(p, 1, 0), np.roll(p, -1, 0) - p
    la, lb = np.hypot(*a.T), np.hypot(*b.T)
    turn = np.degrees(np.arccos(np.clip((a * b).sum(1) / (la * lb), -1, 1)))
    sharp = (turn > 62) | ((np.maximum(la, lb) > 26 * scale) & (turn > 14))
    q = np.array([v for v, s in zip(p, sharp) for _ in range(2 if s else 1)])
    start = np.round((q[-1] + q[0]) / 2).astype(int)
    control, ends = q[0], []
    for i in range(1, len(q) + 1):
        end = np.round((q[i % len(q)] + control) / 2).astype(int)
        ends.append(end)
        control = 2 * end - control
    ends[-1] = start
    steps = np.diff(np.vstack([start, ends]), axis=0)
    text = lambda pairs: " ".join(f"{x} {y}" for x, y in pairs).replace(" -", "-")
    return f"M{start[0]} {start[1]}q{text([q[0] - start, steps[0]])}t{text(steps[1:])}z"


def draw(labels, img, mask, loose, smallest, offset, scale):
    labels = merge(merge(labels, mask, smallest), mask, smallest)
    paths = []
    for i in np.unique(labels[mask]):
        area = labels == i
        color = "#%02x%02x%02x" % tuple(int(round(v)) for v in img[area].mean(0)[::-1])
        found = cv2.findContours(area.astype(np.uint8), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)[0]
        d = "".join(curve(c, loose, offset, scale) for c in found if cv2.contourArea(c) >= smallest * 0.4)
        if d:
            paths.append((int(area.sum()), f'<path fill="{color}" stroke="{color}" d="{d}"/>'))
    return "".join(path for _, path in sorted(paths, key=lambda item: -item[0]))


def fit(budget, img, mask, colors, loose, smallest, offset=(0, 0), scale=1):
    """Trace again and again, each time a little simpler, until it fits in `budget` characters."""
    labels = quantize(img, mask, colors)
    while True:
        out = draw(labels, img, mask, loose, smallest, offset, scale)
        if len(out) <= budget:
            return out
        step = min(1.6, max(1.08, (len(out) / budget) ** 0.8))
        smallest *= step
        loose *= step**0.25


def trace(args):
    picture = cv2.imdecode(np.fromfile(args.picture, np.uint8), cv2.IMREAD_COLOR)
    if picture is None:
        sys.exit(f"Can't read {args.picture} as a picture.")
    if args.crop:
        x, y, w, h = args.crop
        picture = picture[y : y + h, x : x + w]
        if picture.size == 0:
            sys.exit("--crop lies outside the picture.")
    if args.flip:
        picture = picture[:, ::-1].copy()
    height = round(picture.shape[0] * WIDTH / picture.shape[1] / 2) * 2
    size = lambda w, h: cv2.resize(picture, (w, h), interpolation=cv2.INTER_AREA if w < picture.shape[1] else cv2.INTER_CUBIC)

    # The whole picture is traced at half size; the named places again at full size, on top.
    detail = args.detail or []
    each = min(18_000, 50_000 // max(1, len(detail)))
    half = cv2.bilateralFilter(size(WIDTH // 2, height // 2), 7, 22, 4)
    edge = 20   # past the frame, so no gap shows along it
    half = cv2.copyMakeBorder(half, edge, edge, edge, edge, cv2.BORDER_REPLICATE)
    everywhere = np.ones(half.shape[:2], bool)
    base = fit(args.budget - each * len(detail), half, everywhere, args.colors, 0.8, 6, (-edge, -edge), 2)
    layers = [f'<g stroke-width="2" stroke-linejoin="round">{base}</g>']
    if detail:
        full = size(WIDTH, height)
        for cx, cy, rx, ry in detail:
            x0, y0, x1, y1 = max(0, cx - rx), max(0, cy - ry), min(WIDTH, cx + rx), min(height, cy + ry)
            if x0 >= x1 or y0 >= y1:
                sys.exit(f"--detail {cx},{cy},{rx},{ry} lies outside the {WIDTH}x{height} scene.")
            piece = full[y0:y1, x0:x1]
            for _ in range(2):
                piece = cv2.bilateralFilter(piece, 7, 16, 4)
            yy, xx = np.mgrid[y0:y1, x0:x1]
            inside = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 < 1
            layers.append(f'<g stroke-width="1" stroke-linejoin="round">{fit(each, piece, inside, args.colors, 0.7, 14, (x0, y0))}</g>')
    ground = "#%02x%02x%02x" % tuple(int(v) for v in half.reshape(-1, 3).mean(0)[::-1])
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {height}" preserveAspectRatio="xMidYMid slice">'
        f'<rect width="{WIDTH}" height="{height}" fill="{ground}"/>{"".join(layers)}</svg>'
    )


def main():
    four = lambda text: tuple(int(v) for v in text.split(","))
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("picture", help="a picture (png, jpg, webp) or an SVG")
    ap.add_argument("--out", default="night-lake/hooks/scene.js", help="the scene file to write")
    ap.add_argument("--colors", type=int, default=24, help="how many colors (default 24)")
    ap.add_argument("--budget", type=int, default=108_000, help="most characters of path data (default 108000)")
    ap.add_argument("--crop", type=four, metavar="X,Y,W,H", help="use only this part, in the picture's pixels")
    ap.add_argument("--flip", action="store_true", help="mirror left and right")
    ap.add_argument("--detail", type=four, action="append", metavar="X,Y,RX,RY", help="an oval to trace finely; repeatable")
    args = ap.parse_args()

    if not Path(args.picture).is_file():
        sys.exit(f"No such file: {args.picture}")
    if args.picture.lower().endswith(".svg"):
        svg = re.sub(r">\s+<", "><", Path(args.picture).read_text(encoding="utf-8").strip())
        if "<image" in svg or "<text" in svg:
            sys.exit("The backdrop takes shapes only: turn <image> and <text> into paths first.")
    else:
        global cv2, np
        try:
            import cv2
            import numpy as np
        except ImportError:
            sys.exit("This needs two packages: pip install opencv-python numpy")
        for part in (args.crop, *(args.detail or [])):
            if part and len(part) != 4:
                sys.exit("--crop and --detail each take four numbers with commas between.")
        svg = trace(args)

    length = len(svg) + svg.count("/>") * 7   # the app closes every tag in full
    if length > LIMIT:
        sys.exit(f"Too long: about {length:,} characters, over {LIMIT:,}. Lower --budget or simplify the SVG.")
    Path(args.out).write_text("// Written by tools/trace.py; do not edit by hand.\nexport const SCENE = " + json.dumps(svg) + "\n", encoding="utf-8", newline="\n")
    print(f"{args.out}: about {length:,} characters, viewBox {re.search(r'viewBox=.([^\"]+)', svg)[1]}")


if __name__ == "__main__":
    main()
