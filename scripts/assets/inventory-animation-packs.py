"""AN.01: local-only inventory of animation source archives; no asset publication."""
import argparse
import hashlib
import json
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

MAX_BYTES = 512 * 1024 * 1024

def inventory(path):
    with ZipFile(path) as archive:
        entries = archive.infolist()
        if sum(e.file_size for e in entries) > MAX_BYTES:
            raise ValueError("Archive exceeds inventory budget")
        names = set()
        rows = []
        for entry in entries:
            name = PurePosixPath(entry.filename)
            if name.is_absolute() or ".." in name.parts or "\\" in entry.filename:
                raise ValueError("Unsafe path: " + entry.filename)
            if entry.filename.casefold() in names:
                raise ValueError("Duplicate archive entry")
            names.add(entry.filename.casefold())
            if entry.is_dir() or name.suffix.lower() != ".fbx":
                continue
            data = archive.read(entry)
            if not data:
                raise ValueError("Empty FBX: " + entry.filename)
            binary = data.startswith(b"Kaydara FBX Binary  \\x00\\x1a\\x00")
            rows.append(dict(source=entry.filename, bytes=len(data),
                             sha256=hashlib.sha256(data).hexdigest(),
                             format="binary-fbx" if binary else "unverified-fbx",
                             role="reference-candidate" if name.stem.casefold()=="arissa" else "animation-candidate"))
        if archive.testzip() is not None:
            raise ValueError("ZIP CRC failure")
        return dict(pack=path.name, files=sorted(rows,key=lambda x:x["source"].casefold()),
                    publicationAuthorized=False, rigValidated=False, clipsValidated=False)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archives",nargs="+",type=Path)
    parser.add_argument("--output",required=True,type=Path)
    args=parser.parse_args()
    if args.output.exists() or args.output.suffix.lower() != ".json":
        parser.error("Choose a new JSON output file")
    packs=[inventory(p) for p in args.archives]
    with args.output.open("x",encoding="utf-8") as file:
        json.dump({"schema":"warlike.animation.inventory.v1","packs":packs},file,indent=2)
        file.write("\n")

if __name__=="__main__":
    main()
