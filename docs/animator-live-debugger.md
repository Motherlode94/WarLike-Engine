# AN.05a — Animator Debugger en lecture seule

Onglet Debug dans Animator. Inspection de la dernière frame évaluée, Base Layer et couches supplémentaires (machines ou clips), temps normalisé, transition source/cible et contributions des samples, paramètres évalués et poids de couche. Le bouton Figer suspend uniquement la présentation. Historique local des changements observés, limité à 32 entrées et réinitialisé lors d'un changement d'objet, de contrôleur ou de mode.

L'échantillonnage utilise la boucle UI existante (~150 ms). Il ne s'agit pas d'une trace exhaustive d'événements : les changements courts peuvent être manqués, et une frame peut être conservée par le runtime (culling, pause). Les poids affichés sont ceux du mélange d'état avant masques, composition des couches et résolution des clips ; ce ne sont pas des contributions finales par os/pixel. En dehors de Play ou aperçu scène, aucune frame n'est présentée comme active. Pas d'écriture sur les entités, pas de nouveau tick, aucune donnée sauvegardée. Aucun changement de moteur, d'API, de manifeste ou de CI.

Validation : trois tests unitaires ajoutés, non exécutés localement. Vérifier typecheck, suite Animator, Chromium avec Base Layer et couche indépendante, transition, Blend Tree, freeze/reprise, changement d'objet, Stop et sauvegarde ; vérifier non-régression Play/export. Pas de certification navigateur revendiquée.
