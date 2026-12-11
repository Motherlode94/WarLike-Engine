# CERT.AN — Bilan de clôture Animator

Date : 11 décembre 2026. Révision intégrée examinée : `0c1dcdefd5f2be8af97f4b237a997185be256a62`. Rapport d'audit des preuves CI existantes, et non une nouvelle certification exécutée sur cette révision. Aucun changement de code moteur ou de critères de test.

## Périmètre intégré

Controllers, sous-machines, couches indépendantes, synchronisation des phases, composition 2D, Blend Trees, aperçu animé local, Debugger, optimisation 2D et sélection des transitions, OnAnimatorMove et OnAnimatorIK, culling, benchmarks de graphes et poses GLB. Les PR #727, #728, #729, #730 et #731 sont fusionnées.

## Preuves vérifiées sur GitHub Actions

| Vérification | Résultat observé | Preuve |
|---|---|---|
| Suite JavaScript sur #731 | 2 538/2 538, aucun échec ni skip | [Engine quality gates](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854544360) |
| TypeScript, C# natif et Bridge sur #731 | Réussis ; 18 tests C# | [Engine quality gates](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854544360) |
| Optimisation Blend Tree 2D (#728) | 2 520/2 520 tests JavaScript ; test de parité réussi | [Engine quality gates](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48830465036) |
| Controllers réutilisables | Vérification Inspector, rechargement et export réussie | [Animator assets](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854543571) |
| GLB animé importé | Job de parcours 43 clips, 129 poses, Play/Stop, IndexedDB et export hors ligne réussi | [Real Project Imported GLB](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854545972) |
| Projet 3D | GLB, Animator, physique, WarNode et WarScript ; Play/Stop, sauvegarde et export réussis | [Real 3D Project](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854543809) |
| Projet 2D | Sprite, Animator, physique et scripts ; Play/Stop, sauvegarde et export réussis | [Real 2D Project](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854543779) |
| Retargeting humanoïde | Parcours Chromium Editor, Play/Stop et export réussi | [Real GLB Humanoid Retarget](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854543679) |
| Player Bundle | Réussi | [Player bundle](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854543815) |
| Intégrité et export Web | Quatre jobs réussis, dont runtime et export Chromium | [Engine integrity and Web export](https://github.com/Motherlode94/WarLike-Engine/actions/runs/48854543556) |

#731 : 65/65 workflows réussis sur le commit de tête `a265a1848d07a616b7b35b80fc431ce7630253f6`. Le journal npm confirme explicitement les tests du Debugger, de la sélection optimisée des transitions, des callbacks OnAnimatorIK C# et JavaScript isolé, et les smoke tests des deux benchmarks. #728 : 65/65 workflows réussis sur son commit de tête ; Sky and Weather a réussi après relance. Les suites des deux PR se recouvrent : ne pas additionner leurs totaux. Ces résultats ne prouvent pas à eux seuls une exécution de la suite sur l'arbre final fusionné. Aucune exécution CI du commit final `0c1dcde` n'a été retrouvée dans la consultation des workflows par commit.

## Réserves et critères de clôture

- AN.06a : 5 770 comparaisons de poids et AN.06b : 19 200 comparaisons de sélection ont été exécutées pendant le développement ; tests de parité retrouvés en CI. Ces chiffres ne sont pas des gains de vitesse.
- AN.06c et AN.06d : smoke tests réussis, mais aucun rapport complet de benchmark sur une machine de référence retrouvé ou produit par cet audit.
- Le benchmark Chromium mesure pose et skinning CPU, pas le rendu WebGL, les FPS, ni le coût d'une scène de jeu.
- Pas de nouvelle vérification indépendante en navigateur de tous les contrôles du Debugger, de l'aperçu animé, des couches 2D ni de toutes les cibles IK sur l'arbre final.
- Les limites existantes de l'aperçu et du Debugger restent documentées dans leurs lots.
- Aucun plafond d'entités jouables, gain de FPS, ni compatibilité universelle ne sont certifiés.

## Décision

Intégration des lots : terminée. Non-régression : preuves CI positives sur les PR examinées. Certification finale exhaustive et performances : partielles, à compléter. Ne pas modifier ARCHITECTURE.md sur la seule base de ce rapport. Ne pas qualifier les performances de certifiées.

Avant une certification complète : exécuter `npm run typecheck`, `npm test`, les parcours navigateur ciblés et les benchmarks sur une même révision intégrée, conserver les rapports horodatés et les caractéristiques de la machine ; mesurer séparément rendu et export Web. FP.01 peut être préparée sur branche dédiée sans dépendre d'une valeur de FPS supposée ; son intégration doit respecter les contrôles existants et la coordination du propriétaire.
