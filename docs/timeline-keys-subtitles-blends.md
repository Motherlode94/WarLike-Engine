# Timeline : clés, sous-titres, fondus de caméra et tremblement — 1er décembre 2026

Le Playable Director gagne quatre choses, éditables dans la fenêtre **Timeline** (onglet du bas) et lues en Play comme dans un jeu exporté. Chaque piste est un champ texte du composant, comme les pistes existantes : un projet enregistré avant n'en a pas, et rien n'est migré.

## Clés d'objets

Une clé enregistre la position, la rotation et la visibilité d'un objet à un instant. Entre deux clés, le moteur interpole.

1. Place l'objet dans la Scene.
2. Mets la tête de lecture au bon temps, sélectionne l'objet, clique **＋ Clé**.
3. Déplace la tête de lecture, déplace l'objet, clique **＋ Clé** à nouveau.

Chaque objet animé a sa ligne `◇ Nom`. Une clé se glisse dans le temps ; un clic droit choisit la courbe d'arrivée (linéaire, départ doux, arrivée douce, les deux, saut), remplace la clé par la pose actuelle ou la supprime.

- Les clés pilotent l'objet **pendant** la lecture du Director. À la fin (ou quand le joueur passe la cinématique), l'objet reste sur sa dernière clé puis redevient libre.
- Un Director qui n'a pas encore démarré ne touche à rien.
- Avant sa première clé un champ garde la valeur de cette clé ; après la dernière, celle de la dernière.
- Format : `ID@temps:champ=valeur,…,ease=inOut`. Champs : `x`, `y`, `elevation3d`, `rotation`, `rotationX3d`, `rotationY3d`, `rotationZ3d`, `w`, `h`, `depth3d`, `visible` (0 ou 1). 512 clés au plus par Director.

## Sous-titres

Double-clic sur la piste **💬 Sous-titres**, puis `Qui | Texte` (le nom est facultatif). Le clip se déplace et se redimensionne comme les autres ; double-clic pour corriger le texte.

En jeu, la ligne s'affiche en bas de l'écran, avec ou sans bandes noires, et le rappel des commandes s'efface pendant ce temps. Sans piste de sous-titres, les messages de Blueprint restent affichés pendant une cinématique, comme avant.

Format : `début-fin:Qui|Texte`. 128 lignes de 240 caractères au plus ; un « ; » dans le texte devient une virgule.

## Fondu entre deux plans caméra

Clic droit sur un plan de la piste **🎥 Cinemachine** › **Fondu d'entrée…** : la vue glisse de la caméra précédente vers celle-ci pendant la durée donnée (position, orientation, champ de vision). `0` force une coupe franche ; sans valeur, le réglage « transition » de la caméra s'applique, comme avant.

Format : `début-fin:ID caméra~secondes`, 5 s au plus.

## Tremblement

Double-clic sur la piste **〰 Tremblement**, puis une amplitude en mètres (0,05 = léger, 0,3 = fort, 2 au plus). Le tremblement monte et retombe en 0,15 s. Il n'est pas appliqué si le joueur a demandé moins d'animations dans son système.

Format : `début-fin:amplitude`.

## Limites

- Les plans caméra, leurs fondus et le tremblement agissent sur les Cameras de scène 3D. En 2D, seuls les clés et les sous-titres s'appliquent.
- Le retour à la caméra de jeu après le dernier plan utilise le réglage « transition » de cette caméra.
- Un objet animé par des clés et porteur d'un corps physique est piloté par les clés pendant la lecture ; l'Inspector le signale.
- Si une piste d'activation et une clé règlent toutes deux la visibilité d'un objet, la piste d'activation gagne.
- Les angles sont interpolés tels quels : de 350° à 10°, l'objet fait presque un tour complet. Écris 370° pour le chemin court.
- L'échelle (`w`, `h`, `depth3d`) n'est pas enregistrée par **＋ Clé** ; elle s'ajoute dans le champ texte.
- Un build exporté avant cette version ignore un plan caméra écrit avec `~fondu`.

## Vérifié dans un navigateur

`npm run test:groups:browser` (Chrome, rendu logiciel), dans le Play de l'éditeur et en jeu 2D exporté : la ligne de sous-titre s'affiche avec son nom puis s'efface à son heure ; entre deux clés l'objet avance d'autant sur chaque champ ; il reste sur sa dernière clé. Les plans caméra, leurs fondus et le tremblement (3D) ne sont pas couverts par cet essai.

## Correction au passage

Le double-clic dans la Timeline (ajouter un signal, un plan, un clip) ne répondait pas dans Chrome : la fenêtre se redessine à chaque appui, et le navigateur n'envoie alors pas de double-clic. La fenêtre reconnaît maintenant elle-même deux appuis rapprochés.
