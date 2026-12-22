# INSPECTOR.DENSITY.01 — lisibilité de l'Inspector

Demande : les champs étaient trop serrés, et les composants dessinés comme des « bulles » arrondies prenaient de la place pour rien.

`css/inspector-density.css`, chargée en dernier par `index.html`, ne change que la présentation de `#properties` :

- un composant est un rectangle : contour droit de 1 px, sans arrondi ni ombre ; bandeau de titre de 28 px (38 px avant), séparé du contenu par un trait quand il est ouvert ;
- les champs, listes et boutons de l'Inspector ont des angles droits ;
- les champs font 26 px de haut et sont espacés de 8 px (22 px et 2 à 6 px avant) : lignes Position / Rotation / Scale, lignes de propriété, en-tête de l'objet (nom, Tag, Layer, cases) ;
- « Add Component » et « Supprimer » s'alignent sur les composants.

Ce qui ne change pas : aucun balisage, aucune donnée, aucun comportement, aucun ordre ni contenu des composants (WL-COMPAT-001) ; rien n'est masqué. Les anciens projets ont le même affichage que les nouveaux. Retirer la ligne `<link>` rend l'ancien aspect.

Preuves : `tests/inspector-density.test.mjs` ; captures avant/après en navigateur réel sur un cube 3D avec Rigidbody (local). Non vérifié : l'Inspector 2D et les éditeurs spécialisés (Gaia, Animator) en capture.
