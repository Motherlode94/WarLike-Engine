# MAT.01 — Audit des outils de dialogue existants et contrats de données

Statut : audit en lecture seule du code de `main`. Aucun code, runtime, format ni stockage n'est modifié. Respecte WL-SCOPE-001, WL-ENGINE-001 et WL-COMPAT-001.

## 1. Outils existants

| Brique | Fichier | Rôle |
| --- | --- | --- |
| Dialogue de jeu | `js/core/game-dialogue.js` | Normalise (`makeGameDialogue`) et valide (`validGameDialogue`, `dialogueChoices`) un dialogue : locuteur, texte, signal de fermeture, acteur, choix. |
| Session de jeu | `js/core/game-session.js` | Un seul dialogue actif (`gameSession.dialogue`), ouverture refusée s'il en existe déjà un, réponse par index, sauvegarde/chargement validés. |
| Séquences logiques | `js/core/logic-sequences.js` | `chooseSequenceDialogue` : réponse émet les signaux des choix ; file de messages de séquence. |
| Interface Play | `js/runtime/ui/game-flow-ui.js` | Boîte de dialogue modale accessible (rôle `dialog`), choix numérotés, touches 1-6, Entrée, Échap ; garde LAN. |
| Entrées | `js/core/gameplay-input.js` | `gameplayInputBlocked` bloque les contrôles pendant un dialogue. |
| Éditeur | `js/ui/blueprint-controls.js` | Champ de schéma `dialogueChoices` pour les blueprints. |
| Narrative Director | `js/core/narrative-director.js` | Modèle pur de « beats » : conditions, tension, drapeaux, relations (-100..100), historique, cues. |

## 2. Contrat de données actuel

Dialogue (`validGameDialogue`) : `id` (≤ 80), `speaker` (≤ 80), `text` (≤ 1200), `signal` (≤ 60, défaut `dialogue:closed`), `actorId` (entier > 0 ou null), `choices` (≤ 6 ; chacun `label` 1–100 et `signal` ≤ 60). Le dialogue est sérialisé dans la sauvegarde de session et revalidé au chargement (`Dialogue de sauvegarde invalide.`).

Narrative Director : état `{genre, episode, tension, beatIndex, flags, relationships, history (≤ 256), completedOnce, cooldown}`. Conditions autorisées (liste fermée) : `flag`, `relationship` (seuil minimal), `context`, `tensionAtLeast`. Clés refusées : vides, > 128, `__proto__`, `constructor`, `prototype`. Cues autorisés : `dialogue, camera, animation, music, sound, objective, signal, subtitle`. Aucune exécution de code.

## 3. Points forts

- Validation stricte et bornée, protection contre la pollution de prototype.
- Données pures, sans DOM ni réseau (Narrative Director).
- Dialogue persisté et revalidé, interface accessible et pilotable au clavier.
- Les variables relationnelles existent déjà (`relationships`, bornées à ±100).

## 4. Écarts constatés

1. **Pont absent.** Le Narrative Director renvoie des `cues` de type `dialogue`, mais rien dans l'audit ne montre un adaptateur qui les convertit en `makeGameDialogue` : les deux briques ne sont pas reliées de façon documentée.
2. **Liste de genres figée.** `narrativeGenres` ne contient pas de genre « visual novel » ou « simulation sociale ». `createNarrativeState` replie tout genre inconnu sur `adventure`.
3. **Choix sans conséquence portée.** Un choix ne porte qu'un `signal` (≤ 60 caractères). Aucun effet déclaratif (variable, relation) n'est attaché au choix lui-même.
4. **Un seul dialogue, pas de pile.** `game-session.js` refuse un second dialogue tant que le premier est ouvert.
5. **Texte brut seulement.** Pas d'expression, de portrait ni de costume par réplique ; ce besoin relève de MAT.03.
6. **Relations anonymes.** `relationships` est une table clé → nombre, sans type d'acteur ni référence stable à une entité de scène.
7. **Pas de format de graphe.** Le contrat `warlike.narrative.graph.v1` n'existe que sous forme de spécification (`docs/narrative-graph-contract.md`).

## 5. Contrats à figer avant MAT.02

- Réutiliser tels quels `validGameDialogue` et les six choix maximum ; ne pas élargir `game-dialogue.js` sans lot dédié.
- Exprimer les conséquences de choix sous forme déclarative, validée par la même liste fermée que les beats (flag, relation, tension).
- Références d'acteurs par identifiants stables, jamais par nom d'affichage.
- Lecture non destructive des formats inconnus, diagnostic explicite, aucune migration automatique (WL-COMPAT-001).
- Écrire l'adaptateur `cue dialogue → makeGameDialogue` comme fonction pure testable, séparée du runtime.

## 6. Hors périmètre de cet audit

Aucun test navigateur n'a été exécuté. L'audit se base sur la lecture du code. Il n'évalue ni la classification de contenu ni le contrôle d'accès (MAT.05), ni le moindre contenu explicite.

## 7. Suite proposée

MAT.02.01 (audit WarNode et format versionné) après validation de cet audit. Chaque étape d'implémentation requiert l'autorisation WL-PR-006 et reste soumise au gel fonctionnel.
