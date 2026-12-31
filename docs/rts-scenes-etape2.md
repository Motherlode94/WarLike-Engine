# Étape 2 — attache aux scènes CENDRE_01 / CENDRE_02

Attache en scène des tranches fusionnées : presets escouades et
secours (#984, sur #973/#978), garnison et production véhicules
(#983, sur #974/#975/#977), lien audio gameplay (#985). Deux
factions, mêmes règles, tout statique visible/sélectionnable/
modifiable avant Play, aucun prototype DA : seuls des modèles
catalogue déjà en scène ou des clones catalogue désactivés
(templates/modèles de production) sont utilisés.

## Déduplication des sources (voie 413)

Chaque script n'existe plus qu'en **une copie** dans
`game.scripts` de la scène ; les attaches (`warScripts`) le
référencent par `scriptId` avec leurs valeurs Inspector et
`source: ""`. C'est le mécanisme du moteur : `warScriptSource()`
préfère le registre par `scriptId` à la copie embarquée.
Résultat chiffré, malgré l'attache complète :

| Scène | Avant | Après | Entités |
|---|---|---|---|
| CENDRE_01 | 4 897 360 o | 2 898 725 o | 379 → 478 |
| CENDRE_02 | 4 761 171 o | 3 304 099 o | 278 → 413 |

Sans déduplication, l'attache complète pesait 7 910 632 o
(CENDRE_01) et 7 871 298 o (CENDRE_02), au-delà du refus HTTP 413
déjà rencontré à 5,09 Mo. Aucune source n'est tronquée : la copie
unique du registre est synchronisée avec
`examples/gameplay/3d/rts/` (vérifié par
`tests/rts-scenes-etape2.test.mjs`), sauf trois exceptions :

- `RTSUnitHealth.wls` : la version gameplay de scène (celle dont
  le combat dépend, `totalDamageReceived`/`dead`) est conservée,
  avec un alias `defeated` synchronisé dans `Die()` pour les
  lecteurs cerveau/HUD qui lisent le champ du stub repo.
- `RTSUnitOrders.wls` : la version complète de scène (2.0,
  identité/posture/`ForceMoveTo`/état d'ordre, dont dépendent
  ordres et véhicules) est conservée. Le fichier repo reste le
  stub minimal PM.09 (sélection + `MoveTo`/`StopOrder`, sans
  identité) : synchroniser l'un sur l'autre casserait soit les
  scènes, soit PM.09. Le test épingle la version de scène et
  exige que les divergences registre/repo soient exactement les
  exceptions documentées.
- `RTSSquadManager .wls` (avec espace) : ancien manager de scène
  (duplication/statistiques), conservé tel quel. Le cerveau
  d'escouade repo `RTSSquadManager.wls` est attaché aux ancres
  d'escouade active ; les deux classes portent le même nom, la
  fusion des deux managers reste un lot séparé.

Le registre `RTSUnitIdentity.wls` était périmé (1 728 caractères
contre 3 049 embarqués = repo) alors que le runtime préfère le
registre : synchronisé. Les identités joueur CENDRE_01 sans
`factionId`/`playerControlled` sont complétées (faction 0).

## Ce qui est attaché

### Infanterie (active + modèles, deux factions)

`RTSUnitSpecialty`, `RTSSoldierAI`, `RTSUnitMorale`,
`RTSUnitStamina`, `RTSUnitRescue`, `RTSUnitCarry`, `RTSMedic`,
`RTSUnitAudio`, `RTSUnitAudioLink` + Audio Source de scène
(Spatial Blend 1, modèle `world3d`, Range 60, clip `none` pour
aucune boucle ambiante : seuls les `PlayOneShot` du lien
sonnent). CENDRE_01 reçoit aussi `RTSUnitAmmo`/`RTSUnitAmmoLink`
(déjà présents en CENDRE_02). Spécialité, expérience, vitesse et
arme audio déduites du rôle ; portage refusé aux rôles lourds
(MG/antichar/AA/sniper) comme le preset. Un soldat par escouade
active (l'éclaireur) est médecin-capable (`canHeal`/`canRevive`)
sans changer de rôle ; les escouades produites embarquent leur
médecin slot 6.

### Presets escouades

CENDRE_01 : les **9 types** du preset sont productibles depuis la
caserne des deux factions (10 lignes joueur avec l'Éclaireur
existant, 9 lignes ennemi sur budget propre, `autoProduce` faux
hors ligne historique). Ancres AA MANPADS, JTAC et Commando
ajoutées côté joueur, jeu complet côté ennemi ; slot 6 = médecin
sur chaque modèle d'escouade. Modèles membres distincts créés
pour médecin, antiaérien, JTAC, radio, commando (et chef/sniper/
éclaireur ennemi), chacun avec `RTSSquadPreset` (type + slot) ;
runtime vérifié : preset médecin `configured=true`, sans
`missingComponents`.

Limite honnête : les modèles membres partagés historiques
(fusilier, MG, antichar…) servent plusieurs slots/types, ils ne
portent donc pas de preset individuel — un preset par slot
exigerait 108 modèles distincts (9 types × 6 slots × 2 factions)
et regonflerait les scènes. Leur lot secours/portage/médecin/
audio est attaché, et la composition vient de l'ancre
`RTSSquad` (`memberModel`/`memberRole`). Les modèles distincts
gardent le modèle soldat RDC/Hostile de la scène : la variante
catalogue du preset (`catalogModelId`, ex. MANPADS/JTAC) reste à
placer visuellement par Hardi dans l'éditeur, aucun modèle n'est
simulé. Pas de bouton HUD pour AA/JTAC/Commando ni pour les
lignes ennemies : production par signal
`hud:produce:squad:aa|jtac|commando` ou script.

CENDRE_02 : ancres preset AA/JTAC/Commando des deux factions et
modèles preset distincts posés sous Gameplay (désactivés), mais
pas de caserne de production dans cette mission : la production
d'escouades reste CENDRE_01.

### Garnison

`RTSMultiLevelBuilding` + `RTSBuildingGarrison` sur bâtiments
catalogue existants : caserne et caserne ennemie (CENDRE_01,
2 niveaux, capacité 6), Maison village 1 et Bunker ennemi
(CENDRE_02). Emprise/entrée réglées sur la taille du modèle,
à vérifier visuellement (postes en façade).

### Drone + opérateur séparés

Un `warlike-drone-quadcopter` catalogue par faction et par scène,
entité séparée visible avant Play, tag `Drone`,
`RTSDroneController` lié par champ `operatorUnit` ; l'éclaireur
de chaque faction porte `RTSDroneOperator` avec champ `drone`
explicite. Contrôles X/F/G comme #974.

### Véhicules / aéronefs : templates et production

`RTSVehicleProduction` usine + héliport des deux factions dans
les deux scènes (CENDRE_01 : Usine/Héliport existants + clones
catalogue Usine/Héliport ennemis près de la caserne ennemie ;
CENDRE_02 : Hangar/Héliport existants + clones ennemis au camp
ennemi), spawn/ralliement posés en scène, économie partagée
joueur / budget propre IA. Templates désactivés tag
`VehicleTemplate` avec `RTSVehicleType` : 4x4 tactique et
hélicoptère de transport (CENDRE_01, les deux factions) ;
camion de ravitaillement, APC, char principal, hélicoptère de
transport (CENDRE_02 joueur), APC et hélicoptère (ennemi).
Templates aéronefs avec `RTSAircraftController` kind 0.
Véhicules actifs : `RTSVehicleType` + audio/lien + Audio Source
(Range 90). L'ancienne production `RTSBuildingProduction`
coexiste sur les bâtiments joueur CENDRE_01 (signaux distincts).
Aucun aérodrome/voilure fixe en scène : pas de modèle de piste
catalogue placé, le chasseur reste refusé sans template, comme
prévu par #983. Le 4x4 CENDRE_01 garde son modèle Meshy alors
que le roster désigne `warlike-vehicle-light-tactical-vehicle` :
`typeId` règle le gameplay, le visuel reste celui de la scène.

### Audio

Unités des deux camps sonorisées pareil (spatialisé depuis leur
position) : tir selon arme, contact, ordre, sélection, impact +
blessé, panique, à terre, explosion de capacité. Voix par défaut
= bips procéduraux signalés, aucune voix enregistrée au
catalogue (limite #985 inchangée).

## Limites honnêtes restantes

- `RTSUnitRescue.NotifyHealthPercent` et
  `RTSMedic.healedPercent` ne sont toujours pas appelés/appliqués
  par le système de santé de scène : secours/portage/médecin sont
  attachés et configurés, la chute à terre automatique à 15 %
  demande le branchement santé (lot séparé).
- Couvert de garnison publié (`DamageMultiplierFor`) mais pas
  encore appliqué par `RTSUnitCombat` (limite #983).
- Cerveau d'escouade attaché aux ancres actives et comptant ses
  membres (vérifié runtime), mais les ordres joueur passent
  toujours par le système d'ordres existant : pas de bascule
  d'ordres vers `RTSSquadManager` dans ce lot.
- Validation visuelle/auditive Play de Hardi requise : postes de
  garnison, silhouettes drone/templates, niveaux audio.

## Recette Play (Hardi)

1. CENDRE_01 : produire AA, JTAC, Commando (signal ou script) et
   une escouade classique ; vérifier chef en pointe, médecin
   slot 6, postes accroupis MG/antichar/sniper.
2. Blesser gravement un fusilier : stabilisation, portage par un
   rôle léger, soin du médecin (branchement santé ci-dessus pour
   la chute automatique).
3. Garnison caserne : `GarrisonNearest(6)` ou signal d'entrée,
   postes étage/toit, sortie complète ; idem caserne ennemie.
4. Drone : sélectionner l'éclaireur, F décollage, X + clic droit
   déplacement, G retour ; blesser l'opérateur sous 15 % →
   failsafe. Refaire côté ennemi.
5. Usine : produire le 4x4 via `RTSVehicleProduction`
   (`QueueVehicle('light-tactical-vehicle')`), annulation
   remboursée, refus d'un type sans template ; héliport :
   hélicoptère, décollage vers ralliement. Idem usine/héliport
   ennemis (budget propre).
6. Combat : tirs spatialisés des deux camps, voix contact/
   blessé/panique/à terre, pas de saturation en rafale.
7. CENDRE_02 : mêmes contrôles garnison maison/bunker, drone,
   production hangar/héliport des deux factions.
