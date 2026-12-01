#!/usr/bin/env python3
"""The app icons (192/512, maskable, apple-touch, favicon), drawn around one picture.

    npm run icons                       # the mascot: scripts/mascot.cjs renders it, then this frames it
    python3 scripts/icons.py art.png    # any transparent PNG
    python3 scripts/icons.py 🏷️         # or a Fluent Emoji 3D picture (MIT)

Writes public/icons/*. Then `npm run launch-images` redraws the iOS launch screens. Needs Pillow.
"""
import io, json, os, re, sys, urllib.parse, urllib.request
from PIL import Image, ImageDraw

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
arg = sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__)
get = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'records-icons/1.0'}), timeout=30).read()


def from_png(path):
    im = Image.open(path).convert('RGBA')
    im = im.crop(im.getbbox())
    side = max(im.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.alpha_composite(im, ((side - im.width) // 2, (side - im.height) // 2))
    return sq


def from_emoji(e):
    e = e.replace('️', '')
    names = json.loads(get('https://cdn.jsdelivr.net/npm/unicode-emoji-json@0.8.0/data-by-emoji.json'))
    name = (names.get(e) or names.get(e + '️') or sys.exit(f'unknown emoji {e}'))['name']
    folder = urllib.parse.quote(name[0].upper() + name[1:])
    file = re.sub(r'[^a-z0-9]+', '_', name.lower()).strip('_')
    for path in (f'{folder}/3D/{file}_3d.png', f'{folder}/Default/3D/{file}_3d_default.png'):
        try:
            return Image.open(io.BytesIO(get(f'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets/{path}'))).convert('RGBA')
        except Exception:
            pass
    sys.exit(f'no 3D picture for {e} ({name})')


art = from_png(arg) if os.path.isfile(arg) else from_emoji(arg)
CREAM, LILAC, MINT = (255, 246, 232, 255), (220, 217, 255, 255), (205, 243, 211, 255)


def icon(size, pad, square=False):
    im = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if square:
        d.rectangle([0, 0, size, size], fill=CREAM)
    else:
        d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.23), fill=CREAM)
    if size >= 96:  # the blobs are lost at favicon size
        d.ellipse([int(size * .5), int(-size * .2), int(size * 1.2), int(size * .5)], fill=LILAC)
        d.ellipse([int(-size * .25), int(size * .6), int(size * .45), int(size * 1.3)], fill=MINT)
    a = int(size * (1 - 2 * pad))
    im.alpha_composite(art.resize((a, a), Image.LANCZOS), ((size - a) // 2, (size - a) // 2))
    return im


out = os.path.join(ROOT, 'public', 'icons')
os.makedirs(out, exist_ok=True)
icon(512, .1).save(os.path.join(out, 'icon-512.png'))
icon(192, .1).save(os.path.join(out, 'icon-192.png'))
icon(512, .2, square=True).save(os.path.join(out, 'maskable-512.png'))
icon(180, .1, square=True).convert('RGB').save(os.path.join(out, 'apple-touch-icon.png'))
# the browser tab: the mascot alone on transparent, no box (it reads better at 16-32px)
bare = Image.new('RGBA', (64, 64), (0, 0, 0, 0))
bare.alpha_composite(art.resize((64, 64), Image.LANCZOS))
bare.save(os.path.join(out, 'favicon-64.png'))
print(f'icons drawn around {os.path.basename(arg)}')
