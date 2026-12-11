# Étude — maintien d’un état après `Play()` / `CrossFade()`

Statut : étude, **aucun changement de comportement**. Référence code : `playAnimatorState` et `stepAnimator` dans `js/core/animator-graph.js`.

## Comportement actuel

`Play(état)`, `CrossFade(état, …)` et leurs variantes posent `owner._animatorForced` avec `remaining` :

- `Play(état, secondes)` : maintien pendant la durée donnée (bornée de 0,05 à 10 s) ;
- toutes les autres formes : maintien pendant la durée d’un clip de l’état (`state.duration`).

Pendant ce maintien, `next` vaut toujours l’état forcé : **aucune transition n’est prise**, ni les transitions de l’état, ni celles d’AnyState (`*`), ni les sorties de sous-machines. Seul le paramètre `dead` lève le forçage. À la fin du maintien, la machine reprend normalement depuis l’état forcé.

## Comportement Unity

`Animator.Play` change d’état immédiatement ; dès l’évaluation suivante, les transitions de l’état et d’AnyState sont évaluées normalement (avec leurs conditions, `hasExitTime`, interruptions). Il n’existe pas de maintien.

## Conséquences de l’écart

| Cas | WarLike aujourd’hui | Unity |
|---|---|---|
| `Play("Attaque")` puis un trigger `Touché` vers AnyState pendant l’attaque | ignoré jusqu’à la fin du clip | transition immédiate |
| `Play("Attaque")` sur un état sans transition de sortie | reste sur Attaque | reste sur Attaque |
| `Play("Course")` alors qu’une transition `speed < 0.1` vers Idle est vraie | Course pendant un clip, puis Idle | Idle à l’image suivante |
| Scripts qui comptent sur le maintien pour jouer une action complète | fonctionnent | doivent mettre une condition `hasExitTime` |

Le maintien protège donc des scripts écrits pour WarLike, mais bloque des transitions légitimes (réactions, mort par AnyState, sorties de sous-machines).

## Options

1. **Statu quo** documenté. Contournement disponible : `Play(état, 0.05)` (maintien minimal).
2. **Réglage par graphe, opt-in** : champ `playHold` du graphe, absent = `"clip"` (comportement actuel) ; `"none"` = comportement Unity. Les anciens graphes ne changent pas ; le réglage est visible dans l’Inspector et sauvegardé avec le graphe. Pas de migration nécessaire (valeur absente = ancien sens).
3. **Interruptions autorisées pendant le maintien** : les transitions d’AnyState, ou celles marquées `interruptsPlay: true`, lèvent le maintien. Change le comportement des anciens graphes qui ont des transitions AnyState : à n’activer qu’avec l’option 2.
4. **Par appel** : `Play(état, couche, temps)` (forme Unity à 3 arguments) sans maintien. Simple, mais deux formes du même appel auraient deux comportements différents : déconseillé (risque de divergence entre langages, alors que le répartiteur commun l’évite aujourd’hui).

## Recommandation

Option 2, avec l’option 3 incluse dans `playHold: "none"` : les nouveaux graphes peuvent choisir le sens Unity explicitement, les anciens gardent exactement leur comportement. Le réglage appartient au graphe (données), donc au chantier des machines à états ; à coordonner avec AN.02/AN.03 avant toute implémentation.

## Tests à écrire avant toute implémentation

- Ancien graphe sans `playHold` : séquences d’états identiques image par image avant/après (Play, CrossFade, AnyState, mort).
- `playHold: "none"` : transition AnyState prise à l’image suivant un `Play`, sortie de sous-machine, `hasExitTime` respecté.
- Parité C# / WarScript / JavaScript (répartiteur commun) et Play / export Web.
