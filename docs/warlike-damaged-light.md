# Variante `damaged-light` — dégâts intermédiaires

Demande de Claude 2D. Statut : **brouillon, non vérifié en navigateur**.

Chaque master construit avec le kit véhicules a trois états : le master, `damaged-light/<id>.glb` (touché, encore en
service) et `damaged/<id>.glb` (épave brûlée, sans clip).

## Garanties (vérifiées par `tests/warlike-damaged-light.test.mjs` sur les 101 modèles)

Décompte exact : 5 aéronefs, 8 drones, 5 navires, 4 artilleries, 30 structures, 26 véhicules terrestres, 15 rail,
8 aéroport = **101**. Le chiffre de 104 annoncé à la livraison était faux : je l'avais estimé au lieu de le compter.
Le test impose désormais 101 exactement.

- même hiérarchie de nœuds, mêmes pivots, mêmes sockets, mêmes clips et mêmes durées que le master ;
- impacts visibles : matériaux `Burnt`, `Rust`, `Hole` sur la peinture et le métal nu, vitres et feux percés par endroits ;
- pièces arrachées : un sous-ensemble de celles que perd l'épave (même tirage, probabilité à 40 %) ; un nœud dont la
  pièce est arrachée reste dans le fichier, sans maillage ;
- ni fumée ni feu ; jamais plus de triangles que le master ;
- les fichiers master et épave existants ne changent pas d'un octet.

## Références

`metadata.json` : `damagedLight {url, sha256, bytes, triangles}` sur chaque modèle, et `states {master, damagedLight, damaged}`
qui regroupe les trois états sous la référence du master.

Catalogue JS : mêmes champs `damagedLight` et `states` sur l'entrée du master. **Aucune entrée de catalogue n'est créée
pour `damaged-light`.** Les entrées `…-damaged` des épaves existaient déjà ; elles sont conservées telles quelles pour ne
casser aucun identifiant référencé par d'anciens projets. Les masquer dans les interfaces relève de ChatGPT.

Matériaux : la variante porte les mêmes matériaux recolorables (`Paint1`, `Paint2`, `Paint3`, `Insignia`) que le master ;
une palette faite pour le master s'applique telle quelle.

## Collections couvertes sur cette branche

military-aircraft, military-drones, military-ships (prioritaires), military-artillery, military-structures,
military-vehicles, rail, airport. Non couvertes : VEH.01, VEH.02, VEH.03, WPN.01, Kit 2 — elles l'auront quand leur
branche recevra ce constructeur ; rien à redessiner, une régénération suffit.

Limite : les impacts suivent le découpage du maillage (une pièce ou une cellule entière change de matériau) ; ce ne sont
pas des trous modélisés.

## Dépendances exactes de la branche `art-3d-damaged-light`

- Base : `airport` (`588d74b`) + `main` fusionné. Ne contient aucun lot VEH, ni WPN.01, ni Kit 2, ni la lignée soldats.
- Fichiers modifiés : `scripts/assets/warlike-vehicles/kit.mjs` (option `light`), `build-warlike-vehicles.mjs`,
  `build-warlike-structures.mjs`, les `metadata.json` et catalogues `js/assets/warlike-*.js` des huit collections.
- `kit.mjs` et les deux constructeurs sont aussi modifiés par les branches de lots (lignes différentes) : fusion à
  régénérer, pas à résoudre à la main.
- Aucun registre commun modifié, aucune interface du moteur modifiée.
