"""AN.03: classify converted clips without modifying binary assets or authored names."""
import argparse
import hashlib
import json
import math
import re
import unicodedata
from pathlib import Path, PurePosixPath

def slug(value):
    value = unicodedata.normalize("NFKD", value)
    value = re.sub(r"([a-z0-9])([A-Z])", r"\1 \2", value)
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-") or "unnamed"

def classify(name):
    words = set(slug(name).split("-"))
    for category, tokens in [
        ("reaction", "death dying dead hit impact stagger knockdown fall"),
        ("combat", "attack shoot shooting fire firing aim aiming reload rifle pistol sword shield slash block parry combat punch kick"),
        ("interaction", "interact pickup pick grab throw open climb sit stand"),
        ("locomotion", "walk walking run running sprint jog strafe strafing crouch crawl jump jumping turn locomotion"),
        ("idle", "idle breathing"),
    ]:
        if words.intersection(tokens.split()):
            return category
    return "unclassified"

def build(report):
    if report.get("schema") != "warlike.animation.conversion.v1":
        raise ValueError("Expected AN.02 conversion report")
    rows, unresolved, seen = [], [], set()
    for source in report["files"]:
        if source.get("status") != "converted":
            unresolved.append({"pack": source["pack"], "source": source["source"], "reason": "conversion incomplete"})
            continue
        path = PurePosixPath(source["output"])
        if path.is_absolute() or ".." in path.parts or chr(92) in str(path):
            raise ValueError("Unsafe output path")
        indices = set()
        for ordinal, clip in enumerate(source["clips"]):
            index = clip.get("clipIndex", ordinal)
            if type(index) is not int or index < 0 or index in indices:
                raise ValueError("Invalid or duplicate original clip index")
            indices.add(index)
            duration = clip["duration"]
            if not isinstance(duration, (int, float)) or not math.isfinite(duration) or duration <= 0 or clip["channels"] <= 0:
                raise ValueError("Invalid clip metadata")
            identity = json.dumps([source["pack"], source["source"], source["sourceSha256"], index], ensure_ascii=True)
            stable = hashlib.sha256(identity.encode()).hexdigest()
            if stable in seen:
                raise ValueError("Duplicate source clip identity")
            seen.add(stable)
            original = clip["name"]
            source_name = PurePosixPath(source["source"]).stem
            category = classify(source_name+" "+original)
            rows.append({"id": "anim-"+stable, "displayName": source_name,
                         "normalizedName": slug(source_name)+"-"+slug(original),
                         "category": category, "classificationStatus": "provisional",
                         "pack": source["pack"], "source": source["source"],
                         "sourceSha256": source["sourceSha256"], "glbSha256": source["sha256"],
                         "glb": str(path), "clipIndex": index, "clipIndexVerified": "clipIndex" in clip,
                         "originalClipName": original,
                         "duration": duration, "channels": clip["channels"],
                         "referenceCandidate": bool(source.get("reference")),
                         "rootMotion": "unverified", "loop": "unverified", "rigValidated": False})
    return {"schema": "warlike.animation.catalog-draft.v1", "publicationAuthorized": False,
            "clips": sorted(rows, key=lambda x:x["id"]), "unresolved": unresolved}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("report", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    result = build(json.loads(args.report.read_text(encoding="utf-8")))
    with args.output.open("x", encoding="utf-8") as file:
        json.dump(result, file, indent=2, allow_nan=False)
        file.write("\n")

if __name__ == "__main__":
    main()
