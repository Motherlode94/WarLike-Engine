#!/usr/bin/env python3
"""Renders WarLike Originals · Kit 2 GLB models into transparent PNG sprites, without a browser:
Every sprite is drawn at the same scale, 64 px = 1 m: the PNG has its real size, vehicles next to characters included.
  - iso/<id>.png   2.5D isometric sprite (yaw 45°, pitch 30°, orthographic), for isometric maps;
  - side/<id>.png  2D sprite seen from the front, slightly from above (pitch 12°), for side-view and top-down 2D;
  - previews/<id>.webp  catalog thumbnail (the iso view on a neutral background).
Low-poly look with believable light and materials: sun from the upper left with cast shadows, sky and ground
fill light, contact shading, a surface per material (wood grain, stone courses, roof tiles, metal shine, glass,
glowing fire and crystals), ink lines on the edges and a tinted outline. Sprite sizes depend on geometry only.
  python3 scripts/assets/render-warlike-sprites.py                   every model
  python3 scripts/assets/render-warlike-sprites.py barrel tank       only these (sprites.json keeps the others)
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
        mat = gltf['materials'][prim['material']]
        lin = mat['pbrMetallicRoughness']['baseColorFactor'][:3]
        srgb = [c ** (1 / 2.2) for c in lin]
        # The material name is the recipe colour (#rrggbb): it tells the renderer what the surface is made of.
        tris.append((pos.astype(np.float64), np.array(srgb), str(mat.get('name', '')).lower()))
    return tris

def view_matrix(yaw, pitch):
    y, p = math.radians(yaw), math.radians(pitch)
    ry = np.array([[math.cos(y), 0, -math.sin(y)], [0, 1, 0], [math.sin(y), 0, math.cos(y)]])
    rx = np.array([[1, 0, 0], [0, math.cos(p), -math.sin(p)], [0, math.sin(p), math.cos(p)]])
    return rx @ ry

# ---- Surfaces. The recipes only carry a colour; the palette of warlike-originals-recipes.mjs says what each
# colour stands for, so the renderer can give wood its grain, stone its blocks, metal its shine, and so on.
WOOD, FOLIAGE, ROCK, MASONRY, CONCRETE, BRICK, PLASTER, ROOF, METAL, GOLD, PAINT, SOFT, GLASS, FIRE, GEM, RUBBER = range(16)
SURFACES = {
    WOOD: '6b4a2b 4f3720 a0703f 7a5230 b98a52 5c4632 3a2a1c 6e3b22 8a4b2a 8c6a3c',
    FOLIAGE: '4f8f3a 2f6b35 79b04a 2e5f3e 5f7a3a',
    ROCK: '8a8d8f 6d7073',
    MASONRY: '9a958a 77736a cfae7a a88757',
    CONCRETE: 'a7a59d 85837c',
    BRICK: 'a65e45',
    PLASTER: 'e3d6b8',
    ROOF: '7b3b2e 5d6168',
    METAL: '6f7780 4c535b 3f4247 55606b 3c4246 2a2c30',
    GOLD: 'd9a72e a87b1c',
    PAINT: '5b6337 424a2a b3402f c23b2a e07b2e e8e6df e0b832 3d6fa3 3e8f4a efe3c6',
    SOFT: 'c9b98a 5e6b3c c2a878 a39468 9c2f2f 8f3b3b 3b5a8f d8bf6a c9a84a 7a4b2a 6d4a8c d6a97f e0b48c e6dcc3',
    GLASS: '7fa6c2 3f7fa6 bfe3ef 2c4a5c',
    FIRE: 'f2a03a d8562a e2512a',
    GEM: '5fc6d9 2f8ea3 b3203a',
    RUBBER: '2c2e31 1e1c1a',
}
WATER = {'#3f7fa6'}
SURFACE_OF = {'#' + h: kind for kind, hexes in SURFACES.items() for h in hexes.split()}
# Per surface: shine strength, shine tightness.
SHINE = {METAL: (0.34, 18), GOLD: (0.6, 22), PAINT: (0.1, 10), GLASS: (0.5, 30), GEM: (0.55, 26), ROOF: (0.05, 8)}

def _hash(i, j, k, seed=0):
    h = (i.astype(np.int64) * 374761393 + j.astype(np.int64) * 668265263 + k.astype(np.int64) * 2147483647 + seed * 974711) & 0xffffffff
    h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff
    h = h ^ (h >> 16)
    return (h & 0xffff) / 65535.0

def noise3(p, seed=0):
    """Value noise in [0, 1] on world positions (N, 3): the same point looks the same in every view."""
    f = np.floor(p); t = p - f; t = t * t * (3 - 2 * t)
    i, j, k = f[:, 0], f[:, 1], f[:, 2]
    out = 0
    for dx in (0, 1):
        wx = t[:, 0] if dx else 1 - t[:, 0]
        for dy in (0, 1):
            wy = t[:, 1] if dy else 1 - t[:, 1]
            for dz in (0, 1):
                wz = t[:, 2] if dz else 1 - t[:, 2]
                out = out + wx * wy * wz * _hash(i + dx, j + dy, k + dz, seed)
    return out

def rasterize(P, rot, W, scale, center):
    """Depth buffer and triangle index buffer of triangles P (T, 3, 3) seen through rot (orthographic)."""
    v = P @ rot.T
    sx = (v[..., 0] - center[0]) * scale + W / 2
    sy = W / 2 - (v[..., 1] - center[1]) * scale
    sz = v[..., 2]
    depth = np.full((W, W), -1e9); tid = np.full((W, W), -1, np.int32)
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
        tid[miny:maxy + 1, minx:maxx + 1][closer] = i
    return depth, tid

def surface_albedo(kind, base, p, n, grain, area, tri_rand):
    """Colour of the surface at world points p (N, 3): the recipe colour plus what the material looks like up close."""
    N = len(p)
    f = np.ones(N)                                    # brightness factor
    tint = np.zeros((N, 3))                           # small colour shift
    up = np.abs(n[:, 1])
    tangent = np.cross(np.array([0.0, 1.0, 0.0]), n); tl = np.linalg.norm(tangent, axis=1, keepdims=True)
    tangent = np.where(tl > 1e-6, tangent / np.maximum(tl, 1e-6), np.array([1.0, 0.0, 0.0]))
    s = (p * tangent).sum(1)                          # horizontal position along the face
    def sel(k): return kind == k
    def blocks(mask, row, length, mortar, strength, jitter, seed):
        """Courses of stone or brick on large upright faces: mortar lines and one tone per block."""
        m = mask & (up < 0.35) & (area > row * length * 0.9)
        if not m.any(): return
        r = np.floor(p[m, 1] / row); col = s[m] / length + 0.5 * (r % 2)
        fy = p[m, 1] / row - r; fx = col - np.floor(col)
        joint = np.minimum(np.minimum(fy, 1 - fy) * row, np.minimum(fx, 1 - fx) * length)
        line = np.clip(1 - joint / mortar, 0, 1)
        tone = _hash(r, np.floor(col), np.round(n[m, 0] * 3) + 7 * np.round(n[m, 2] * 3), seed) - 0.5
        f[m] *= (1 + jitter * tone) * (1 - strength * line)
    m = sel(WOOD)
    if m.any():                                       # grain: fine streaks along the piece, slow change across it
        g = grain[m]; along = (p[m] * g).sum(1, keepdims=True); across = p[m] - along * g
        f[m] *= 1 + 0.2 * (noise3(across * 34 + g * along * 2.2, 1) - 0.5) + 0.12 * (noise3(across * 7 + g * along * 0.9, 2) - 0.5)
        tint[m] += (tri_rand[m, None] - 0.5) * np.array([0.05, 0.03, 0.0])
    m = sel(FOLIAGE)
    if m.any():                                       # leaves: each facet its own green, dappled
        f[m] *= 1 + 0.2 * (tri_rand[m] - 0.5) + 0.16 * (noise3(p[m] * 9, 3) - 0.5)
        tint[m] += (tri_rand[m, None] - 0.5) * np.array([0.09, 0.05, -0.05])
    m = sel(ROCK)
    if m.any():
        f[m] *= 1 + 0.12 * (tri_rand[m] - 0.5) + 0.16 * (noise3(p[m] * 4, 4) - 0.5) + 0.1 * (noise3(p[m] * 26, 5) - 0.5)
    for k, amp in ((MASONRY, 0.14), (CONCRETE, 0.1), (BRICK, 0.1), (PLASTER, 0.07)):
        m = sel(k)
        if m.any():                                   # weathering: stains at two scales, darker streaks running down
            f[m] *= 1 + amp * (noise3(p[m] * 2.2, 6) - 0.5) + amp * 0.8 * (noise3(p[m] * 21, 7) - 0.5) + amp * 0.5 * (noise3(p[m] * np.array([9, 0.9, 9]), 8) - 0.5)
    blocks(sel(MASONRY), 0.42, 0.85, 0.035, 0.3, 0.14, 11)
    blocks(sel(BRICK), 0.14, 0.34, 0.016, 0.3, 0.2, 12)
    m = sel(ROOF)
    if m.any():                                       # rows of tiles following the slope
        row = p[m, 1] / 0.22; fr = row - np.floor(row)
        f[m] *= (0.86 + 0.2 * fr) * (1 + 0.12 * (_hash(np.floor(row), np.floor(s[m] / 0.3 + 0.5 * (np.floor(row) % 2)), np.zeros(m.sum()), 13) - 0.5))
    for k in (METAL, GOLD):
        m = sel(k)
        if m.any():                                   # brushed and a little worn
            f[m] *= 1 + 0.1 * (noise3(p[m] * np.array([3, 30, 3]), 14) - 0.5) + 0.1 * (noise3(p[m] * 5, 15) - 0.5)
    m = sel(PAINT)
    if m.any():                                       # paint: mostly even, dust and scuffs
        wear = noise3(p[m] * 6, 16)
        f[m] *= 1 + 0.07 * (noise3(p[m] * 2.5, 17) - 0.5) - 0.1 * np.clip(wear - 0.72, 0, 1) / 0.28
    m = sel(SOFT)
    if m.any():                                       # cloth, leather, straw: soft folds and a fine weave
        f[m] *= 1 + 0.12 * (noise3(p[m] * 3.5, 18) - 0.5) + 0.07 * (noise3(p[m] * 48, 19) - 0.5)
    m = sel(RUBBER)
    if m.any():
        f[m] *= 1 + 0.08 * (noise3(p[m] * 12, 20) - 0.5)
    m = sel(FIRE)
    if m.any():
        f[m] *= 1 + 0.16 * (noise3(p[m] * 7, 21) - 0.5)
    return np.clip(base * f[:, None] + tint, 0, 1)

PIXELS_PER_METRE = 64   # every sprite at the same scale: 64 px = 1 m, so a soldier next to a tank has the right size

def render(tris, yaw, pitch, ppm=PIXELS_PER_METRE, ss=4):
    """One sprite: sun from the upper left of the picture with cast shadows, sky and ground fill light,
    contact shading in the corners, a surface per material, ink lines on the edges and a tinted outline."""
    rot = view_matrix(yaw, pitch)
    P = np.concatenate([t[0] for t in tris])
    counts = [len(t[0]) for t in tris]
    base_t = np.concatenate([np.repeat(t[1][None], c, 0) for t, c in zip(tris, counts)])
    kind_t = np.concatenate([np.full(c, SURFACE_OF.get(t[2], PAINT)) for t, c in zip(tris, counts)])
    WATER_T = np.concatenate([np.full(c, t[2] in WATER) for t, c in zip(tris, counts)])
    allp = P.reshape(-1, 3) @ rot.T
    lo, hi = allp[:, :2].min(0), allp[:, :2].max(0)
    size = int(math.ceil(max(hi - lo) * ppm)) + 6     # room for the outline
    W = size * ss
    scale = float(ppm * ss)
    center = (lo + hi) / 2
    depth, tid = rasterize(P, rot, W, scale, center)
    alpha = (tid >= 0).astype(np.float64)
    # Per triangle: normal, grain direction (its middle edge: the long side of a plank, the axis of a log), area.
    e = np.stack([P[:, 1] - P[:, 0], P[:, 2] - P[:, 1], P[:, 0] - P[:, 2]], 1)
    cross = np.cross(e[:, 0], -e[:, 2]); twice = np.linalg.norm(cross, axis=1)
    n_t = cross / (twice[:, None] + 1e-12); area_t = twice / 2
    el = np.linalg.norm(e, axis=2); mid = np.argsort(el, axis=1)[:, 1]
    grain_t = e[np.arange(len(P)), mid]; grain_t /= np.linalg.norm(grain_t, axis=1, keepdims=True) + 1e-12
    cen = P.mean(1)
    rand_t = _hash(np.round(cen[:, 0] * 997), np.round(cen[:, 1] * 997), np.round(cen[:, 2] * 997), 31)
    # Covered pixels, back in world space.
    ys, xs = np.nonzero(tid >= 0)
    t = tid[ys, xs]
    view = np.stack([(xs + .5 - W / 2) / scale + center[0], (W / 2 - (ys + .5)) / scale + center[1], depth[ys, xs]], 1)
    p = view @ rot
    n = n_t[t]; kind = kind_t[t]
    to_eye = rot.T @ np.array([0.0, 0.0, 1.0])
    n = np.where((n @ to_eye)[:, None] < 0, -n, n)    # two-sided surfaces: light the side the viewer sees
    # Sun: always from the upper left of the picture, slightly towards the viewer, whatever the view.
    L = rot.T @ np.array([-0.52, 0.72, 0.46]); L /= np.linalg.norm(L)
    if L[1] < 0.35: L[1] = 0.35; L /= np.linalg.norm(L)
    # Cast shadows: depth of the model seen from the sun.
    lx = np.cross(np.array([0.0, 1.0, 0.0]), L); lx /= np.linalg.norm(lx); ly = np.cross(L, lx)
    lrot = np.stack([lx, ly, L])
    lp = P.reshape(-1, 3) @ lrot.T
    llo, lhi = lp[:, :2].min(0), lp[:, :2].max(0)
    SW = 2048; lscale = SW / (max(lhi - llo) * 1.06); lcenter = (llo + lhi) / 2
    sdepth, _ = rasterize(P, lrot, SW, lscale, lcenter)
    size_m = float(np.linalg.norm(P.reshape(-1, 3).max(0) - P.reshape(-1, 3).min(0)))
    q = (p + n * (0.012 * size_m + 1.5 / lscale)) @ lrot.T
    qx = (q[:, 0] - lcenter[0]) * lscale + SW / 2; qy = SW / 2 - (q[:, 1] - lcenter[1]) * lscale
    lit = np.zeros(len(p)); taps = [(-1.3, -1.3), (1.3, -1.3), (-1.3, 1.3), (1.3, 1.3), (0, 0), (0, -2), (0, 2), (-2, 0), (2, 0)]
    for ox, oy in taps:
        ix = np.clip((qx + ox).astype(int), 0, SW - 1); iy = np.clip((qy + oy).astype(int), 0, SW - 1)
        lit += q[:, 2] >= sdepth[iy, ix] - (0.004 * size_m + 1.0 / lscale)
    lit /= len(taps)
    # Corners and crevices: how much of the half-space above each point is filled by nearby surfaces.
    n_view = n @ rot.T
    radius = float(np.clip(0.07 * size_m, 0.12, 0.7)); occ = np.zeros(len(p)); K = 20
    for k in range(K):
        r = radius * scale * math.sqrt((k + 0.5) / K); a = k * 2.399963
        ox, oy = int(round(r * math.cos(a))), int(round(r * math.sin(a)))
        sxp = np.clip(xs + ox, 0, W - 1); syp = np.clip(ys + oy, 0, W - 1)
        hit = tid[syp, sxp] >= 0
        d = np.stack([(sxp - xs) / scale, -(syp - ys) / scale, depth[syp, sxp] - depth[ys, xs]], 1)
        dl = np.linalg.norm(d, axis=1) + 1e-9
        occ += hit * np.clip((d * n_view).sum(1) / dl - 0.12, 0, 1) / (1 + (dl / radius) ** 2)
    ao = np.clip(1 - 1.9 * occ / K, 0.35, 1)
    ground = 1 - 0.3 * np.exp(-np.clip(p[:, 1], 0, None) / max(0.05, 0.035 * size_m)) * np.clip(1 - n[:, 1], 0, 1)
    # Light: warm sun, cool sky from above, warm bounce from the ground.
    wrap = np.where(kind == FOLIAGE, 0.3, 0.0)
    sun = np.clip(((n @ L) + wrap) / (1 + wrap), 0, 1) * lit
    skyness = 0.5 + 0.5 * n[:, 1]
    ambient = (np.array([0.40, 0.35, 0.30])[None] * (1 - skyness[:, None]) + np.array([0.50, 0.55, 0.64])[None] * skyness[:, None]) * (ao * ground)[:, None]
    albedo = surface_albedo(kind, base_t[t], p, n, grain_t[t], area_t[t], rand_t[t])
    albedo *= (0.9 + 0.1 * np.clip(p[:, 1] / max(0.1, 0.12 * size_m), 0, 1))[:, None]   # dirt near the ground
    rgb = albedo * (ambient + np.array([0.74, 0.69, 0.60])[None] * sun[:, None])
    # Shine on metal, paint, glass and gems.
    H = L + to_eye; H /= np.linalg.norm(H)
    for k, (strength, power) in SHINE.items():
        m = kind == k
        if m.any():
            spec = np.clip(n[m] @ H, 0, 1) ** power * lit[m] * (0.6 + 0.8 * noise3(p[m] * 3.1, 23))
            rgb[m] += strength * spec[:, None] * np.array([1.0, 0.97, 0.9])
    m = kind == GLASS                                  # glass: sky at the top, two slanted glints
    if m.any():
        band = ((xs[m] + ys[m]) / (0.9 * scale)) % 1.0
        glint = np.clip(1 - np.abs(band - 0.3) / 0.07, 0, 1) + 0.6 * np.clip(1 - np.abs(band - 0.48) / 0.03, 0, 1)
        still = np.isin(t[m], np.nonzero(WATER_T)[0])  # water: ripples that follow the flow instead of glints
        ripple = noise3(p[m] * np.array([14.0, 2.2, 14.0]), 24) * 0.6 + noise3(p[m] * np.array([3.0, 9.0, 3.0]), 25) * 0.4
        glint = np.where(still, np.clip((ripple - 0.6) / 0.15, 0, 1) * 0.9, glint)
        rgb[m] = rgb[m] * 0.86 + 0.16 * glint[:, None] * (0.4 + 0.6 * lit[m, None])
    m = (kind == FIRE) | (kind == GEM)                 # fire and crystals give light instead of receiving it
    glow_strength = np.where(kind == FIRE, 1.0, 0.3)
    if m.any():
        fire = kind == FIRE
        if fire.any():                                 # flames: yellow-white at the base, the recipe colour at the tip
            fy = p[fire, 1]; rel = np.clip((fy - fy.min()) / max(1e-6, fy.max() - fy.min()) * 1.25, 0, 1)[:, None]
            albedo[fire] = np.array([1.0, 0.86, 0.45]) * (1 - rel) + albedo[fire] * rel
        rgb[m] = rgb[m] * (1 - glow_strength[m, None]) + albedo[m] * (1.08 + 0.1 * n[m, 1:2]) * glow_strength[m, None]
    color = np.zeros((W, W, 3)); color[ys, xs] = rgb
    def blur(img, r):
        if img.ndim == 3:
            return np.dstack([blur(img[..., c], r) for c in range(3)])
        w = max(1, int(round(r * 1.1)))              # three box blurs: close to a Gaussian of radius r
        out = img
        for _ in range(3):
            for axis in (0, 1):
                pad = [(w + 1, w) if a == axis else (0, 0) for a in (0, 1)]
                c = np.cumsum(np.pad(out, pad, mode='edge'), axis=axis)
                out = (np.take(c, np.arange(2 * w + 1, c.shape[axis]), axis=axis) - np.take(c, np.arange(0, c.shape[axis] - 2 * w - 1), axis=axis)) / (2 * w + 1)
        return out
    if m.any():                                        # their glow falls on what is around them
        emit = np.zeros((W, W, 3)); emit[ys[m], xs[m]] = albedo[m] * glow_strength[m, None]
        halo = blur(emit, scale * 0.04 * size_m) * 1.6 + blur(emit, scale * 0.12 * size_m) * 1.2
        mask = np.ones((W, W)); mask[ys[m], xs[m]] = 0.1
        color += halo * (mask * alpha)[..., None] * (0.35 + color)
    # Ink lines: where one piece passes in front of another, where two materials meet, on sharp folds.
    edge = np.zeros((W, W))
    nz = np.zeros((W, W, 3)); nz[ys, xs] = n
    kz = np.full((W, W), -1); kz[ys, xs] = kind
    for axis in (0, 1):
        a_t, b_t = (tid[:-1], tid[1:]) if axis == 0 else (tid[:, :-1], tid[:, 1:])
        a_d, b_d = (depth[:-1], depth[1:]) if axis == 0 else (depth[:, :-1], depth[:, 1:])
        a_n, b_n = (nz[:-1], nz[1:]) if axis == 0 else (nz[:, :-1], nz[:, 1:])
        a_k, b_k = (kz[:-1], kz[1:]) if axis == 0 else (kz[:, :-1], kz[:, 1:])
        both = (a_t >= 0) & (b_t >= 0) & (a_t != b_t)
        step = np.abs(a_d - b_d) > max(0.02 * size_m, 4.0 / scale)
        fold = (a_n * b_n).sum(-1) < 0.45
        strength = both * np.maximum(step * 1.0, np.maximum(fold * 0.55, (a_k != b_k) * 0.5))
        far_a = a_d <= b_d                              # the line is drawn on the piece behind
        if axis == 0:
            edge[:-1] = np.maximum(edge[:-1], strength * far_a); edge[1:] = np.maximum(edge[1:], strength * ~far_a)
        else:
            edge[:, :-1] = np.maximum(edge[:, :-1], strength * far_a); edge[:, 1:] = np.maximum(edge[:, 1:], strength * ~far_a)
    edge = np.asarray(Image.fromarray((edge * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(ss * 0.45)), dtype=np.float64) / 255
    color *= (1 - 0.42 * np.clip(edge * 1.3, 0, 1))[..., None]
    color = np.clip(color, 0, None); color = np.where(color > 0.8, 0.8 + (1 - np.exp(-(color - 0.8) / 0.2)) * 0.2, color)   # soft highlights
    # Outline around the silhouette (same width as before, so sprite sizes do not change), tinted by the piece it borders.
    a = Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(2 * ss + 1))
    outline = (np.array(a) / 255.0) * (1 - alpha)
    near = blur(color * alpha[..., None], ss * 1.5) / (blur(alpha, ss * 1.5)[..., None] + 1e-6)
    ink = 0.3 * near + 0.7 * np.array([0.1, 0.09, 0.09])
    rgb = color * alpha[..., None] + ink * outline[..., None]
    out = np.dstack([np.clip(rgb, 0, 1), np.clip(alpha + outline, 0, 1)])
    img = Image.fromarray((out * 255).astype(np.uint8), 'RGBA').resize((size, size), Image.LANCZOS)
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
    only = [a for a in sys.argv[1:] if not a.startswith('-')]
    unknown = [a for a in only if a not in ids]
    if unknown:
        sys.exit('Modèle inconnu : ' + ', '.join(unknown))
    for sub in ('iso', 'side', 'previews'):
        os.makedirs(os.path.join(SRC, sub), exist_ok=True)
    meta_file = os.path.join(SRC, 'sprites.json')
    meta = json.load(open(meta_file)) if only and os.path.exists(meta_file) else {}
    for model in (only or ids):
        tris = read_glb(os.path.join(SRC, model + '.glb'))
        iso, iso_ppm = render(tris, 45, 30)
        # Vehicles drive and characters walk along Z: a side-view game sees them in profile.
        side, side_ppm = render(tris, -90 if sideways(model) else 0, 12)
        entry = {}
        for name, img, ppm in (('iso', iso, iso_ppm), ('side', side, side_ppm)):
            box = img.getbbox() or (0, 0, img.width, img.height)
            box = (max(0, box[0] - 1), max(0, box[1] - 1), min(img.width, box[2] + 1), min(img.height, box[3] + 1))
            crop = img.crop(box)
            crop.save(os.path.join(SRC, name, model + '.png'), optimize=True)
            entry[name] = {'width': crop.width, 'height': crop.height, 'pixelsPerMetre': round(ppm, 4)}
        meta[model] = entry
        thumb = iso.crop(iso.getbbox()); fit = 236 / max(thumb.size)     # catalog thumbnail: the model fills the square
        thumb = thumb.resize((max(1, round(thumb.width * fit)), max(1, round(thumb.height * fit))), Image.LANCZOS)
        bg = Image.new('RGBA', (256, 256), (52, 58, 66, 255)); bg.alpha_composite(thumb, ((256 - thumb.width) // 2, (256 - thumb.height) // 2))
        bg.convert('RGB').save(os.path.join(SRC, 'previews', model + '.webp'), quality=88)
        print('rendered', model)
    with open(meta_file, 'w') as f:
        json.dump(meta, f, indent=1, sort_keys=True)
        f.write('\n')
    print(len(only or ids), 'models')

if __name__ == '__main__':
    main()
