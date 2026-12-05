import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("classify", pathlib.Path(__file__).with_name("classify-animation-clips.py"))
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class ClassificationTests(unittest.TestCase):
    def row(self, source="Rifle Walk.fbx"):
        return dict(pack="Rifle.zip", source=source, sourceSha256="a"*64, sha256="b"*64,
                    output="rifle/walk.glb", status="converted", reference=False,
                    clips=[dict(name="mixamo.com", duration=1.2, channels=20)])
    def build(self, *rows):
        return mod.build(dict(schema="warlike.animation.conversion.v1", files=rows))
    def test_variants(self):
        a,b=self.row(),self.row("Rifle Walk (2).fbx")
        result=self.build(a,b)
        self.assertEqual(len(result["clips"]),2)
        self.assertNotEqual(result["clips"][0]["id"],result["clips"][1]["id"])
        self.assertEqual(result,self.build(b,a))
        self.assertTrue(all(c["originalClipName"]=="mixamo.com" for c in result["clips"]))
        self.assertFalse(result["publicationAuthorized"])
    def test_failed_conversion(self):
        result=self.build(dict(pack="P",source="X.fbx",status="failed"))
        self.assertFalse(result["clips"])
        self.assertEqual(len(result["unresolved"]),1)
    def test_duplicate(self):
        with self.assertRaises(ValueError):
            self.build(self.row(),self.row())
    def test_invalid_path(self):
        row=self.row()
        row["output"]="../bad.glb"
        with self.assertRaises(ValueError):
            self.build(row)
    def test_original_indices(self):
        row=self.row()
        row["clips"]=[dict(name="Walk", duration=1, channels=20, clipIndex=2),
                      dict(name="Run", duration=1, channels=20, clipIndex=5)]
        result=self.build(row)
        self.assertEqual({c["clipIndex"] for c in result["clips"]},{2,5})
        self.assertTrue(all(c["clipIndexVerified"] for c in result["clips"]))
        row["clips"][1]["clipIndex"]=2
        with self.assertRaises(ValueError):
            self.build(row)
    def test_legacy_index_is_provisional(self):
        self.assertFalse(self.build(self.row())["clips"][0]["clipIndexVerified"])
    def test_invalid_index(self):
        for index in [-1, True, 1.5, "1"]:
            row=self.row()
            row["clips"][0]["clipIndex"]=index
            with self.assertRaises(ValueError):
                self.build(row)
    def test_unknown(self):
        self.assertEqual(mod.classify("mystery"),"unclassified")
        self.assertEqual(mod.classify("WalkForward"),"locomotion")
        self.assertEqual(mod.classify("RifleReload"),"combat")

if __name__ == "__main__":
    unittest.main()
