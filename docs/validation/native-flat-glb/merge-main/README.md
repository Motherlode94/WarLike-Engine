# Fusion avec main — coexistence Animator et plans GLB

Base intégrée : `1dee5144fb4a824478ed4711ff4ce2d95c7d8dbf`. Le seul conflit de code portait sur les imports de `skeletal-animation.js`. Les hooks `animatorDrivesPose`, `animatorMoveHandled`, `animatorRuntimeHooks` et les fonctions `glbUniformScale3d`, `glbVisualPlacement3d` sont tous conservés. Le traitement OnAnimatorMove et ApplyBuiltinRootMotion de main est conservé.

Validation après résolution : **68/68 tests ciblés** (dont OnAnimatorMove, API Animator, rig, hiérarchie Transform, GLB plats et physique), deux configurations TypeScript réussies et **7 contrôles navigateur réussis**. Le navigateur importe les GLB réels et vérifie aussi le vrai Rapier WASM pendant Play et dans le ZIP Web exécuté hors ligne. Aucune erreur rapportée.

Les journaux et le rapport de cette fusion sont joints. Les preuves détaillées de la révision précédente, précédemment bloquées par la déconnexion, sont désormais disponibles dans `../review-rotation/`. Le bundle généré est exclu du diff de PR.
