# Alléger le navigateur, et tenir dans Edge (29 novembre 2026)

Edge utilise le même moteur que Chrome (Chromium). Les différences qui comptent pour un jeu sont ses réglages : blocage des données de sites tiers, mode « Sécurité renforcée », mise en veille des onglets. Edge lui-même n'a pas pu être installé dans l'environnement de test : tout ce qui suit a été vérifié sur Chromium, en reproduisant ces réglages.

## Plantage corrigé : stockage refusé au jeu intégré

Le site WARLIKE ONE affiche le jeu dans une iframe d'un autre site (le moteur). Quand le navigateur bloque les cookies et données de sites tiers, lire `localStorage` dans cette iframe lève une `SecurityError`. Le jeu s'arrêtait alors sur « Le jeu n'a pas pu démarrer ».

- `js/core/safe-storage.js`, premier import de chaque point d'entrée (lecteur, éditeur, jeu exporté) : si le stockage est refusé, un stockage en mémoire de même interface le remplace. Un stockage qui fonctionne n'est jamais remplacé, même plein.
- `js/core/host-storage.js` : dans ce cas, le jeu demande à la page qui l'intègre de conserver ses clés `warlike…` ; le site WARLIKE ONE les garde dans son propre stockage et les rend à la visite suivante. Sans page hôte coopérante, les sauvegardes durent jusqu'à la fermeture de la page.
- État lisible dans la console : `__WARLIKE_STORAGE__` (`native`, `memory`, et `saves: native | host | memory`).

Vérifié de bout en bout avec la vraie page du site et le vrai lecteur : données tierces bloquées → le jeu démarre, la sauvegarde écrite est retrouvée à la visite suivante ; données autorisées → rien n'est relayé, comportement inchangé.

## Mode « Sécurité renforcée » d'Edge

Ce mode coupe le compilateur JavaScript et, selon la version, WebAssembly. Reproduit sans compilateur ni WebAssembly : le jeu démarre et se joue, avec la physique interne à la place de Rapier ; la ligne d'état l'indique (« WebAssembly désactivé par le navigateur · Edge : mode Sécurité renforcée »). Le jeu y est nettement plus lent : ajouter le site aux exceptions de ce mode rend la vitesse normale.

## Éditeur au repos

`js/core/frame-pacing.js` : sans saisie ni changement de scène depuis 1,5 s, les vues Scène 2D et 3D ne sont redessinées qu'environ 10 fois par seconde ; le plein régime revient à la première saisie ou au premier changement. Jamais en Play ni dans un jeu exporté ; un aperçu d'animation, de particules ou une navigation en cours gardent le plein régime. Interrupteur : `editorPacing.enabled=false`.

Mesure (Chrome, 3 s sans toucher) : 29 images dessinées sur 158 en 3D, 29 par vue en 2D ; 0 image sautée souris en mouvement et en Play.

## Perte du contexte graphique

`js/core/webgl-context-recovery.js` : quand le navigateur retire le contexte WebGL (pilote, mémoire, trop d'onglets 3D), l'éditeur enregistre le projet et affiche un bandeau « Recharger » ; un jeu se recharge seul, au plus deux fois par minute. Vérifié en provoquant la perte (`WEBGL_lose_context`).

## Résolution adaptative en jeu 3D

`js/core/dynamic-resolution.js` : si le jeu ne tient pas son temps d'image, l'image 3D est calculée avec moins de pixels (paliers 1 · 0,85 · 0,7 · 0,55) puis remonte quand il y a de la marge. Si la baisse n'apporte pas au moins 10 %, elle est annulée et le mécanisme s'arrête. Interrupteur : `view3d.dynamicResolution=false`.

Résultat mesuré : en rendu logiciel sur WARLIKE ONE, la baisse n'a rien apporté (le coût y vient du nombre de triangles, pas des pixels) et le mécanisme s'est désactivé de lui-même. Son utilité sur un vrai GPU n'est pas mesurée.

## Mémoire de l'historique

Chaque étape d'Annuler garde toute la scène en texte. Au-delà de 24 millions de caractères au total, les plus anciennes étapes sont retirées ; l'étape courante et la précédente sont toujours gardées.

## WARLIKE ONE

Le bouton du Hub et le lien `?open=warlike-one` ouvrent maintenant le même projet unique que Fichier › Ouvrir WARLIKE ONE (trois clics, un seul projet).

## Non vérifié

- Edge réel, Firefox, Safari, mobile, GPU réel.
- La mise en veille des onglets et le mode Efficacité d'Edge.
- Le son : aucune fuite trouvée à la lecture du code audio, mais aucune mesure d'écoute réelle.
- Un ZIP exporté intégré dans un autre site avec le stockage bloqué (le correctif y est inclus, le cas n'a pas été rejoué).
