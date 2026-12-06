"""Run private FBX conversion and classification without publishing assets."""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from zipfile import ZipFile

def prepare(archives, output, blender="blender"):
    executable = shutil.which(blender)
    if not executable:
        raise RuntimeError("Blender 4.5 LTS required; supply --blender with its executable path.")
    output = output.resolve()
    repo = Path(__file__).resolve().parents[2]
    if output == repo or repo in output.parents:
        raise ValueError("Private output must be outside the repository.")
    if output.exists():
        raise FileExistsError(output)
    archives = [p.resolve(strict=True) for p in archives]
    if len(set(archives)) != len(archives):
        raise ValueError("Duplicate archive path")
    for archive in archives:
        with ZipFile(archive) as z:
            if sum(e.file_size for e in z.infolist()) > 512 * 1024 * 1024:
                raise ValueError("Archive exceeds conversion budget")
            if z.testzip() is not None:
                raise ValueError("Corrupt archive: " + archive.name)
    scripts = Path(__file__).resolve().parent
    subprocess.run([executable, "--background", "--factory-startup",
                    "--python-exit-code", "1", "--python",
                    str(scripts / "convert-animation-packs.py"), "--",
                    "--output", str(output), *map(str, archives)], check=True)
    subprocess.run([sys.executable, str(scripts / "classify-animation-clips.py"),
                    str(output / "conversion-report.json"), "--output",
                    str(output / "catalog.json")], check=True)
    catalog = json.loads((output / "catalog.json").read_text(encoding="utf-8"))
    if not catalog["clips"] or catalog["unresolved"]:
        raise RuntimeError("Incomplete catalogue; inspect conversion report.")
    return len(catalog["clips"])

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archives", nargs="+", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--blender", default="blender")
    args = parser.parse_args()
    print("Private catalogue clips:", prepare(args.archives, args.output, args.blender))
