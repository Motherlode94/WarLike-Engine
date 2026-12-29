# HUD lié aux valeurs de jeu

Ajouter un Canvas puis un enfant avec UI RectTransform et UI Element. Dans UI Element, choisir **Valeur de jeu → Santé** ou **Endurance**. L’ID cible 0 suit le joueur ; un ID positif désigne précisément un objet. Dans le texte, `{value}` est remplacé à l’affichage, par exemple `PV {value}`. Le texte enregistré reste inchangé.

Le type **Barre de progression** affiche la proportion réelle avec un élément progress accessible ; le type Text affiche le texte. Les valeurs sont bornées entre zéro et leur maximum. Une cible explicite absente ou des statistiques invalides donnent un tiret, sans repli silencieux sur le joueur. Sans liaison, tous les textes et boutons existants conservent leur comportement.

Les anciennes données `hp` sont lues sans créer ni réécrire le composant Stats. Les choix d’affichage dans Inspector ne modifient les données qu’après une action de l’utilisateur.

Validation : santé initiale 40, dégâts jusqu’à 25, soin jusqu’à 45, barre et texte synchronisés, endurance et cible introuvable. Parcours réels Play 2D/3D et exports Web isolés ; Stop et sauvegarde/réouverture conservent les labels et composants inconnus.

## HUD tactique modulaire (preset Canvas)

`tacticalHudPreset(options)` (`js/core/ui-hud-preset.js`) construit un HUD complet en entités de scène ordinaires — un Canvas et ses enfants, ensuite modifiables dans l'Inspector comme n'importe quel élément : escouade (sélection, santé, endurance) en bas à gauche, munitions et boutons d'ordres en bas à droite, objectif et alerte en haut au centre, centre de l'écran dégagé, mini-carte optionnelle (`minimap: true`) en haut à gauche. Le moteur fournit la disposition et les liaisons ; le gameplay reste dans les scripts du projet (WL-ENGINE-001) : aucune valeur de scène n'est codée en dur, libellés, clés de variables, signaux d'ordres, couleurs, marges et bornes de carte sont des options.

Contrat de sélection (H4) : le script du projet qui possède la sélection écrit l'ID numérique de l'unité sélectionnée dans la variable nommée par la clé de l'élément (défaut `selectedId`, réglable dans l'Inspector). Les liaisons **Sélection (nom)**, **Sélection · Santé** et **Sélection · Endurance** relisent cette variable à chaque image : un changement de sélection s'affiche immédiatement, une unité morte, désactivée, détruite ou absente donne un tiret — jamais une valeur périmée — et le rechargement de scène efface la variable avec les autres globales. Les munitions passent par une variable du projet, les ordres sont des boutons qui émettent des signaux nommés (`eventName`) écoutés par les graphes du projet, l'objectif utilise la liaison Objectif existante et l'alerte une variable texte alimentée par `createHudAlertQueue` (file bornée, dédupliquée, expiration par message).

Lisibilité (H1) : le preset de contraste `HUD_CONTRAST_PRESET` (panneaux sombres, texte quasi blanc, accents saturés) dépasse le ratio WCAG AA de 4,5:1 pour chaque paire texte/fond, vérifiable avec `hudContrastRatio` ; l'information est toujours portée aussi par un libellé texte, jamais par la couleur seule. Saisie (H5) : seuls les boutons d'ordres prennent le pointeur, panneaux et textes laissent les clics atteindre le terrain. Résolutions (H2) : ancrages aux coins et Canvas Scaler, vérifiés en test à 1280×720, 1920×1080, 2560×1440 et ultrawide 3440×1440, rien de coupé et centre dégagé.

Performance (H3) : la résolution des 6 liaisons du preset complet mesure environ 0,011 ms par image en test local (600 images, 64 unités) ; l'overlay ne réécrit le texte DOM que lorsque le contenu change. Validation : `tests/tactical-hud-preset.test.mjs` (disposition, options, pointeur, contraste, sélection mort/changement/rechargement, file d'alertes, mesure).
