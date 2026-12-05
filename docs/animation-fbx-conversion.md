# AN.02 — FBX to GLB

Use Blender 4.5 LTS in background mode. Example (run from repository root):

```sh
blender --background --factory-startup --python-exit-code 1 --python scripts/assets/convert-animation-packs.py -- --output /private/new-conversion-directory "Pro Rifle Pack(1).zip" "Shooter Pack(1).zip" "Pro Sword and Shield Pack(1).zip" "Magic Locomotion Pack(1).zip"
```

The output directory must not exist. Keep it outside the repository. Each input receives a separate numbered output and source SHA-256; no deduplication by filename. Preserve root motion and original FBX. Reference candidates require a skin; other files require a positive-duration animated channel. Reports list output hashes, source bone names, clip durations, channels and failures. Failed GLBs are removed. A nonzero exit indicates incomplete conversion. Blender not available in the authoring environment: actual conversion and pose equivalence remain unverified. Animation-only GLB compatibility with WarLike's importer must be validated in AN.04; do not assume animation-only files have a skin. No raw third-party assets are published. Retargeting, root motion and visual parity require later testing.
