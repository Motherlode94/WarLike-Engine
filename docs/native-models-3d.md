# Modèles natifs 3D en polygones et en couleurs

Les modèles intégrés de la bibliothèque 3D (véhicules, bâtiments, nature, accessoires) étaient dessinés par empilement de cubes, de sphères et de cylindres unitaires, d'une seule couleur. Ils sont maintenant de vrais maillages low-poly (`js/core/native-models-3d.js`), chacun avec ses propres matériaux :

- **Couleur de l'objet :** la carrosserie, les murs, le feuillage, l'écorce ou le bois prennent la couleur de l'objet, comme avant.
- **Couleurs propres :** les vitres, les pneus et les jantes, les phares et les feux arrière, les toits, les chenilles, les échelles, les gyrophares, les lampes… gardent leur propre couleur.

## Ce qui change

| Famille | Avant | Maintenant |
|---|---|---|
| Voitures (14) | Une boîte, une cabine, des roues en galets verticaux | Profil de carrosserie, cabine vitrée, pare-chocs, calandre, phares et feux, roues rondes avec jantes. Variantes : police (gyrophare), taxi, sportives basses, 4×4 carrés, buggy à arceaux, formule et kart à roues découvertes. |
| Camions (11) | Identiques aux voitures | Cabine et caisse, trois essieux. Variantes : bus, pompiers (échelle), ambulance, pick-up à benne ouverte, fourgon, chariot élévateur, tracteur. |
| Blindés et engins (7) | Une voiture avec une tourelle, phares compris | Chenilles avec galets, caisse inclinée, tourelle et canon. Variantes : artillerie, anti-aérien bitube, VTT et VCI, bulldozer à lame, pelleteuse à bras. |
| Deux-roues (4) | Une voiture | Moto à deux roues et cadre, quad, motoneige à skis. |
| Avions et hélicoptères | Sphères et boîtes | Fuselage, ailes en flèche, dérive, verrière. Hélicoptère à rotor qui tourne en Play, gunship à rotor quadripale. |
| Bâtiments | Boîte et dalle | Maison à toit à deux pans, cheminée, porte et fenêtres. Hangar voûté, tour de guet sur pylônes, garage à porte basculante, mur, clôture, lampadaire. |
| Nature | Sphères | Arbre (tronc, branches, feuillage facetté), sapin, rochers irréguliers, buisson, cactus à bras, tronc couché. |
| Accessoires | Cube ou cylindre | Caisse en bois cerclée, baril à cercles, cône de signalisation, banc, table, conteneur nervuré, séparateur en béton. |

Les primitives (Cube, Sphere, Cylinder, Cone, Capsule, Quad), ainsi que le sol et l'eau, restent des primitives : ce sont des outils de modélisation. Le personnage générique animé (humanoïde) n'a pas changé.

## Une pièce rigide

Chaque modèle est **un seul maillage**, dessiné à la position, à la taille et à la rotation de l'objet. Avant, chaque pièce tournait sur elle-même autour de son propre centre. Un véhicule tourné de 90° gardait donc ses roues et sa cabine aux places d'origine. Maintenant, le modèle entier tourne d'un bloc.

## Compatibilité (WL-COMPAT-001)

- **Rendu seulement :** aucune donnée de scène ne change, ni les entités, ni `meshShape`, ni la taille, ni la couleur, ni les colliders. Le test navigateur vérifie que la scène est identique avant et après le dessin.
- **Encombrement :** le modèle remplit la boîte de l'objet (avec au plus 3 % de débord pour un rétroviseur ou un pare-chocs). Les colliders, la sélection et le placement restent donc justes.
- **Modèles GLB :** les objets qui utilisent un modèle GLB fourni continuent de l'utiliser.
- **Export Web :** le module fait partie du lecteur, donc le jeu exporté montre les mêmes modèles.

## Coût

- **Taille :** de 40 à 1 024 triangles par modèle.
- **Construction :** chaque modèle est construit une fois par forme, variante et couleur, puis mis en cache (256 au plus).
- **Dessin :** une seule pièce à dessiner par objet, contre 10 à 25 pièces avant. Les objets identiques sont regroupés par l'instanciation.

## Tests

- `tests/native-models-3d.test.mjs` :
  - chaque modèle tient dans sa boîte, avec une géométrie valide et ses propres couleurs ;
  - les silhouettes sont distinctes : un char n'a pas de phares, une voiture a ses pneus au sol ;
  - la couleur de l'objet ne change que la carrosserie ;
  - le viewport dessine le modèle en un seul maillage.
- `scripts/test-native-models-browser.mjs` (workflow `native-models-browser.yml`) : tous les modèles natifs dessinés dans Chromium, avec des captures dans `.validation-tools/native-models/`.
