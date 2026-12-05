# AN.03 — Clip classification

Run locally after AN.02: `python scripts/assets/classify-animation-clips.py conversion-report.json --output catalog-draft.json`.

Test: `python scripts/assets/test-classify-animation-clips.py`.

The draft preserves source names, original clip names, indices, hashes and unique stable identities, and proposes normalized labels and categories. Binary files are not renamed or edited. Classification is a filename heuristic, not validated motion semantics; rifle locomotion may be classified combat pending review. Root motion, looping and rig compatibility are explicitly unverified. Failed conversions remain unresolved. Keep drafts private; no automatic publication. Actual 135-file conversion still pending; these tests use synthetic metadata, not actual motion files.
