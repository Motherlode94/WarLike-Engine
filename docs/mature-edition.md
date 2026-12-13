# WarLike Mature Edition — cadrage expérimental

## Périmètre

Édition d'authoring optionnelle pour récits de romance adulte non explicite, visual novels et simulations sociales, avec esthétique anime. Les personnages des récits adultes doivent être adultes. Aucun contenu explicite fourni avec le moteur.

Les outils sont génériques : dialogue à embranchements, variables relationnelles, expressions, costumes, cinématiques, classification et avertissements de contenu. Les règles propres aux jeux restent dans les projets. L'édition ne modifie pas les projets existants et ne change pas le backend par défaut.

## Architecture

- WL-GODOT-001 : Scene et Game suivent le backend Godot lorsqu'il sera certifié ; ne pas créer un renderer supplémentaire.
- WarScript et WarNode : conserver les contrats existants.
- WL-COMPAT-001 : activation explicite, aucune migration destructrice.
- WL-SCOPE-001 : le gel des genres demeure ; cette branche documentaire ne constitue pas une dérogation autorisant de nouveaux systèmes de gameplay.
- WL-ENGINE-001 : fournir des outils génériques, pas des règles de jeu.
- Classification et séparation des catalogues : à concevoir avant toute publication. Un simple bouton de confirmation d'âge ne constitue pas une vérification d'âge robuste.
- Aucun déploiement, nouvelle dépendance ou changement du stockage à ce stade.

## Lots envisagés

| Lot | Objectif | État |
| --- | --- | --- |
| MAT.00 | Cadrage et isolation | Documenté |
| MAT.01 | Audit des outils de dialogue existants et contrats de données | À faire |
| MAT.02 | Authoring de dialogues, choix et variables | À faire |
| MAT.03 | Expressions et costumes via composants génériques | À faire |
| MAT.04 | Cinématiques et intégration du backend certifié | À faire |
| MAT.05 | Classification, contrôles d'accès et tests | À faire |

Les lots techniques restent soumis au gel, aux autorisations et aux tests applicables. Aucun contenu, runtime ou contrôle d'accès n'est déclaré opérationnel par ce document.
