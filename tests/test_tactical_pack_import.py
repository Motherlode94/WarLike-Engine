"""Importer regression checks: no generated models or licensed assets needed."""
import importlib.util
import json
from pathlib import Path
import struct
import tempfile
import unittest
import zipfile

spec = importlib.util.spec_from_file_location('tactical', Path(__file__).resolve().parents[1] / 'scripts/assets/import-tactical-pack.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
BASE = 'export const warlikeOriginalModels3d=[];\n'


class TacticalImportTests(unittest.TestCase):
    def test_catalog_preserves_trailing_code_and_is_idempotent(self):
        source = BASE + module.START + '\nold();\n' + module.END + '\nexport const after=42;\n'
        updated = module.replace_catalog(source, [{'id': 'example'}])
        self.assertIn('export const after=42;', updated)
        self.assertNotIn('old();', updated)
        self.assertEqual(module.replace_catalog(updated, [{'id': 'example'}]), updated)
        self.assertEqual(module.replace_catalog(BASE, []), module.replace_catalog(module.replace_catalog(BASE, []), []))

    def test_catalog_rejects_malformed_markers(self):
        for source in [BASE + module.START, BASE + module.END, BASE + module.END + module.START, BASE + (module.START + module.END) * 2]:
            with self.assertRaises(ValueError):
                module.replace_catalog(source, [])

    def test_paths_reject_traversal_and_ambiguous_names(self):
        for path in ['../bad.glb', '/bad.glb', 'dir/../bad.glb', 'dir//bad.glb', './bad.glb', 'dir\\bad.glb']:
            with self.assertRaises(ValueError):
                module.safe_path(path)
        self.assertEqual(str(module.safe_path('Vehicles/Tank.glb')), 'Vehicles/Tank.glb')

    def test_glb_rejects_truncated_headers_chunks_and_external_resources(self):
        for data in [b'', b'glTF', struct.pack('<5I', 0x46546C67, 2, 20, 2000, 0x4E4F534A)]:
            with self.assertRaises(ValueError):
                module.glb_document(data)
        # Binary container only: not a generated model or a catalog asset.
        doc = json.dumps({'asset': {'version': '2.0'}, 'buffers': [{'byteLength': 4, 'uri': 'https://invalid.test/x.bin'}]}).encode()
        doc += b' ' * (-len(doc) % 4)
        data = struct.pack('<5I', 0x46546C67, 2, 28 + len(doc) + 4, len(doc), 0x4E4F534A) + doc + struct.pack('<2I', 4, 0x004E4942) + b'\x00' * 4
        with self.assertRaisesRegex(ValueError, 'embedded resources'):
            module.glb_document(data)

    def test_license_evidence_required_before_any_write(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            with self.assertRaisesRegex(ValueError, 'license-evidence'):
                module.import_pack(root, [], [], {}, 'CC0', None)
            self.assertEqual(list(root.iterdir()), [])

    def test_catalog_contract_checked_before_asset_write(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            catalog = root / 'js/assets/warlike-original-models.js'
            catalog.parent.mkdir(parents=True)
            catalog.write_text('broken catalog')
            evidence = root / 'evidence.txt'
            evidence.write_text(json.dumps({'localPreviewAuthorized': True}))
            with self.assertRaisesRegex(ValueError, 'Catalog contract'):
                module.import_pack(root, [], [(Path('never-written.txt'), b'')], {}, 'TEST ONLY', evidence, local_preview=True)
            self.assertFalse((root / 'never-written.txt').exists())
            self.assertEqual(catalog.read_text(), 'broken catalog')

    def test_missing_owner_authorization_blocks_public_import_without_writes(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            evidence = root / 'provenance.json'
            evidence.write_text(json.dumps({'publicRedistributionApproved': False, 'localPreviewAuthorized': True}))
            with self.assertRaisesRegex(ValueError, 'Public redistribution not cleared'):
                module.import_pack(root, [], [], {}, 'LicenseRef-Reserved', evidence)
            self.assertEqual(list(root.iterdir()), [evidence])

    def test_duplicate_zip_entries_rejected(self):
        import warnings
        with tempfile.TemporaryDirectory() as directory:
            archive = Path(directory) / 'invalid.zip'
            with zipfile.ZipFile(archive, 'w') as z, warnings.catch_warnings():
                warnings.simplefilter('ignore')
                z.writestr('manifest.json', '{}')
                z.writestr('manifest.json', '{}')
            with self.assertRaisesRegex(ValueError, 'Duplicate ZIP'):
                module.inspect_archive(archive)


if __name__ == '__main__':
    unittest.main()
