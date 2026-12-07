# WarLike Originals · Direction artistique par univers

Chaque univers a ses propres formes, matériaux et détails. On ne recolore pas les ressources d'un univers pour en faire un autre. Ce document fixe les règles que chaque collection doit respecter et la façon de le vérifier.

Style commun : *Stylized Semi-Realistic Game Art*. Proportions crédibles, volumes travaillés, matériaux nommés, détails fonctionnels. Pas d'assemblage de cubes, pas de silhouette générique, pas de copie d'une licence existante.

## Ce qui est partagé, ce qui ne l'est pas

| Partagé entre univers | Propre à chaque univers |
|---|---|
| Squelette humanoïde, sockets, clips, expressions du visage | Silhouettes : coiffures, vêtements, armures, équipements |
| Échelle (mètres), pivots, format GLB, catalogue | Formes des bâtiments, véhicules, créatures et décors |
| Outils : couleurs par matériau, palettes | Palette, matériaux, usure, sources de lumière |

Un modèle peut servir deux univers seulement s'il y est crédible sans retouche (un rocher, une caisse en bois). Sinon il est refait dans le langage de l'univers.

## Les trois tests d'une collection

1. **Silhouette** : en noir sur fond blanc, on reconnaît l'univers sans la couleur.
2. **Voisinage** : posé à côté d'un modèle d'un autre univers, il ne peut pas être confondu avec lui.
3. **Couleur retirée** : en gris uniforme, il reste différent de son équivalent des autres univers.

Les planches de validation de chaque PR montrent ces trois vues.

## Univers

### THE UNSEEN · horreur psychologique et paranormale
- **Formes** : verticales étroites, angles qui penchent de quelques degrés, portes et couloirs trop hauts. Mobilier ordinaire, légèrement déformé. Entités aux membres allongés, visage absent ou caché.
- **Palette** : `#1c1f24` nuit, `#3a3f3a` bois moisi, `#6b6558` plâtre sale, `#8a1f1f` accent rare, `#c9d2c4` lueur froide.
- **Matériaux** : bois gonflé, papier peint décollé, tissu taché, métal piqué. Rugosité haute partout ; une seule surface brillante par pièce (miroir, flaque).
- **Détails** : traces, objets déplacés, sources de lumière faibles et isolées (lampe à pétrole, écran, bougie). Émissif réservé au paranormal.
- **Interdits** : gore en gros plan, couleurs saturées, néons.
- **Budget** : jeu en vue rapprochée ; décors 1 500 à 6 000 triangles, entité principale jusqu'à 12 000.
- **Première collection** : maison abandonnée modulaire (murs, sols, portes, escalier), mobilier, trois entités.

### IRON DEFIANCE · militaire moderne, lisibilité RTS
- **Formes** : volumes francs, lisibles de haut. Tourelles, roues et chenilles séparées. Une silhouette par rôle.
- **Palette** : celle de chaque armée (`Camo1`..`Camo4`) plus sa couleur d'insigne. Les factions se règlent par les couleurs par matériau, pas par des modèles dupliqués.
- **Matériaux** : peinture mate, acier nu sur les pièces d'usure, toile. Pas de métal brillant sur les tissus.
- **Détails** : repères de faction larges (bande, écusson), antennes, caisses, filets.
- **Interdits** : emblèmes, drapeaux et matériels réels reconnaissables.
- **Budget** : unité 1 500 à 3 000 triangles en LOD de jeu, 5 matériaux au plus ; véhicule 3 000 à 6 000.
- **État** : infanterie livrée (#627), couleurs par matériau (#628). Restent le LOD à matériaux fusionnés et les véhicules.

### BROKEN FRONT · FPS/TPS militaire tactique
- **Ambiance** : réalisme militaire contemporain, narration immersive (dans l'esprit d'Arma, Ghost Recon, Battlefield, Spec Ops: The Line, sans rien leur reprendre).
- **Formes** : proportions humaines naturelles, sans stylisation des têtes ni des mains. Mêmes armées qu'Iron Defiance, refaites pour la vue rapprochée : doigts séparés, sangles, boucles, coutures, armes détaillées côté joueur.
- **Palette** : celle des armées, désaturée ; poussière, boue et suie par-dessus.
- **Matériaux** : PBR complet (couleur, normale, rugosité, métal, occlusion). Équipements usés : bords éclaircis, tissu râpé, peinture écaillée.
- **Détails** : équipements modulaires (casques, gilets, poches, sacs interchangeables), intérieurs de véhicules, bâtiments explorables, zones sinistrées.
- **Interdits** : matériels, emblèmes et unités réels reconnaissables ; propreté de catalogue.
- **Budget** : personnage 8 000 à 15 000 triangles ; arme en vue subjective 4 000 à 8 000 ; véhicule jouable 15 000 à 30 000 ; textures 1 024 px, 2 048 px pour le joueur.
- **Ressources attendues** : soldats, forces spéciales, civils, personnels médicaux ; véhicules terrestres, aériens et navals ; équipements modulaires ; bâtiments civils et militaires ; environnements urbains, ruraux, industriels et sinistrés.
- **Différence avec Iron Defiance** : Iron Defiance est fait pour une caméra stratégique (silhouettes franches, peu de matériaux) ; Broken Front pour la vue rapprochée. Les deux partagent les armées et le squelette, pas les maillages.
- **État** : non commencé. Demande des textures PBR et un LOD haut, que la chaîne actuelle ne produit pas encore.

### LAST BASTION · fantasy médiévale, fortifications et défense
- **Formes** : masses épaisses, bases élargies, créneaux, contreforts, bois chevillé. Tout paraît construit pour tenir un siège.
- **Palette** : `#7d7468` pierre, `#5a4632` chêne, `#8f2f24` bannière, `#b08d3c` laiton, `#3f5a36` mousse.
- **Matériaux** : pierre taillée irrégulière, bois brut, fer forgé sombre, toile épaisse.
- **Détails** : réparations visibles (planches, étais), herses, braseros, machines de siège.
- **Interdits** : pierre lisse et propre, architecture fine de palais.
- **Budget** : module de rempart 800 à 2 500 triangles ; créature de siège jusqu'à 10 000.
- **Première collection** : rempart modulaire (mur, tour, porte, escalier, chemin de ronde), défenseurs, créatures assaillantes.

### AFTER THE FALL · survie post-apocalyptique
- **Formes** : bâtiments modernes cassés, toits effondrés, ouvertures barricadées. Objets détournés (portière en bouclier, caddie en chariot).
- **Palette** : `#6f6a5e` béton sali, `#8a4f2b` rouille, `#4f5b3a` végétation qui reprend, `#c2b280` poussière, `#2d6f73` bâche.
- **Matériaux** : rouille, peinture écaillée, bâche, ruban adhésif, tôle. Chaque surface a deux états : d'origine et abîmée.
- **Détails** : végétation dans les fissures, traces de récupération, marquages peints à la main. Infectés : posture cassée, vêtements civils en lambeaux.
- **Interdits** : objets neufs, équipement militaire propre.
- **Budget** : comme The Unseen ; infecté 4 000 à 7 000 triangles.
- **Première collection** : variantes endommagées des bâtiments de ville, barricades, survivants, infectés.

### REDLINE · automobile sportive
- **Formes** : carrosseries à surfaces tendues, lignes continues, passages de roue marqués. Chaque voiture a une silhouette de profil différente (coupé, berline sportive, prototype, tout-terrain de rallye).
- **Palette** : libre par voiture ; matériaux `Paint`, `PaintSecondary`, `Trim`, `Glass`, `Rim`, `Caliper`, `Light` pour la personnalisation.
- **Matériaux** : peinture brillante (rugosité basse), verre, caoutchouc mat, aluminium brossé, carbone.
- **Détails** : roues et volant séparés, portes, capot et coffre ouvrables, kits (aileron, jupes, jantes) interchangeables.
- **Interdits** : marques, logos et modèles réels reconnaissables.
- **Budget** : voiture jouable 12 000 à 25 000 triangles, trafic 2 000 à 4 000.
- **Première collection** : quatre châssis, jantes et kits, garage et éléments de circuit modulaires.

### EXODUS · science-fiction, exploration et colonies
- **Formes** : modules pressurisés à arêtes arrondies, sas, panneaux répétés, structures porteuses apparentes. Tout est transportable et assemblable.
- **Palette** : `#d9dde0` coque, `#3b4652` structure, `#e2702a` signalisation, `#4fc3d9` émissif, `#7a8b4a` serre.
- **Matériaux** : composite clair, métal anodisé, verre teinté, joints souples. Usure par la poussière du sol, pas par la rouille.
- **Détails** : numéros de module, câbles, radiateurs, éclairage intégré.
- **Interdits** : métal brillant partout, néons décoratifs sans fonction.
- **Budget** : module 1 500 à 5 000 triangles ; rover 6 000 à 12 000.
- **Première collection** : modules d'habitat connectables, sas, rover, colons en combinaison.

### SLIME ADVENTURE · fantasy isekai stylisée
- **Formes** : rondes, proportions exagérées (grosses têtes, petits corps pour les créatures), courbes partout, aucun angle vif.
- **Palette** : saturée et claire : `#6fd08c`, `#58b7e8`, `#f2c14e`, `#e8705f`, `#b085e0`.
- **Matériaux** : surfaces douces, slimes translucides avec noyau visible, cristaux émissifs.
- **Détails** : expressions lisibles de loin, évolutions élémentaires qui changent la forme (pas seulement la couleur).
- **Interdits** : usure réaliste, gris, proportions réalistes.
- **Budget** : créature 1 500 à 4 000 triangles ; boss jusqu'à 12 000.
- **Familles** : slimes élémentaires (feu, eau, glace, terre, foudre, poison, lumière, ténèbres), slimes rares, évolués et légendaires, gobelins, squelettes, golems, loups et animaux fantastiques, créatures végétales, esprits et fantômes, dragons, mini-boss et boss.
- **Règle** : une espèce se reconnaît à sa silhouette ; une nouvelle couleur n'est pas une nouvelle espèce.
- **Première collection** : les slimes (`docs/warlike-creatures.md`).

### WARLIKE CIVILIZATION · gestion, construction et simulation
- **Ambiance** : une communauté qui grandit jusqu'à une civilisation développée (dans l'esprit d'Anno, Cities: Skylines, Manor Lords, Workers & Resources, sans rien leur reprendre).
- **Formes** : semi-réalisme détaillé, toits et volumes lisibles depuis une caméra de gestion. Architecture cohérente par civilisation et par période.
- **Palette** : naturelle : `#b9a27c` torchis, `#8c5a3c` tuile, `#6b7a4a` champs, `#8f9499` pierre, `#4d6f8f` ardoise et eau.
- **Matériaux** : bois, chaume, tuile, pierre, brique, puis acier et verre aux périodes tardives.
- **Détails** : chaque bâtiment existe à plusieurs niveaux de développement (cabane, maison, immeuble), avec la même emprise au sol pour pouvoir évoluer sur place. Routes, ponts et infrastructures modulaires.
- **Interdits** : bâtiments identiques recolorés d'un niveau à l'autre.
- **Budget** : bâtiment 500 à 2 500 triangles en vue de gestion ; habitant 1 000 à 2 000 ; véhicule 800 à 2 000.
- **Ressources attendues** : population civile variée ; habitations, commerces, bâtiments administratifs ; agriculture, élevage, industrie ; routes, ponts, infrastructures ; moyens de transport ; ressources naturelles et manufacturées ; variantes par niveau de développement.
- **État** : non commencé.

### LES HUIT FRAGMENTS DE L'ÊTRE UNIQUE · dark fantasy divine
- **Règle absolue** : les romans font foi. CORVUS, les huit entités, la Mère, les antagonistes et les lieux ne sont ni redéfinis ni complétés par invention.
- **Méthode** : pour chaque personnage, une fiche tirée du texte (apparence, vêtements, attributs, pouvoirs visibles, passages cités), validée par l'auteur avant toute modélisation ; puis une planche de proportions ; puis le modèle.
- **Canon à respecter** : identités, pouvoirs, transformations et relations entre les entités.
- **État** : collection **suspendue** (décision du 7 décembre 2026). Le principe d'une fiche par personnage validée avant modélisation est acquis. Aucune apparence définitive n'est inventée sans validation.

## Références visuelles

Les images de référence servent à l'ambiance (lumière, densité, palette). Aucune forme, aucun personnage ni aucun véhicule d'une licence existante n'est repris.
