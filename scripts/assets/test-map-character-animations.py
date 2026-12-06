import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("mapping", pathlib.Path(__file__).with_name("map-character-animations.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class MappingTest(unittest.TestCase):
    def test_provisional_only(self):
        catalog = {"schema": "warlike.animation.catalog-draft.v1", "clips": [
            {"id": "anim-a", "category": "locomotion"},
            {"id": "anim-b", "category": "idle", "referenceCandidate": True}]}
        audit = {"results": [
            {"id": "actor", "errors": [], "clips": [{"name": "Idle"}]},
            {"id": "broken", "errors": ["Skin absent"], "clips": []}]}
        result = module.build(catalog, audit)
        self.assertFalse(result["publicationAuthorized"])
        self.assertEqual(result["characters"][0]["candidatesByCategory"], {"locomotion": ["anim-a"]})
        self.assertEqual(result["characters"][0]["verifiedClipIds"], [])
        self.assertEqual(result["characters"][1]["candidatesByCategory"], {})
    def test_duplicate_clip(self):
        with self.assertRaises(ValueError):
            module.build({"schema": "warlike.animation.catalog-draft.v1", "clips": [{"id":"a"},{"id":"a"}]}, {"results":[]})

if __name__ == "__main__":
    unittest.main()
