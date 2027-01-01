// WarAI — mémoire, perception et décision (WARAI.02).
//
// Deuxième brique de WarAI, au-dessus du planificateur WARAI.01
// (js/core/cognitive-core.js) : elle décide QUOI retenir et QUELLE action
// choisir, mais ne contient aucune règle de jeu. Les scores d'utilité, les
// contacts perçus et l'application de l'action restent fournis par le projet.
// Même code pour toutes les factions : factionId n'est qu'une étiquette de
// filtrage, jamais un avantage.

function finite(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function clamp01(value) {
  return Math.max(0, Math.min(1, finite(value, 0)));
}

function cleanId(value, label) {
  const id = typeof value === 'string' ? value.trim() : '';
  if (!id || id.length > 128) throw new Error(`Invalid WarAI ${label} id`);
  return id;
}

function copyPosition(position) {
  if (!position || typeof position !== 'object') return null;
  return {
    x: finite(position.x, 0),
    y: finite(position.y, 0),
    z: finite(position.z, 0)
  };
}

/**
 * Mémoire partagée d'un agent ou d'une escouade : des faits datés, avec une
 * durée de vie et une confiance. Un fait expiré disparaît, il ne devient
 * jamais une vérité éternelle.
 */
export function createBlackboard({ maxFacts = 512 } = {}) {
  const limit = Math.max(1, Math.floor(finite(maxFacts, 512)) || 512);
  const facts = new Map();

  function prune(nowMs) {
    const now = finite(nowMs, 0);
    let removed = 0;
    for (const [key, fact] of facts) {
      if (fact.expiresAtMs !== null && now >= fact.expiresAtMs) {
        facts.delete(key);
        removed++;
      }
    }
    return removed;
  }

  function set(key, value, { nowMs = 0, ttlMs = null, confidence = 1, source = null } = {}) {
    const name = cleanId(key, 'fact');
    const now = finite(nowMs, 0);
    if (facts.size >= limit) prune(now);
    if (!facts.has(name) && facts.size >= limit) {
      throw new Error('WarAI blackboard fact limit reached');
    }
    const ttl = ttlMs === null || ttlMs === undefined ? null : Math.max(0, finite(ttlMs, 0));
    facts.set(name, {
      key: name,
      value,
      confidence: clamp01(confidence),
      source: typeof source === 'string' && source ? source : null,
      updatedAtMs: now,
      expiresAtMs: ttl === null ? null : now + ttl
    });
    return name;
  }

  function entry(key, nowMs = 0) {
    prune(nowMs);
    const fact = facts.get(typeof key === 'string' ? key.trim() : '');
    return fact ? { ...fact } : null;
  }

  function get(key, nowMs = 0) {
    const fact = entry(key, nowMs);
    return fact ? fact.value : undefined;
  }

  function has(key, nowMs = 0) {
    return entry(key, nowMs) !== null;
  }

  function remove(key) {
    return facts.delete(typeof key === 'string' ? key.trim() : '');
  }

  function clear() {
    facts.clear();
  }

  function snapshot(nowMs = 0) {
    prune(nowMs);
    return [...facts.values()]
      .sort((a, b) => a.key.localeCompare(b.key))
      .map(fact => ({ ...fact }));
  }

  return Object.freeze({ set, get, entry, has, delete: remove, clear, prune, snapshot });
}

/**
 * Mémoire de perception : chaque contact observé est retenu à sa dernière
 * position connue, avec une confiance qui décroît linéairement jusqu'à
 * l'oubli complet après memoryMs. Aucune vision à travers les murs ici :
 * c'est le projet qui décide ce qui est observé.
 */
export function createPerceptionMemory({ memoryMs = 8000, maxContacts = 256 } = {}) {
  const memory = Math.max(1, finite(memoryMs, 8000) || 8000);
  const limit = Math.max(1, Math.floor(finite(maxContacts, 256)) || 256);
  const contacts = new Map();
  let oldestSeenMs = Infinity;

  function prune(nowMs) {
    const now = finite(nowMs, 0);
    if (now - oldestSeenMs < memory) return 0;
    let removed = 0;
    oldestSeenMs = Infinity;
    for (const [id, contact] of contacts) {
      if (now - contact.lastSeenMs >= memory) {
        contacts.delete(id);
        removed++;
      } else if (contact.lastSeenMs < oldestSeenMs) {
        oldestSeenMs = contact.lastSeenMs;
      }
    }
    return removed;
  }

  function observe(contact, nowMs = 0) {
    if (!contact || typeof contact !== 'object') throw new Error('Invalid WarAI contact');
    const id = cleanId(contact.id, 'contact');
    const now = finite(nowMs, 0);
    // Pruning on every observe made perception O(contacts^2) per agent.
    if (contacts.size >= limit) prune(now);
    if (!contacts.has(id) && contacts.size >= limit) {
      throw new Error('WarAI perception contact limit reached');
    }
    const previous = contacts.get(id);
    if (now < oldestSeenMs) oldestSeenMs = now;
    contacts.set(id, {
      id,
      kind: typeof contact.kind === 'string' && contact.kind ? contact.kind : (previous?.kind ?? null),
      factionId: typeof contact.factionId === 'string' && contact.factionId
        ? contact.factionId
        : (previous?.factionId ?? null),
      position: copyPosition(contact.position) ?? previous?.position ?? null,
      firstSeenMs: previous?.firstSeenMs ?? now,
      lastSeenMs: now,
      observations: (previous?.observations ?? 0) + 1
    });
    return id;
  }

  function view(contact, now) {
    const ageMs = Math.max(0, now - contact.lastSeenMs);
    return {
      id: contact.id,
      kind: contact.kind,
      factionId: contact.factionId,
      position: contact.position ? { ...contact.position } : null,
      firstSeenMs: contact.firstSeenMs,
      lastSeenMs: contact.lastSeenMs,
      ageMs,
      confidence: clamp01(1 - ageMs / memory),
      observations: contact.observations
    };
  }

  function list(nowMs = 0, { factionId = null, excludeFactionId = null, minConfidence = 0 } = {}) {
    const now = finite(nowMs, 0);
    prune(now);
    return [...contacts.values()]
      .map(contact => view(contact, now))
      .filter(contact => factionId === null || contact.factionId === factionId)
      .filter(contact => excludeFactionId === null || contact.factionId !== excludeFactionId)
      .filter(contact => contact.confidence >= clamp01(minConfidence))
      .sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
  }

  function get(id, nowMs = 0) {
    const now = finite(nowMs, 0);
    prune(now);
    const contact = contacts.get(typeof id === 'string' ? id.trim() : '');
    return contact ? view(contact, now) : null;
  }

  function forget(id) {
    return contacts.delete(typeof id === 'string' ? id.trim() : '');
  }

  /** Contact ids without building views (per-frame cleanup at scale). */
  function ids(nowMs = 0) {
    prune(nowMs);
    return [...contacts.keys()];
  }

  function clear() {
    contacts.clear();
    oldestSeenMs = Infinity;
  }

  return Object.freeze({ observe, list, get, forget, ids, clear, prune, memoryMs: memory });
}

function normalizeActions(actions) {
  if (!Array.isArray(actions) || actions.length === 0) {
    throw new Error('WarAI utility brain needs at least one action');
  }
  const seen = new Set();
  return actions.map(action => {
    if (!action || typeof action !== 'object') throw new Error('Invalid WarAI action');
    const id = cleanId(action.id, 'action');
    if (seen.has(id)) throw new Error(`Duplicate WarAI action: ${id}`);
    seen.add(id);
    if (typeof action.score !== 'function' && !Number.isFinite(Number(action.score))) {
      throw new Error(`WarAI action ${id} has no score`);
    }
    return { id, score: action.score, enabled: action.enabled, urgent: action.urgent === true };
  });
}

function scoreActions(actions, context) {
  return actions.map(action => {
    const enabled = typeof action.enabled === 'function'
      ? Boolean(action.enabled(context))
      : action.enabled !== false;
    const raw = enabled
      ? (typeof action.score === 'function' ? action.score(context) : action.score)
      : 0;
    return { id: action.id, score: clamp01(raw), enabled, urgent: action.urgent === true };
  });
}

/**
 * Décision par utilité avec hystérésis : l'action en cours est conservée
 * tant qu'une rivale ne la dépasse pas de switchMargin, et au minimum
 * minHoldMs. Sans cela, deux scores voisins font osciller l'agent à chaque
 * réflexion. Une action désactivée ou disparue est abandonnée aussitôt.
 */
export function createUtilityBrain({ actions, switchMargin = 0.08, minHoldMs = 0 } = {}) {
  const catalogue = normalizeActions(actions);
  const margin = clamp01(switchMargin);
  const hold = Math.max(0, finite(minHoldMs, 0));
  let currentId = null;
  let sinceMs = 0;
  let decisions = 0;
  let switches = 0;

  function decide(context = {}, nowMs = 0) {
    const now = finite(nowMs, 0);
    const scores = scoreActions(catalogue, context);
    const enabled = scores.filter(entry => entry.enabled);
    decisions++;
    if (enabled.length === 0) {
      currentId = null;
      return { id: null, score: 0, switched: false, scores };
    }
    // Meilleure action : premier maximum déclaré, jamais un hasard.
    let best = enabled[0];
    for (const entry of enabled) if (entry.score > best.score) best = entry;
    const current = enabled.find(entry => entry.id === currentId) ?? null;
    let chosen = best;
    if (current && best.id !== current.id) {
      const heldLongEnough = now - sinceMs >= hold;
      const clearlyBetter = best.score > current.score + margin;
      // Urgent actions (cover, retreat) never wait out the hysteresis:
      // a margin meant to stop oscillation must not keep a dying unit
      // engaging because cover only beats engage by 0.02.
      const urgent = best.urgent === true && best.score > current.score;
      if (!urgent && (!heldLongEnough || !clearlyBetter)) chosen = current;
    }
    const switched = chosen.id !== currentId;
    if (switched) {
      if (currentId !== null) switches++;
      currentId = chosen.id;
      sinceMs = now;
    }
    return { id: chosen.id, score: chosen.score, switched, scores };
  }

  function reset() {
    currentId = null;
    sinceMs = 0;
    decisions = 0;
    switches = 0;
  }

  function snapshot() {
    return {
      currentId,
      sinceMs,
      switchMargin: margin,
      minHoldMs: hold,
      decisions,
      switches,
      actions: catalogue.map(action => action.id)
    };
  }

  return Object.freeze({ decide, reset, snapshot });
}

/**
 * Branche un agent WarAI sur le planificateur WARAI.01 : une phase
 * perception (prioritaire) nourrit la mémoire, une phase décision choisit
 * l'action, l'écrit dans le blackboard sous « warai.action » et l'applique
 * via le rappel du projet. Le planificateur garde la main sur le rythme et
 * le budget ; WarAI ne tourne jamais hors de son tick.
 */
export function registerWarAIAgent(core, {
  id,
  factionId = null,
  blackboard = createBlackboard(),
  perception = createPerceptionMemory(),
  brain,
  sense = null,
  context = null,
  apply = null,
  perceptionHz = 10,
  decisionHz = 5
} = {}) {
  if (!core || typeof core.register !== 'function' || typeof core.unregister !== 'function') {
    throw new Error('WarAI agent needs a cognitive core');
  }
  const agentId = cleanId(id, 'agent');
  if (!brain || typeof brain.decide !== 'function') {
    throw new Error(`WarAI agent ${agentId} needs a utility brain`);
  }
  const perceptionId = `${agentId}:perception`;
  const decisionId = `${agentId}:decision`;
  // Deterministic phase stagger (WARAI.07 audit): every agent used to
  // perceive and decide on the same frame, bursting the frame budget.
  let hash = 0;
  for (const char of agentId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const perceptionIntervalMs = 1000 / Math.max(0.1, finite(perceptionHz, 10));
  const decisionIntervalMs = 1000 / Math.max(0.1, finite(decisionHz, 5));
  const perceptionDelayMs = hash % perceptionIntervalMs;
  const decisionDelayMs = perceptionDelayMs + decisionIntervalMs / 2;
  let lastDecision = null;

  // Same priority for both phases: the scheduler then runs the oldest due
  // phase first. Perception outranking decision starved every decision at
  // 300 agents (perception backlog never cleared inside the frame budget).
  core.register({
    id: perceptionId,
    frequencyHz: perceptionHz,
    initialDelayMs: perceptionDelayMs,
    priority: 10,
    phase: 'perception',
    tick(ctx) {
      const now = finite(ctx?.elapsedMs, 0);
      perception.prune(now);
      blackboard.prune(now);
      if (typeof sense === 'function') {
        const observed = sense(ctx) ?? [];
        for (const contact of observed) perception.observe(contact, now);
      }
    }
  });
  try {
    core.register({
      id: decisionId,
      frequencyHz: decisionHz,
      initialDelayMs: decisionDelayMs,
      priority: 10,
      phase: 'decision',
      tick(ctx) {
        const now = finite(ctx?.elapsedMs, 0);
        // One contact list per decision, shared with the project context:
        // listing (map + sort) three times per agent per decision was a
        // top cost at 300 agents (WARAI.07 audit).
        const contacts = perception.list(now);
        const extra = typeof context === 'function' ? (context(ctx, contacts) ?? {}) : {};
        const decision = brain.decide({
          ...extra,
          agentId,
          factionId,
          contacts,
          facts: blackboard.snapshot(now)
        }, now);
        lastDecision = decision;
        blackboard.set('warai.action', decision.id, {
          nowMs: now,
          confidence: decision.score,
          source: agentId
        });
        if (typeof apply === 'function') apply(decision, ctx);
      }
    });
  } catch (error) {
    core.unregister(perceptionId);
    throw error;
  }

  function unregister() {
    const removedPerception = core.unregister(perceptionId);
    const removedDecision = core.unregister(decisionId);
    return removedPerception || removedDecision;
  }

  function snapshot(nowMs = 0) {
    return {
      id: agentId,
      factionId,
      contacts: perception.list(nowMs),
      facts: blackboard.snapshot(nowMs),
      brain: typeof brain.snapshot === 'function' ? brain.snapshot() : null,
      lastDecision
    };
  }

  return Object.freeze({ id: agentId, factionId, blackboard, perception, brain, unregister, snapshot });
}
