# Écritures de scène par commandes (29 novembre 2026)

## Avant

43 endroits dans 24 fichiers remplaçaient directement la liste des objets (`state.entities = …`). Rien ne vérifiait la valeur écrite ni ne disait quel module venait d'écrire.

## Maintenant (`js/core/state.js`, nom public `js/core/scene-commands.js`)

| Commande | Rôle |
| --- | --- |
| `replaceEntities(liste, raison)` | Remplace la liste. Refuse tout ce qui n'est pas un tableau d'objets ; la scène reste alors intacte. |
| `keepEntities(prédicat, raison)` | Garde les objets qui satisfont le prédicat, renvoie le nombre retiré. Aucune écriture si rien n'est retiré. |
| `sceneWrites()` | Diagnostic : nombre de remplacements, dernière raison, nombre d'objets. |

Les 44 remplacements du moteur et de l'éditeur passent par ces commandes, chacun avec le nom de son module comme raison. Un test échoue si un fichier de `js/` réassigne de nouveau `state.entities`.

## Compatibilité

`state.entities = liste` fonctionne toujours (scripts, plugins, tests, anciens modules) : l'affectation est redirigée vers `replaceEntities`, donc validée et comptée. La liste reste un tableau ordinaire ; `push`, `splice` et la modification d'un objet se comportent comme avant. Le format des projets et des sauvegardes ne change pas.

## Limites

- Les modifications en place (`state.entities.push(…)`, changement d'une propriété) ne passent pas par une commande : seul le remplacement de la liste est centralisé.
- Les commandes n'enregistrent pas elles-mêmes l'historique : Annuler/Rétablir reste déclenché par `record()` chez l'appelant.
- Une liste contenant `null` ou une valeur non objet est maintenant refusée avec une erreur explicite, là où elle était acceptée puis plantait plus loin.
- Vérifié : suite Node complète, Chrome (éditeur 2D et 3D sur projets anciens et neufs, Play/Stop, export, prefabs, stockage). Non vérifié : Firefox, Edge, coop locale (`lan-play.js`) en conditions réelles.
