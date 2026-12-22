# CERT.06 — Play, Pause, Stop et conservation des projets

22 décembre 2026 · [07be795](https://github.com/Motherlode94/WarLike-Engine/commit/07be795359f89eebcd61e5a1f8820c48d27b4dbf) · Chromium 158.0.8127.0

| Projet | Cycles | Stop en pause | Réouverture normale | Récupération du secours |
| --- | ---: | ---: | --- | --- |
| 2D | 25/25 | 13 | Réussie | Réussie |
| 3D | 25/25 | 13 | Réussie | Réussie |

## Protocole

Exécuter `node scripts/cert06-session.mjs` depuis la racine avec les dépendances de développement installées. Playwright utilise Chromium installé ou le chemin CHROMIUM_PATH. La sonde ouvre un contexte neuf, intercepte les requêtes locales et n’utilise aucun projet utilisateur.

- Création de deux projets temporaires à un objet par le Hub. Stockage durable en mode indexeddb pour les deux cas.
- À chaque Play, contrôle de la copie indépendante, 12 pas actifs, 60 pas en pause et un pas de reprise à 1/60 s. Vérification du gel puis de la reprise du temps de session et du minuteur.
- Modification en Play du nom et de la position de l’objet, ajout d’un second objet, changement de sélection, de prochain identifiant, de caméra, de titre et d’heure. Vérification du refus de sauvegarder, de changer d’espace ou de rouvrir le projet pendant Play.
- Stop depuis la pause ou depuis la simulation active. Comparaison JSON de la scène, de la caméra d’état, de la sélection, du prochain identifiant, du projet et de l’heure. Contrôle du nettoyage des touches et du texte de l’historique.
- Fermeture puis réouverture dans une nouvelle page du même contexte. Comparaison des entités, du mode, de la sélection, du prochain identifiant, de la caméra, du titre et de l’identifiant du projet.
- Nouvelle révision à x = 77, seconde sauvegarde identique, écriture volontaire de JSON illisible dans le principal temporaire et vidage de la file d’écriture. Une troisième page confirme l’anomalie, récupère la version précédente à x = 64 et vérifie que le principal reste intact. Le secours correspond à la révision distincte précédente.

## Preuves complémentaires et limites

108 tests Node ciblés réussis sans échec ni test ignoré, soit les 102 tests de CERT.03 et les six tests de project-storage-guard. Les 264 fichiers JavaScript et les 29 fichiers de tests présents localement ont été comparés aux objets Git de référence.

Le [test navigateur de la PR #873](https://github.com/Motherlode94/WarLike-Engine/actions/runs/51176818119/job/158060687889) confirme en complément les modifications par l’inspecteur, le déplacement physique d’un objet en Play, la restauration après Stop et l’annulation en 2D et 3D. Le commit testé f002fdd13fa5a081a956fd997c429a3079ca92a6 et la base fusionnée partagent l’arbre Git 3029ae3fc5109fa072fb6fcb78f18a421d4c8483.

La nouvelle sonde charge les modules de production dans une page minimale. Elle appelle les fonctions de session et de stockage sans rendre les vues. La pause porte sur l’horloge et le minuteur de session. Le rendu GPU, les scripts externes, la physique en pause, les longues sessions, la synchronisation cloud et les arrêts brutaux du processus ne sont pas certifiés. Aucun code de production modifié.
