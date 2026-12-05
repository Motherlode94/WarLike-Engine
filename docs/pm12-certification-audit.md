# PM.12e — Bilan de certification des outils génériques (5 décembre 2026)

## Référence vérifiée

PR [#539](https://github.com/Motherlode94/WarLike-Engine/pull/539), head `8d1e693945cf87eb4926c1aa2f129cc3701c315b`, fusion `68d68367ce8c0fb966ff7d492016fff9c832d3aa`. Les 49 workflows pull_request retournés pour ce head ont la conclusion success. Ce constat est historique, non une garantie pour un autre commit.

| Lot | Preuve navigateur / CI | Limite |
|---|---|---|
| PM.12a | [Placement export](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695840) | Requête spatiale 2D/3D ; pas toute la chaîne de construction |
| PM.12b | [Movement export](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695942) | Clavier, déplacement et action remappée ; pas tous les scripts de caméra ni les sauts |
| PM.12c | [Real GLB retarget](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695833) | Deux GLB Quaternius et archive autonome ; pas tous les avatars, sockets ou Hand IK |
| PM.12d | [Group navigation export](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695957) | Deux agents, ligne, arrivée et immobilisation ; pas toutes les formations et obstacles |

## Priorités structurelles : preuves disponibles et réserves

| Priorité ARCHITECTURE.md | Preuve disponible | Réserve avant clôture |
|---|---|---|
| Transform, gizmos, géométrie, colliders, hiérarchie | [Unity Parity](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695672), [Placement](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695609) | Matrice complète des opérations et hiérarchies imbriquées à revoir |
| Scène, Play/Stop, Inspector, historique, sérialisation | [Real 3D](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695844), [Real 2D](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695916) | Tous les formats historiques et mutations Inspector/Undo non démontrés |
| Frontière Editor/Engine | [Player bundle](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695972), [Integrity and export](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695918) | Vérifier les rapports de fermeture des imports pour chaque nouveau build |
| GLB, Animator, physique, WarNode | [Real 3D](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695844), [Retarget](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695833) | Nouveaux modèles et animations utilisateur, IK/sockets et parité exacte restent à certifier |
| Diagnostics et C# non exportable | [Web Diagnostics](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695921), [Integrity and export](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695918) | Pas de promesse de compatibilité Unity C# générale |
| Anciens projets | [Legacy reopen](https://github.com/Motherlode94/WarLike-Engine/actions/runs/47524695713) | Couverture des fixtures uniquement, pas de garantie sur toutes les sauvegardes utilisateur |

## Décision de livraison

- Les lots PM.12a–d disposent de preuves CI positives pour leur périmètre.
- La présente synthèse clôt le relevé PM.12e, pas l'intégralité des priorités structurelles.
- Le gel WL-SCOPE-001 reste en vigueur. Aucune case structurelle n'est cochée automatiquement.
- Ne pas déclarer Slime Adventure, Iron Defiance ou WarLike City jouables/exportables sans test de leurs propres projets.
- Les nouveaux packs d'animations et personnages nécessitent un inventaire, une provenance autorisant la redistribution applicable, puis validation réelle des clips et rigs. Ne pas publier les sources tierces seules sans autorisation.
- Prochain contrôle : reproduire les scénarios réels sur les projets de l'auteur, documenter les écarts Editor/Export et compléter les tests ciblés manquants.

## Reproduction

```sh
npm test
npm run typecheck
npm run build:runtime
npm run test:export
node scripts/test-pm12-export-browser.mjs
node scripts/test-pm12b-movement-browser.mjs
node scripts/test-real-glb-retarget-browser.mjs
node scripts/test-pm12d-navigation-browser.mjs
```

Installer au préalable les dépendances npm et Chromium Playwright. Consulter les rapports et captures de chaque workflow ; un statut vert ne remplace pas l'inspection d'un défaut visuel signalé.
