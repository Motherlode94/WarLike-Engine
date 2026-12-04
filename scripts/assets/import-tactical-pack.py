"""Stage the owner-supplied TP09 archive and register its actual GLBs.
Run from the repository root. Review redistribution rights before committing.
"""
import argparse, json, re, struct, zipfile
from pathlib import Path, PurePosixPath

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("archive", type=Path)
    parser.add_argument("--license", required=True, help="Verified redistribution license")
    args=parser.parse_args()
    root=Path(__file__).resolve().parents[2]
    prefix="Assets/WarLike Tactical Pack/"
    records=[]
    staged=[]
    with zipfile.ZipFile(args.archive) as z:
        entries=[i for i in z.infolist() if i.filename.startswith(prefix) and i.filename.lower().endswith(".glb")]
        if len(entries)!=23 or sum(i.file_size for i in entries)>256*1024*1024:
            raise ValueError("Expected 23 GLBs and at most 256 MiB")
        ids=set()
        for i in entries:
            rel=PurePosixPath(i.filename[len(prefix):])
            if ".." in rel.parts or rel.is_absolute() or not all(re.fullmatch(r"[A-Za-z0-9_.-]+",p) for p in rel.parts):
                raise ValueError("Unsafe path")
            slug=rel.stem.lower().replace("_","-")
            if slug in ids: raise ValueError("Duplicate model ID")
            ids.add(slug)
            if not 20<=i.file_size<=25*1024*1024: raise ValueError("Unexpected GLB size")
            data=z.read(i)
            magic,version,length,n,kind=struct.unpack_from("<5I",data)
            if (magic,version,length,kind)!=(0x46546c67,2,len(data),0x4e4f534a) or n>len(data)-20:
                raise ValueError("Invalid GLB header")
            doc=json.loads(data[20:20+n])
            if any("uri" in b and not b["uri"].startswith("data:") for b in doc.get("buffers",[])+doc.get("images",[])):
                raise ValueError("External resource not allowed")
            dest=Path("assets/free/warlike/tactical-pack")/slug
            dest=dest.with_suffix(".glb")
            records.append(dict(id="warlike-tactical-"+slug,name=rel.stem.replace("_"," "),category="Characters" if rel.parts[0]=="Characters" else "Vehicles",shape="glb",url="./"+dest.as_posix(),license=args.license,author="WarLike",collection="WarLike Originals",pack="tactical-pack",packName="WarLike Tactical Pack",animationClips=[a.get("name",str(j)) for j,a in enumerate(doc.get("animations",[]))],textureFiles=[]))
            staged.append((dest,data))
    catalog=root/"js/assets/warlike-original-models.js"
    original=catalog.read_text(encoding="utf-8")
    start="// BEGIN TP10 GENERATED"
    end="// END TP10 GENERATED"
    if start in original:
        original=original.split(start,1)[0].rstrip()+"\n"
    if "export const warlikeOriginalModels3d=[" not in original: raise ValueError("Catalog contract changed")
    for dest,data in staged:
        target=root/dest
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)
    catalog.write_text(original+"\n"+start+"\nwarlikeOriginalModels3d.push(..."+json.dumps(records,ensure_ascii=True,indent=2)+");\n"+end+"\n",encoding="utf-8")
    print("Staged",len(records),"models; run engine tests and rebuild runtime before committing.")
if __name__=="__main__":
    main()
