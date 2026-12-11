"""Validate actual generated files and borders; never marks browser acceptance as passed."""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import numpy as np
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument('family')
args = parser.parse_args()
root = Path('assets/free/warlike')/args.family
manifest = json.loads((root/'manifest.json').read_text())
checked = 0
max_normal_error = 0
for material in manifest['materials']:
    size = material['resolution']
    for kind, descriptor in material['maps'].items():
        path = root/descriptor['file']
        assert hashlib.sha256(path.read_bytes()).hexdigest() == descriptor['sha256'], path
        image = np.array(Image.open(path))
        assert image.shape[:2] == (size, size), path
        assert np.array_equal(image[0], image[-1]) and np.array_equal(image[:, 0], image[:, -1]), ('seam', path)
        if kind == 'normal':
            length = np.linalg.norm(image.astype(float)/255*2-1, axis=-1)
            error = float(np.max(np.abs(length-1)))
            max_normal_error = max(max_normal_error, error)
            assert error < .008, ('normal length', path, error)
        if kind == 'orm':
            assert np.min(image[:, :, 0]) >= 165 and np.min(image[:, :, 1]) >= 20, path
        checked += 1
    glb = root/material['sampleMesh']['file']
    data = glb.read_bytes()
    assert hashlib.sha256(data).hexdigest() == material['sampleMesh']['sha256']
    assert struct.unpack_from('<III', data) == (0x46546c67, 2, len(data))
    doc = json.loads(data[20:20+struct.unpack_from('<I', data, 12)[0]])
    assert doc['accessors'][doc['meshes'][0]['primitives'][0]['indices']]['count'] == 6
    assert all((root/i['uri']).is_file() for i in doc['images'])
    assert doc['samplers'][0]['wrapS'] == doc['samplers'][0]['wrapT'] == 10497
    assert doc['materials'][0]['extras']['heightApplied'] is False
    assert doc['materials'][0]['normalTexture']['index'] == 1

frame_ids = {32: set(), 64: set()}
for atlas in manifest['atlases']:
    path = root/atlas['file']
    assert hashlib.sha256(path.read_bytes()).hexdigest() == atlas['sha256'], path
    image = np.array(Image.open(path))
    assert image.shape == (atlas['height'], atlas['width'], 4)
    pixel = lambda f: image[f['y']:f['y']+f['height'], f['x']:f['x']+f['width']]
    for i, f in enumerate(atlas['frames']):
        assert f['id'] not in frame_ids[atlas['pixelsPerMetre']]
        frame_ids[atlas['pixelsPerMetre']].add(f['id'])
        x, y, w, h = f['x'], f['y'], f['width'], f['height']
        assert x >= 2 and y >= 2 and x+w+2 <= atlas['width'] and y+h+2 <= atlas['height']
        assert np.array_equal(image[y:y+h, x-1], image[y:y+h, x])
        assert f['uv']['u0'] == x/atlas['width'] and f['uv']['v1'] == (y+h)/atlas['height']
        if atlas['projection'] == 'iso':
            assert pixel(f)[0, 0, 3] == 0
        elif 'variant' in f:
            tile, base = pixel(f), pixel(atlas['frames'][i-i % 4])
            assert np.array_equal(tile[0], tile[-1]) and np.array_equal(tile[:, 0], tile[:, -1]), f['id']
            assert np.array_equal(tile[0], base[0]) and np.array_equal(tile[:, 0], base[:, 0]), f['id']
    if atlas['projection'] != 'iso':
        for transition in atlas['terrains']:
            frames = atlas['frames'][transition['origin']:transition['origin']+16]
            for a in range(16):
                for b in range(16):
                    if bool(a & 2) == bool(b & 8):
                        assert np.array_equal(pixel(frames[a])[:, -1], pixel(frames[b])[:, 0]), ('horizontal transition seam', a, b)
                    if bool(a & 4) == bool(b & 1):
                        assert np.array_equal(pixel(frames[a])[-1], pixel(frames[b])[0]), ('vertical transition seam', a, b)
assert frame_ids[32] == frame_ids[64]
index = json.loads((root/'previews/atlas.json').read_text())
assert (root/'previews/atlas-0.webp').is_file() and len(index['items']) == len(manifest['profiles'])+6
print(json.dumps({'lot': manifest['lot'], 'result': 'PASS', 'texturesChecked': checked, 'sampleMeshes': len(manifest['materials']),
                  'atlasesChecked': len(manifest['atlases']), 'uniqueFrameIds': len(frame_ids[64]), 'maximumNormalLengthError': max_normal_error,
                  'seams': 'exact opposite edges and matching cardinal transition boundaries', 'browserAcceptance': 'separate evidence required'}))
