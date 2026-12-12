# MESHY.05 — Native embedded clips

The ten registered rigged character GLBs were inspected directly from repository bytes. Each has one skin and one animation named Armature, with input accessor maximum 1.0416666666666667 s. No semantic action label is inferred.

| Source family | Joint count |
|---|---:|
| insurgent-masked | 61 |
| operator-black | 53 |
| pilot-flight-suit | 61 |
| sniper-ghillie | 37 |
| soldier-light-uniform | 61 |
| soldier-multicam-backpack | 41 |
| soldier-multicam-kneepads | 45 |
| soldier-olive-backpack | 49 |
| soldier-olive-heavy-vest | 53 |
| special-ops-nvg | 57 |

The catalogue now exposes the observed clip name via animationClips and the inspected joint count via observedJointCount. Existing IDs and GLB files are unchanged. Static variants are not marked animated.

The added test checks the actual GLB skin/animation records, animated catalogue filtering and native animation-source parsing. Tests were not executed on a full checkout in this session. Native rendering, actual clip motion, humanoid mapping, retargeting, Animator Controller assignment, root motion and browser/export parity remain to be verified. No idle, walking, aiming or other action is claimed. Do not assign semantic states until their actual clips have been inspected.

This branch starts from MESHY.04 because both update the same modular catalogue. Merge or otherwise reconcile MESHY.04 before opening MESHY.05 against main; do not duplicate its changes in an independent PR.
