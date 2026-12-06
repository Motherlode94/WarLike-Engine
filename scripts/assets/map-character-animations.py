"""Build a provisional per-character mapping from AN.03 and MC.17 reports.

Neither a name match nor an avatar audit proves retarget compatibility.
No assets are copied, converted or published.
"""
import argparse
import json
from pathlib import Path

def build(catalog, audit):
    if catalog.get("schema") != "warlike.animation.catalog-draft.v1":
        raise ValueError("Expected AN.03 draft catalog")
    clips = catalog["clips"]
    ids = [c["id"] for c in clips]
    if len(set(ids)) != len(ids):
        raise ValueError("Duplicate clip identities")
    characters = []
    seen = set()
    for row in audit["results"]:
        identity = row["id"]
        if identity in seen:
            raise ValueError("Duplicate target identity")
        seen.add(identity)
        eligible = not row.get("errors", []) and bool(row.get("clips"))
        categories = {}
        if eligible:
            for c in clips:
                if c.get("referenceCandidate"):
                    continue
                categories.setdefault(c.get("category", "unclassified"), []).append(c["id"])
        characters.append({
            "target": identity,
            "structuralAuditPassed": eligible,
            "candidatesByCategory": {key: sorted(value) for key, value in sorted(categories.items())},
            "status": "retarget-validation-required" if eligible else "target-audit-required",
            "verifiedClipIds": [],
            "targetSockets": row.get("sockets", []),
            "targetErrors": row.get("errors", [])
        })
    return {
        "schema": "warlike.animation.character-mapping-draft.v1",
        "publicationAuthorized": False,
        "catalogClipCount": len(clips),
        "catalogUnresolved": catalog.get("unresolved", []),
        "characters": characters
    }

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("catalog", type=Path)
    parser.add_argument("audit", type=Path)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    result = build(json.loads(args.catalog.read_text(encoding="utf-8")),
                   json.loads(args.audit.read_text(encoding="utf-8")))
    with args.output.open("x", encoding="utf-8") as file:
        json.dump(result, file, indent=2, allow_nan=False)
        file.write("\n")

if __name__ == "__main__":
    main()
