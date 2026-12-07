#!/usr/bin/env python3
"""Renders WarLike Originals · Kit 2 GLB models into transparent PNG sprites, without a browser:
  - iso/<id>.png   2.5D isometric sprite (yaw 45°, pitch 30°, orthographic), for isometric maps;
  - side/<id>.png  2D sprite seen from the front, slightly from above (pitch 12°), for side-view and top-down 2D;
  - previews/<id>.webp  catalog thumbnail (the iso view on a neutral background).
Flat-shaded like the engine's low-poly look: sun from the upper left, soft ambient, thin dark outline.
  python3 scripts/assets/render-warlike-sprites.py
"""
import json, math, os, struct, sys
import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets/free/warlike/originals-kit2')

def read_glb(path):
    data = open(path, 'rb').read()
    n = struct.unpack_from('<I', data, 12)[0]
    gltf = json.loads(data[20:20 + n])
    binary = data[20 + n + 8:]
    tris = []
    for prim in gltf['meshes'][0]['primitives']:
        acc = gltf['accessors'][prim['attributes']['POSITION']]
        view = gltf['bufferViews'][acc['bufferView']]
        pos = np.frombuffer(binary, dtype='<f4', count=acc['count'] * 3, offset=view.get('byteOffset', 0) + acc.get('byteOffset', 0)).reshape(-1, 3, 3)
        lin = gltf['materials'][prim['material']]['pbrMetallicRoughness']['baseColorFactor'][:3]
        srgb = [c ** (1 / 2.2) for c in lin]
        tris.append((pos, np.array(srgb)))
    return tris

def view_matrix(yaw, pitch):
    y, p = math.radians(yaw), math.radians(pitch)
    ry = np.array([[math.cos(y), 0, -math.sin(y)], [0, 1, 0], [math.sin(y), 0, math.cos(y)]])
    rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    return rx @ ry

def render(tris, yaw, pitch, size, margin=0.08, ss=3):
    rot = view_matrix(yaw, pitch)
    allp = np.concatenate([t[0].reshape(-1, 3) for t in tris]) @ rot.T
    lo, hi = allp[:, :2].min(0), allp[:, :2].max(0)
    span = max(hi - lo) * (1 + 2 * margin)
    W = size * ss
    scale = W / span
    center = (lo + hi) / 2
    color = np.zeros((W, W, 3)); alpha = np.zeros((W, W)); depth = np.full((W, W), -1e9)
    light = np.array([-0.5, 0.8, 0.45]); light /= np.linalg.norm(light)
    for pos, base in tris:
        world_n = np.cross(pos[:, 1] - pos[:, 0], pos[:, 2] - pos[:, 0])
        world_n /= np.linalg.norm(world_n, axis=1, keepdims=True) + 1e-12
        shade = 0.42 + 0.68 * np.clip(world_n @ light, 0, 1) + 0.08 * np.clip(world_n[:, 1], 0, 1)
        v = pos @ rot.T
        sx = (v[..., 0] - center[0]) * scale + W / 2
        sy = W / 2 - (v[..., 1] - center[1]) * scale
        sz = v[..., 2]
        for i in range(len(v)):
            x0, y0, x1, y1, x2, y2 = sx[i, 0], sy[i, 0], sx[i, 1], sy[i, 1], sx[i, 2], sy[i, 2]
            area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(area) < 1e-9:
                continue
            minx, maxx = int(max(0, math.floor(min(x0, x1, x2)))), int(min(W - 1, math.ceil(max(x0, x1, x2))))
            miny, maxy = int(max(0, math.floor(min(y0, y1, y2)))), int(min(W - 1, math.ceil(max(y0, y1, y2))))
            if minx > maxx or miny > maxy:
                continue
            xs, ys = np.meshgrid(np.arange(minx, maxx + 1) + .5, np.arange(miny, maxy + 1) + .5)
            w0 = ((x1 - xs) * (y2 - ys) - (x2 - xs) * (y1 - ys)) / area
            w1 = ((x2 - xs) * (y0 - ys) - (x0 - xs) * (y2 - ys)) / area
            w2 = 1 - w0 - w1
            inside = (w0 >= 0) & (w1 >= 0) & (w2 >= 0)
            if not inside.any():
                continue
            z = w0 * sz[i, 0] + w1 * sz[i, 1] + w2 * sz[i, 2]
            region = depth[miny:maxy + 1, minx:maxx + 1]
            closer = inside & (z > region)
            region[closer] = z[closer]
            c = np.clip(base * shade[i], 0, 1)
            color[miny:maxy + 1, minx:maxx + 1][closer] = c
            alpha[miny:maxy + 1, minx:maxx + 1][closer] = 1
    # Thin outline: pixels next to the silhouette, darkened.
    a = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * ss + 1))
    outline = (np.array(a) / 255.0) * (1 - alpha)
    rgb = color * alpha[..., None] + np.array([0.11, 0.1, 0.09]) * outline[..., None]
    out = np.dstack([rgb, np.clip(alpha + outline, 0, 1)])
    img = Image.fromarray((out * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
    # Pixels per metre of the sprite, so the 2D catalog can give it its real size.
    return img, scale / ss

# Long props seen from the side in a side-view game; every vehicle and character is added from its recipe category.
SIDEWAYS = {'sleeping-bag', 'skeleton-remains', 'rope-bridge', 'fishing-dock'}
PROFILE_CATEGORIES = {'Vehicles', 'Characters'}

def sideways(model):
    recipe = os.path.join(ROOT, 'assets/procedural/warlike', model + '.json')
    if model in SIDEWAYS:
        return True
    if os.path.exists(recipe):
        with open(recipe) as f:
            return json.load(f).get('category') in PROFILE_CATEGORIES
    return False

def main():
    catalog = os.path.join(ROOT, 'js/assets/warlike-original-models.js')
    ids = sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.glb'))
    for sub in ('iso', 'side', 'previews'):
        os.makedirs(os.path.join(SRC, sub), exist_ok=True)
    meta = {}
    for model in ids:
        tris = read_glb(os.path.join(SRC, model + '.glb'))
        iso, iso_ppm = render(tris, 45, 30, 256)
        # Vehicles drive and characters walk along Z: a side-view game sees them in profile.
        side, side_ppm = render(tris, -90 if sideways(model) else 0, 12, 256)
        entry = {}
        for name, img, ppm in (('iso', iso, iso_ppm), ('side', side, side_ppm)):
            box = img.getbbox() or (0, 0, img.width, img.height)
            box = (max(0, box[0] - 1), max(0, box[1] - 1), min(img.width, box[2] + 1), min(img.height, box[3] + 1))
            crop = img.crop(box)
            crop.save(os.path.join(SRC, name, model + '.png'), optimize=True)
            entry[name] = {'width': crop.width, 'height': crop.height, 'pixelsPerMetre': round(ppm, 4)}
        meta[model] = entry
        bg = Image.new('RGBA', (256, 256), (52, 58, 66, 255)); bg.alpha_composite(iso)
        bg.convert('RGB').save(os.path.join(SRC, 'previews', model + '.webp'), quality=88)
        print('rendered', model)
    with open(os.path.join(SRC, 'sprites.json'), 'w') as f:
        json.dump(meta, f, indent=1, sort_keys=True)
        f.write('\n')
    print(len(ids), 'models')

if __name__ == '__main__':
    main()
