# AN.04a — Édition graphique des Blend Trees

Premier lot : représentation graphique 1D et 2D, déplacement des points et sondage local des poids via animatorBlendSamples. Édition numérique, ajout/retrait des seuils 1D, choix de paramètre. Les coordonnées dupliquées et non finies sont refusées. Aucune modification du runtime ni du format de contrôleur.

Le sondage ne modifie pas les paramètres de l'entité ni les horloges. Déplacement désactivé pendant Play. Les deux modes d'édition sont exclusifs lors de leur activation explicite. Les anciens graphes ne sont pas migrés à l'ouverture.

Validation à exécuter avant publication : typecheck, tests Animator existants, parcours Chromium sur Base Layer et couche indépendante (1D/2D, glisser, annulation, coordonnées dupliquées, sauvegarde/Undo, lecture et export Web). Ne pas assimiler le sondage des poids à une prévisualisation animée de la pose.
