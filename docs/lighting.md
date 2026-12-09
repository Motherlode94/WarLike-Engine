# Lumière · 2D et 3D

## 3D · composant Light (Unity)

- **Type** : Directional, Point, Spot.
- **Réglages** : Color, Intensity, Range. Pour un Spot : Spot Angle et **Inner Spot Angle** (pleine lumière dans l’angle intérieur, fondu jusqu’à l’angle extérieur).
- **Shadow Type** : No Shadows, Hard Shadows ou Soft Shadows, avec **Strength** (0–1). L’option « Ombres 3D » de la qualité graphique doit être active.
  - Une Directional Light garde son ombre de soleil habituelle.
  - Un Spot utilise une case d’ombre.
  - Une Point Light en utilise six, une par face de cube.
  - Il y a 8 cases par image ; les lumières les plus proches de la caméra sont servies d’abord.
- **Compatibilité** : une Point ou Spot Light d’un projet antérieur n’a pas de réglage d’ombre, donc elle reste sans ombre, comme avant.
- **Script** : `light.type`, `light.shadows`, `light.shadowStrength`, `light.innerSpotAngle`.

## 2D · Light 2D (URP)

- **Créer** :
  - GameObject › Light › **Global Light 2D** ou **Spot Light 2D** ;
  - ou Add Component › Rendering › **Light 2D** ;
  - ou les boutons de la fenêtre Lighting.
- **Global** : couleur × intensité appliquée à toute la scène. Une intensité de 1 laisse les sprites inchangés.
- **Spot** : part du pivot de l’objet.
  - Réglages : Radius Inner et Outer (en mètres, 64 px = 1 m), Inner et Outer Spot Angle (360 = tout autour), Falloff Strength.
  - Le cône suit la rotation de l’objet (vers le haut à 0°).
- **Rendu** : les sprites, tuiles et formes sont multipliés par la carte de lumière.
  - Le fond de caméra, la grille et les gizmos de l’éditeur ne sont pas éclairés.
  - Comme dans URP, sans Global Light 2D ce qui n’est pas éclairé par un Spot reste noir. Créer une Spot Light 2D dans une scène sans Global en ajoute donc une, faible (0.35).
- **Limite** : une lumière ne rend pas un sprite plus clair que sa couleur d’origine (pas de HDR en 2D). Pour voir les Spots, baisse la Global Light 2D.
- **Scènes sans Light 2D** : elles s’affichent exactement comme avant.

### Éclairage sélectif (LIGHT.2D.01)

Chaque rendu 2D appartient à une **couche d’éclairage**, et chaque Light 2D choisit les couches qu’elle éclaire (équivalent des *Target Sorting Layers* d’URP, avec des noms fixes).

- **Couches** : Arrière-plan (fond de caméra et parallaxe), Tilemaps, Sprites, Décors, Effets (particules), HUD.
- **Light 2D › Target Layers** : par défaut Tilemaps, Sprites et Décors. L’arrière-plan, les effets et le **HUD sont exclus par défaut**. Les anciennes lumières sans réglage gardent ce comportement.
- **Objet › Éclairage 2D › Light Layer** (visible quand la scène a une Light 2D) :
  - *Auto* : Tilemap → Tilemaps, World Space Canvas, UI et caméra → HUD, émetteur de particules → Effets, le reste → Sprites. Les décors isométriques des Tilemaps vont dans Décors ;
  - une couche choisie à la main ;
  - *Non éclairé* : jamais éclairé.
- **Couche qu’aucune lumière ne vise** : dessinée en pleine couleur, sans assombrissement (le HUD reste lisible).
- **Ordre d’affichage** : conservé. Les rendus consécutifs éclairés par le même groupe de lumières partagent une seule passe. Quand des couches ciblées différemment s’alternent (tri en Y), il y a une passe de plus à chaque changement.
- **HUD écran** (interface du jeu, barres de caméra) : jamais éclairé.

## Fenêtre Lighting (Window › Rendering › Lighting)

Les réglages sont enregistrés dans le projet (`gameProject.lighting`) et dans le jeu exporté. Un projet antérieur n’en a pas : il garde son rendu historique tant qu’aucune valeur n’est modifiée. **Rétablir le rendu historique** retire les réglages du projet.

- **Environment** :
  - Sun Source ;
  - Ambient Source : Skybox (historique), Gradient (Sky, Equator, Ground) ou Color ;
  - Intensity Multiplier.
- **Fog** : Linear (Start, End), Exponential ou Exponential Squared (Density), et Color. Le brouillard des Volumes et de la Météo s’ajoute par-dessus.
- **Shadows** : Shadow Distance du soleil.
- **En projet 2D** : nombre de Light 2D, création d’une Global ou d’une Spot Light 2D.

## Vérification

- `tests/lighting-2d-3d.test.mjs`
- `scripts/test-lighting-browser.mjs` (Chromium réel) :
  - 2D : fenêtre Lighting, Inspector, Scene, Play, Stop et jeu exporté ;
  - 3D : ombre Hard d’une Point Light, Ambient Color, retour au rendu historique.
