"""Audit TP09 without writes; import only after documenting redistribution rights.

Run from any directory. --dry-run does not require or imply a license.
"""
import argparse
import hashlib
import json
import math
import re
import struct
import zipfile
from collections import Counter
from pathlib import Path, PurePosixPath

PREFIX = 'Assets/WarLike Tactical Pack/'
DESTINATION = Path('assets/free/warlike/tactical-pack')
START = '// BEGIN TP10 GENERATED'
END = '// END TP10 GENERATED'
MAX_TOTAL = 256 * 1024 * 1024


def safe_path(value):
    path = PurePosixPath(value)
    if (path.is_absolute() or str(path) != value or
            not all(re.fullmatch(r'[A-Za-z0-9_.-]+', p) and p not in ('.', '..') for p in path.parts)):
        raise ValueError('Unsafe archive path: ' + value)
    return path


def glb_document(data):
    if len(data) < 20:
        raise ValueError('Truncated GLB')
    magic, version, length = struct.unpack_from('<3I', data)
    if (magic, version, length) != (0x46546C67, 2, len(data)):
        raise ValueError('Invalid GLB header')
    chunks = []
    offset = 12
    while offset < length:
        if offset + 8 > length:
            raise ValueError('Truncated GLB chunk')
        size, kind = struct.unpack_from('<2I', data, offset)
        offset += 8
        if size % 4 or size > length - offset:
            raise ValueError('Invalid GLB chunk length')
        chunks.append((kind, data[offset:offset + size]))
        offset += size
    if len(chunks) != 2 or [c[0] for c in chunks] != [0x4E4F534A, 0x004E4942]:
        raise ValueError('Expected JSON and embedded BIN chunks')
    doc = json.loads(chunks[0][1])
    if doc.get('asset', {}).get('version') != '2.0':
        raise ValueError('Expected glTF 2.0')
    buffers = doc.get('buffers', [])
    if len(buffers) != 1 or not 0 < buffers[0].get('byteLength', 0) <= len(chunks[1][1]):
        raise ValueError('Invalid embedded buffer')
    if any('uri' in resource for resource in buffers + doc.get('images', [])):
        raise ValueError('Only embedded resources are supported for TP09')
    for view in doc.get('bufferViews', []):
        begin, size = view.get('byteOffset', 0), view.get('byteLength', 0)
        if view.get('buffer', 0) != 0 or begin < 0 or size <= 0 or begin + size > buffers[0]['byteLength']:
            raise ValueError('Invalid bufferView range')
    for image in doc.get('images', []):
        if not isinstance(image.get('bufferView'), int) or not 0 <= image['bufferView'] < len(doc.get('bufferViews', [])):
            raise ValueError('Invalid embedded image')
    return doc


def replace_catalog(original, records):
    if 'export const warlikeOriginalModels3d=[' not in original:
        raise ValueError('Catalog contract changed')
    if original.count(START) != original.count(END) or original.count(START) > 1:
        raise ValueError('Malformed generated catalog markers')
    block = START + '\nwarlikeOriginalModels3d.push(...' + json.dumps(records, ensure_ascii=True, indent=2) + ');\n' + END
    if START not in original:
        return original.rstrip() + '\n\n' + block + '\n'
    begin, finish = original.index(START), original.index(END) + len(END)
    if original.index(END) < begin:
        raise ValueError('Reversed generated catalog markers')
    return original[:begin] + block + original[finish:]


def native_prefab(record, recipe, doc):
    """Use the existing native .components contract; no game-specific behavior."""
    size = record['preparation']['bounds']['size']
    states = []
    for i, animation in enumerate(doc.get('animations', [])):
        duration = max((doc['accessors'][sample['input']].get('max', [1])[0]
                        for sample in animation.get('samplers', [])), default=1)
        states.append(dict(id='clip-' + str(i), name=record['animationClips'][i],
                           clip=record['animationClips'][i], duration=max(.001, duration),
                           loop=True, speed=1, x=60 + i % 4 * 240, y=60 + i // 4 * 140, events=[]))
    default_clip = recipe.get('componentSuggestions', {}).get('Animator', {}).get('defaultClip')
    entry = next((state['id'] for state in states if state['clip'] == default_clip), states[0]['id'] if states else '')
    components = dict(type='mesh3d', assetId=record['id'], model3dId=record['id'], meshShape='glb',
                      x=0, y=0, w=size[0] * 64, h=size[1] * 64, depth3d=size[2] * 64,
                      elevation3d=0, rotation=0, color='#ffffff', animationAuto=False,
                      animationPreview=False, collision3d=False,
                      collider3d=dict(enabled=False, shape='capsule' if record['tacticalFamily'] == 'Characters' else 'box',
                                      width=size[0], height=size[1], depth=size[2], offsetX=0, offsetY=0, offsetZ=0))
    if states:
        components['animatorGraph'] = dict(enabled=True, entry=entry, states=states, transitions=[], layers=[], parameters=[])
    return dict(id=record['id'] + '-prefab', name=record['name'], mode='3d', version=1,
                components=components, validation=dict(nativeFormat=True, visual=False, physics=False,
                scaleCalibrated=recipe.get('validation', {}).get('scaleCalibrated', False)))


def inspect_archive(archive):
    staged, records, inventory, warnings = [], [], [], []
    with zipfile.ZipFile(archive) as z:
        infos = z.infolist()
        if len({i.filename for i in infos}) != len(infos):
            raise ValueError('Duplicate ZIP entry')
        if sum(i.file_size for i in infos) > MAX_TOTAL:
            raise ValueError('Archive exceeds 256 MiB')
        index = json.loads(z.read('TP09-prefab-index.json'))
        manifest = json.loads(z.read('manifest.json'))
        metadata = {a['id']: a for a in manifest['assets']}
        models = [i.filename for i in infos if i.filename.lower().endswith('.glb')]
        if len(index) != 23 or len(metadata) != 23 or len(models) != 23:
            raise ValueError('Expected 23 GLBs, recipes and manifest entries')
        if len({row['id'] for row in index}) != 23 or set(models) != {row['model'] for row in index}:
            raise ValueError('Prefab index does not match model files')
        if {i.filename for i in infos if i.filename.startswith('PrefabRecipes/') and i.filename.endswith('.json')} != {row['recipe'] for row in index}:
            raise ValueError('Prefab index does not match recipe files')
        families = Counter()
        for row in sorted(index, key=lambda a: a['id']):
            identity, model = row['id'], row['model']
            if not re.fullmatch(r'[a-z0-9]+(?:_[a-z0-9]+)*', identity) or not model.startswith(PREFIX):
                raise ValueError('Invalid model identity or path')
            rel = safe_path(model[len(PREFIX):])
            if rel.stem.lower() != identity:
                raise ValueError('Model ID does not match filename')
            recipe_path = safe_path(row['recipe'])
            if recipe_path.parts[0] != 'PrefabRecipes':
                raise ValueError('Recipe outside PrefabRecipes')
            recipe = json.loads(z.read(row['recipe']))
            meta = metadata[identity]
            if recipe.get('id') != identity or recipe.get('modelPath') != model or meta.get('path') != model:
                raise ValueError('Recipe/manifest model mismatch: ' + identity)
            data = z.read(model)
            if not 20 <= len(data) <= 25 * 1024 * 1024:
                raise ValueError('Unexpected GLB size')
            doc = glb_document(data)
            clips = [a.get('name', str(i)) for i, a in enumerate(doc.get('animations', []))]
            digest = hashlib.sha256(data).hexdigest()
            if recipe.get('sha256') != digest or row['clips'] != len(clips):
                raise ValueError('Recipe hash or clip count mismatch: ' + identity)
            if meta.get('sha256') != digest or meta.get('bytes') != len(data) or meta.get('animations') != len(clips):
                warnings.append(identity + ': preparation manifest is stale; actual GLB hash/size/clips used')
            family = row['category']
            expected = 'Characters' if rel.parts[0] == 'Characters' else 'Aircraft' if rel.parts[:2] == ('Vehicles', 'Aircraft') else 'Ground' if rel.parts[:2] == ('Vehicles', 'Ground') else 'Mechas' if rel.parts[:2] == ('Vehicles', 'Mechas') else None
            if family != expected or recipe.get('category') != family:
                raise ValueError('Classification mismatch: ' + identity)
            families[family] += 1
            size = meta.get('bounds', {}).get('size', [])
            if len(size) != 3 or not all(isinstance(v, (int, float)) and math.isfinite(v) and v > 0 for v in size):
                raise ValueError('Missing preparation bounds: ' + identity)
            slug = identity.replace('_', '-')
            dest = DESTINATION / (slug + '.glb')
            recipe_dest = DESTINATION / 'recipes' / (identity + '.json')
            record = dict(id='warlike-tactical-' + slug, name=rel.stem.replace('_', ' '),
                          category='Characters' if family == 'Characters' else 'Vehicles',
                          shape='glb', url='./' + dest.as_posix(), author='WarLike',
                          sourceUrl='./' + (DESTINATION / 'LICENSE.md').as_posix(),
                          collection='WarLike Originals', pack='tactical-pack', packName='WarLike Tactical Pack',
                          animationClips=clips, textureFiles=[], sha256=digest, bytes=len(data),
                          normalizedSize=[v / max(size) for v in size],
                          recipeUrl='./' + recipe_dest.as_posix(), tacticalFamily=family,
                          preparation=meta, validation=recipe.get('validation', {}))
            # Recipes stay recipes: no guessed collider, physics or gameplay components.
            portable_recipe = dict(recipe, sourceModelPath=model, modelPath=record['url'], model3dId=record['id'])
            record['nativePrefab'] = native_prefab(record, recipe, doc)
            record['nativePrefabUrl'] = './' + (DESTINATION / 'prefabs' / (identity + '.json')).as_posix()
            records.append(record)
            staged.extend([(dest, data), (recipe_dest, json_bytes(portable_recipe)),
                           (DESTINATION / 'prefabs' / (identity + '.json'), json_bytes(record['nativePrefab']))])
            inventory.append(dict(id=identity, path=model, sha256=digest, bytes=len(data), family=family,
                                  clips=clips, skins=len(doc.get('skins', [])), images=len(doc.get('images', []))))
        if dict(families) != {'Characters': 7, 'Aircraft': 7, 'Ground': 8, 'Mechas': 1}:
            raise ValueError('Unexpected family counts')
    report = dict(schema='warlike.tactical.audit.v1', models=len(records), recipes=len(records),
                  families=dict(families), clips=sum(len(a['animationClips']) for a in records),
                  bytes=sum(a['bytes'] for a in records), warnings=warnings, assets=inventory,
                  redistributionVerified=False, nativePrefabs=False, visualValidated=False)
    return records, staged, report


def json_bytes(value):
    return (json.dumps(value, ensure_ascii=True, indent=2) + '\n').encode()


def import_pack(root, records, staged, report, license_name, evidence, local_preview=False):
    if not license_name or not license_name.strip() or not evidence or not evidence.is_file() or not evidence.read_text().strip():
        raise ValueError('Import requires --license and a nonempty --license-evidence PROVENANCE.json documenting redistribution authorization')
    provenance = json.loads(evidence.read_text())
    approved = (provenance.get('publicRedistributionApproved') is True
                and provenance.get('publicationAuthorization', {}).get('confirmed') is True
                and provenance.get('evidence', {}).get('subscriptionScreenshot', {}).get('received') is True
                and len(provenance.get('assets', [])) == len(records)
                and {a.get('id'): a.get('sha256') for a in provenance.get('assets', [])} == {a['preparation']['id']: a['sha256'] for a in records})
    if not approved and not (local_preview and provenance.get('localPreviewAuthorized') is True):
        raise ValueError('Public redistribution not cleared: documented owner authorization and Pro evidence required; --local-preview is private only')
    records = [dict(a, license='Droits réservés · WarLike' if license_name.strip() == 'LicenseRef-WarLike-Tactical-Pack-Reserved' else license_name.strip(), licenseIdentifier=license_name.strip()) for a in records]
    catalog = root / 'js/assets/warlike-original-models.js'
    # Validate catalog and all destinations before the first write.
    output = replace_catalog(catalog.read_text(encoding='utf-8'), records)
    files = [*staged, (DESTINATION / 'models.json', json_bytes(records)),
             (DESTINATION / 'audit.json', json_bytes(dict(report, publicationAuthorized=approved, redistributionVerified=False, nativePrefabs=True, localPreview=local_preview))),
             (DESTINATION / 'PROVENANCE.json', json_bytes(provenance)),
             (Path('js/assets/warlike-original-models.js'), output.encode())]
    targets = []
    for dest, data in files:
        target = root / dest
        if not target.resolve().is_relative_to(root.resolve()) or target.is_symlink():
            raise ValueError('Destination escapes repository or is a symlink')
        if target.exists() and not target.is_file():
            raise ValueError('Destination is not a regular file')
        targets.append((target, data))
    for target, data in targets:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    parser.add_argument('--dry-run', action='store_true', help='Audit actual GLBs and recipes without modifying any file')
    parser.add_argument('--license', default='LicenseRef-WarLike-Tactical-Pack-Reserved', help='License identifier; never defaults to CC0 or MIT')
    parser.add_argument('--local-preview', action='store_true', help='Stage a private local integration; does not clear public redistribution')
    parser.add_argument('--license-evidence', type=Path, help='Reviewed PROVENANCE.json; defaults to the pack provenance in this repository')
    args = parser.parse_args()
    records, staged, report = inspect_archive(args.archive)
    if args.dry_run:
        print(json.dumps(report, indent=2))
    else:
        import_pack(Path(__file__).resolve().parents[2], records, staged, report, args.license, args.license_evidence or Path(__file__).resolve().parents[2] / DESTINATION / 'PROVENANCE.json', args.local_preview)
        print('Imported 23 actual models and 23 recipes; 23 native prefabs; visual and runtime validation remain required. Public release follows PROVENANCE.json.')


if __name__ == '__main__':
    main()
