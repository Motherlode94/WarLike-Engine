
const MAX_AGENTS = 4096;

export const CognitiveStatus = Object.freeze({
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  ERROR: 'error'
});

function finiteNumber(value, fallback = 0) {
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}

function normalizeInterval(agent) {
  if (Number.isFinite(Number(agent.intervalMs)) && Number(agent.intervalMs) > 0) {
    return Math.max(0.001, Number(agent.intervalMs));
  }
  if (Number.isFinite(Number(agent.frequencyHz)) && Number(agent.frequencyHz) > 0) {
    return 1000 / Number(agent.frequencyHz);
  }
  return 100;
}

export function createCognitiveCore({
  maxAgents = MAX_AGENTS,
  budgetMs = 4,
  onError = undefined
} = {}) {
  const agents = new Map();
  let elapsed = 0;
  let frame = 0;
  let status = CognitiveStatus.IDLE;

  function register(definition) {
    if (!definition || typeof definition !== 'object') throw new Error('Invalid cognitive agent');
    const id = typeof definition.id === 'string' ? definition.id.trim() : '';
    if (!id || id.length > 128) throw new Error('Invalid cognitive agent id');
    if (agents.has(id)) throw new Error(`Duplicate cognitive agent: ${id}`);
    if (agents.size >= (finiteNumber(maxAgents, MAX_AGENTS) || MAX_AGENTS)) {
      throw new Error('Cognitive agent limit reached');
    }
    if (typeof definition.tick !== 'function') throw new Error(`Cognitive agent ${id} has no tick function`);
    const agent = {
      id,
      tick: definition.tick,
      intervalMs: normalizeInterval(definition),
      priority: finiteNumber(definition.priority, 0),
      budgetMs: definition.budgetMs === undefined ? finiteNumber(budgetMs, 4) : finiteNumber(definition.budgetMs, 0),
      phase: typeof definition.phase === 'string' && definition.phase ? definition.phase : 'update',
      enabled: definition.enabled !== false,
      nextTickMs: elapsed + (Number.isFinite(Number(definition.initialDelayMs))
        ? Math.max(0, Number(definition.initialDelayMs))
        : normalizeInterval(definition)),
      lastTickMs: null,
      lastDurationMs: 0,
      executions: 0,
      errors: 0
    };
    agents.set(id, agent);
    return id;
  }

  function unregister(id) {
    return agents.delete(id);
  }

  function setEnabled(id, enabled = true) {
    const agent = agents.get(id);
    if (!agent) return false;
    agent.enabled = Boolean(enabled);
    if (agent.enabled) agent.nextTickMs = elapsed;
    return true;
  }

  function update(definition) {
    if (!definition || typeof definition !== 'object') return false;
    const id = typeof definition.id === 'string' ? definition.id : '';
    const agent = agents.get(id);
    if (!agent) return false;
    if (definition.tick !== undefined) {
      if (typeof definition.tick !== 'function') throw new Error(`Cognitive agent ${id} has no tick function`);
      agent.tick = definition.tick;
    }
    if (definition.intervalMs !== undefined || definition.frequencyHz !== undefined) {
      agent.intervalMs = normalizeInterval(definition);
    }
    if (definition.priority !== undefined) agent.priority = finiteNumber(definition.priority, 0);
    if (definition.budgetMs !== undefined) agent.budgetMs = Math.max(0, finiteNumber(definition.budgetMs, 0));
    if (definition.phase !== undefined) agent.phase = typeof definition.phase === 'string' && definition.phase ? definition.phase : 'update';
    if (definition.enabled !== undefined) agent.enabled = Boolean(definition.enabled);
    return true;
  }

  function tick(dt, context = {}) {
    if (status === CognitiveStatus.PAUSED) return { processed: 0, elapsed, frame };
    const delta = finiteNumber(dt, 0);
    if (delta <= 0) return { processed: 0, elapsed, frame };
    elapsed += delta;
    frame++;
    status = CognitiveStatus.RUNNING;
    const due = [...agents.values()]
      .filter(agent => agent.enabled && agent.nextTickMs <= elapsed)
      .sort((a, b) => b.priority - a.priority || a.nextTickMs - b.nextTickMs || a.id.localeCompare(b.id));
    const coreBudget = finiteNumber(budgetMs, 4);
    const budgetStart = Date.now();
    let processed = 0;
    let skipped = 0;
    for (const agent of due) {
      const agentBudget = agent.budgetMs >= 0 ? agent.budgetMs : coreBudget;
      if (coreBudget > 0 && Date.now() - budgetStart >= coreBudget) {
        skipped += due.length - processed;
        break;
      }
      if (agentBudget > 0 && Date.now() - budgetStart >= agentBudget) {
        skipped++;
        continue;
      }
      const started = Date.now();
      try {
        agent.tick({
          ...context,
          agentId: agent.id,
          elapsedMs: elapsed,
          frame,
          deltaMs: delta
        });
        agent.errors = 0;
      } catch (error) {
        agent.errors++;
        status = CognitiveStatus.ERROR;
        if (typeof onError === 'function') onError(error, agent, context);
      }
      agent.executions++;
      agent.lastTickMs = elapsed;
      agent.lastDurationMs = Date.now() - started;
      agent.nextTickMs = elapsed + agent.intervalMs;
      processed++;
    }
    if (status === CognitiveStatus.ERROR && typeof onError !== 'function') status = CognitiveStatus.IDLE;
    else if (status === CognitiveStatus.RUNNING) status = CognitiveStatus.IDLE;
    return { processed, skipped, elapsed, frame };
  }

  function pause() {
    status = CognitiveStatus.PAUSED;
  }

  function resume() {
    if (status === CognitiveStatus.PAUSED) status = CognitiveStatus.IDLE;
  }

  function reset() {
    elapsed = 0;
    frame = 0;
    status = CognitiveStatus.IDLE;
    for (const agent of agents.values()) {
      agent.nextTickMs = agent.intervalMs;
      agent.lastTickMs = null;
      agent.lastDurationMs = 0;
      agent.executions = 0;
      agent.errors = 0;
    }
  }

  function snapshot() {
    return {
      status,
      elapsedMs: elapsed,
      frame,
      budgetMs: finiteNumber(budgetMs, 4),
      agents: [...agents.values()].map(agent => ({
        id: agent.id,
        intervalMs: agent.intervalMs,
        priority: agent.priority,
        budgetMs: agent.budgetMs,
        phase: agent.phase,
        enabled: agent.enabled,
        nextTickMs: agent.nextTickMs,
        lastTickMs: agent.lastTickMs,
        lastDurationMs: agent.lastDurationMs,
        executions: agent.executions,
        errors: agent.errors
      }))
    };
  }

  return Object.freeze({
    register,
    unregister,
    update,
    setEnabled,
    tick,
    pause,
    resume,
    reset,
    snapshot
  });
}

export const createCognitiveScheduler = createCognitiveCore;
