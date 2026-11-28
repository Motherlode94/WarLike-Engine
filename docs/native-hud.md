# HUD lié aux valeurs de jeu

Ajouter un Canvas puis un enfant avec UI RectTransform et UI Element. Dans UI Element, choisir **Valeur de jeu → Santé** ou **Endurance**. L’ID cible 0 suit le joueur ; un ID positif désigne précisément un objet. Dans le texte, `{value}` est remplacé à l’affichage, par exemple `PV {value}`. Le texte enregistré reste inchangé.

Le type **Barre de progression** affiche la proportion réelle avec un élément progress accessible ; le type Text affiche le texte. Les valeurs sont bornées entre zéro et leur maximum. Une cible explicite absente ou des statistiques invalides donnent un tiret, sans repli silencieux sur le joueur. Sans liaison, tous les textes et boutons existants conservent leur comportement.

Les anciennes données `hp` sont lues sans créer ni réécrire le composant Stats. Les choix d’affichage dans Inspector ne modifient les données qu’après une action de l’utilisateur.

Validation : santé initiale 40, dégâts jusqu’à 25, soin jusqu’à 45, barre et texte synchronisés, endurance et cible introuvable. Parcours réels Play 2D/3D et exports Web isolés ; Stop et sauvegarde/réouverture conservent les labels et composants inconnus.
