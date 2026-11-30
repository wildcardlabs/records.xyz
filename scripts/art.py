#!/usr/bin/env python3
"""3D pictures for every emoji the app uses: public/art/<code>.webp, from Microsoft's Fluent Emoji 3D set (MIT).

    python3 scripts/art.py            # scan src/ for emoji, fetch the ones without a picture yet
    python3 scripts/art.py 🔑 🐷      # fetch these too

The <Art> component (src/kit/Art.tsx) shows /art/<code>.webp and falls back to the plain emoji when a
picture is missing, so a new emoji works straight away and looks right once this has been run.
Needs Pillow. Pictures are 160 px WebP, a few KB each.
"""
import glob, io, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
OUT = os.path.join(ROOT, 'public', 'art')
SIZE = 160
RAW = 'https://raw.githubusercontent.com/microsoft/fluentui-emoji/main/assets'
NAMES = 'https://cdn.jsdelivr.net/npm/unicode-emoji-json@0.8.0/data-by-emoji.json'
BAZOO = '/home/user/bazoo/art'  # a local copy of the same set, used when present

EMOJI = re.compile(r'(?:[\U0001F1E6-\U0001F1FF]{2}|[#*0-9]️?⃣|(?:[©®‼-㊙\U0001F000-\U0001FAFF][️\U0001F3FB-\U0001F3FF]?)(?:‍[♀♂⚕-❤\U0001F000-\U0001FAFF][️\U0001F3FB-\U0001F3FF]?)*)')
plain = lambda s: s.replace('️', '')
code = lambda s: '-'.join(f'{ord(c):x}' for c in plain(s))

def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'records-art/1.0'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read()

used = set(plain(e) for e in sys.argv[1:])
for f in glob.glob(os.path.join(ROOT, 'src', '**', '*.ts*'), recursive=True):
    used.update(plain(m) for m in EMOJI.findall(open(f, encoding='utf8').read()))
# arrows, ©, ™ and friends are text, not pictures
used = {e for e in used if not re.fullmatch(r'[©®™←-⇿…–—·•›‹]', e)}
todo = sorted(e for e in used if not os.path.exists(os.path.join(OUT, code(e) + '.webp')))
if not todo:
    print(f'{len(used)} emoji, all have pictures'); sys.exit(0)

names = json.loads(get(NAMES))
# only real emoji: symbols like ∋ or ▾ in the code are text
todo = [e for e in todo if e in names or e + '\ufe0f' in names]
def lookup(e):
    for k in (e, e + '️'):
        if k in names: return names[k]['name']
    return None

def save(e, data):
    im = Image.open(io.BytesIO(data)).convert('RGBA')
    im.thumbnail((SIZE, SIZE), Image.LANCZOS)
    im.save(os.path.join(OUT, code(e) + '.webp'), 'WEBP', quality=88, method=6)

def fetch(e):
    local = os.path.join(BAZOO, code(e) + '.webp')
    if os.path.exists(local):
        save(e, open(local, 'rb').read()); return e, 'bazoo'
    name = lookup(e)
    if not name: return e, None
    folder = name[0].upper() + name[1:]
    file = re.sub(r'[^a-z0-9]+', '_', name.lower()).strip('_')
    q = urllib.parse.quote
    for path in (f'{q(folder)}/3D/{file}_3d.png', f'{q(folder)}/Default/3D/{file}_3d_default.png'):
        try:
            save(e, get(f'{RAW}/{path}')); return e, 'fluent'
        except Exception:
            pass
    return e, None

import urllib.parse
os.makedirs(OUT, exist_ok=True)
with ThreadPoolExecutor(12) as pool:
    results = list(pool.map(fetch, todo))
got = [e for e, how in results if how]
miss = [e for e, how in results if not how]
print(f'{len(used)} emoji · fetched {len(got)}: {"".join(got)}')
if miss: print(f'no 3D picture (shown as plain emoji): {" ".join(miss)}')
