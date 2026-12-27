# MESHY.AN.02 — les 16 soldats des nations et factions, animés

Ces soldats étaient livrés comme des statues en T-pose, sans squelette. Chacun a maintenant une seconde fiche « · Animated ». L'original et son identifiant ne changent pas.

- **Architecture commune** : mêmes 22 os (noms Mixamo), mêmes 7 sockets, mêmes 16 clips, et un seul Animator, `warlike-soldier-controller`.
- **Locomotion** : la marche et la course suivent la vitesse réelle mesurée par l'Animator, armé ou non.
- **Paramètres** : `armed`, `aim`, `crouch` (oui/non), `shoot` (déclencheur). La mort part toute seule quand la vie est à 0.
- **Armes** : `Socket_Weapon` est dans la main droite. Une arme dont la poignée est à l'origine et le canon vers +Z vise droit devant en `Aim`. Dans l'Inspector de l'arme : Bone Socket, cible = le soldat, os = `Socket_Weapon`.

Limites : pas d'os de doigts, la main est figée à demi fermée ; pas de clip « touché » ni « recharger ». Textures réduites (couleur 2048, relief et matière 1024, JPEG) : 1,4 à 3,2 Mo par soldat au lieu de 4 à 12.

Reconstruire : `node scripts/assets/meshy-animated/build-nation-soldiers.mjs`. Tests : `tests/nation-soldiers.test.mjs`.
