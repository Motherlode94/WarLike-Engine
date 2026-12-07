# WarLike Library → Engine — transfert 3D réel (beta)

WarLike Library et WarLike Engine sont deux applications sur des domaines distincts. Leur `localStorage` et leur `IndexedDB` ne se synchronisent pas automatiquement.

## Parcours

1. Dans [WarLike Library Prefab Studio](https://warlike-library.pages.dev/prefab-studio.html), sélectionner un modèle **GLB** du catalogue (non un glTF JSON).
2. Créer un prefab de base ou une variante, et régler Transform, Collider et les composants souhaités.
3. Cliquer **Exporter pour Engine**. Cela produit `<id>.wlpkg.json` comprenant la configuration résolue, les **octets du GLB**, sa taille et son **SHA-256**. Taille GLB maximale : 25 Mo.
4. Ouvrir [WarLike Engine — Importer depuis Library](https://warlike-engine.pages.dev/asset-store/library-import.html).
5. Sélectionner le pack et cliquer **Vérifier et installer**. Engine refuse les paquets manipulés, les formats non GLB et les fichiers sans maillage.
6. Le modèle est enregistré en IndexedDB sur le domaine Engine avec un ID déterministe issu de son empreinte SHA-256. Un prefab natif est créé dans `warlike.prefabs.library.v1`. Ouvrir ou recharger Engine pour retrouver le modèle enregistré et le prefab.

Les personnalisations d'un prefab déjà importé ne sont pas écrasées. Une variante héritée est exportée avec les composants de son parent résolus ; Engine conserve les informations de provenance mais ne synchronise pas les modifications futures du parent Library.

## Clips d’animation importés

Lorsqu'un fichier GLB possède des clips, Engine conserve leurs noms dans les métadonnées du modèle et dans la configuration du prefab. Les noms courants (`idle`, `walk`, `run`, `attack`, `jump`, `death`, `hurt`) sont rapprochés des animations réellement présentes pour faciliter leur lecture en Play ; aucun clip absent n'est généré. Le prefab active l'aperçu et la sélection automatique des clips 3D. L’import n’installe pas un Animator Controller complet ou un contrôleur clavier/manette : ceux-ci doivent encore être configurés dans la scène.

Cette intégration nécessite toujours une validation visuelle réelle (déformations, transitions, articulations), puis une vérification de l’export Web et de son lancement dans un navigateur indépendant. Le transfert de fichiers et les tests unitaires ne prouvent pas à eux seuls la jouabilité.

## Limites vérifiées

- Le transfert manuel par fichier est opérationnel au niveau **code et tests**. Les tests visuels réels dans un navigateur et l'utilisation des modèles dans Play/Export doivent encore être confirmés.
- L'installation ne garantit pas de composants Animator, Collider de mesh, Rigidbody ou scripts complètement compatibles ; seule une collision simple est configurée automatiquement.
- Les fichiers GLB importés sont restaurés dans l'éditeur à partir d'IndexedDB. Les binaires utilisés sont inclus dans le ZIP Web, sous `assets/imported/`, avec leurs identifiants `library-…` conservés. Voir [Imports et export](imported-assets-and-export.md). Le test `npm run test:export` vérifie également ce parcours dans Chromium.
- Les sprites 2D, textures externes, dossiers de dépendances et formats glTF multi-fichiers ne sont pas encore acceptés par cet importateur v1.
- Ce transfert **n'utilise pas de cloud ou compte utilisateur** : il fonctionne uniquement sur le navigateur d'import, via un fichier téléchargé explicitement.

## STORE.P05c — Planche de sprites animés

Le paquet v1 peut contenir `spriteAtlas` : grille régulière, clips et séquences, cadence, pivot et pixels/mètre. Le PNG principal est la planche autonome, maximum 1 Mio (statique : 256 Kio), dimensions maximum 4096 et 1024 cellules. Engine installe les clips natifs `spriteAnimation2d`, conserve le pivot et l'échelle comme métadonnées et utilise les dimensions d'une cellule pour le prefab. Le pivot n'est pas encore appliqué au Transform. La réimportation d'une disposition différente déclenche un conflit de version même à PNG identique. Le récepteur annonce `sprite-atlas-v1`. Pas d'exécution de scripts transmis. L'export navigateur réel doit encore être certifié ; les limites de stockage restent celles du système existant.
