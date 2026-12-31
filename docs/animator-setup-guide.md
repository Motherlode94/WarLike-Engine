# Animator · assistant de configuration, prévisualisation et diagnostics

Parcours guidé dans la fenêtre **Animator** (menu Animation), sans graphe
parallèle : l'assistant lit et modifie le même Controller que le graphe.

## Les 5 étapes

1. **Modèle et squelette** — sélectionner un soldat ou un modèle animé ;
   l'assistant compte les os réellement détectés.
2. **Clips disponibles** — clips réels du modèle (GLB, clips squelettiques,
   clips natifs `.anim` de Project/Assets). Glisser un clip natif depuis
   Project/Assets sur le graphe, ou un clip GLB depuis la liste des clips,
   crée un état. Le bouton « Créer un état Animator » d'un clip natif dans
   Project/Assets fait la même chose au clic.
3. **États et transitions** — état initial, « Connecter deux états »,
   conditions dans le panneau de transition.
4. **Validation** — diagnostics explicites, avec l'état et le clip concernés :
   - clip référencé absent du modèle (erreur, même si le runtime retomberait
     silencieusement sur un autre clip ; le repli est nommé) ;
   - rôle générique (`idle`, `walk`…) résolu par motif (avertissement) ;
   - os animé absent ou ambigu dans le squelette, os racine de couche absent ;
   - plusieurs états sans aucune transition.
5. **Prévisualiser, puis Play.**

## Prévisualisation éditeur ≠ Play

- La **prévisualisation éditeur** (badge bleu 👁, état surligné en pointillés
  bleus) joue le graphe dans la scène sans lancer le jeu : pistes, frame
  (`_animatorPreviewFrame`), état forcé et paramètres sont séparés de Play.
  Elle ne consomme aucun trigger de Play, ne déclenche aucun événement
  gameplay (signal/FX/son) et ne déplace pas l'état de Play.
- **Play** (badge vert ▶, état actif surligné en vert plein, nom et
  progression dans la barre de statut) est la seule lecture qui pilote le jeu.
- Les paramètres modifiés hors Play alimentent la prévisualisation ; en Play
  ils alimentent le jeu. Les libellés indiquent toujours lequel des deux.

## Assigner un Controller à plusieurs soldats

Dans Project/Assets, sélectionner plusieurs objets dans la Hierarchy
(Ctrl+clic), puis cliquer un Animator Controller : une seule confirmation
liste les objets, chacun reçoit sa propre copie du graphe (clips et Avatar
conservés). Refuser la confirmation ne modifie rien.

## Transfert d'animations entre modèles

- Squelettes **directement compatibles** (mêmes os ou noms canoniques
  d'exporteur, ex. préfixe `mixamorig:`) : transfert simple, pistes renommées,
  clés préservées.
- Sinon, transfert **humanoïde** par retargeting si les deux Avatars sont
  complets ; la compatibilité est affichée dès le choix du modèle source.
- Squelettes incompatibles : **refus explicite** nommant les os manquants ou
  ambigus, rien n'est copié partiellement.

## Limites

- Les diagnostics lisent les clips chargés du modèle sélectionné ; un modèle
  dont la géométrie n'est pas encore chargée affiche l'étape 1 incomplète.
- La validation visuelle (pose, mains, ancrages) reste la recette Play de
  Hardi : aucun diagnostic ne remplace l'œil sur chaque variante.

> Note : la prévisualisation ne modifie ni la scène sauvegardée ni les paramètres de Play.
