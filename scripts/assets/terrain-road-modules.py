"""Original unmarked road surfaces and independently placed markings, TERR.07.

Each module spans 6 m. Geometry is flat, non-colliding and shared surfaces repeat
at their authored metre scale. No buildings, rail geometry or gameplay objects.
"""
import importlib.util
import json
import math
from pathlib import Path
import struct
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

spec = importlib.util.spec_from_file_location('terrain_surfaces', Path(__file__).with_name('terrain-surface-families.py'))
surface = importlib.util.module_from_spec(spec)
spec.loader.exec_module(surface)
root = Path('assets/free/warlike/road-modules')
root.mkdir(parents=True, exist_ok=True)
config = json.loads(Path('scripts/assets/terr07-urban.json').read_text())
materials = json.loads(Path('assets/free/warlike/urban-surfaces/manifest.json').read_text())
models, sprites, previews, modules = [], [], [], []
prefix = './'+str(root)+'/'
WORLD = 6


def road_mask(u, v, mask):
    x, y = np.abs(u-.5) <= .28, np.abs(v-.5) <= .28
    result = x & y
    for bit, arm in [(1, x & (v <= .5)), (2, y & (u >= .5)), (4, x & (v >= .5)), (8, y & (u <= .5))]:
        if mask & bit:
            result |= arm
    return result


def mark_mask(u, v, name):
    if name == 'white-dashed-line':
        return (np.abs(u-.5) < .015) & (v < .5)
    if name == 'white-stop-line':
        return (np.abs(v-.35) < .02) & (np.abs(u-.5) < .28)
    if name == 'pedestrian-crossing':
        return (np.abs(u-.5) < .28) & (v > .3) & (v < .7) & (np.floor(v*12) % 2 == 0)
    return np.abs(u-.5) < .012


def material_for(profile_id):
    return next(m for m in materials['materials'] if m['profile'] == profile_id and m['resolution'] == 256)


def write_glb(path, cells, material_sets, name, clamp=False):
    chunks, views, accessors, primitives = [], [], [], []

    def acc(values, dtype, code, kind, count, **extra):
        raw = np.asarray(values, dtype=dtype).tobytes()
        views.append({'buffer': 0, 'byteOffset': sum(map(len, chunks)), 'byteLength': len(raw)})
        chunks.append(raw+b'\0'*((-len(raw)) % 4))
        accessors.append({'bufferView': len(views)-1, 'componentType': code, 'type': kind, 'count': count, **extra})
        return len(accessors)-1

    gltf_materials, images, textures = [], [], []
    for material in material_sets:
        pbr = {'baseColorFactor': [1, 1, 1, 1], 'roughnessFactor': 1, 'metallicFactor': 1 if 'orm' in material else 0}
        item = {'name': material['name'], 'doubleSided': True, 'pbrMetallicRoughness': pbr}
        for kind in ['albedo', 'normal', 'orm']:
            if kind not in material:
                continue
            index = len(textures)
            images.append({'uri': material[kind]})
            textures.append({'source': len(images)-1, 'sampler': 0})
            if kind == 'albedo': pbr['baseColorTexture'] = {'index': index}
            elif kind == 'normal': item['normalTexture'] = {'index': index}
            else:
                pbr['metallicRoughnessTexture'] = {'index': index}
                item['occlusionTexture'] = {'index': index}
        if clamp: item['alphaMode'] = 'BLEND'
        gltf_materials.append(item)
    for mi in range(len(material_sets)):
        pos, uv, indices = [], [], []
        for x0, z0, x1, z1, material in cells:
            if material != mi:
                continue
            first = len(pos)
            points = [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]]
            pos.extend(points)
            uv.extend([[(p[0]+3)/(6 if clamp else 1), (p[2]+3)/(6 if clamp else 1)] for p in points])
            indices.extend([first, first+2, first+1, first, first+3, first+2])
        if not pos: continue
        attributes = {'POSITION': acc(pos, '<f4', 5126, 'VEC3', len(pos), min=np.min(pos, axis=0).tolist(), max=np.max(pos, axis=0).tolist()),
                      'NORMAL': acc([[0, 1, 0]]*len(pos), '<f4', 5126, 'VEC3', len(pos)),
                      'TANGENT': acc([[1, 0, 0, -1]]*len(pos), '<f4', 5126, 'VEC4', len(pos)),
                      'TEXCOORD_0': acc(uv, '<f4', 5126, 'VEC2', len(pos))}
        primitives.append({'attributes': attributes, 'indices': acc(indices, '<u2', 5123, 'SCALAR', len(indices)), 'material': mi})
    binary = b''.join(chunks)
    doc = {'asset': {'version': '2.0', 'generator': 'WarLike Original modular surface kit'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
           'nodes': [{'name': name, 'mesh': 0}], 'meshes': [{'primitives': primitives}], 'materials': gltf_materials, 'images': images, 'textures': textures,
           'samplers': [{'wrapS': 33071 if clamp else 10497, 'wrapT': 33071 if clamp else 10497, 'minFilter': 9987, 'magFilter': 9729}],
           'bufferViews': views, 'accessors': accessors, 'buffers': [{'byteLength': len(binary)}]}
    text = json.dumps(doc, separators=(',', ':'), ensure_ascii=False).encode()
    text += b' '*((-len(text)) % 4)
    path.write_bytes(struct.pack('<III', 0x46546c67, 2, 28+len(text)+len(binary))+struct.pack('<II', len(text), 0x4e4f534a)+text+struct.pack('<II', len(binary), 0x004e4942)+binary)


def add_model(name, ident, file, texture_files, marking=False):
    id = 'warlike-road-'+ident
    model = {'id': id, 'name': name, 'shape': 'glb', 'url': prefix+file.name, 'thumbnailUrl': prefix+'previews/'+ident+'.webp',
             'category': 'Nature', 'family': 'road-modules', 'pack': 'warlike-road-modules', 'packName': 'WarLike · Routes modulaires',
             'author': 'WarLike Originals', 'collection': 'WarLike Originals', 'license': 'CC0-1.0', 'size': [6, 0, 6],
             'bytes': file.stat().st_size, 'sha256': surface.digest(file), 'triangles': 2 if marking else 18,
             'textureFiles': texture_files, 'tags': ['terrain', 'route', 'surface', 'TERR.07'],
             'nativePrefab': {'id': id+'-prefab', 'name': name, 'mode': '3d', 'version': 1,
                              'components': {'type': 'mesh3d', 'meshShape': 'glb', 'assetId': id, 'model3dId': id, 'w': 384, 'h': .0064, 'depth3d': 384,
                                             'elevation3d': .002 if marking else 0, 'color': '#ffffff', 'collision3d': False, 'solid3d': False,
                                             'animationAuto': False, 'animationPreview': False}}}
    models.append(model)
    return id


def projections(ident, name, rgb_sampler, model_id, marking=False):
    for ppm in [64, 32]:
        for view in ['top', 'iso']:
            width, height = ppm*WORLD*(2 if view == 'iso' else 1), ppm*WORLD
            yy, xx = np.mgrid[0:height, 0:width]
            a, b = (xx+.5)/width, (yy+.5)/height
            u, v = (a+b-.5, b-a+.5) if view == 'iso' else (xx/(width-1), yy/(height-1))
            inside = (u >= 0)&(u <= 1)&(v >= 0)&(v <= 1)
            u, v = np.clip(u, 0, 1), np.clip(v, 0, 1)
            file = root/f'{ident}-{view}-{ppm}.png'
            if '--reuse-images' in sys.argv and file.is_file():
                image = Image.open(file)
            else:
                rgba = rgb_sampler(u, v)
                rgba[:, :, 3] *= inside
                image = surface.save_image(file, rgba, rgba=True)
            if ppm == 64:
                thumb = image.copy();thumb.thumbnail((128, 128), Image.Resampling.LANCZOS)
                previews.append((ident+('-iso' if view=='iso' else '')+'.webp', thumb))
            sprites.append({'id': 'warlike-road-'+ident+'-'+view+'-'+str(ppm), 'name': name+' · '+view+' · '+str(ppm)+' px/m', 'kind': 'prop',
                            'category': 'Nature', 'width': WORLD*64*(2 if view=='iso' else 1), 'height': WORLD*64, 'sourceWidth': width, 'sourceHeight': height, 'view': view, 'perspective': 'isometric' if view == 'iso' else 'top',
                            'dimension': '2.5d' if view == 'iso' else '2d', 'family': 'road-modules', 'terrainSurface': True,
                            'thumbnailUrl': prefix+'previews/'+ident+('-iso' if view=='iso' else '')+'.webp', 'pixelsPerMetre': ppm, 'worldSize': {'x': 6, 'y': 6}, 'sourceType': 'png', 'spriteUrl': prefix+file.name,
                            'author': 'WarLike Originals', 'collection': 'WarLike Originals', 'license': 'CC0-1.0',
                            'pack': 'warlike-road-modules-'+view, 'packName': 'WarLike · Routes et marquages · '+view, 'model3dId': model_id,
                            'tags': ['terrain', 'route', 'marquage' if marking else 'surface', 'TERR.07']})
            modules.append(surface.describe(root, file, id=sprites[-1]['id'], view=view, pixelsPerMetre=ppm))


for surface_id, label in [('asphalt-worn', 'Asphalte'), ('laterite-track', 'Piste ocre')]:
    road_profile = next(p for p in config['profiles'] if p['id'] == surface_id)
    shoulder = next(p for p in config['profiles'] if p['id'] == 'dusty-shoulder')
    road_seed = config['seed']+config['profiles'].index(road_profile)*101
    shoulder_seed = config['seed']+config['profiles'].index(shoulder)*101
    pairs = [material_for('dusty-shoulder'), material_for(surface_id)]
    material_sets = [{'name': m['name'], **{k: '../urban-surfaces/'+m['maps'][k]['file'] for k in ['albedo', 'normal', 'orm']}} for m in pairs]
    textures = list(dict.fromkeys('./assets/free/warlike/urban-surfaces/'+m['maps'][k]['file'] for m in pairs for k in ['albedo', 'normal', 'orm']))
    for mask in range(16):
        ident, name = surface_id+'-'+str(mask), label+' · Raccord '+str(mask)
        coords = [-3, -1.68, 1.68, 3]
        cells = []
        for z in range(3):
            for x in range(3):
                middle = (coords[x]+coords[x+1])/12+.5, (coords[z]+coords[z+1])/12+.5
                cells.append((coords[x], coords[z], coords[x+1], coords[z+1], int(road_mask(np.array(middle[0]), np.array(middle[1]), mask))))
        glb = root/(ident+'.glb');write_glb(glb, cells, material_sets, name)
        model_id = add_model(name, ident, glb, textures)

        def rgba(u, v, mask=mask):
            road = road_mask(u, v, mask)
            a = surface.field(shoulder, u*6, v*6, shoulder_seed)[0]
            b = surface.field(road_profile, u*6, v*6, road_seed)[0]
            return np.dstack([np.where(road[..., None], b, a), np.full_like(u, 255)])
        projections(ident, name, rgba, model_id)

for ident, name, color in [('white-dashed-line', 'Ligne blanche discontinue', [240,239,222]), ('white-stop-line', 'Ligne d’arrêt', [240,239,222]),
                          ('pedestrian-crossing', 'Passage piéton', [240,239,222]), ('yellow-center-line', 'Ligne jaune', [230,180,48])]:
    def rgba(u, v, ident=ident, color=color):
        alpha = mark_mask(u, v, ident)*255
        return np.dstack([np.broadcast_to(np.array(color), (*u.shape, 3)), alpha])
    u, v = surface.sample_grid(256)
    file = root/(ident+'-albedo.png');surface.save_image(file, rgba(u,v), rgba=True)
    glb = root/(ident+'.glb');write_glb(glb, [(-3,-3,3,3,0)], [{'name': name, 'albedo': file.name}], name, clamp=True)
    model_id = add_model(name, ident, glb, [prefix+file.name], marking=True)
    projections(ident, name, rgba, model_id, marking=True)

preview_dir = root/'previews';preview_dir.mkdir(exist_ok=True)
sheet = Image.new('RGBA', (1024, math.ceil(len(previews)/8)*128), '#1a2530')
items = {}
for i, (name, image) in enumerate(previews):
    x,y = i%8*128, i//8*128
    sheet.alpha_composite(image.convert('RGBA'), (x,y));items[name] = [0,x,y,128,128]
sheet.save(preview_dir/'atlas-0.webp','WEBP',quality=87,method=6)
(preview_dir/'atlas.json').write_text(json.dumps({'version':1,'sheets':['atlas-0.webp'],'items':items},indent=2)+'\n')
board=Image.new('RGB',(1100,100+math.ceil(36/8)*150),'#151e29')
draw=ImageDraw.Draw(board)
try: font=ImageFont.truetype('DejaVuSans.ttf',14)
except OSError: font=ImageFont.load_default(size=14)
draw.text((20,20),'WARLIKE ORIGINALS / TERR.07 / Routes 6 m / Marquages indépendants',fill='white',font=font)
for i,(name,image) in enumerate([(n,im) for n,im in previews if '-iso.webp' not in n]):
    x,y=20+i%8*135,80+i//8*150
    board.paste(image.convert('RGB'),(x,y));draw.text((x,y+130),name.replace('.webp','').replace('asphalt-worn','asph.').replace('laterite-track','terre'),fill='white',font=font)
board.save(root/'contact-sheet.webp','WEBP',quality=88,method=6)
manifest={'schema':'warlike.road-modules.v1','lot':'TERR.07','worldSizeMetres':6,'roadWidthMetres':3.36,'cardinalBits':{'N':1,'E':2,'S':4,'W':8},
          'models':models,'sprites':modules,'markingsIndependent':True,'collisions':False,'texturesSharedWith':'urban-surfaces',
          'limits':['right-angle planar surface junctions; no physical curbs','no road network or traffic logic','side views are not generated']}
(root/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
(root/'LICENSE.txt').write_text('WarLike Originals road surfaces and markings. CC0-1.0.\nhttps://creativecommons.org/publicdomain/zero/1.0/\n')
for suffix, records in [('Models3d',models),('Sprites2d',sprites)]:
    path=Path('js/assets/warlike-road-modules'+('-2d' if suffix=='Sprites2d' else '')+'.js')
    path.write_text('// Generated by terrain-road-modules.py.\nexport const warlikeRoadModule'+suffix+'=[\n'+',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in records)+'\n];\n')
print(json.dumps({'models':len(models),'sprites':len(sprites),'resourceBytes':sum(p.stat().st_size for p in root.rglob('*') if p.is_file())}))
