# Visibilité de la hiérarchie, dossiers de Project et Inspector pendant Play

Relevé du 27 décembre 2026.

## Désactiver ou masquer un parent

`scripts/test-inactive-objects-browser.mjs` (`inactive-objects-browser.yml`) compare les pixels de la vue, en 2D et en 3D, en édition et en Play, avec de vrais clics.

- **Œil de la Hiérarchie** : il ne masquait que l'objet cliqué. Il masque maintenant toute la branche, dans l'éditeur seulement ; Play et l'aperçu de caméra n'en tiennent pas compte (`editorHiddenIds`, `js/core/active-hierarchy.js`).
- **« Actif » décoché sur un parent** : en édition, l'interface, les Point / Spot Light, le ciel, la météo, le soleil, les textes 2D, les caméras et leurs icônes restaient. Ils s'éteignent maintenant avec le parent.
- Une branche masquée ou inactive ne se sélectionne plus au clic ni au rectangle, et n'arrête plus l'aimantation.
- Script `SetActive(false)` sur un enfant déjà éteint par son parent : il reste éteint quand le parent revient, comme dans Unity.

`WARLIKE_SCENE=scene.json WARLIKE_PARENTS=Units,Vehicles` rejoue les contrôles sur une autre scène.

## Dossiers

- « Créer › Dossier » fait un vrai dossier dans celui qui est ouvert (avant : un document de type dossier, dans Documents). Les anciens documents « Dossier » restent dans Documents.
- « Sous-dossier » fonctionne aussi dans Scènes, Scripts, Blueprints, Prefabs, Documents et Imports. Format : `parent` peut valoir l'un de ces identifiants ; une version antérieure affiche le dossier à la racine, sans rien perdre.
- Un document créé depuis le menu est rangé dans le dossier ouvert. Un script peut être glissé dans un dossier (le dépôt était intercepté).
- Un sous-menu ouvert en bas de l'écran reste dans la fenêtre.

## Sélection multiple

Clic, Ctrl / Cmd + clic, Maj + clic, Ctrl + A (toutes les pages), Échap. Fichiers et sous-dossiers ensemble ; les sous-dossiers du dossier ouvert sont des cartes. Glisser le groupe dans un dossier, « Ranger dans… », ou Suppr avec une seule question. Les modèles de la bibliothèque, les prefabs et la scène ouverte ne sont pas supprimés. Ouvrir un autre dossier vide la sélection.

## Pendant Play (PLAY.A)

`scripts/test-play-inspect-browser.mjs` (`play-inspect-browser.yml`).

- « Avancer d'une image » avance toujours de 1/60 s, pour les scripts, l'horloge et la physique.
- L'Inspector suit le jeu : Scale et les champs publics des WarScript, en plus de Position et Rotation. Un champ en cours de saisie n'est pas écrasé.
- Les champs publics se modifient pendant Play, sans redémarrer le script ; Stop les rétablit.

Non couvert : backend C# natif, jeux en réseau, autres composants que Transform et WarScript.
