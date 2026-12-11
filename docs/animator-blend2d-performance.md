# AN.06a — Optimisation des Blend Trees 2D

Distances mises en cache pour la durée d'une requête uniquement. Les triangles dont le score ne peut plus battre le meilleur triangle valide sont ignorés avant le calcul barycentrique. Ordre stable, seuils numériques, calcul des poids, projection extérieure et règles d'égalité conservés. Aucun cache persistant, aucune modification du format ni des horloges. Complexité maximale inchangée O(n³), 16 points maximum selon la validation existante. Pas de changement renderer, IK, API, manifeste, workflow ou bundle.

Comparaison directe des deux fonctions en JavaScript : 5770 requêtes déterministes, résultats JSON identiques, incluant points exacts, égalités, doublons, cas colinéaires, extérieur et 0 à 16 points. Test Node ajouté mais suite npm, typecheck, mesures navigateur et export non exécutés ici. Aucun gain chiffré revendiqué avant profilage réel. Ce lot n'optimise pas le coût de la validation de graphe ou de la déformation GLB.
