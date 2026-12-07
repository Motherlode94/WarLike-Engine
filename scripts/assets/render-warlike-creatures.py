#!/usr/bin/env python3
"""Previews, validation sheets and 2D / 2.5D sprites of the WarLike Originals creatures, without a browser.
Each creature is posed by the engine itself (warlike-creatures/dump.mjs runs parseGlb, sampleRigPose and
deformGlbParts) and drawn here with its embedded textures, emission and transparency.
  python3 scripts/assets/render-warlike-creatures.py               -> previews/<id>.webp, iso/<id>.png, side/<id>.png
  python3 scripts/assets/render-warlike-creatures.py --sheets DIR  -> views (face, profil, dos, 3/4, silhouette, gris) + clips
Options: --dir <folder> (default assets/free/warlike/creatures), --only <id prefix>."""
import json, math, os, subprocess, sys, tempfile
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
opt = lambda name, default=None: sys.argv[sys.argv.index(name) + 1] if name in sys.argv else default
DIR = os.path.join(ROOT, opt('--dir', 'assets/free/warlike/creatures'))
DUMP = os.path.join(ROOT, 'scripts/assets/warlike-creatures/dump.mjs')

def posed(cid, clip='Idle', phase=0.0, sub=''):
    out = os.path.join(tempfile.mkdtemp(), 'pose')
    subprocess.run(['node', DUMP, os.path.join(DIR, sub, cid + '.glb'), clip, str(phase), out], check=True)
    meta = json.load(open(out + '.json')); posed.clips = meta['clips']; data = np.fromfile(out + '.bin', dtype='<f4'); parts = []; o = 0; textures = {}
    for p in meta['index']:
        n = p['count']; v = data[o:o + n * 6].reshape(-1, 3, 6); o += n * 6; uv = data[o:o + n * 2].reshape(-1, 3, 2); o += n * 2; vc = data[o:o + n * 3].reshape(-1, 3, 3); o += n * 3
        if p['texture'] >= 0 and p['texture'] not in textures:
            textures[p['texture']] = (np.asarray(Image.open(out + '.tex%d.png' % p['texture']).convert('RGB'), dtype=np.float64) / 255.0) ** 2.2
        parts.append(dict(pos=v[..., :3] * meta['scale'] + np.array(meta['center']), nor=v[..., 3:], uv=uv, vc=vc, repeat_v=p.get('repeatV', False), color=np.array(p['color']), emissive=np.array(p['emissive']),
                          blend=p['alphaMode'] == 'BLEND', texture=textures.get(p['texture']), name=p['name']))
    return parts

def bounds(parts):
    allp = np.concatenate([q['pos'].reshape(-1, 3) for q in parts]); return allp.min(0), allp.max(0)

def render(parts, yaw, pitch=10, size=320, frame=None, ss=2, background=True, mode='colour'):
    """mode: colour, silhouette (black on white) or grey (one grey material, shading only)."""
    y, p = math.radians(yaw), math.radians(pitch)
    ry = np.array([[math.cos(y), 0, math.sin(y)], [0, 1, 0], [-math.sin(y), 0, math.cos(y)]]); rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]]); rot = rx @ ry
    W = size * ss; H = int(W * (frame[3] - frame[2]) / (frame[1] - frame[0])); sc = W / (frame[1] - frame[0])
    img = np.zeros((H, W, 3)); depth = np.full((H, W), -1e9); alpha = np.zeros((H, W))
    key = np.array([-.45, .75, .55]); key /= np.linalg.norm(key); fill = np.array([.6, .2, -.4]); fill /= np.linalg.norm(fill)
    # Opaque parts first, then the translucent ones over them (they test the depth but do not write it).
    for part in sorted(parts, key=lambda q: q['blend']):
        v = part['pos'] @ rot.T; nv = part['nor']; a = 1.0 if mode != 'colour' else float(part['color'][3]) if part['blend'] else 1.0
        shade = .36 + .6 * np.clip(nv @ key, 0, 1) + .16 * np.clip(nv @ fill, 0, 1) + .1 * np.clip(nv[..., 1], 0, 1)
        sx = (v[..., 0] - frame[0]) * sc; sy = H - (v[..., 1] - frame[2]) * sc; sz = v[..., 2]; tex = part['texture'] if mode == 'colour' else None
        base = part['color'][:3] if mode == 'colour' else np.array([.5, .5, .5]); glow = part['emissive'] if mode == 'colour' else np.zeros(3)
        for i in range(len(v)):
            x0, y0, x1, y1, x2, y2 = sx[i, 0], sy[i, 0], sx[i, 1], sy[i, 1], sx[i, 2], sy[i, 2]
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(area) < 1e-9 or (part['blend'] and mode == 'colour' and area > 0): continue  # translucent: front faces only
            minx, maxx = int(max(0, math.floor(min(x0, x1, x2)))), int(min(W - 1, math.ceil(max(x0, x1, x2)))); miny, maxy = int(max(0, math.floor(min(y0, y1, y2)))), int(min(H - 1, math.ceil(max(y0, y1, y2))))
            if minx > maxx or miny > maxy: continue
            xs, ys = np.meshgrid(np.arange(minx, maxx + 1) + .5, np.arange(miny, maxy + 1) + .5)
            w0 = ((x1 - xs) * (y2 - ys) - (x2 - xs) * (y1 - ys)) / area; w1 = ((x2 - xs) * (y0 - ys) - (x0 - xs) * (y2 - ys)) / area; w2 = 1 - w0 - w1
            inside = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4)
            if not inside.any(): continue
            z = w0 * sz[i, 0] + w1 * sz[i, 1] + w2 * sz[i, 2]; reg = depth[miny:maxy + 1, minx:maxx + 1]; closer = inside & (z > reg)
            if not closer.any(): continue
            s = (w0 * shade[i, 0] + w1 * shade[i, 1] + w2 * shade[i, 2])[closer]; lin = np.tile(base, (len(s), 1))
            if mode == 'colour': lin = lin * (w0[closer][:, None] * part['vc'][i, 0] + w1[closer][:, None] * part['vc'][i, 1] + w2[closer][:, None] * part['vc'][i, 2])
            if tex is not None:
                uu = (w0 * part['uv'][i, 0, 0] + w1 * part['uv'][i, 1, 0] + w2 * part['uv'][i, 2, 0])[closer]; vv = (w0 * part['uv'][i, 0, 1] + w1 * part['uv'][i, 1, 1] + w2 * part['uv'][i, 2, 1])[closer]
                th, tw = tex.shape[:2]; rows = np.floor(vv * th).astype(int) % th if part['repeat_v'] else np.clip((vv * th).astype(int), 0, th - 1); lin = lin * tex[rows, np.floor(uu * tw).astype(int) % tw]
            col = np.clip(np.clip(lin, 0, None) ** (1 / 2.2) * s[:, None] + np.clip(glow, 0, 1) ** (1 / 2.2) * .55, 0, 1)
            target = img[miny:maxy + 1, minx:maxx + 1]; target[closer] = target[closer] * (1 - a) + col * a
            al = alpha[miny:maxy + 1, minx:maxx + 1]; al[closer] = al[closer] + (1 - al[closer]) * a
            if a >= 1: reg[closer] = z[closer]
    edge = np.asarray(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)), dtype=np.float64) / 255.0
    if mode == 'silhouette':
        out = np.ones((H, W, 3)) * (1 - (alpha > .05)[..., None]); return Image.fromarray((out * 255).astype(np.uint8)).resize((size, int(size * H / W)), Image.LANCZOS)
    if not background:
        rgba = np.dstack([np.clip(img, 0, 1), np.clip(np.maximum(alpha, edge * .85), 0, 1)]); return Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').resize((size, int(size * H / W)), Image.LANCZOS)
    yy = np.linspace(0, 1, H)[:, None, None]; bg = np.array([.80, .82, .85]) * (1 - yy) + np.array([.62, .64, .67]) * yy
    # Ground shadow under the creature.
    lo, hi = bounds(parts); c = ((lo + hi) / 2 * [1, 0, 1]) @ rot.T; sh = Image.new('L', (W, H), 0)
    rx_, ry_ = (hi[0] - lo[0]) * .55 * sc, max(4, (hi[2] - lo[2]) * .55 * sc * abs(math.sin(p)) + 6)
    ImageDraw.Draw(sh).ellipse([(c[0] - frame[0]) * sc - rx_, H - (c[1] - frame[2]) * sc - ry_, (c[0] - frame[0]) * sc + rx_, H - (c[1] - frame[2]) * sc + ry_], fill=110)
    bg = bg * (1 - .35 * (np.asarray(sh.filter(ImageFilter.GaussianBlur(10 * ss)), dtype=np.float64) / 255.0)[..., None])
    a3 = np.clip(alpha, 0, 1)[..., None]; out = img * a3 + bg * (1 - a3); out = out * (1 - ((edge - alpha).clip(0, 1) * .7)[..., None])
    return Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8)).resize((size, int(size * H / W)), Image.LANCZOS)

def square(parts, margin=.18, extra=1.0):
    lo, hi = bounds(parts); r = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * (.5 + margin) * extra; cy = (lo[1] + hi[1]) / 2
    return (-r, r, cy - r, cy + r)
def label(im, text):
    ImageDraw.Draw(im).text((8, 6), text, fill=(30, 30, 35)); return im
def row(tiles):
    s = Image.new('RGB', (sum(t.width for t in tiles), max(t.height for t in tiles)), (235, 236, 238)); x = 0
    for t in tiles: s.paste(t, (x, 0)); x += t.width
    return s
if __name__ == '__main__':
    ids = [i for i in sorted(f[:-4] for f in os.listdir(DIR) if f.endswith('.glb')) if i.startswith(opt('--only', ''))]
    if '--sheets' in sys.argv:
        out = opt('--sheets'); os.makedirs(out, exist_ok=True)
        for cid in ids:
            rest = posed(cid); f = square(rest)
            views = [label(render(rest, y, frame=f), t) for y, t in ((0, 'Face'), (90, 'Profil'), (180, 'Dos'), (35, '3/4'))]
            views += [label(render(rest, 35, frame=f, mode='silhouette'), 'Silhouette'), label(render(rest, 35, frame=f, mode='grey'), 'Sans couleur')]
            for level in ('lod1', 'lod2'):
                if os.path.exists(os.path.join(DIR, level, cid + '.glb')): views.append(label(render(posed(cid, sub=level), 35, frame=f), level.upper().replace('LOD', 'LOD ')))
            # One or two telling moments of every clip the file has.
            moments = {'Idle': [.25], 'Walk': [.3, .75], 'Run': [.45], 'Jump': [.55], 'Attack': [.3, .5], 'Cast': [.68], 'Hit': [.2], 'Death': [.45, 1], 'Spawn': [.62], 'Shoot': [.6], 'Throw': [.36, .5], 'Rise': [.4], 'WalkBack': [.3], 'StrafeLeft': [.25], 'StrafeRight': [.25], 'Charge': [.2], 'Dodge': [.5], 'AttackHeavy': [.45, .6], 'AttackCombo': [.24, .5, .76], 'AttackLunge': [.5], 'DeathFront': [.5, 1], 'DeathSpin': [.6, 1], 'Slam': [.42, .58], 'Roar': [.6]}
            meta_clips = [(c, ph) for c in posed.clips if not c.startswith('Face_') for ph in moments.get(c, [.5])][:34]
            big = square(rest, extra=1.9); big = (big[0], big[1], -.12 * (big[1] - big[0]), .88 * (big[1] - big[0]))
            clips = [label(render(posed(cid, c, ph), 60, frame=big, size=240), '%s %.2f' % (c, ph)) for c, ph in meta_clips]
            a, b = row(views), row(clips); s = Image.new('RGB', (max(a.width, b.width), a.height + b.height + 30), (235, 236, 238)); s.paste(a, (0, 30)); s.paste(b, (0, a.height + 30)); ImageDraw.Draw(s).text((10, 9), cid, fill=(20, 20, 25))
            s.save(os.path.join(out, cid + '.png'))
    else:
        for sub in ('previews', 'iso', 'side'): os.makedirs(os.path.join(DIR, sub), exist_ok=True)
        meta_file = os.path.join(DIR, 'sprites.json'); sizes = json.load(open(meta_file)) if os.path.exists(meta_file) else {}
        for cid in ids:
            p = posed(cid); f = square(p); lo, hi = bounds(p); px = lambda extent: max(48, int(round(extent * 64 * 1.36)))  # 64 px = 1 m, margin included
            render(p, 30, frame=f, size=256).save(os.path.join(DIR, 'previews', cid + '.webp'), quality=88)
            # 2.5D: isometric (yaw 45°, pitch 30°); 2D: seen from the side, facing right, slightly from above. Real size.
            extent = max(hi - lo)
            for view, yaw, pitch in (('iso', 45, 30), ('side', 90, 8)):
                im = render(p, yaw, pitch=pitch, frame=f, size=px(extent), background=False, ss=3); box = im.getbbox(); im = im.crop(box) if box else im
                im.save(os.path.join(DIR, view, cid + '.png'), optimize=True); sizes.setdefault(cid, {})[view] = [im.width, im.height]
        # Standalone weapons (props/*.glb): seen from the side, length upwards.
        props = os.path.join(DIR, 'props')
        for pid in sorted(f[:-4] for f in os.listdir(props) if f.endswith('.glb')) if os.path.isdir(props) and opt('--only') in (None, 'prop-') else []:
            p = posed(pid, 'rest', 0, 'props'); gear = pid.endswith(('-headgear', '-pack', '-shield')); (render(p, 30, frame=square(p, margin=.12), size=256) if gear else render(p, 90, pitch=-58, frame=square(p, margin=.12), size=256)).save(os.path.join(DIR, 'previews', 'prop-' + pid + '.webp'), quality=88)
        json.dump(dict(sorted(sizes.items())), open(meta_file, 'w'), indent=1, sort_keys=True); open(meta_file, 'a').write('\n')
