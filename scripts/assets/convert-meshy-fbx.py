"""MESHY.03 — staged FBX -> GLB conversion. Run inside Blender 4.x.
blender -b --python scripts/assets/convert-meshy-fbx.py -- --output /absolute/staging
No source or catalogue mutation. Review the report before moving any GLB.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import sys
import tempfile

import bpy

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "assets/free/warlike/realistic-assets"
LIMIT = 25 * 1024 * 1024
MAPS = {"basecolor": "Base Color", "metallic": "Metallic",
        "roughness": "Roughness", "normal": "Normal", "emission": "Emission Color"}


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def inspect_glb(path):
    size = path.stat().st_size
    with path.open("rb") as stream:
        magic, version, total, length, kind = struct.unpack("<4sIIII", stream.read(20))
        if (magic, version, total, kind) != (b"glTF", 2, size, 0x4E4F534A):
            raise ValueError("Invalid GLB header")
        if not length or length > size - 20:
            raise ValueError("Invalid GLB JSON chunk")
        doc = json.loads(stream.read(length))
    if not doc.get("meshes"):
        raise ValueError("No meshes")
    for item in doc.get("buffers", []) + doc.get("images", []):
        if item.get("uri") and not item["uri"].startswith("data:"):
            raise ValueError("External resource in GLB")
    return doc


def restore_sidecars(source, meshes):
    maps = {key: source.with_name(source.stem + "_" + key + ".png")
            for key in MAPS}
    maps = {key: path for key, path in maps.items() if path.is_file()}
    if not maps:
        return maps
    materials = {slot.material for obj in meshes for slot in obj.material_slots
                 if slot.material is not None}
    # A model-wide sidecar set is unambiguous only for a single material.
    if len(materials) != 1:
        raise ValueError("Multiple or missing materials: manual sidecar mapping required")
    mat = next(iter(materials))
    mat.use_nodes = True
    tree = mat.node_tree
    shaders = [node for node in tree.nodes if node.type == "BSDF_PRINCIPLED"]
    if len(shaders) != 1:
        raise ValueError("Ambiguous material shader")
    shader = shaders[0]
    for key, path in maps.items():
        image = bpy.data.images.load(str(path), check_existing=False)
        image.colorspace_settings.name = "sRGB" if key in ("basecolor", "emission") else "Non-Color"
        image.pack()
        node = tree.nodes.new("ShaderNodeTexImage")
        node.image = image
        output = node.outputs["Color"]
        if key == "normal":
            normal = tree.nodes.new("ShaderNodeNormalMap")
            tree.links.new(output, normal.inputs["Color"])
            output = normal.outputs["Normal"]
        tree.links.new(output, shader.inputs[MAPS[key]])
        if key == "emission" and not shader.inputs["Emission Strength"].is_linked:
            shader.inputs["Emission Strength"].default_value = 1.0
    return maps


def convert(source, dest):
    if dest.exists():
        raise FileExistsError("Staged output already exists; use a fresh directory")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if "FINISHED" not in bpy.ops.import_scene.fbx(filepath=str(source), use_anim=True):
        raise ValueError("FBX import did not finish")
    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise ValueError("FBX has no mesh")
    has_skin = any(mod.type == "ARMATURE" and mod.object
                   for obj in meshes for mod in obj.modifiers)
    has_actions = any(action.users > 0 for action in bpy.data.actions)
    maps = restore_sidecars(source, meshes)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        candidate = Path(temp) / "candidate.glb"
        result = bpy.ops.export_scene.gltf(
            filepath=str(candidate), export_format="GLB",
            export_yup=True, export_animations=True, export_skins=True,
            export_texcoords=True, export_normals=True, export_materials="EXPORT")
        if "FINISHED" not in result:
            raise ValueError("GLB export did not finish")
        doc = inspect_glb(candidate)
        if has_skin and not doc.get("skins"):
            raise ValueError("Skin lost during export")
        if has_actions and not doc.get("animations"):
            raise ValueError("Animation lost during export")
        fields = {"basecolor": "baseColorTexture", "metallic": "metallicRoughnessTexture",
                  "roughness": "metallicRoughnessTexture", "normal": "normalTexture",
                  "emission": "emissiveTexture"}
        for key in maps:
            field = fields[key]
            if not any(field in mat or field in mat.get("pbrMetallicRoughness", {})
                       for mat in doc.get("materials", [])):
                raise ValueError("Texture channel lost: " + key)
        if candidate.stat().st_size > LIMIT:
            raise ValueError("GLB exceeds 25 MiB: review optimization/offload separately")
        # Exclusive destination creation avoids replacing an existing model.
        with dest.open("xb") as target, candidate.open("rb") as original:
            import shutil
            shutil.copyfileobj(original, target)
    return {"bytes": dest.stat().st_size, "sha256": digest(dest),
            "skins": len(doc.get("skins", [])),
            "animations": [a.get("name", "") for a in doc.get("animations", [])],
            "sidecars": sorted(maps)}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--expected", type=int, default=72)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
    output = args.output.resolve()
    if output == ROOT or ROOT in output.parents or output in ROOT.parents:
        parser.error("Staging directory must be outside the repository")
    if output.exists():
        parser.error("Use a new staging directory")
    sources = sorted(p for p in SOURCE.rglob("*")
                     if p.is_file() and p.suffix.lower() == ".fbx"
                     and not any(part.lower().endswith(".fbm") for part in p.parts))
    if len(sources) != args.expected:
        raise SystemExit(f"Expected {args.expected} FBX, found {len(sources)}")
    output.mkdir(parents=True, exist_ok=False)
    report = []
    for source in sources:
        rel = source.relative_to(SOURCE)
        dest = output / rel.with_suffix(".glb")
        row = {"source": rel.as_posix(), "output": dest.relative_to(output).as_posix()}
        try:
            row["sourceSha256"] = digest(source)
            if source.with_suffix(".glb").exists():
                raise ValueError("Original GLB already exists: no replacement")
            row.update(convert(source, dest))
            row["status"] = "candidate"
        except Exception as error:
            row.update(status="blocked", reason=str(error))
        report.append(row)
        print(json.dumps(row, ensure_ascii=False), flush=True)
    (output / "conversion-report.json").write_text(json.dumps(report, indent=2) + "\n",
                                                    encoding="utf-8")
    if any(row["status"] != "candidate" for row in report):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
