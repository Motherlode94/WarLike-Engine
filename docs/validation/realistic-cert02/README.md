# REALISTIC.CERT.02 — Déplacements et appuis

Les 16 variantes animées utilisent le contrôleur Soldat à pied, révision 3. Le profil de mouvement est activé dans le catalogue sur les squelettes à 52 articulations. Les 19 clips GLB existants restent utilisables. Le moteur compose les poses supplémentaires à la lecture.

| Lot | Utilisation |
| --- | --- |
| AN.07 | Garder le cap du personnage fixe pendant un déplacement latéral ou arrière. Le moteur utilise les vitesses locales moveX et moveY. |
| AN.08 | En locomotion armée, activer les déclencheurs shoot ou reload en mouvement. Les jambes continuent à marcher, courir ou sprinter pendant l’action. |
| AN.09 | Régler le booléen prone à vrai au sol. À l’arrêt, le personnage se couche. En mouvement, il rampe. Remettre prone à faux pour se relever. Le script de jeu reste responsable de la vitesse et de la collision. |
| RIG.03 | Attacher un modèle par Socket_Weapon et activer armed. Les doigts suivent la surface près des prises après chargement du maillage. L’index droit conserve la piste de détente. |
| RIG.04 | Placer le personnage au sol sur un terrain Gaia avec collisions. Les deux appuis suivent les hauteurs locales et l’inclinaison du sol. Les contraintes de pied personnalisées gardent la priorité. |

Les scènes avec un ancien graphe conservent leurs données. Pour accéder à prone, reprendre le graphe du nouveau prefab sur une copie de la scène en conservant les valeurs personnalisées, notamment armed si le soldat porte une arme.

## Vérification

Exécuter depuis la racine du dépôt

```sh
node --test tests/adaptive-motion.test.mjs tests/nation-soldiers.test.mjs
```

En local, les essais utilisent le registre limité aux collections nécessaires. Un essai Chromium a chargé le terrain, les huit soldats RD Congo et les fusils T1 de CENDRE-01 ALPHA-08. Chaque soldat a suivi 408 pas de simulation à 60 Hz avec son graphe sauvegardé puis avec le graphe révision 3 en conservant les paramètres existants. Une pose tous les sept pas a été contrôlée, soit 944 poses. Les contrôles portent sur les états, les matrices et les points d’attache. Le maillage a également été déformé tous les 49 pas.

Ce test charge les modules d’animation avec la scène privée en entrée. Il ne couvre ni les commandes du joueur ni une partie complète. Les corrections de prise sont bornées et estimées à partir de la surface au repos. Vérifier visuellement les accessoires atypiques et les pentes abruptes.
