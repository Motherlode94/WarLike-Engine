"""AN.02: run with Blender 4.5 LTS, never publish third-party sources automatically.

blender --background --factory-startup --python-exit-code 1 --python scripts/assets/convert-animation-packs.py -- --output /private/converted archive.zip ...
"""
import argparse
import hashlib
import json
import re
import struct
import sys
import tempfile
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

MAX_BYTES = 512 * 1024 * 1024

def digest(data):
    return hashlib.sha256(data).hexdigest()

def inspect_glb(path, reference):
    data = path.read_bytes()
    if len(data) < 20 or struct.unpack_from("<III", data) != (0x46546C67, 2, len(data)):
        raise ValueError("Invalid GLB header")
    size, kind = struct.unpack_from("<II", data, 12)
    if kind != 0x4E4F534A or size > len(data)-20:
        raise ValueError("Invalid GLB JSON chunk")
    doc = json.loads(data[20:20+size])
    nodes = doc.get("nodes", [])
    animations = doc.get("animations", [])
    skins = doc.get("skins", [])
    if not nodes or any("uri" in r for r in doc.get("buffers", [])+doc.get("images", [])):
        raise ValueError("Missing nodes or external resources")
    if reference and not any(s.get("joints") for s in skins):
        raise ValueError("Reference character has no skin")
    clips = []
    for index, anim in enumerate(animations):
        channels = anim.get("channels", [])
        samplers = anim.get("samplers", [])
        duration = 0
        for channel in channels:
            target = channel["target"]
            if not 0 <= target["node"] < len(nodes):
                raise ValueError("Invalid channel target")
            sampler = samplers[channel["sampler"]]
            times = doc["accessors"][sampler["input"]]
            duration = max(duration, times.get("max", [0])[0]-times.get("min", [0])[0])
        if channels and duration > 0:
            clips.append({"clipIndex": index, "name": anim.get("name", ""), "duration": duration,
                          "channels": len(channels)})
    if not reference and not clips:
        raise ValueError("No positive-duration animation survived conversion")
    return {"bytes": len(data), "sha256": digest(data), "nodes": len(nodes),
            "skins": len(skins), "clips": clips}

def convert(source, dest, reference):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(source), use_anim=True)
    arms = [o for o in bpy.context.scene.objects if o.type == "ARMATURE"]
    if not arms:
        raise ValueError("FBX has no armature")
    bones = sorted({b.name for arm in arms for b in arm.data.bones})
    # Preserve imported actions and root transforms. Do not silently force in-place.
    bpy.ops.export_scene.gltf(filepath=str(dest), export_format="GLB",
                              export_animations=True, export_animation_mode="ACTIONS",
                              export_force_sampling=True, export_optimize_animation_size=False,
                              export_def_bones=False, export_skins=True)
    result = inspect_glb(dest, reference)
    result["sourceBones"] = bones
    return result

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archives", nargs="+", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else sys.argv[1:])
    # Require a fresh private destination. Never overwrite source or existing outputs.
    args.output.mkdir(parents=True, exist_ok=False)
    report = {"schema": "warlike.animation.conversion.v1", "publicationAuthorized": False,
              "retargetValidated": False, "files": []}
    try:
        for i, archive in enumerate(args.archives, 1):
            pack = args.output / ("%02d-" % i + re.sub(r"[^a-zA-Z0-9_-]+", "-", archive.stem))
            pack.mkdir()
            with ZipFile(archive) as z, tempfile.TemporaryDirectory() as work:
                entries = z.infolist()
                if sum(e.file_size for e in entries) > MAX_BYTES:
                    raise ValueError("Archive exceeds budget")
                for j, entry in enumerate(entries, 1):
                    name = PurePosixPath(entry.filename)
                    if name.is_absolute() or ".." in name.parts or chr(92) in entry.filename:
                        raise ValueError("Unsafe ZIP path")
                    if entry.is_dir() or name.suffix.lower() != ".fbx":
                        continue
                    data = z.read(entry)
                    reference = name.stem.casefold() == "arissa"
                    row = {"pack": archive.name, "source": entry.filename,
                           "sourceSha256": digest(data), "reference": reference}
                    report["files"].append(row)
                    source = Path(work) / "source.fbx"
                    source.write_bytes(data)
                    dest = pack / ("%03d-" % j + re.sub(r"[^a-zA-Z0-9_-]+", "-", name.stem) + ".glb")
                    try:
                        row.update(convert(source, dest, reference))
                        row.update(status="converted", output=dest.relative_to(args.output).as_posix())
                    except Exception as exc:
                        dest.unlink(missing_ok=True)
                        row.update(status="failed", error=str(exc))
    finally:
        (args.output / "conversion-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    if not report["files"] or any(r["status"] != "converted" for r in report["files"]):
        raise RuntimeError("Conversion incomplete; see conversion-report.json")

if __name__ == "__main__":
    main()
