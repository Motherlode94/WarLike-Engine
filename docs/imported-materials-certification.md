# CERT.03 — Matériaux GLB importés

Complément à la [certification des couleurs par instance, PR #635](https://github.com/Motherlode94/WarLike-Engine/pull/635). Ce lot ajoute uniquement des instruments de validation et leur CI ; aucun comportement moteur ni format de projet n'est modifié.

## Scénario reproductible

`tests/imported-material-certification-fixture.mjs` dérive neuf GLB de la sphère instrumentée existante. Les images PNG sont connues et générées localement. Chaque modèle est importé par le véritable champ « Importer modèle 3D GLB » de l'éditeur, sans téléchargement tiers.

| Variante | Différence avec le matériau complet | Contrôle du rendu |
|---|---|---|
| Complete | Base color, normal, metallic/roughness, occlusion, emissive | La sphère apparaît devant le fond |
| No normal | Normal map absente | Écart RGB mesurable |
| No metal/rough | Texture metallic/roughness absente | Écart RGB mesurable |
| No occlusion | Texture occlusion absente | Écart RGB mesurable |
| No emissive | Facteur emissive nul | Écart RGB mesurable |
| No base texture | Texture de couleur absente | Écart RGB mesurable |
| Unlit | Extension `KHR_materials_unlit` | Écart RGB mesurable |
| Alpha mask | Alpha 0,25 ; cutoff 0,75 | Le fond de la Camera reste visible |
| Alpha blend | Alpha 0,35 | Mélange visible avec le fond |

Le scénario `scripts/test-imported-materials-browser.mjs` crée une scène neutre de neuf objets avec une Camera orthographique et une lumière directionnelle fixes. Pour mesurer chaque variante, il l'isole temporairement au **même emplacement** dans le monde, puis restaure tous les objets dans un bloc `finally`. Ainsi, un changement d'angle de vue ou de reflet lié à l'emplacement ne peut pas suffire à prouver l'effet d'une texture.

Le test lit cinq petites zones de pixels via la capture du véritable renderer. Chaque variante de contrôle doit différer du matériau complet d'au moins 3/255 sur un canal mesuré. Le MASK doit laisser apparaître le fond RGB `(16, 32, 48)`. Les diagnostics GPU doivent confirmer le chargement des modèles sans avertissement.

Les mêmes contrôles sont rejoués après sauvegarde, actualisation et restauration IndexedDB, puis dans le lecteur de l'archive ZIP téléchargée depuis le bouton d'export de l'éditeur. Les requêtes externes du lecteur sont bloquées. Un écart maximal de 6/255 par canal est autorisé entre Play, réouverture et export, car leurs surfaces de rendu et leur échantillonnage diffèrent.

Une comparaison SHA-256 indépendante du rendu vérifie les **octets des cinq images**, les **UV de chaque texture**, leurs modes de répétition et tous les facteurs importés : couleur, métal, rugosité, émission, Unlit, échelle des normales, force d'occlusion, mode alpha et cutoff. La normal map utilise un second jeu d'UV et `KHR_texture_transform` avec translation, rotation et échelle. Play/Stop et la réouverture doivent aussi conserver exactement les entités de la scène.

## Reproduction et preuves

Exécution locale du 7 décembre 2026, base `d51858c47587f0c384f14bec22e20836d81729b5` avec ce lot :

| Contrôle | Résultat |
|---|---|
| Régressions matériaux, packaging, export et règles CI | 30 tests réussis, aucun échec |
| Import, Play/Stop, réouverture et lecteur exporté dans Chromium | PASS |
| Modèles importés et inclus dans l'archive | 9 GLB |
| Conservation des facteurs, images et UV | Identique après Stop, réouverture et export |
| Dérive RGB maximale après réouverture | 0/255 |
| Dérive RGB maximale dans l'export | 3/255 ; seuil de contrôle 6/255 |
| Erreurs JavaScript/console et avertissements de textures collectés | Aucun |
| ZIP téléchargé depuis l'éditeur | 14 010 739 octets, 910 fichiers |

Ces mesures locales ne sont pas un résultat de CI ni une certification de tous les projets utilisateur.

```sh
npm install --no-package-lock
npx playwright install chromium
npm run build:runtime
node --test tests/gltf-material-maps.test.mjs tests/glb-package-hardening.test.mjs tests/glb-shared-textures.test.mjs tests/model-material-colors.test.mjs tests/render-3d-materials.test.mjs tests/imported-assets-export.test.mjs tests/ci-generated-files.test.mjs
node scripts/test-imported-materials-browser.mjs
```

`WARLIKE_CHROMIUM=/chemin/vers/chromium` permet de choisir un Chromium déjà installé. Le workflow `imported-materials-browser.yml` exécute ces vérifications et publie le rapport JSON et les captures, y compris en cas d'échec. Les fichiers de preuve se trouvent dans `.validation-tools/imported-materials/`.

## Limites

- Les sondes vérifient des entrées contrôlées ; elles ne certifient pas tous les GLB utilisateur.
- Le rendu est contrôlé au niveau Classique, sans ombres, brouillard ni post-traitement. Élevé, Ultra, IBL et réflexions gardent leurs propres validations.
- Les PNG de sonde sont des texels constants. L'égalité des UV transformés est contrôlée dans les données ; une mire à motifs reste nécessaire pour certifier visuellement l'orientation et le filtrage des textures.
- Le scénario contrôle l'alpha d'un objet devant un fond opaque. Il ne certifie pas tous les tris de plusieurs surfaces transparentes imbriquées, la réfraction ou les faces doubles.
- Aucune compatibilité avec des extensions glTF non prises en charge n'est déclarée. Les tests existants vérifient les diagnostics et le rejet des extensions requises incompatibles.
- Les couleurs par instance et les interactions Inspector restent dans le périmètre de la PR #635.
