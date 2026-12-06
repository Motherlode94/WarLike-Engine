# AN.29 — Private animation pack preparation

Use Blender 4.5 LTS and Python 3. Run from the repository root:

```powershell
python scripts/assets/prepare-animation-packs.py --blender "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" --output "$HOME/WarLikePrivate/converted" "Pro Rifle Pack.zip" "Shooter Pack.zip" "Pro Sword and Shield Pack.zip" "Magic Locomotion Pack.zip"
```

Supply actual archive paths and a new output directory outside the repository.
The wrapper checks archive integrity, invokes the existing converter and classifier,
and stops on errors. It does not publish binaries. Import converted animation GLBs
through the existing local animation-source picker, then retarget to a valid
humanoid avatar. Categories, loop and root motion remain provisional until tested.
Do not commit third-party raw animation assets without redistribution permission.

Status: workflow implementation only; actual pack conversion and retargeting
are not certified by this change.
