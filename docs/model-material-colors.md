# Couleurs par matériau d'un modèle 3D

Un modèle GLB garde le nom de ses matériaux. On peut donc recolorer un modèle **matériau par matériau** : l'uniforme d'un soldat, la carrosserie d'une voiture, la bande d'une équipe. C'est un outil générique (WL-ENGINE-001) : il ne connaît ni faction ni jeu.

## Dans l'Inspector

Composant **Mesh Renderer · Matériau** d'un objet GLB, section **Couleurs par matériau** :

- une ligne par matériau du modèle, avec sa couleur ;
- **↺** rétablit la couleur du modèle pour ce matériau ;
- **Rétablir les couleurs du modèle** les rétablit toutes ;
- **Palette** apparaît quand l'entrée du catalogue en propose (`materialPalettes`), par exemple les camouflages forêt, désert, urbain et hiver des Forces armées.

Un matériau non modifié garde la couleur du modèle. La « Teinte personnalisée » existante teinte toujours tout le modèle ; une couleur par matériau passe devant elle pour ce matériau seulement. Sur un matériau texturé, la couleur teinte la texture.

## Dans les scripts

Mêmes appels en WarScript, JavaScript et TypeScript (`ctx.Materials…`), sur l'objet du script :

```
Materials.SetColor("Paint", "#3a5f2a");   // un matériau
Materials.ApplyPalette("desert");          // une palette du catalogue
Materials.Clear("Paint");                  // retour à la couleur du modèle pour ce matériau
Materials.Clear();                         // retour aux couleurs du modèle
```

Un nom ou une couleur invalide arrête le script fautif avec un message ; rien n'est appliqué.

## Données

- Objet : `materialColors = {"<nom du matériau>": "#rrggbb"}`, 64 entrées au plus. Champ absent : rien ne change.
- Catalogue : `materialPalettes = {"<palette>": {"<matériau>": "#rrggbb"}}`.
- Un matériau sans nom dans le fichier s'appelle `Matériau N` (N = son rang).
- La couleur saisie est en sRGB, comme les couleurs des modèles.

## Compatibilité (WL-COMPAT-001)

- Aucun champ ajouté aux projets existants ; aucune migration. Un projet sans `materialColors` est dessiné comme avant.
- Le champ traverse le document de scène v2, la sauvegarde et l'import de scène (les entrées invalides sont retirées à l'import, sans erreur).
- Code : `js/core/model-material-colors.js`. Tests : `tests/model-material-colors.test.mjs`.

## Non vérifié

- **Navigateur réel** : l'Inspector, le rendu WebGL, Play et l'export Web n'ont pas été essayés dans un navigateur (aucun n'est installable dans l'environnement de travail). Les tests couvrent le module, le lecteur GLB, les scripts (bac à sable réel) et le document de scène.
- Blueprint / WarNode : pas encore de nœud dédié.
