# TP.13 — Taille et collision des modèles GLB

La dimension cible est définie par l'auteur du projet. Les modèles du Tactical
Pack et les autres GLB peuvent être réglés dans l'Inspector en mètres, en
conservant les proportions de leur géométrie source.

1. Sélectionner un modèle GLB dans la scène 3D.
2. Ouvrir **Taille et collision du modèle** dans l'Inspector.
3. Choisir la référence : plus grande dimension, largeur X, hauteur Y ou profondeur Z.
4. Renseigner la dimension cible en mètres.
5. Choisir si la boîte de collision doit être active, puis appliquer.

L'action ajuste les trois dimensions proportionnellement, conserve le centre
horizontal et le plan de contact inférieur. Une boîte active prend appui sur ce
plan ; pour un modèle incliné, son enveloppe peut dépasser la géométrie réelle.
Une boîte active impose au moins **0,015625 m sur chaque axe**, conformément au
minimum du moteur physique. Une taille inférieure est refusée avant modification ;
les miniatures restent possibles avec la boîte désactivée.
Les dimensions de collider utilisent le mode automatique existant : elles
suivent les redimensionnements suivants du Transform. Aucun Rigidbody n'est
créé ; la masse, les règles de jeu et les scripts restent ceux du projet.

L'opération est annulable en une seule fois et compatible avec la bibliothèque
de prefabs existante : enregistrer ensuite la sélection pour réutiliser son
gabarit. Les instances et prefabs natifs du catalogue ne sont pas réécrits lors
de l'ouverture du panneau. Les dimensions, colliders et clips des sauvegardes
antérieures restent inchangés tant que l'auteur n'applique pas l'action.

La boîte est une enveloppe géométrique. Elle ne constitue pas un rig mécanique,
un modèle de suspension ou une certification de dimensions réelles. Les axes
avant des véhicules ne sont pas déduits de leur nom. Les transformations affines
non triviales et les autres colliders actifs nécessitent leur outil dédié :
une demande incompatible est refusée avant toute modification des données.

## Vérification

```sh
node --test tests/model-calibration-3d.test.mjs
npm run build:runtime
node scripts/test-model-calibration-browser.mjs
```

Le contrôle Node utilise les 23 GLB réels : conservation des proportions,
références d'axes, contact au sol, répétition sans dérive, hiérarchie, sauvegarde
JSON et refus sans mutation des demandes invalides. Rapier WASM vérifie la chute
et le repos du char avec une boîte ajustée à un gabarit de test de 8 mètres.
Ce gabarit est choisi pour le test, sans revendiquer les dimensions d'un matériel
réel.

Le test Chromium contrôle les champs et le bouton dans un projet de format
version 3, Undo/Redo, les entrées invalides, la réouverture après actualisation,
Play/Stop avec Rapier, l'isolation 2D et un export Web autonome hors ligne.
