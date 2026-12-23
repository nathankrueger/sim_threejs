#!/usr/bin/env python3
"""1k WebP copies of the 2k ground photos in public/tex, for phones (src/core/photoenv.js). Run after scripts/fetch_assets.sh."""
import os, sys
from PIL import Image

D = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'tex')
for f in sorted(os.listdir(D)):
    if 'ground' in f and f.endswith('_2k.jpg'):
        out = os.path.join(D, f.replace('_2k.jpg', '_1k.webp'))
        if os.path.exists(out) and '--force' not in sys.argv: continue
        Image.open(os.path.join(D, f)).convert('RGB').resize((1024, 1024), Image.LANCZOS).save(out, quality=82 if 'Diff' in f else 88, method=6)
        print(os.path.basename(out), os.path.getsize(out))
