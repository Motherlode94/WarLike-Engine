#!/usr/bin/env python3
"""Previews, control sheets and sprites of the WarLike Originals military vehicles, without a browser.
Each model is read and posed by the engine itself (pose-dump.mjs: parseGlb, sampleRigPose, deformGlbParts).
  python3 scripts/assets/render-warlike-vehicles.py                 -> previews/<id>.webp, previews/<id>-damaged.webp
  python3 scripts/assets/render-warlike-vehicles.py --sprites       -> side/<id>.png, top/<id>.png, iso/<id>.png (32 px per metre), sprites.json
  python3 scripts/assets/render-warlike-vehicles.py --masks         -> masks/<view>/<id>.png (R, G, B = Paint1, Paint2, Paint3; white = Insignia), same size as the sprites
  python3 scripts/assets/render-warlike-vehicles.py --sheets DIR    -> face, profil, dessus, isométrie, LOD 1, LOD 2, épave, clips
Options: --only <id prefix>."""
import importlib.util, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
# --collection <folder under assets/free/warlike> renders another collection built with the same kit (military-structures).
argv = sys.argv[:]; COLLECTION = argv[argv.index('--collection') + 1] if '--collection' in argv else 'military-vehicles'
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..')); DIR = os.path.join(ROOT, 'assets/free/warlike', COLLECTION)
sys.argv = ['x', '--dir', 'assets/free/warlike/' + COLLECTION]
# Half-size of the square frame, in longest dimensions of the model: wide, tall installations need more room than vehicles.
PPM = 256 if COLLECTION == 'weapons' else 32
FRAME = .62 if COLLECTION == 'military-vehicles' else .9
# Supersampling of sprites and masks: large installations are rendered at 2x to keep memory reasonable.
SS = 4 if COLLECTION == 'military-vehicles' else 2
spec = importlib.util.spec_from_file_location('characters', os.path.join(HERE, 'render-warlike-characters.py')); R = importlib.util.module_from_spec(spec); spec.loader.exec_module(R)
opt = lambda name, default=None: argv[argv.index(name) + 1] if name in argv else default
def bounds(parts):
    pts = np.concatenate([q[0].reshape(-1, 3) for q in parts]); return pts.min(0), pts.max(0)
def centred(parts):
    lo, hi = bounds(parts); c = np.array([(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]); return [(q[0] - c, q[1], q[2]) for q in parts], max(hi - lo)
def view(parts, yaw, pitch, size=256, extent=None, transparent=False, ss=2):
    p, ext = centred(parts); ext = extent or ext; lo, hi = bounds(p); r = ext * FRAME
    cy = 0 if pitch > 80 else (lo[1] + hi[1]) / 2
    frame = (-r, r, cy - r, cy + r); im = R.render(p, yaw, pitch=pitch, size=size, frame=frame, ss=ss)
    if not transparent: return im
    # Sprite: a second pass in a key colour gives the mask (figure and outline), without changing the shared renderer.
    key = np.array(R.render([(q[0], q[1], np.array([1.0, 0.0, 1.0])) for q in p], yaw, pitch=pitch, size=size, frame=frame, ss=ss)).astype(float) / 255
    alpha = np.clip((.36 - key[..., 1]) / .2, 0, 1); return Image.fromarray(np.dstack([np.array(im), (alpha * 255).astype(np.uint8)]), 'RGBA')
def label(im, text):
    ImageDraw.Draw(im).text((8, 6), text, fill=(30, 30, 35)); return im
def row(tiles):
    s = Image.new('RGB', (sum(t.width for t in tiles), max(t.height for t in tiles)), (235, 236, 238)); x = 0
    for t in tiles: s.paste(t, (x, 0)); x += t.width
    return s
if __name__ == '__main__':
    ids = [i for i in sorted(f[:-4] for f in os.listdir(DIR) if f.endswith('.glb')) if i.startswith(opt('--only', ''))]
    posed = lambda cid, clip='rest', phase=0, sub='': R.posed(cid, clip, phase, os.path.join(DIR, sub) if sub else DIR)
    if '--sheets' in argv:
        out = opt('--sheets'); os.makedirs(out, exist_ok=True)
        for cid in ids:
            rest = posed(cid); ext = centred(rest)[1]
            tiles = [label(view(rest, y, p, 300, ext), t) for y, p, t in ((0, 6, 'Face'), (90, 6, 'Profil'), (0, 89, 'Dessus'), (40, 28, 'Isométrie'))]
            tiles += [label(view(posed(cid, sub='lod1'), 40, 28, 300, ext), 'LOD 1'), label(view(posed(cid, sub='lod2'), 40, 28, 300, ext), 'LOD 2'), label(view(posed(cid, sub='damaged'), 40, 28, 300, ext), 'Épave')]
            meta = json.loads(open(os.path.join(DIR, cid + '.glb'), 'rb').read()[20:].split(b'\x00')[0].decode('utf8', 'ignore').rsplit('}', 1)[0] + '}') if False else None
            raw = open(os.path.join(DIR, cid + '.glb'), 'rb').read(); clips = json.loads(raw[20:20 + int.from_bytes(raw[12:16], 'little')])['asset']['extras'].get('warlikeVehicle', json.loads(raw[20:20 + int.from_bytes(raw[12:16], 'little')])['asset']['extras'].get('warlikeStructure'))['clips']
            moves = [label(view(posed(cid, c, ph), 40, 28, 300, ext * 1.25), '%s %.2f' % (c, ph)) for c in clips if c not in ('Drive', 'Reverse') for ph in ((.25,) if c in ('TurretSweep', 'GunTraverse', 'SensorScan', 'DishScan', 'CraneTurn', 'ArmTurn') else (.08,) if c == 'Fire' else (.5,) if c in ('ArmDig', 'GunElevate') and False else (1.0,) if c not in ('GunElevate', 'ArmDig') else (.3,))]
            a, b = row(tiles), row(moves) if moves else None; s = Image.new('RGB', (max(a.width, b.width if b else 0), a.height + (b.height if b else 0)), (235, 236, 238)); s.paste(a, (0, 0))
            if b: s.paste(b, (0, a.height))
            s.save(os.path.join(out, cid + '.png'))
    elif '--masks' in argv:
        # Material identification masks for dynamic recolouring: one PNG per sprite, same size and framing.
        # R, G, B = coverage of Paint1, Paint2, Paint3; Insignia is white. Nothing else of the vehicle is in the mask.
        import subprocess, tempfile
        def named(cid):
            out = os.path.join(tempfile.mkdtemp(), 'pose'); subprocess.run(['node', R.DUMP, cid, 'rest', '0', out, DIR], check=True)
            return R.load(out), [p.get('name') for p in json.load(open(out + '.json'))['index']]
        for v in ('side', 'top', 'iso'): os.makedirs(os.path.join(DIR, 'masks', v), exist_ok=True)
        for cid in ids:
            rest, names = named(cid); ext = centred(rest)[1]; px = int(round(ext * 2 * FRAME * PPM))
            for v, yaw, pitch in (('side', 90, 4), ('top', 0, 89.9), ('iso', 45, 30)):
                box = view(rest, yaw, pitch, px, ext, transparent=True, ss=max(1, min(SS, 4096 // px))).getbbox(); chans = []
                for target in ('Paint1', 'Paint2', 'Paint3', 'Insignia'):
                    # The target material in magenta, every other part in green: where red beats green, the material shows.
                    keyed = [(q[0], q[1], np.array([1.0, 0.0, 1.0]) if n == target else np.array([0.0, 1.0, 0.0])) for q, n in zip(rest, names)]
                    im = np.array(view(keyed, yaw, pitch, px, ext, transparent=True, ss=max(1, min(SS, 4096 // px)))).astype(float) / 255
                    r, g, a = im[..., 0], im[..., 1], im[..., 3]; chans.append(np.clip((r - g) / np.maximum(r + g, 1e-3) * 4 + .5, 0, 1) * (r + g > .08) * a)
                p1, p2, p3, ins = chans; rgb = np.clip(np.dstack([p1, p2, p3]) + ins[..., None], 0, 1)
                Image.fromarray((rgb * 255).astype(np.uint8), 'RGB').crop(box).save(os.path.join(DIR, 'masks', v, cid + '.png'), optimize=True)
            print('masks', cid, flush=True)
    elif '--sprites' in argv:
        meta_file = os.path.join(DIR, 'sprites.json'); sizes = json.load(open(meta_file)) if os.path.exists(meta_file) else {}
        for v in ('side', 'top', 'iso'): os.makedirs(os.path.join(DIR, v), exist_ok=True)
        for cid in ids:
            rest = posed(cid); ext = centred(rest)[1]; px = int(round(ext * 2 * FRAME * PPM))
            for v, yaw, pitch in (('side', 90, 4), ('top', 0, 89.9), ('iso', 45, 30)):
                im = view(rest, yaw, pitch, px, ext, transparent=True, ss=max(1, min(SS, 4096 // px))); im = im.crop(im.getbbox()); im.save(os.path.join(DIR, v, cid + '.png'), optimize=True); sizes.setdefault(cid, {})[v] = [im.width, im.height]
        json.dump(dict(sorted(sizes.items())), open(meta_file, 'w'), indent=1, sort_keys=True); open(meta_file, 'a').write('\n')
    else:
        os.makedirs(os.path.join(DIR, 'previews'), exist_ok=True)
        for cid in ids:
            view(posed(cid), 40, 26).save(os.path.join(DIR, 'previews', cid + '.webp'), quality=88)
            view(posed(cid, sub='damaged'), 40, 26).save(os.path.join(DIR, 'previews', cid + '-damaged.webp'), quality=88)
