# MAT.02 — Contrat du graphe narratif générique

Statut : spécification, pas d'implémentation runtime. Respecter WL-SCOPE-001 et WL-ENGINE-001 ; ne créer aucun genre ni modifier le backend.

## Modèle de données proposé
Document JSON versionné `warlike.narrative.graph.v1`, avec identifiant de graphe, identifiant du nœud d'entrée, liste de nœuds et connexions par identifiants stables. Les positions visuelles restent séparées des données narratives. Les références aux acteurs et ressources utilisent les identifiants existants du projet.

Nœuds : entrée, dialogue, choix, condition, signal, modification de variable, fin. Réutiliser les contrats game-dialogue.js et narrative-director.js ; aucune exécution arbitraire de code depuis JSON. Les conditions et conséquences sont déclaratives, génériques et validées.

## Validation
- Identifiants non vides et uniques ; entrée existante et unique.
- Connexions valides, aucune référence orpheline ; choix conformes aux six réponses du dialogue existant.
- Conditions et opérations sur variables strictement autorisées ; rejeter clés dangereuses et types invalides.
- Distinguer erreurs bloquantes, nœuds inaccessibles et cycles intentionnels.
- Pour la prévisualisation future, limiter les transitions automatiques par étape ; aucun effet sur le projet original.
- Formats inconnus : lecture non destructive et diagnostic explicite. Pas de migration automatique non certifiée.

## Interface proposée
Graphe central, arborescence des épisodes, Inspector des nœuds, recherche, diagnostics et aperçu. Réutiliser les capacités WarNode après audit de ses contrats. Undo/Redo, sélection et disposition ne modifient pas les données de gameplay. La sauvegarde du graphe et l'exécution restent distinctes.

## Ordre et critères de livraison
1. MAT.02.01 : audit WarNode et format versionné.
2. MAT.02.02 : validateur pur, tests des liens orphelins, doublons, cycles et entrées mal formées.
3. MAT.02.03 : authoring de nœuds et Undo/Redo.
4. MAT.02.04 : aperçu isolé, choix et conséquences déclaratives.
5. MAT.02.05 : branchement aux API existantes, tests des anciens projets et export Web.

Les étapes d'implémentation restent soumises au gel et à la validation structurelle. Aucun support UI, sauvegarde ou export n'est déclaré opérationnel. La branche de correction MAT.01 est indépendante.
