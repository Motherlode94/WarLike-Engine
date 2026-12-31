# WarAI — noyau cognitif et planificateur (WARAI.01)

Première brique de WarAI : un planificateur qui décide **quand** chaque agent réfléchit. Il ne décide pas **quoi** penser : la perception, la mémoire, les décisions et les règles restent dans le code du projet (WL-ENGINE-001).

## État actuel

| | |
|---|---|
| Planificateur (`js/core/cognitive-core.js`) | Disponible, testé |
| Appel automatique pendant Play et dans les jeux exportés | **Pas encore** |
| Composant dans l'Inspector | **Pas encore** |
| Accès depuis WarScript, WarNode ou Blueprint | **Pas encore** |
| Perception, mémoire, comportements prêts à l'emploi | **Pas encore** |

Aujourd'hui, seul du code JavaScript qui importe le module peut l'utiliser, et il doit appeler `tick()` lui-même.

## Exemple

```js
import {createCognitiveCore} from '../js/core/cognitive-core.js';

const warai = createCognitiveCore({budgetMs: 4, onError: (error, agent) => console.warn(agent.id, error)});

warai.register({
  id: 'vision',
  frequencyHz: 10,
  priority: 20,
  phase: 'perception',
  tick({entities, memoire}) {
    memoire.voitLeJoueur = entities.some(e => e.name === 'Joueur');
  }
});

warai.register({
  id: 'decision',
  frequencyHz: 5,
  priority: 10,
  phase: 'decision',
  tick({memoire}) {
    memoire.ordre = memoire.voitLeJoueur ? 'poursuivre' : 'patrouiller';
  }
});

// À chaque image, avec le temps écoulé en millisecondes.
const memoire = {};
warai.tick(200, {entities: [{name: 'Joueur'}], memoire});
```

## Réglages d'un agent

| Champ | Rôle | Par défaut |
|---|---|---|
| `id` | Nom unique, 128 caractères au plus | obligatoire |
| `tick(contexte)` | Fonction appelée ; reçoit le contexte, plus `agentId`, `elapsedMs`, `frame`, `deltaMs` | obligatoire |
| `intervalMs` ou `frequencyHz` | Rythme ; `intervalMs` l'emporte si les deux sont donnés | 100 ms |
| `priority` | Le plus grand passe en premier parmi les agents prêts | 0 |
| `budgetMs` | L'agent est reporté si l'image a déjà consommé ce temps | celui du noyau |
| `phase` | Étiquette libre ; elle ne change pas l'ordre | `update` |
| `enabled` | `false` pour l'inscrire sans l'activer | `true` |

Le noyau accepte `budgetMs` (4 ms par image), `maxAgents` (4 096) et `onError`.

## Commandes

`register`, `update`, `unregister`, `setEnabled(id, actif)`, `tick(ms, contexte)`, `pause`, `resume`, `reset`, `snapshot()` (état et compteurs, pour un futur affichage dans l'éditeur). `createCognitiveScheduler` est un autre nom de `createCognitiveCore`.

## À savoir

- Le budget est vérifié **entre** deux agents : un agent trop long n'est pas interrompu.
- Un agent reporté reste prêt et repasse à l'image suivante. Des agents prioritaires trop lourds peuvent donc retarder les autres longtemps.
- Un agent est appelé au plus une fois par `tick()`, même après une longue pause : les appels manqués ne sont pas rattrapés.
- Une erreur dans un agent n'arrête pas les autres. Sans `onError`, elle est seulement comptée dans `snapshot()`.

Tests : `tests/cognitive-core.test.mjs`.
