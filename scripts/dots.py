#!/usr/bin/env python3
"""Find sparkling joints: tiny bright specks on dark surroundings in rendered stills (dotted edges, pinholes, slivers).

usage: dots.py DIR [SHEET.jpg]   prints specks per picture, worst first; the sheet shows the worst places enlarged"""
import glob, os, sys
from PIL import Image, ImageChops, ImageDraw, ImageFilter
rows = []
for f in sorted(glob.glob(sys.argv[1] + '/**/*.png', recursive=True)):
    g = Image.open(f).convert('L'); med = g.filter(ImageFilter.MedianFilter(5)); d = ImageChops.subtract(g, med); W, H = g.size; D, M = d.load(), med.load(); pts = []
    for y in range(3, H - 3):
        for x in range(3, W - 3):
            if D[x, y] > 34 + M[x, y] * 0.35 and M[x, y] < 125: pts.append((x, y))
    # keep dotted lines and clusters: at least 5 specks within 90 px of each other that are not one solid patch
    cell = {}
    for p in pts: cell.setdefault((p[0] // 60, p[1] // 60), []).append(p)
    hot = sorted(((len(v), k) for k, v in cell.items() if len(v) >= 5), reverse=True); rows.append((sum(n for n, _ in hot), f, hot, cell))
rows.sort(key=lambda r: -r[0]); crops = []
for n, f, hot, cell in rows:
    print(f'{n:5d}  {os.path.basename(f)[:70]}  ' + ' '.join(f'({k[0] * 60},{k[1] * 60}):{c}' for c, k in hot[:5]))
    for c, k in hot[:3]:
        if len(crops) < 20: i = Image.open(f).convert('RGB'); x, y = k[0] * 60 - 30, k[1] * 60 - 30; crops.append((f'{os.path.basename(f)[:34]} {k[0] * 60},{k[1] * 60} n={c}', i.crop((x, y, x + 120, y + 120)).resize((360, 360), 0)))
if len(sys.argv) > 2 and crops:
    s = Image.new('RGB', (5 * 366, ((len(crops) + 4) // 5) * 380)); dr = ImageDraw.Draw(s)
    for n, (t, c) in enumerate(crops): s.paste(c, (n % 5 * 366, n // 5 * 380 + 14)); dr.text((n % 5 * 366, n // 5 * 380), t, fill=(255, 200, 0))
    s.save(sys.argv[2])
