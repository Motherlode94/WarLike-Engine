# INSPECTOR.DENSITY.01 — lisibilité de l'Inspector

Demande : les champs étaient trop serrés, et les composants dessinés comme des « bulles » arrondies prenaient de la place pour rien.

`css/inspector-density.css`, chargée en dernier par `index.html`, ne change que la présentation de `#properties` :

- un composant est un rectangle : contour droit de 1 px, sans arrondi ni ombre ; bandeau de titre de 28 px (38 px avant), séparé du contenu par un trait quand il est ouvert ;
- les champs, listes et boutons de l'Inspector ont des angles droits ;
- les champs font 26 px de haut et sont espacés de 8 px (22 px et 2 à 6 px avant) : lignes Position / Rotation / Scale, lignes de propriété, en-tête de l'objet (nom, Tag, Layer, cases) ;
- « Add Component » et « Supprimer » s'alignent sur les composants.

Ce qui ne change pas : aucun balisage, aucune donnée, aucun comportement, aucun ordre ni contenu des composants (WL-COMPAT-001) ; rien n'est masqué. Les anciens projets ont le même affichage que les nouveaux. Retirer la ligne `<link>` rend l'ancien aspect.

Preuves : `tests/inspector-density.test.mjs` ; captures avant/après en navigateur réel sur un cube 3D avec Rigidbody (local). Non vérifié : l'Inspector 2D et les éditeurs spécialisés (Gaia, Animator) en capture.

## Positionnement et chevauchements (23 décembre 2026)

Mesurés sur le panneau réel (1440 px, Inspector de 324 px), tous les composants dépliés, en 3D (cube + Rigidbody + lumière + audio) et en 2D (sprite + Rigidbody + Collider + audio) :

- le sélecteur de couleur occupait toute la ligne et poussait le champ hexadécimal hors du panneau (14 px visibles) : sélecteur de 44 px, champ sur le reste de la ligne ;
- la barre collante « Normal / Verrouiller » se fixait 8 px sous le haut du panneau, le contenu défilé apparaissait au-dessus d'elle : elle se fixe au bord ;
- le bouton de correction d'un avertissement était posé dans la dernière ligne du texte : il a sa propre ligne ;
- la palette héritait de la marge haute de 15 px des boutons ordinaires : grille régulière de 6 ;
- le contenu posé directement sous un titre de composant (Bone Socket, Sprite Socket) touchait le contour : même marge intérieure que les autres ;
- « Add Component » et « Supprimer » n'avaient pas la même largeur : alignés sur les composants.

Après correction, la mesure automatique ne relève plus aucun élément hors du panneau, aucun chevauchement entre voisins ni texte coupé sur ces deux objets. Non vérifié : les autres largeurs de panneau, les éditeurs spécialisés (Gaia, Animator, matériaux), le dock du bas.
