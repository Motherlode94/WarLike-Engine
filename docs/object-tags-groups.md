# Tags : les groupes d'objets — 1er décembre 2026

Un tag est une étiquette libre posée sur un objet (« ennemis », « ramassables », « portes »). Un objet peut en porter plusieurs. Tous les objets qui portent le même tag forment un groupe qu'un Blueprint ou un script peut tester, compter et cibler d'un coup. C'est l'équivalent des groupes de Godot.

Les tags sont rangés dans le tableau `tags` que les objets ont toujours eu : aucune migration, et les scènes existantes gardent leurs tags.

## Dans l'éditeur

- **Inspector** : le champ *Tag* accepte plusieurs tags séparés par des virgules (`ennemis, volants`). Les tags déjà utilisés dans la scène sont proposés.
- **Hierarchy** : le filtre trouve aussi les tags ; taper `ennemis` liste les membres du groupe.
- Le champ *Groupe* reste le dossier de rangement dans la Hierarchy ; il ne sert pas à cibler.

## Blueprint

- **Cible « Tous les objets portant un tag »** sur une action : l'action s'applique à chaque membre encore en jeu, dans l'ordre de la scène (256 au plus par action). Un groupe vide ne fait rien et le Blueprint continue.
- **Conditions** : *Groupe · au moins N objets portent le tag* et *Groupe · plus aucun objet ne porte le tag* (« victoire quand le dernier ennemi est vaincu »). Un objet désactivé ou détruit ne compte plus.
- Les actions *Ajouter un tag* / *Retirer un tag* et les conditions *Possède un tag* / *Tag absent* existaient déjà.

## WarScript

| Appel | Effet |
| --- | --- |
| `Tags.Has("ennemis")` | cet objet porte-t-il le tag ? |
| `Tags.Add("touché")`, `Tags.Remove("touché")` | ajoute ou retire un tag à cet objet |
| `Tags.Count("ennemis")` | nombre de membres encore en jeu |
| `Tags.SetActive("portes", false)` | active ou désactive tout le groupe |

## JavaScript et TypeScript

Les mêmes appels existent sur le contexte reçu par chaque callback, en exécution directe comme dans le bac à sable :

```js
export function Update(ctx){
 if(ctx.Tags.Count("ennemis")===0)ctx.Tags.SetActive("portes",false);
 if(!ctx.Tags.Has("touché"))ctx.Tags.Add("touché");
}
```

Dans le bac à sable, `Has` et `Count` lisent l'image en cours ; `Add`, `Remove` et `SetActive` sont des commandes validées puis appliquées à la fin de l'image, et leur effet est déjà visible pour la suite du même script. Un appel mal formé (tag absent, pas entre guillemets) arrête le script fautif avec un message, sans toucher aux autres.

## Limites

- Un build antérieur ignore la cible « tag » d'une action et l'applique à l'objet qui porte le Blueprint.
- Une condition dont le sujet est un tag regarde le premier membre encore en jeu.
- Un tag fait 60 caractères au plus, un objet en porte 16 au plus.

## Vérifié dans un navigateur (1er décembre 2026)

Chrome (rendu logiciel), dans le Play de l'éditeur et en jeu exporté :

- `npm run test:groups:browser` — une action Blueprint visant un tag détruit les trois membres du groupe ; « au moins N » est vraie au départ, « plus aucun » le devient ensuite ;
- `npm run test:travel:browser` — en JavaScript, `Tags.Add`, `Has`, `Remove`, `Count` et `SetActive` sur un groupe de trois, en 2D et en 3D ; WarScript compte la même chose au même moment.

Non vérifié : Firefox, Safari et Edge ; le filtre de la Hierarchy et le champ *Tag* de l'Inspector à la souris.

Code : `js/core/object-tags.js` ; côté JavaScript, `js/core/web-script-worker.js` et `js/core/web-script-sandbox.js`. Tests : `tests/object-tag-groups.test.mjs`, `tests/script-tags-js-ts.test.mjs`.
