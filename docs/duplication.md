# Duplication : une copie ne dépend jamais de son original

Règle unique pour **Dupliquer** (Ctrl+D), **Copier / Coller**, **Instantiate** pendant le jeu et une **scène chargée deux fois** :

- chaque objet copié reçoit un identifiant neuf et unique ;
- un lien vers un objet **copié en même temps** suit la copie ;
- un lien vers un objet **non copié** (un Manager, un chef resté dehors) est conservé tel quel ;
- ce qui est accroché par un Bone Socket ou un Sprite Socket (l'arme en main) est copié avec Dupliquer et Copier, même hors de la hiérarchie du personnage ;
- une instance de prefab copiée devient une instance à part entière ; un morceau copié seul n'en fait plus partie.

## Les champs de script

Dans la scène, un champ objet est un simple nombre, comme un `int`. C'est le **type déclaré dans le script** qui les distingue :
`public Health identity` (258) suit la copie, `public int capacity` (258) reste 258, quel que soit le nom du champ.
Un script qui ne compile pas n'est pas modifié : ses liens sont à revoir une fois le script corrigé.

| Où | Rôle |
|---|---|
| `js/core/scene-instance.js` | `remapEntityReferences` : la règle commune |
| `js/core/script-references.js` | quels champs d'un script sont des objets |
| `js/core/scene-graph-v2.js` | `copiedObjects`, `relinkCopy`, `duplicateEntitySubtrees` |

Une scène déjà enregistrée n'est pas réécrite : les copies faites **avant** ce correctif gardent leurs anciens liens. Il faut les dupliquer de nouveau.

Limite connue : un **prefab** créé depuis un objet dont les scripts se désignent eux-mêmes garde encore les anciens identifiants.

Tests : `tests/duplication-independence.test.mjs`, `scripts/test-duplication-browser.mjs` (éditeur et jeu exporté).
