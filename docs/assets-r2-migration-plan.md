# Sortir les assets de git : plan de migration vers R2

État : **plan, rien n'est migré.** Mesures du 26 décembre 2026 sur `main` (`ba89e99f`). Toute action sur Cloudflare ou R2 revient au propriétaire (WL-PR-006).

## Pourquoi

| Mesure | Valeur |
| --- | --- |
| Fichiers sous `assets/` | 13 839, soit 3,75 Go |
| Dont `assets/free/warlike/realistic-assets/` | 2,1 Go (109 GLB, 75 FBX, 254 PNG) |
| Fichiers suivis par git, tout le dépôt | 16 034 |
| Historique git compressé | 2,33 Gio ; un clone superficiel occupe 6 Go |
| Plus gros fichier | 23,3 Mo ; 7 fichiers dépassent 20 Mo |

Cloudflare Pages limite un site à 20 000 fichiers et chaque fichier à 25 Mio. Le dépôt, servi tel quel, est à 80 % de la première limite et à 2 Mo de la seconde.

1 568 fichiers (1,06 Go) ne sont cités par leur nom ni dans le code, ni dans une page, ni dans un manifeste : presque tous sont les FBX et les PNG sources de `realistic-assets`. Ce constat vient d'une recherche de noms, pas d'un test : à confirmer fichier par fichier avant tout retrait.

## Ce qui ne change pas

- Les identifiants d'assets, les chemins relatifs enregistrés dans les projets (`./assets/free/...`) et le format des projets (WL-COMPAT-001).
- Les jeux déjà exportés : ils embarquent leurs propres fichiers.
- L'historique git : il n'est pas réécrit. Un push forcé sur `main` casserait les branches en cours et les révisions épinglées par d'autres dépôts (`WarLike-Experience` épingle un commit du moteur). Le gain porte sur les clones, les déploiements et la suite, pas sur le passé.

## Principe

Un seul point de résolution transforme un chemin d'asset en adresse. Aujourd'hui les chemins `./assets/...` sont écrits dans 27 catalogues de `js/assets/` et dans 13 modules de `js/core/` et `js/ui/`, plus `asset-store/`.

1. Ajouter `assetUrl(chemin)` dans un module sans dépendance. Par défaut il rend le chemin inchangé : comportement identique à aujourd'hui.
2. Une base optionnelle (`globalThis.__WARLIKE_ASSET_BASE__`, posée par la page) fait pointer `assets/...` vers le domaine R2. Sans base, ou si un fichier échoue, on retombe sur le chemin local.
3. L'export Web continue de copier dans l'archive les fichiers qu'un jeu utilise, lus depuis la base : un jeu exporté reste autonome.

## Étapes, chacune réversible

| Étape | Qui | Contenu | Retour arrière |
| --- | --- | --- | --- |
| 0 | agent | `node scripts/asset-manifest.mjs write manifest.json` : chemin, taille et SHA-256 de chaque fichier | — |
| 1 | propriétaire | Créer le bucket R2, lui donner un domaine, autoriser en CORS les origines du moteur et de WARLIKE ONE, cache long (`immutable`) | supprimer le bucket |
| 2 | propriétaire | Envoyer `assets/` dans le bucket en gardant les chemins (`rclone copy assets r2:<bucket>/assets`) | — |
| 3 | agent | `node scripts/asset-manifest.mjs verify manifest.json https://<domaine> --hash` : tout doit être servi à l'identique | — |
| 4 | agent, sur une branche | `assetUrl()` et son branchement, base vide par défaut ; tests unitaires et scénarios navigateur des vrais projets 2D, 3D et GLB importé | revenir au commit précédent |
| 5 | propriétaire | Activer la base R2 sur le site ; les fichiers restent aussi dans git | retirer la base |
| 6 | agent, après une période d'observation choisie par le propriétaire | Retirer de `main` les assets servis par R2, en commençant par les sources non citées ; `runtime-files.json` régénéré | `git revert` : les fichiers reviennent |

Avant l'étape 6, l'étape 3 est relancée : aucun fichier n'est retiré de git s'il n'est pas vérifié sur R2.

## Points à décider par le propriétaire

- Nom du bucket et domaine.
- Durée d'observation entre les étapes 5 et 6.
- Sort des FBX et PNG sources : R2 avec le reste, ou une branche `archive/` comme `archive/tactical-pack-raw-2026-12-09`.
- Le lecteur hors ligne (dossier ouvert depuis un PC, serveur LAN) : il lit aujourd'hui `assets/` sur place. Après l'étape 6 il lui faut soit le réseau, soit un paquet d'assets téléchargeable.

## Risques

- Un projet qui cite un asset absent de R2 afficherait un modèle manquant : l'étape 3 et le repli local jusqu'à l'étape 6 couvrent ce cas.
- Les tests de CI qui lisent `assets/` sur disque doivent recevoir les fichiers autrement après l'étape 6 (cache d'actions ou téléchargement du sous-ensemble utile). À chiffrer à l'étape 4.
- Coût : R2 facture le stockage et les opérations, pas la sortie de données. À vérifier sur la grille tarifaire en vigueur.
