"""Original periodic surfaces, using TERR.04 OpenGL/ORM and TERR.05 atlas conventions.

Offline authoring only: python scripts/assets/terrain-surface-families.py <profile.json>
Requires numpy and Pillow. No image downloads, scene objects, lighting or gameplay.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def smooth(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1)
    return t*t*(3-2*t)


def noise(u, v, frequency, seed):
    """Periodic seeded value field; same smooth interpolation as TERR.02."""
    n = int(frequency)
    rng = np.random.default_rng(seed)
    grid = rng.random((n, n)).astype(np.float32)
    x, y = np.mod(u, 1)*n, np.mod(v, 1)*n
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    tx, ty = x-ix, y-iy
    tx, ty = tx*tx*(3-2*tx), ty*ty*(3-2*ty)
    a = grid[iy % n, ix % n]*(1-tx)+grid[iy % n, (ix+1) % n]*tx
    b = grid[(iy+1) % n, ix % n]*(1-tx)+grid[(iy+1) % n, (ix+1) % n]*tx
    return a*(1-ty)+b*ty


def cellular(u, v, frequency, seed):
    """Periodic jittered mineral cells: angular boundaries, no rounded noise contours."""
    rng = np.random.default_rng(seed)
    offsets = rng.uniform(.15, .85, (frequency, frequency, 2))
    colors = rng.random((frequency, frequency))
    x, y = np.mod(u, 1)*frequency, np.mod(v, 1)*frequency
    ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
    nearest, second = np.full_like(u, 1e4), np.full_like(u, 1e4)
    shade = np.zeros_like(u)
    for dy in [-1, 0, 1]:
        for dx in [-1, 0, 1]:
            ox, oy = ix+dx, iy+dy
            point = offsets[oy % frequency, ox % frequency]
            distance = (x-ox-point[..., 0])**2+(y-oy-point[..., 1])**2
            closer = distance < nearest
            second = np.where(closer, nearest, np.minimum(second, distance))
            nearest = np.minimum(nearest, distance)
            shade = np.where(closer, colors[oy % frequency, ox % frequency], shade)
    return np.sqrt(nearest), np.sqrt(second)-np.sqrt(nearest), shade


def field(profile, u, v, seed, variant=0):
    # Variants share their complete periodic boundary field, including derivatives.
    edge = smooth(0, .18, np.minimum.reduce([u, v, 1-u, 1-v]))
    broad = noise(u, v, 4, seed)
    fine = noise(u, v, 32, seed+31)
    grain = noise(u, v, 128, seed+71)
    if variant:
        broad = broad*(1-edge)+noise(u, v, 4, seed+variant*100003)*edge
        fine = fine*(1-edge)+noise(u, v, 32, seed+31+variant*100003)*edge
    kind = profile['pattern']
    detail = .55*broad+.28*fine+.17*grain
    tint = np.zeros_like(u)
    if kind in ('rock', 'scree', 'ice'):
        distance, boundary, mineral = cellular(u, v, 14 if kind != 'scree' else 38, seed+11)
        fractures = 1-smooth(.009, .032, boundary)
        if kind == 'ice':
            detail = .65*broad+.25*fine+.1*grain
            tint = fractures*.7
        elif kind == 'scree':
            detail = .24*broad+.42*mineral+.22*(1-distance)+.12*grain-fractures*.18
            tint = mineral*.22
        else:
            detail = .3*broad+.25*noise(u, v, 16, seed+19)+.2*mineral+.15*fine+.1*grain-fractures*.18
            tint = smooth(.44, .7, .65*broad+.35*mineral) if profile['id']=='snowy-rock' else mineral*.2
    elif kind in ('snow', 'slush', 'sand'):
        ripple = np.sin(2*np.pi*(v*8+noise(u, v, 4, seed+23)*.6))*.5+.5
        detail = .6*broad+.15*ripple+.25*grain
        tint = smooth(.4, .75, broad) if kind == 'slush' else grain*.2
    elif kind in ('tundra', 'grass', 'forest'):
        patches = smooth(.28, .74, noise(u, v, 9, seed+13))
        detail = .45*broad+.3*patches+.25*grain
        tint = patches
    elif kind in ('asphalt', 'gravel', 'ballast'):
        distance, boundary, mineral = cellular(u, v, 100 if kind=='asphalt' else 45, seed+41)
        grit = .55*mineral+.45*(1-distance)
        detail = .2*broad+.2*fine+.6*grit
    elif kind in ('cracked', 'concrete', 'rust'):
        _, boundary, mineral = cellular(u, v, 11, seed+11)
        cracks = 1-smooth(.006, .018, boundary)
        detail = .45*broad+.3*fine+.15*grain+.1*mineral-cracks*.2
        tint = noise(u, v, 7, seed+47)*.65 if kind == 'rust' else cracks*.4
    elif kind == 'pavers':
        row = np.floor(v*8)
        x = np.mod(u*4+np.mod(row, 2)*.5, 1)
        y = np.mod(v*8, 1)
        mortar = 1-smooth(.015, .07, np.minimum.reduce([x, 1-x, y, 1-y]))
        detail = .6*broad+.25*fine+.15*grain-mortar*.42
        tint = mortar
    elif kind == 'farm':
        furrow = np.cos(2*np.pi*u*12)*.5+.5
        detail = .3*broad+.5*furrow+.2*grain
    height = np.clip(detail, 0, 1)
    color = np.asarray(profile['color'], dtype=np.float32)
    contrast = profile.get('contrast', 40)
    albedo = color+(detail[..., None]-.5)*contrast
    accent = np.asarray(profile.get('accent', profile['color']), dtype=np.float32)
    albedo = albedo*(1-tint[..., None]*.45)+accent*tint[..., None]*.45
    # Moisture is a material property, not painted water or a reflected sky.
    return np.clip(albedo, 0, 255), height


def sample_grid(size):
    c = np.linspace(0, 1, size, dtype=np.float32)
    return np.meshgrid(c, c)


def save_image(path, array, rgba=False):
    path.parent.mkdir(parents=True, exist_ok=True)
    image = Image.fromarray(np.uint8(np.clip(np.rint(array), 0, 255)))
    image.save(path, optimize=True, compress_level=9)
    return image


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def describe(root, path, **extra):
    return {'file': str(path.relative_to(root)), 'bytes': path.stat().st_size, 'sha256': digest(path), **extra}


def write_plane(path, profile, maps, material_id):
    """A two-triangle, non-colliding material sample, independent of physical terrain."""
    chunks, views, accessors = [], [], []

    def accessor(values, dtype, code, kind, count, **extra):
        offset = sum(len(c) for c in chunks)
        raw = np.asarray(values, dtype=dtype).tobytes()
        chunks.append(raw+b'\0'*((-len(raw)) % 4))
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(raw)})
        accessors.append({'bufferView': len(views)-1, 'componentType': code, 'count': count, 'type': kind, **extra})
        return len(accessors)-1

    pos = accessor([[-.5, 0, -.5], [.5, 0, -.5], [.5, 0, .5], [-.5, 0, .5]], '<f4', 5126, 'VEC3', 4, min=[-.5, 0, -.5], max=[.5, 0, .5])
    normal = accessor([[0, 1, 0]]*4, '<f4', 5126, 'VEC3', 4)
    uv = accessor([[0, 0], [1, 0], [1, 1], [0, 1]], '<f4', 5126, 'VEC2', 4)
    tangent = accessor([[1, 0, 0, -1]]*4, '<f4', 5126, 'VEC4', 4)
    indices = accessor([0, 2, 1, 0, 3, 2], '<u2', 5123, 'SCALAR', 6)
    images = [{'uri': Path(maps[k]['file']).name} for k in ['albedo', 'normal', 'orm']]
    material = {'name': material_id, 'doubleSided': True,
                'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}, 'roughnessFactor': 1, 'metallicFactor': 1},
                'normalTexture': {'index': 1}, 'occlusionTexture': {'index': 2},
                'extras': {'heightMap': Path(maps['height']['file']).name, 'heightApplied': False, 'normalConvention': 'OpenGL'}}
    binary = b''.join(chunks)
    document = {'asset': {'version': '2.0', 'generator': 'WarLike original surface pipeline'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
                'nodes': [{'name': profile['name'], 'mesh': 0}], 'meshes': [{'primitives': [{'attributes': {'POSITION': pos, 'NORMAL': normal, 'TEXCOORD_0': uv, 'TANGENT': tangent}, 'indices': indices, 'material': 0}]}],
                'materials': [material], 'images': images, 'textures': [{'sampler': 0, 'source': i} for i in range(3)],
                'samplers': [{'wrapS': 10497, 'wrapT': 10497, 'magFilter': 9729, 'minFilter': 9987}],
                'buffers': [{'byteLength': len(binary)}], 'bufferViews': views, 'accessors': accessors}
    text = json.dumps(document, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' '*((-len(text)) % 4)
    path.write_bytes(struct.pack('<III', 0x46546c67, 2, 28+len(text)+len(binary))+struct.pack('<II', len(text), 0x4e4f534a)+text+struct.pack('<II', len(binary), 0x004e4942)+binary)


def patch_mask(u, v, mask):
    # N=1 E=2 S=4 W=8, matching existing TileMap terrains; no new gameplay rules.
    inside = .29-np.hypot(u-.5, v-.5)
    for bit, rect in [(1, np.minimum(.28-np.abs(u-.5), .5-v)), (2, np.minimum(.28-np.abs(v-.5), u-.5)),
                      (4, np.minimum(.28-np.abs(u-.5), v-.5)), (8, np.minimum(.28-np.abs(v-.5), .5-u))]:
        if mask & bit:
            inside = np.maximum(inside, rect)
    return smooth(-.06, .06, inside)


def build(config):
    family, profiles = config['id'], config['profiles']
    root = Path('assets/free/warlike')/family
    root.mkdir(parents=True, exist_ok=True)
    surfaces, previews, models, sprites, atlases = [], [], [], [], []
    prefix = './'+str(root)+'/'
    for i, p in enumerate(profiles):
        seed = config['seed']+i*101
        for size in [512, 256]:
            u, v = sample_grid(size)
            albedo, h = field(p, u, v, seed)
            # Differentiate the unique periodic core, then duplicate its endpoints.
            core = h[:-1, :-1]
            dx = (np.roll(core, -1, 1)-np.roll(core, 1, 1))*(size-1)/2*p.get('amplitude', .025)
            dy = (np.roll(core, -1, 0)-np.roll(core, 1, 0))*(size-1)/2*p.get('amplitude', .025)
            n = np.stack([-dx, dy, np.ones_like(dx)], -1)
            n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), .001)
            n = np.pad(n, ((0, 1), (0, 1), (0, 0)), mode='wrap')
            mean = (np.roll(core, 1, 0)+np.roll(core, -1, 0)+np.roll(core, 1, 1)+np.roll(core, -1, 1))/4
            ao = np.pad(np.clip(1-np.maximum(0, mean-core)*1.5, .65, 1), ((0, 1), (0, 1)), mode='wrap')
            rough = np.clip(p.get('roughness', .85)+(h-.5)*.12, .08, 1)
            arrays = {'albedo': albedo, 'normal': (n*.5+.5)*255, 'height': h*255,
                      'orm': np.stack([ao, rough, np.full_like(h, p.get('metallic', 0))], -1)*255}
            maps = {}
            for kind, array in arrays.items():
                path = root/f"{p['id']}-{kind}-{size}.png"
                image = save_image(path, array)
                maps[kind] = describe(root, path, colorSpace='sRGB' if kind == 'albedo' else 'linear')
                if size == 512 and kind == 'albedo':
                    previews.append((p['id']+'.webp', image.resize((128, 128), Image.Resampling.LANCZOS)))
            glb = root/f"{p['id']}-{size}.glb"
            write_plane(glb, p, maps, family+'-'+p['id'])
            material = {'id': family+'-'+p['id'], 'profile': p['id'], 'name': p['name'], 'seed': seed, 'resolution': size,
                        'repeat': True, 'normalConvention': 'OpenGL', 'ormChannels': ['occlusion', 'roughness', 'metallic'],
                        'heightEncoding': 'normalized', 'heightApplied': False, 'maps': maps, 'sampleMesh': describe(root, glb),
                        'parameters': {'wetness': 0, 'tint': '#ffffff', 'uvRepeat': [1, 1]},
                        'parameterSupport': 'tint/roughness/metallic through existing model Inspector; wetness and uvRepeat are offline authoring parameters'}
            surfaces.append(material)
            models.append({'id': 'warlike-'+family+'-'+p['id']+'-'+str(size), 'name': p['name']+' · Surface '+str(size), 'shape': 'glb',
                           'url': prefix+glb.name, 'thumbnailUrl': prefix+'previews/'+p['id']+'.webp', 'category': 'Nature', 'family': family,
                           'pack': 'warlike-'+family, 'packName': 'WarLike · '+config['name'], 'author': 'WarLike Originals', 'collection': 'WarLike Originals',
                           'license': 'CC0-1.0', 'size': [1, 0 if config.get('exactFlatBounds') else .001, 1], 'triangles': 2, 'bytes': glb.stat().st_size, 'sha256': digest(glb),
                           'textureFiles': [prefix+m['file'] for m in maps.values()], 'tags': ['terrain', 'surface', config['lot'], p['id']],
                           'materialRoughness': 1, 'materialMetallic': 1, 'collision3d': False})
    for ppm in [64, 32]:
        for view in ['top', 'iso', 'side']:
            frames, terrains, tiles = [], [], []
            w, h, pad = ppm*(2 if view == 'iso' else 1), ppm, 2
            # Same inverse 2:1 projection, top-down orientation and extrusion as TERR.05.
            yy, xx = np.mgrid[0:h, 0:w]
            a, b = (xx+.5)/w, (yy+.5)/h
            u, v = (a+b-.5, b-a+.5) if view == 'iso' else (xx/(w-1), yy/(h-1))
            inside = (u >= 0)&(u <= 1)&(v >= 0)&(v <= 1)
            u, v = np.clip(u, 0, 1), np.clip(v, 0, 1)
            for i, p in enumerate(profiles):
                for variant in range(4):
                    rgb, _ = field(p, u, v, config['seed']+i*101, variant)
                    tiles.append(np.dstack([rgb, inside*255]))
                    frames.append({'id': family+'-'+p['id']+'-'+view+'-'+str(variant), 'label': p['name']+' · '+str(variant+1), 'profile': p['id'], 'variant': variant})
            for transition in config.get('transitions', []):
                origin = len(frames)
                pa = next(p for p in profiles if p['id'] == transition['from'])
                pb = next((p for p in profiles if p['id'] == transition['to']), None)
                ca, _ = field(pa, u, v, config['seed']+profiles.index(pa)*101)
                cb = field(pb, u, v, config['seed']+profiles.index(pb)*101)[0] if pb else np.zeros_like(ca)
                for mask in range(16):
                    weight = patch_mask(u, v, mask)
                    # PNG uses straight alpha: keep the original sand RGB under a shoreline fade.
                    rgb = ca if pb is None else ca*(1-weight[..., None])+cb*weight[..., None]
                    alpha = inside*255*(1-weight if pb is None else 1)
                    tiles.append(np.dstack([rgb, alpha]))
                    frames.append({'id': family+'-'+transition['id']+'-'+view+'-'+str(mask), 'label': transition['name']+' · '+str(mask), 'transition': transition['id'], 'mask': mask})
                if view != 'side':
                    terrains.append({'name': transition['name'], 'layout': 'grid16', 'origin': origin, 'variants': ['atlas:'+str(origin+m) for m in range(16)]})
            rows = math.ceil(len(frames)/4)
            width, height = (w+pad*2)*4, (h+pad*2)*rows
            canvas = np.zeros((height, width, 4), dtype=np.uint8)
            for i, (f, tile) in enumerate(zip(frames, tiles)):
                x, y = (i % 4)*(w+pad*2)+pad, (i//4)*(h+pad*2)+pad
                canvas[y-pad:y+h+pad, x-pad:x+w+pad] = np.pad(np.uint8(np.rint(tile)), ((pad, pad), (pad, pad), (0, 0)), mode='edge')
                f.update(x=x, y=y, width=w, height=h, uv={'u0': x/width, 'v0': y/height, 'u1': (x+w)/width, 'v1': (y+h)/height})
            file = root/f'atlas-{view}-{ppm}.png'
            image = save_image(file, canvas, rgba=True)
            thumb = image.copy()
            thumb.thumbnail((128, 128), Image.Resampling.LANCZOS)
            previews.append((f'atlas-{view}-{ppm}.webp', thumb))
            atlas = {**describe(root, file), 'schema': 'warlike.ground-atlas.v1', 'columns': 4, 'rows': rows, 'width': width, 'height': height,
                     'padding': pad, 'pixelsPerMetre': ppm, 'projection': view, 'frames': frames, 'terrains': terrains,
                     'sideUsage': 'material-swatch' if view == 'side' else None, 'decodedBytes': width*height*4}
            atlases.append(atlas)
            descriptor = {k: atlas[k] for k in ['columns', 'rows', 'width', 'height', 'pixelsPerMetre', 'projection', 'padding', 'frames', 'terrains']}
            descriptor.update(url=prefix+file.name, solidTiles=[])
            sprites.append({'id': 'warlike-'+family+'-atlas-'+view+'-'+str(ppm), 'name': config['name']+' · '+view+' · '+str(ppm)+' px/m',
                            'kind': 'tileAtlas', 'category': 'Nature', 'view': view, 'perspective': 'isometric' if view == 'iso' else view,
                            'width': width, 'height': height, 'sourceType': 'png', 'spriteUrl': prefix+'previews/'+file.stem+'.webp',
                            'thumbnailUrl': prefix+'previews/'+file.stem+'.webp', 'author': 'WarLike Originals', 'collection': 'WarLike Originals', 'license': 'CC0-1.0',
                            'pack': 'warlike-'+family+'-'+view, 'packName': 'WarLike · '+config['name']+' · '+('Matières de profil' if view == 'side' else view),
                            'family': family, 'pixelsPerMetre': ppm, 'tileAtlas2d': descriptor, 'tags': ['terrain', config['lot'], view]})
    # One packed preview sheet for the entire family, using the existing thumbnail resolver.
    preview_dir = root/'previews'
    preview_dir.mkdir(exist_ok=True)
    sheet = Image.new('RGBA', (1024, math.ceil(len(previews)/8)*128), '#18222d')
    items = {}
    for i, (name, image) in enumerate(previews):
        x, y = (i % 8)*128, (i//8)*128
        sheet.alpha_composite(image.convert('RGBA'), (x+(128-image.width)//2, y+(128-image.height)//2))
        items[name] = [0, x, y, 128, 128]
    sheet.save(preview_dir/'atlas-0.webp', 'WEBP', quality=85, method=6)
    (preview_dir/'atlas.json').write_text(json.dumps({'version': 1, 'sheets': ['atlas-0.webp'], 'items': items}, indent=2)+'\n')
    board = Image.new('RGB', (1100, 100+math.ceil(len(profiles)/4)*240), '#151e29')
    draw = ImageDraw.Draw(board)
    def font(n):
        try: return ImageFont.truetype('DejaVuSans.ttf', n)
        except OSError: return ImageFont.load_default(size=n)
    draw.text((24, 20), 'WARLIKE ORIGINALS / '+config['lot'], fill='white', font=font(25))
    draw.text((24, 57), config['name']+' / original periodic surfaces / no scene objects', fill='#b9ccdb', font=font(15))
    for i, p in enumerate(profiles):
        x, y = 24+(i % 4)*270, 100+(i//4)*240
        image = Image.open(root/f"{p['id']}-albedo-512.png").resize((208, 208), Image.Resampling.LANCZOS)
        board.paste(image, (x, y))
        draw.text((x, y+212), p['name'], fill='white', font=font(14))
    board.save(root/'contact-sheet.webp', 'WEBP', quality=90, method=6)
    manifest = {'schema': 'warlike.surface-family.v1', 'lot': config['lot'], 'family': family, 'name': config['name'], 'generatorVersion': 2,
                'profiles': profiles, 'materials': surfaces, 'atlases': atlases, 'previews': describe(root, preview_dir/'atlas-0.webp'),
                'limits': ['height is data only; no displacement', 'Gaia 3D remains vertex-colored', 'side frames are material swatches', 'synthetic local cavity AO, not measured PBR']}
    (root/'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')
    (root/'LICENSE.txt').write_text('WarLike Originals. Original procedural surfaces. CC0-1.0.\nhttps://creativecommons.org/publicdomain/zero/1.0/\n')
    # Use the established prefab contract so material samples never create collisions.
    for model in models:
        model['nativePrefab'] = {'id': model['id']+'-prefab', 'name': model['name'], 'mode': '3d', 'version': 1,
                                 'components': {'type': 'mesh3d', 'assetId': model['id'], 'model3dId': model['id'], 'meshShape': 'glb',
                                                'w': 64, 'h': .0064, 'depth3d': 64, 'elevation3d': 0, 'rotation': 0, 'color': '#ffffff',
                                                'collision3d': False, 'solid3d': False, 'animationAuto': False, 'animationPreview': False}}
    symbol = config['symbol']
    for suffix, records in [('Models3d', models), ('Sprites2d', sprites)]:
        name = family+('-2d' if suffix == 'Sprites2d' else '')
        Path('js/assets/warlike-'+name+'.js').write_text('// Generated by terrain-surface-families.py.\nexport const warlike'+symbol+suffix+'=[\n'+',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in records)+'\n];\n')
    print(json.dumps({'lot': config['lot'], 'profiles': len(profiles), 'textures': len(surfaces)*4, 'sampleMeshes': len(models), 'atlases': len(atlases), 'framesPerResolution': sum(len(a['frames']) for a in atlases if a['pixelsPerMetre'] == 64), 'resourceBytes': sum(p.stat().st_size for p in root.rglob('*') if p.is_file())}))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('profile')
    args = parser.parse_args()
    build(json.loads(Path(args.profile).read_text()))
