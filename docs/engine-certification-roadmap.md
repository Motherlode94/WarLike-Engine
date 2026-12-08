# Certification des outils WarLike Engine

Ordre de travail demandé le 7 décembre 2026. La liste transmise commence à 02 ; aucun chantier 01 n'est ajouté par déduction. « À faire » reste le statut de planification demandé, même lorsqu'une fonctionnalité ou des tests existent déjà. Un chantier n'est terminé qu'avec des preuves correspondant à tout son périmètre.

| Lot | Chantier | Priorité | Statut |
|---|---|---|---|
| 02 | Certification animations importées | P0 | En cours — couverture GLB de référence |
| 03 | Certification matériaux 3D | P0 | En cours — couleurs par instance et matériaux GLB |
| 04 | Gizmos et Transform | P0 | En cours — axes locaux actifs et parcours souris 3D |
| 05 | Sélection et manipulation | P0 | En cours — parcours sélection, manipulation et annulation 2D/3D |
| 06 | Parité Editor / Play / Export | P0 | À faire |
| 07 | Animator et transitions | P1 | À faire |
| 08 | Inverse Kinematics | P1 | À faire |
| 09 | Collisions et Rigidbody | P1 | À faire |
| 10 | Physique des véhicules | P1 | À faire |
| 11 | Articulations | P1 | À faire |
| 12 | Éclairage et ombres | P1 | À faire |
| 13 | Réflexions et matériaux PBR | P1 | À faire |
| 14 | Gaia et environnement | P1 | À faire |
| 15 | Routes et bâtiments | P1 | À faire |
| 16 | WarScript et C# | P1 | À faire |
| 17 | Blueprint et WarNode | P1 | À faire |
| 18 | Profiler CPU | P1 | À faire |
| 19 | Profiler GPU | P1 | À faire |
| 20 | Mémoire et optimisation | P1 | À faire |

## 02 — Premier périmètre : GLB animé importé

Le scénario existant `scripts/test-real-project-imported-glb-browser.mjs` importe le fichier local Quaternius UAL1 par le champ de l'éditeur. Il vérifie son stockage IndexedDB, construit un Animator à partir de ses clips, le pilote avec WarNode en Play, arrête puis sauvegarde et rouvre le projet, télécharge l'export depuis l'éditeur et joue l'archive extraite avec les requêtes externes bloquées.

Le certificat `scripts/imported-animation-certificate.mjs` ajoute les contrôles suivants, exécutés dans chacun des contextes :

- 43 clips, avec matrices et sommets déformés finis à 0 %, 37 % et 100 % de leur durée, en lecture sans boucle ;
- pose de repos conservée à une tolérance de `1e-4` sur les positions normalisées ;
- déplacement réel des sommets pendant `Walk_Loop`, supérieur à `0.005` unité normalisée ;
- aucune modification du rig ou des sommets source par l'échantillonnage ;
- égalité SHA-256 des données source et des 129 poses après Play/Stop, restauration IndexedDB et dans le lecteur Web exporté.

Le rapport JSON conserve le certificat complet, les erreurs et les contrôles terminés. Les captures montrent le Play dans l'éditeur et dans le jeu exporté. Le workflow `real-project-imported-glb-browser.yml` publie ces preuves, y compris en cas d'échec. `tests/imported-animation-certification.test.mjs` utilise la même fonction sur le véritable GLB et contrôle qu'un canal corrompu, un modèle sans skin, un mesh figé et une mutation source provoquent un échec. Les tests MC.24 et MC.26 complètent la couverture des ressources d'animation natives, de leurs liens et de leur sérialisation.

### Résultats exécutés le 7 décembre 2026

Base `4f0d6721aab3f19fdb3ced5cacec4b6dd9eac775`, avec les ajouts de ce lot :

| Vérification | Résultat local |
|---|---|
| Régressions ciblées : GLB, ressources natives MC.24/26, cycle des previews, WarNode/Animator, export et fichiers générés CI | 48 tests réussis, aucun échec |
| Parcours Chromium complet | PASS ; aucune erreur JavaScript ou console collectée |
| Import restauré depuis IndexedDB | 43 clips, 13 744 triangles ; scène identique |
| Parité des poses échantillonnées | 129 empreintes identiques dans les quatre contextes |
| Erreur maximale de position en pose de repos | `2.980232238769531e-7` unité normalisée |
| Mouvement maximal des sommets de marche | `0.27095022797584534` unité normalisée |
| Archive téléchargée depuis l'éditeur | 20,5 Mo, 902 fichiers ; GLB importé inclus ; lecteur testé sans requêtes externes |

Ces résultats sont ceux de l'exécution locale de ce lot. La CI de sa PR doit encore fournir son propre résultat ; aucune validation globale des fichiers utilisateur n'en découle.

### Reproduction

```sh
npm install --no-package-lock
npx playwright install chromium
npm run build:runtime
node --test tests/imported-animation-certification.test.mjs tests/gltf-animation.test.mjs tests/mc24-native-animation-workflow.test.mjs tests/mc26-animation-certification.test.mjs tests/animation-preview-lifecycle.test.mjs
node scripts/test-real-project-imported-glb-browser.mjs
```

Rapport : `.validation-tools/real-project-imported-glb/report.json`. Un Chromium installé séparément peut être sélectionné avec `WARLIKE_CHROMIUM=/chemin/vers/chromium`.

### Limites avant clôture du chantier 02

Ce certificat concerne les animations squelettiques TRS du GLB UAL1 fourni. Il ne valide pas tous les fichiers de l'auteur ni tous les rigs. Il ne certifie pas l'import FBX direct, les animations morph targets, ni la qualité visuelle de tous les clips. Les packs Mixamo réellement utilisés doivent encore être parcourus sur leurs propres personnages et projets, avec sauvegarde, réouverture et export ; les ressources natives et le retargeting doivent aussi compléter leur couverture navigateur. Les trois instants contrôlés par clip ne constituent pas une vérification de chaque image clé. Les tests d'Animator, IK, physique et la parité générale gardent leurs propres lots dans le tableau.

Cette feuille ne modifie ni les données des projets, ni les statuts des priorités structurelles d'`ARCHITECTURE.md`.

## 03 — Matériaux 3D

La [PR #635](https://github.com/Motherlode94/WarLike-Engine/pull/635) couvre les couleurs des matériaux par instance et leur édition dans l'Inspector. Le scénario complémentaire `scripts/test-imported-materials-browser.mjs` couvre les matériaux importés : cinq types de textures, facteurs PBR, Unlit, alpha MASK et BLEND, conservation après Play/Stop et restauration IndexedDB, puis lecture de l'archive Web téléchargée depuis l'éditeur avec les requêtes externes bloquées.

Le protocole, ses résultats et ses limites sont dans [imported-materials-certification.md](imported-materials-certification.md). Le lot reste en cours : les sondes contrôlées ne certifient pas tous les matériaux des projets utilisateur, les extensions glTF non prises en charge ou tous les niveaux de qualité.

## 04 — Gizmos et Transform

La sélection multiple utilisait le dernier objet sélectionné comme pivot, mais le premier objet trouvé dans les données pour orienter les axes Local. Ce lot unifie le choix de l'objet actif pour le pivot, l'affichage des axes et le déplacement. Le scénario `scripts/test-gizmos-transform-browser.mjs` éprouve les poignées à la souris, la hiérarchie, l'historique, le snapping, l'annulation et le lecteur exporté. Les contrôles et les limites sont décrits dans [gizmos-transform-certification.md](gizmos-transform-certification.md).

## 05 — Sélection et manipulation

Ce lot corrige l'annulation des manipulations directes 2D/3D, le sens contenu/traversant du rectangle 2D et le déplacement involontaire après un clic de sélection avec modificateur en 3D. Le scénario `scripts/test-selection-manipulation-browser.mjs` couvre les interactions à la souris, les raccourcis Hierarchy, les sous-arbres, l'historique et la persistance. Le protocole et ses limites sont dans [selection-manipulation-certification.md](selection-manipulation-certification.md).
