# Audit d'accès des composants

`scripts/audit-component-access-browser.mjs` vérifie, dans un vrai navigateur, que **chaque entrée de Add Component** est réellement utilisable, en 2D comme en 3D. Il ne modifie jamais le moteur : il se contente de produire un rapport.

Pour chaque composant, l'audit vérifie six points :
1. **Création depuis l'éditeur** : le composant est choisi dans Add Component (recherche, puis clic), sur un nouveau GameObject.
2. **Inspector** : une carte apparaît et contient des champs utilisables.
3. **Modification** : changer un champ (nombre, case à cocher ou liste) modifie bien les données.
4. **Sauvegarde puis réouverture** : les données du composant sont identiques.
5. **Play puis Stop** : l'objet est restauré à l'identique.
6. **Export Web** : la définition du jeu exporté contient le composant.

La manipulation dans la Scene View (gizmos, colliders, sockets, pinceau…) est vérifiée outil par outil, dans le test navigateur de chaque outil.

```
node scripts/audit-component-access-browser.mjs            # rapport : .validation-tools/component-access/report.md
node scripts/audit-component-access-browser.mjs --strict   # CI : échoue si un composant ne passe pas tout
node scripts/audit-component-access-browser.mjs --modes=3d --only=navMeshAgent,fxEmitter
```

## Premier passage (3 décembre 2026)

| Défaut trouvé | Correction |
|---|---|
| **Nav Mesh Agent** : la liste « Milieu de déplacement » était déclarée au mauvais format. L'Inspector s'arrêtait sur une erreur, et **toutes les cartes suivantes disparaissaient**. | Format `[valeur, libellé]` corrigé. Test `tests/component-field-options.test.mjs` sur tous les composants. |
| **Émetteur FX** : aucune carte dans l'Inspector (réglable seulement dans le FX Studio). | Carte avec ses réglages et un bouton vers le FX Studio pour les courbes. |

Résultat après correction : 94/94 composants passent en 2D, 88/88 en 3D.
