# WARAI.01 — Cognitive Core & Scheduler

The cognitive core provides a deterministic, engine-neutral scheduler for AI
agents. It does not implement game rules or a specific AI genre.

```js
import {createCognitiveCore} from '../js/core/cognitive-core.js';

const cognitive = createCognitiveCore({budgetMs: 4});
cognitive.register({
  id: 'vision',
  frequencyHz: 10,
  priority: 20,
  phase: 'perception',
  tick(context) {
    // Read project state and publish data to your own memory/blackboard.
  }
});

cognitive.tick(deltaMilliseconds, {entities});
```

Agents can instead use `intervalMs`. `priority` selects execution order when
agents are due together. Each agent can override the core scheduling budget
with `budgetMs`, and can be paused or disabled without removing it.

The scheduler supports registration, update, removal, pause/resume, reset,
snapshots, execution counts and error isolation. `createCognitiveScheduler`
is a compatibility alias for `createCognitiveCore`.
