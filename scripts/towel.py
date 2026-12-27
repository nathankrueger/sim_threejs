#!/usr/bin/env python3
"""The print on the towel in the wet bath, as outlines (src/camper/interior/bath/towel.data.js).
   python3 scripts/towel.py CAMERAS.json [preview.png]
Flattens the towel out of photo 3073 (its camera and the plane the towel hangs in were solved together with 3074), tells cream, red and black apart and follows the borders. Only outlines are written, in half
millimetres; nothing of the photo itself. The photo lies in _assets/ and stays on this machine."""
import base64, json, struct, sys
from PIL import Image, ImageDraw, ImageFilter, ImageOps

cam = json.load(open(sys.argv[1]))['IMG_3073']; MM = 2                        # pixels per millimetre
Z0, Y0, W, H = -0.4950, 3.1000, 505, 850                                      # upper left corner of the print's field; its size in millimetres
plane = lambda y, z: -1.8396 - 0.0449 * (y - 2.7) - 0.0168 * (z + 0.75)       # x of the cloth (13 points met in 3073 and 3074)

def turn(q, v):
    x, y, z, w = q; t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])]
    return [v[0] + w * t[0] + y * t[2] - z * t[1], v[1] + w * t[1] + z * t[0] - x * t[2], v[2] + w * t[2] + x * t[1] - y * t[0]]
def pixel(u, v):
    z, y = Z0 - u / 1000, Y0 - v / 1000; p = [plane(y, z), y, z]; q = cam['quat']; d = turn([-q[0], -q[1], -q[2], q[3]], [p[i] - cam['pos'][i] for i in range(3)])
    a, b = d[0] / -d[2], d[1] / -d[2]; w = a * a + b * b; k = 1 + cam['k'][0] * w + cam['k'][1] * w * w; return cam['w'] / 2 + a * k * cam['f'], cam['h'] / 2 - b * k * cam['f']

photo = ImageOps.exif_transpose(Image.open('_assets/IMG_3073.jpeg')).convert('RGB'); mesh = []; S = 15
for v in range(0, H, S):
    for u in range(0, W, S):
        a, b = min(W, u + S), min(H, v + S); mesh.append(((u * MM, v * MM, a * MM, b * MM), pixel(u, v) + pixel(u, b) + pixel(a, b) + pixel(a, v)))
flat = photo.transform((W * MM, H * MM), Image.MESH, mesh, Image.BICUBIC).filter(ImageFilter.GaussianBlur(0.8))
r, g, b = flat.split(); light = Image.blend(g, b, 0.4); px = light.load(); R, G, B = r.load(), g.load(), b.load()
near = light.filter(ImageFilter.BoxBlur(60)).load(); w, h = flat.size
cream = Image.new('L', (w, h)); red = Image.new('L', (w, h)); C, Q = cream.load(), red.load()
for y in range(h):
    for x in range(w):
        if x < 4 or y < 2: continue
        top = max(G[x, y], B[x, y]); ruddy = R[x, y] > 1.55 * top + 3
        if ruddy: Q[x, y] = 255
        elif px[x, y] > 17 + 0.28 * near[x, y] and y < (832 - 0.02 * x / MM) * MM: C[x, y] = 255
red = red.filter(ImageFilter.MedianFilter(7)).filter(ImageFilter.GaussianBlur(1.6)); cream = cream.filter(ImageFilter.MedianFilter(3)).filter(ImageFilter.GaussianBlur(0.9))

def outlines(img, least):
    """borders between the pixels at half brightness, by marching squares"""
    p = img.load(); w, h = img.size; T = 127.5; val = lambda x, y: p[x, y] if 0 <= x < w and 0 <= y < h else 0; step = {}
    f = lambda a, b: (T - a) / (b - a)
    for y in range(-1, h):
        for x in range(-1, w):
            a, b, c, d = val(x, y), val(x + 1, y), val(x + 1, y + 1), val(x, y + 1); k = (a > T) | (b > T) << 1 | (c > T) << 2 | (d > T) << 3
            if k in (0, 15): continue
            n, e, s, o = ('h', x, y), ('v', x + 1, y), ('h', x, y + 1), ('v', x, y)
            for p1, p2 in {1: [(o, n)], 2: [(n, e)], 3: [(o, e)], 4: [(e, s)], 5: [(o, n), (e, s)], 6: [(n, s)], 7: [(o, s)], 8: [(s, o)], 9: [(s, n)], 10: [(n, e), (s, o)], 11: [(s, e)], 12: [(e, o)], 13: [(e, n)], 14: [(n, o)]}[k]: step[p1] = p2
    def at(k):
        t, x, y = k
        return (x + f(val(x, y), val(x + 1, y)), y) if t == 'h' else (x, y + f(val(x, y), val(x, y + 1)))
    loops = []
    while step:
        k = next(iter(step)); loop = [];
        while k in step: loop.append(at(k)); k = step.pop(k)
        area = abs(sum(loop[i][0] * loop[i - 1][1] - loop[i - 1][0] * loop[i][1] for i in range(len(loop)))) / 2 / MM ** 2
        if area >= least: loops.append(loop)
    return loops
def thin(loop, tol):
    """as few corners as keep every point within tol (Douglas and Peucker)"""
    def go(a, b):
        ax, ay = loop[a]; bx, by = loop[b % len(loop)]; dx, dy = bx - ax, by - ay; l = (dx * dx + dy * dy) ** .5 or 1e-9; far, at = 0, None
        for i in range(a + 1, b):
            x, y = loop[i]; d = abs((x - ax) * dy - (y - ay) * dx) / l if l > 1e-6 else ((x - ax) ** 2 + (y - ay) ** 2) ** .5
            if d > far: far, at = d, i
        return go(a, at) + go(at, b) if at is not None and far > tol else [a]
    m = max(range(len(loop)), key=lambda i: (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2); return [loop[i] for i in go(0, m) + go(m, len(loop))]
sys.setrecursionlimit(10000)
def stray(l):
    """creases that caught the light, right of the vine; the wall under the hem"""
    x0, x1, y0 = min(p[0] for p in l) / 2, max(p[0] for p in l) / 2, min(p[1] for p in l) / 2; return y0 > 815 or x0 > 400 and y0 < 240 or x0 > 360 and x1 < 378 and 505 < y0 < 565
out = {}
for name, img, least, tol in (('CREAM', cream, 5, 0.75), ('RED', red, 30, 1.6)):
    L = [[(round(x / MM * 2), round(y / MM * 2)) for x, y in thin(l, tol)] for l in outlines(img, least)]; L = [l for l in L if len(l) > 2 and not stray(l)]
    nums = [n for l in L for n in [len(l)] + [c for p in l for c in p]]; out[name] = base64.b64encode(struct.pack(f'<{len(nums)}h', *nums)).decode(); print(name, len(L), 'outlines', sum(map(len, L)), 'corners', len(out[name]), 'letters')
    if len(sys.argv) > 2:
        if name == 'CREAM': pic = Image.new('RGB', (W * MM, H * MM), '#1b1b20'); keep = L
        else:
            m = Image.new('L', pic.size)
            for l in L: t = Image.new('L', pic.size); ImageDraw.Draw(t).polygon([(x * MM / 2, y * MM / 2) for x, y in l], fill=255); m = Image.composite(Image.eval(m, lambda v: 255 - v), m, t)
            pic.paste('#6d1017', mask=m); m = Image.new('L', pic.size)
            for l in keep: t = Image.new('L', pic.size); ImageDraw.Draw(t).polygon([(x * MM / 2, y * MM / 2) for x, y in l], fill=255); m = Image.composite(Image.eval(m, lambda v: 255 - v), m, t)
            pic.paste('#cbc7bc', mask=m); pic.save(sys.argv[2])
open('src/camper/interior/bath/towel.data.js', 'w').write(f"// Generated by scripts/towel.py: the print on the towel in the wet bath (3073, 3074), as outlines in half millimetres from the upper left corner of a field of {W} x {H} mm: number of corners, then x, y of each; Int16.\nexport const FIELD = [{W}, {H}];\nexport const CREAM = '{out['CREAM']}';\nexport const RED = '{out['RED']}';\n")
