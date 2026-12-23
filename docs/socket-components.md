# SOCKET.CATALOG.01 — Bone Socket et Sprite Socket 2D dans « Add Component »

## Avant
Tout objet 3D affichait une section « Bone Socket · Attachement animé », tout objet 2D une section « Sprite Socket 2D », même sans socket : une offre permanente avec un bouton « + Ajouter ». Un GameObject vide n'avait donc jamais le Transform seul, et les deux composants étaient absents du catalogue « Add Component ».

## Maintenant
- Les deux sont des composants ordinaires du catalogue, catégorie **Animation** : Bone Socket en 3D, Sprite Socket 2D en 2D. La recherche « Socket » les trouve.
- Un objet sans socket n'affiche plus leur section. Un GameObject vide montre le Transform et rien d'autre.
- Un objet qui a un socket garde exactement la même section dédiée (cible, os ou point, décalage, rotation, retrait).

## Ce qui ne change pas
- Les données : `socket3d` et `socket2d` ont les mêmes champs et les mêmes valeurs de départ que celles du bouton retiré, y compris le quart de tour (`rotationOffset: 90`) d'un objet qui porte une Light 2D. Aucun format, aucune migration, aucune clé de stockage (WL-COMPAT-001) : les projets existants avec des sockets s'ouvrent et s'affichent comme avant.
- Le runtime et l'export : seuls le catalogue et l'Inspector sont touchés.
- Aucun nouveau système : les deux composants existaient déjà.

## Preuves
- `tests/socket-components-catalog.test.mjs` : catégorie, mode, données créées, retrait, pas de carte générique en double.
- `scripts/test-sprite-sockets-2d-certification-browser.mjs` : passe, le socket étant ajouté comme le fait « Add Component » ; il vérifie aussi qu'aucune section n'existe avant l'ajout.
- Navigateur réel, en local, 2D et 3D : GameObject vide → Transform seul ; « Add Component » → recherche « Socket » → ajout → section présente ; Ctrl+Z → Transform seul.
- Non vérifié en local : `scripts/test-scene-view-in-play-browser.mjs` (personnage GLB avec arme sur un Bone Socket déjà présent) — à lire dans la CI.
