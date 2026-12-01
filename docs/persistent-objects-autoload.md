# Objets persistants (autoloads) — 1er décembre 2026

Un objet marqué **Persistant** dans l'Inspector n'est pas détruit quand le jeu change de scène : il passe dans la scène suivante avec ses enfants, ses variables et ses scripts en cours. C'est l'équivalent des autoloads de Godot et de `DontDestroyOnLoad` dans Unity. Usages typiques : compteur de score, musique, règles de partie.

## Utilisation

1. Créer l'objet dans la première scène du jeu (par exemple un objet vide « Score » avec son Blueprint ou son script).
2. Cocher **Persistant** dans l'en-tête de l'Inspector.
3. Changer de scène avec l'action Blueprint *Charger une scène* : l'objet est toujours là dans la nouvelle scène.

## Règles

- L'objet lui-même est déplacé, pas une copie : ses scripts continuent, ses variables gardent leur valeur.
- Ses enfants dans la Hierarchy voyagent avec lui.
- Revenir dans la scène où il a été créé, ou la recharger, ne le duplique pas : l'exemplaire qui a voyagé remplace celui de la scène.
- Si son ID est déjà pris dans la nouvelle scène, il en reçoit un libre ; ses enfants suivent.
- Son Blueprint « Au démarrage » ne s'exécute qu'une fois, pas à chaque scène.
- Avec « conserver la progression », la scène quittée ne garde pas de copie de l'objet.
- Un objet détruit pendant le jeu ne voyage plus.

## Données

Un seul champ facultatif sur l'objet : `persistAcrossScenes: true`. Il n'est pas écrit quand la case est décochée, donc les scènes existantes sont inchangées et se comportent comme avant. Pendant Play, l'objet qui a voyagé porte `_persistOrigin` (scène et ID d'origine) pour reconnaître son double.

## Limites

- Un objet persistant qui référence par ID un objet d'une scène précise perd sa cible en changeant de scène.
- Les Blueprints « une seule fois » autres que « Au démarrage » peuvent se redéclencher dans une nouvelle scène.
- Non vérifié dans le navigateur : un changement de scène réel en Play et dans un jeu exporté, la reprise d'une sauvegarde faite avec un objet persistant, et les scripts JavaScript / TypeScript d'un objet persistant.

Code : `carryPersistentObjects` dans `js/core/scene-progress.js`, appelé par `applySessionChange` (`js/core/game-session.js`). Tests : `tests/persistent-objects-autoload.test.mjs`.
