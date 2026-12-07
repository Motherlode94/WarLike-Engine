#!/usr/bin/env python3
# Previews of the WarLike Originals characters, posed by the engine itself (pose-dump.mjs runs parseGlb,
# sampleRigPose and deformGlbParts), then drawn here with smooth shading. No browser needed.
#   python3 scripts/assets/render-warlike-characters.py              -> previews/<id>.webp (Idle, 3/4)
#   python3 scripts/assets/render-warlike-characters.py --sheets DIR -> front/profile/back/3-4 sheets + clip strips
import json, math, sys, numpy as np
from PIL import Image, ImageDraw, ImageFont
def load(path):
    meta = json.load(open(path + '.json')); data = np.fromfile(path + '.bin', dtype='<f4'); out = []; o = 0
    for p in meta['index']:
        n = p['count']; v = data[o:o + n * 6].reshape(-1, 3, 6); o += n * 6
        pos = v[..., :3] * meta['scale'] + np.array(meta['center']); nor = v[..., 3:]
        col = np.array(p['color'][:3]) ** (1 / 2.2); out.append((pos, nor, col))
    return out
def render(parts, yaw, pitch=8, size=380, frame=(-.62, .62, -.04, 1.96), ss=2, transparent=False):
    y, p = math.radians(yaw), math.radians(pitch)
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]])
    rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    rot = rx @ ry
    W = size * ss; H = int(W * (frame[3] - frame[2]) / (frame[1] - frame[0]))
    sc = W / (frame[1] - frame[0])
    img = np.zeros((H, W, 3)); depth = np.full((H, W), -1e9); alpha = np.zeros((H, W))
    yy = np.linspace(0, 1, H)[:, None, None]; img[:] = np.array([.80, .82, .85]) * (1 - yy) + np.array([.62, .64, .67]) * yy
    key = np.array([-.45, .75, .55]); key /= np.linalg.norm(key); fill = np.array([.6, .2, -.4]); fill /= np.linalg.norm(fill)
    # Ground shadow: project vertices straight down.
    allp = np.concatenate([q[0].reshape(-1, 3) for q in parts])
    sh = Image.new('L', (W, H), 0); d = ImageDraw.Draw(sh)
    g = allp.copy(); g[:, 1] = 0; gv = g @ rot.T
    for x, yv in zip((gv[:, 0] - frame[0]) * sc, H - (gv[:, 1] - frame[2]) * sc): d.ellipse([x - 6, yv - 3, x + 6, yv + 3], fill=90)
    from PIL import ImageFilter
    sha = np.array(sh.filter(ImageFilter.GaussianBlur(10))) / 255.0
    img *= (1 - .35 * sha[..., None])
    for pos, nor, col in parts:
        v = pos @ rot.T; nv = nor
        shade = .34 + .62 * np.clip(nv @ key, 0, 1) + .16 * np.clip(nv @ fill, 0, 1) + .1 * np.clip(nv[..., 1], 0, 1)
        sx = (v[..., 0] - frame[0]) * sc; sy = H - (v[..., 1] - frame[2]) * sc; sz = v[..., 2]
        for i in range(len(v)):
            x0, y0, x1, y1, x2, y2 = sx[i, 0], sy[i, 0], sx[i, 1], sy[i, 1], sx[i, 2], sy[i, 2]
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(area) < 1e-9: continue
            minx, maxx = int(max(0, math.floor(min(x0, x1, x2)))), int(min(W - 1, math.ceil(max(x0, x1, x2))))
            miny, maxy = int(max(0, math.floor(min(y0, y1, y2)))), int(min(H - 1, math.ceil(max(y0, y1, y2))))
            if minx > maxx or miny > maxy: continue
            xs, ys = np.meshgrid(np.arange(minx, maxx + 1) + .5, np.arange(miny, maxy + 1) + .5)
            w0 = ((x1 - xs) * (y2 - ys) - (x2 - xs) * (y1 - ys)) / area; w1 = ((x2 - xs) * (y0 - ys) - (x0 - xs) * (y2 - ys)) / area; w2 = 1 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not inside.any(): continue
            z = w0 * sz[i, 0] + w1 * sz[i, 1] + w2 * sz[i, 2]
            reg = depth[miny:maxy + 1, minx:maxx + 1]; closer = inside & (z > reg); reg[closer] = z[closer]
            s = w0 * shade[i, 0] + w1 * shade[i, 1] + w2 * shade[i, 2]
            img[miny:maxy + 1, minx:maxx + 1][closer] = np.clip(col[None, :] * s[closer][:, None], 0, 1)
            alpha[miny:maxy + 1, minx:maxx + 1][closer] = 1
    from PIL import ImageFilter as F
    a = np.array(Image.fromarray((alpha * 255).astype(np.uint8)).filter(F.MaxFilter(3))) / 255.0
    edge = a * (1 - alpha); img = img * (1 - edge[..., None] * .8)
    if transparent:  # sprite: the figure and its outline on a transparent background
        rgba = np.dstack([np.clip(img, 0, 1), np.where(alpha > 0, 1.0, a)])
        return Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').resize((size, int(size * H / W)), Image.LANCZOS)
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((size, int(size * H / W)), Image.LANCZOS)

import os, subprocess, tempfile
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
# --dir <folder>: another collection built on the same rig (assets/free/warlike/military); --only <id prefix>.
opt = lambda name, default=None: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
DIR = os.path.join(ROOT, opt('--dir', 'assets/free/warlike/characters'))
DUMP = os.path.join(ROOT, 'scripts/assets/warlike-characters/pose-dump.mjs')
def posed(cid, clip='Idle', phase=0.0, folder=None):
    out = os.path.join(tempfile.mkdtemp(), 'pose')
    subprocess.run(['node', DUMP, cid, clip, str(phase), out, folder or DIR], check=True)
    return load(out)
def sheet(tiles, label):
    W = sum(t.width for t in tiles); H = tiles[0].height + 34
    s = Image.new('RGB', (W, H), (235, 236, 238)); x = 0
    for t in tiles: s.paste(t, (x, 34)); x += t.width
    ImageDraw.Draw(s).text((12, 10), label, fill=(20, 20, 25)); return s
def tile(parts, yaw, text, **kw):
    im = render(parts, yaw, **kw); ImageDraw.Draw(im).text((10, 8), text, fill=(40, 40, 45)); return im
if __name__ == '__main__':
    ids = sorted(f[:-4] for f in os.listdir(DIR) if f.endswith('.glb'))
    ids = [i for i in ids if i.startswith(opt('--only', ''))]
    if '--sheets' in sys.argv:
        out = sys.argv[sys.argv.index('--sheets') + 1]; os.makedirs(out, exist_ok=True)
        for cid in ids:
            p = posed(cid)
            sheet([tile(p, y, t) for y, t in ((0, 'Face'), (90, 'Profil'), (180, 'Dos'), (35, '3/4'))], cid).save(os.path.join(out, cid + '-vues.png'))
            if '--views-only' in sys.argv: continue
            clips = [('Idle', 0), ('Walk', .25), ('Run', .25), ('Sprint', .3), ('Jump', .55), ('Crouch', 0), ('Sit', 0), ('Attack', .5), ('Aim', 0), ('Carry', 0), ('Interact', .45), ('Death', 1)]
            sheet([tile(posed(cid, c, ph), 40, c, frame=(-.9, .9, -.04, 2.2), size=300) for c, ph in clips], cid + ' - animations').save(os.path.join(out, cid + '-animations.png'))
    elif '--sprites' in sys.argv:
        # 2D (side view) and 2.5D (isometric) sprites at 64 px per metre, in the Idle pose: side/<id>.png, iso/<id>.png, sprites.json.
        meta_file = os.path.join(DIR, 'sprites.json'); sizes = json.load(open(meta_file)) if os.path.exists(meta_file) else {}
        frame = (-1.5, 1.5, -.1, 2.9); px = int((frame[1] - frame[0]) * 64)
        for view in ('iso', 'side'): os.makedirs(os.path.join(DIR, view), exist_ok=True)
        for cid in ids:
            p = posed(cid, 'Idle', 0)
            for view, yaw, pitch in (('iso', 45, 30), ('side', 90, 8)):
                im = render(p, yaw, pitch=pitch, size=px, frame=frame, ss=3, transparent=True); im = im.crop(im.getbbox())
                im.save(os.path.join(DIR, view, cid + '.png'), optimize=True); sizes.setdefault(cid, {})[view] = [im.width, im.height]
        json.dump(dict(sorted(sizes.items())), open(meta_file, 'w'), indent=1, sort_keys=True); open(meta_file, 'a').write('\n')
    elif '--gear' in sys.argv:
        # Thumbnails of the independent equipment (gear/*.glb), framed on each piece.
        gear = os.path.join(DIR, 'gear'); os.makedirs(os.path.join(DIR, 'previews'), exist_ok=True)
        for pid in sorted(f[:-4] for f in os.listdir(gear) if f.endswith('.glb') and f.startswith(opt('--only', ''))):
            p = posed(pid, 'rest', 0, gear); pts = np.concatenate([q[0].reshape(-1, 3) for q in p]); lo, hi = pts.min(0), pts.max(0); c = (lo + hi) / 2; rad = max(hi - lo) * .72 + .02; p = [(q[0] - c, q[1], q[2]) for q in p]
            render(p, 150 if '-pack-' in pid or '-launcher-' in pid or 'detector' in pid else 30, pitch=14, size=256, frame=(-rad, rad, -rad, rad)).save(os.path.join(DIR, 'previews', 'gear-' + pid + '.webp'), quality=88)
            # The same piece worn by the soldier it comes from.
            raw = open(os.path.join(gear, pid + '.glb'), 'rb').read(); info = json.loads(raw[20:20 + int.from_bytes(raw[12:16], 'little')])['asset']['extras']['warlikeProp']; who = info['madeFor']; top = 1.83 if who['base'] == 'male' else 1.69
            back = info['kind'] in ('pack', 'launcher') or 'detector' in pid; tall = 'radio-long' in pid or 'launcher' in pid or 'mortar' in pid
            fr = (-.34, .34, top - .5, top + .18) if info['kind'] == 'headgear' else (-.9, .9, .75, 2.55) if tall else (-.6, .6, .75, 1.95) if back else (-.45, .45, .85, 1.75)
            render(posed(who['from']), 150 if back else 28, pitch=10, size=256, frame=fr).save(os.path.join(DIR, 'previews', 'gear-' + pid + '-worn.webp'), quality=88)
    else:
        os.makedirs(os.path.join(DIR, 'previews'), exist_ok=True)
        for cid in ids:
            im = render(posed(cid), 30, size=256, frame=(-1.0, 1.0, -.05, 1.95))
            im.save(os.path.join(DIR, 'previews', cid + '.webp'), quality=88)
        # Standalone props of the collection (weapons/*.glb), seen from the side.
        props = os.path.join(DIR, 'weapons')
        for pid in sorted(f[:-4] for f in os.listdir(props) if f.endswith('.glb')) if os.path.isdir(props) and opt('--only') in (None, 'weapon-') else []:
            im = render(posed(pid, 'rest', 0, props), 12, pitch=-78, size=256, frame=(-.82, .38, -.52, .68))
            im.save(os.path.join(DIR, 'previews', 'weapon-' + pid + '.webp'), quality=88)
