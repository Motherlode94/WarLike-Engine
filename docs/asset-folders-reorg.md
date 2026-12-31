# Réorganisation des dossiers d'assets WarLike

Présentation uniquement : aucun `assetId`, aucun pack historique, aucun
fichier GLB/sprite et aucune scène ne changent. Les références sauvegardées
(dossiers utilisateur, prefabs, scènes) continuent de se résoudre.

## Audit (registre réel)

- 3D : 1 835 enregistrements, 1 023 visibles (états endommagé/détruit
  regroupés), 42 collections. Aucun ID en double ; un seul fichier partagé,
  le GLB Modern Infantry des 5 variantes Tactical (voulu, prefabs composites).
- 2D : 1 239 sprites mais **74 dossiers**, parce que chaque collection
  existait en trois dossiers frères (profil / dessus / isométrique) pour les
  mêmes assets rendus sous trois vues.
- L'arbre complet répétait en plus les mêmes assets sous « Bibliothèque
  intégrée → Modèles 3D → Tous les modèles + catégories », et le pack
  Realistic Assets apparaissait deux fois dans la liste des packs.

## Réorganisation appliquée

1. **Un dossier par collection** : les vues profil/dessus/isométrique sont
   des sous-dossiers de leur collection (74 → 26 dossiers 2D ; 42 en 3D).
   Le dossier parent montre l'union des vues ; chaque pack historique reste
   atteignable comme sous-dossier, donc les références sauvegardées vers un
   pack de vue continuent de fonctionner.
2. **Vue complète par défaut**, comme auparavant ; la vue compacte reste
   disponible et le choix sauvegardé est respecté. Les dossiers système du
   projet restent visibles même vides dans les deux vues afin de permettre
   la création de scripts, documents et sous-dossiers.
3. **Doublons retirés** : section « Modèles 3D » de la bibliothèque (le
   filtre catégorie et les raccourcis compacts gardent ce point d'entrée)
   et regroupement en double des packs WarLike dans la liste des packs.
4. Familles rangées : Realistic Assets dans « Kits et collections
   générales », équipement des créatures dans « Créatures et animaux ».

## Compatibilité

- IDs d'assets et de packs historiques inchangés ; seul un pack virtuel
  d'union par collection multi-vues est ajouté à la présentation.
- Préférence d'affichage existante respectée (`warlike.project-browser.v1`).
- Vérifié par `tests/asset-folder-reorg.test.mjs` : chaque asset visible
  atteignable exactement une fois par les dossiers, chaque pack historique
  préservé, chaque sous-dossier inclus dans son parent.
- Recette navigateur à faire par Hardi : ouvrir Assets en 2D et 3D, vue
  complète par défaut, bascule « Vue compacte » et retour « Tous les dossiers », ouvrir une collection 2D
  (ex. Automobile civile) puis ses vues Profil/Dessus/Isométrique, placer
  un asset de chaque vue.
