# Caméra cinématique 3D

Dans l’Inspector d’une **Camera 3D**, ouvrir **Contrôleur virtuel → Mode → Cinématique**.
Choisir une **Cible suivie**, puis le **Plan**. La cible automatique cherche le joueur.
Pour un jeu de stratégie, sélectionner un objet effectivement déplacé par les ordres.
Un conteneur immobile ne suit pas ses enfants.

Pour conserver la vue tactique, ajouter une deuxième caméra virtuelle avec une priorité
plus basse et la sélectionner sur une piste caméra de la Timeline. Pour tester le plan
seul, donner à cette caméra la priorité la plus élevée. Laisser **Caméra indépendante**
décochée. Les lectures secondaires sont statiques. Le mouvement et les collisions
s’appliquent à la caméra virtuelle active en Play.

| Plan | Exemple pour Iron Defiance | Réglage initial suggéré |
| --- | --- | --- |
| Suivi amorti | Accompagner un véhicule | Distance 12 m, inclinaison 24°, amortissement 0,25 s et anticipation 0,15 s |
| Orbite | Révéler un village | Distance 80 m, inclinaison 35° et vitesse 12°/s. Une vitesse négative inverse le mouvement. |
| Deux sujets | Garder deux unités en vue | Choisir la seconde cible et une distance minimale de 8 m. En orthographique, la demi-hauteur s’adapte. |
| Visée depuis le Transform | Filmer depuis un pont | Animer la position de la caméra dans la Timeline. Elle vise la cible sans déplacer le point de prise de vue. |

La zone morte est un rayon en mètres autour du point de suivi. L’anticipation projette
la vitesse filtrée de la cible. Régler ces deux valeurs et l’amortissement à zéro pour
un suivi instantané. Le champ **Blend** pilote la transition vers la caméra. Le temps
de transition du plan Timeline reste prioritaire.

La vue Scene montre le cadrage initial. En Play, l’évitement rapproche la caméra
si un solide coupe le segment de visée. Le relief Gaïa n’est pas testé. En présence
d’un obstacle, la caméra peut perdre le cadrage des deux sujets. Régler le plan de
coupe lointain pour la distance maximale souhaitée. La disparition de la seconde
cible rétablit le suivi simple. Si la cible principale explicite disparaît, la vue
revient au Transform de la caméra.

Pour vérifier les calculs, exécuter `node --test tests/cinematic-camera-3d.test.mjs`.
Tester ensuite le passage de la caméra de stratégie à la caméra cinématique dans
la Timeline, la pause, puis Stop et Play.
