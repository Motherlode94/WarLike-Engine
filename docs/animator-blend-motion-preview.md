# AN.04b — Prévisualisation animée locale

Le panneau d'un Blend Tree peut lire, mettre en pause et remettre à zéro un aperçu indépendant du GameObject. Déplacer la sonde fait évoluer les poids en direct. Les mêmes fonctions de mélange et d'échantillonnage GLB sont utilisées. Pour les feuilles sprites importées (spriteDataUrl, clips nommés), le clip dominant est affiché comme dans le runtime 2D. Aucun paramètre ni temps runtime n'est modifié ; aucune donnée de projet sauvegardée. L'aperçu s'arrête hors contexte ou en Play.

Périmètre volontairement limité à l'état sélectionné (Base Layer ou couche indépendante), sans composition des autres couches, IK de scène, root motion, événements, transitions ou rendu PBR. Projection CPU de maillages avec échantillonnage des triangles, 20 images/s maximum et limite de 100 000 triangles. Les clips absents doivent être signalés ; la résolution GLB conserve le fallback du moteur. L'aperçu 2D ne prend pas encore en charge les atlas distants. Aucun changement renderer, API runtime, CI ou format.

Deux tests unitaires ajoutés, non exécutés ici. Validation requise : TypeScript, tests Animator, Chromium avec GLB et atlas importé, sondage/pause/reset, fermeture de fenêtre, changement de couche et Play, non-mutation de la sauvegarde, Play/export Web existants. Ne pas présenter cette version comme certifiée avant exécution.
