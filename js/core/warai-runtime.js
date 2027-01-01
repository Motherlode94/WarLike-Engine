// WarAI — branchement Inspector + Play (WARAI.03).
//
// Pose un composant « WarAI Agent » sur une unité : pendant Play, le runtime
// perçoit les unités actives dans la portée, retient leur dernière position
// connue (WARAI.02), choisit une action par utilité et l'applique via le
// Nav Mesh Agent de l'objet quand il en a un. Même code pour toutes les
// factions : la faction ne sert qu'à classer allié/hostile, jamais à donner
// un avantage. Sans Nav Mesh Agent, la décision reste lisible sur l'objet
// (_waraiAction) pour les scripts, mais rien ne bouge tout seul.

import {createCognitiveCore} from './cognitive-core.js';
import {createPerceptionMemory,createUtilityBrain,registerWarAIAgent} from './warai-agent.js';
import {agentPoint, resetAgentPath, setAgentDestination} from './nav-mesh-agent.js';
import {inheritedInactiveIds} from './active-hierarchy.js';

const PX = 64; // 64 scene pixels = 1 m, as in nav-mesh-agent.js.
const finite = (/** @type {any} */ value, /** @type {number} */ fallback = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (/** @type {number} */ value, /** @type {number} */ min, /** @type {number} */ max) =>
  Math.min(max, Math.max(min, value));
const clamp01 = (/** @type {any} */ value) => clamp(finite(value, 0), 0, 1);

export const defaultWarAIAgent = () => ({
  enabled: true,
  factionId: '',
  perceptionRangeM: 60,
  perceptionHz: 10,
  decisionHz: 5,
  memorySeconds: 8,
  preferredRangeM: 25,
  retreatDistanceM: 20,
  retreatBelowHealth: 0.25,
  holdWeight: 0.3,
  engageWeight: 0.9,
  retreatWeight: 0.95,
  switchMargin: 0.08,
  minHoldMs: 1000
});

export const warAIAgentLabels = Object.freeze({
  enabled: 'Actif',
  factionId: 'Faction (vide = RTSUnitIdentity)',
  perceptionRangeM: 'Portée de perception (m)',
  perceptionHz: 'Perception (Hz)',
  decisionHz: 'Décision (Hz)',
  memorySeconds: 'Mémoire des contacts (s)',
  preferredRangeM: 'Distance d’engagement préférée (m)',
  retreatDistanceM: 'Distance de repli (m)',
  retreatBelowHealth: 'Repli sous santé (0–1)',
  holdWeight: 'Poids · Tenir',
  engageWeight: 'Poids · Engager',
  retreatWeight: 'Poids · Replier',
  switchMargin: 'Marge de bascule (0–1)',
  minHoldMs: 'Durée minimale d’action (ms)'
});

function normalizeConfig(/** @type {any} */ component) {
  const d = defaultWarAIAgent();
  const c = component && typeof component === 'object' ? component : {};
  return {
    enabled: c.enabled !== false,
    factionId: typeof c.factionId === 'string' || Number.isFinite(Number(c.factionId)) && c.factionId !== ''
      ? String(c.factionId).trim()
      : '',
    perceptionRangeM: clamp(finite(c.perceptionRangeM, d.perceptionRangeM), 0, 2000),
    perceptionHz: clamp(finite(c.perceptionHz, d.perceptionHz), 0.1, 60),
    decisionHz: clamp(finite(c.decisionHz, d.decisionHz), 0.1, 60),
    memorySeconds: clamp(finite(c.memorySeconds, d.memorySeconds), 0.1, 600),
    preferredRangeM: clamp(finite(c.preferredRangeM, d.preferredRangeM), 0, 2000),
    retreatDistanceM: clamp(finite(c.retreatDistanceM, d.retreatDistanceM), 0, 2000),
    retreatBelowHealth: clamp01(c.retreatBelowHealth ?? d.retreatBelowHealth),
    holdWeight: clamp01(c.holdWeight ?? d.holdWeight),
    engageWeight: clamp01(c.engageWeight ?? d.engageWeight),
    retreatWeight: clamp01(c.retreatWeight ?? d.retreatWeight),
    switchMargin: clamp01(c.switchMargin ?? d.switchMargin),
    minHoldMs: clamp(finite(c.minHoldMs, d.minHoldMs), 0, 60000)
  };
}

function scriptValues(/** @type {any} */ entity, /** @type {string} */ name) {
  const scripts = Array.isArray(entity?.warScripts) ? entity.warScripts : [];
  const script = scripts.find(s => s && s.enabled !== false &&
    (s.name === name || s.name === `${name}.wls`));
  return script && script.values && typeof script.values === 'object' ? script.values : null;
}

/** Faction of an entity: explicit component value, then RTSUnitIdentity, then a plain field. */
export function warAIFactionId(/** @type {any} */ entity, /** @type {any} */ component = entity?.waraiAgent) {
  const explicit = component && typeof component === 'object' ? component.factionId : '';
  if (explicit !== '' && explicit !== null && explicit !== undefined && String(explicit).trim() !== '') {
    return String(explicit).trim();
  }
  const identity = scriptValues(entity, 'RTSUnitIdentity');
  if (identity && identity.factionId !== undefined && identity.factionId !== null && identity.factionId !== '') {
    return String(identity.factionId).trim();
  }
  if (entity && entity.factionId !== undefined && entity.factionId !== null && entity.factionId !== '') {
    return String(entity.factionId).trim();
  }
  return null;
}

/** Health ratio when the scene exposes one; null when unknown (never guessed). */
export function warAIHealth01(/** @type {any} */ entity) {
  if (Number.isFinite(Number(entity?.health01))) return clamp01(entity.health01);
  const health = scriptValues(entity, 'RTSUnitHealth');
  if (health) {
    if (health.defeated === true) return 0;
    const max = finite(health.maxHealth, 0);
    const current = finite(health.health, 0);
    // health stays 0 in authored values until Start fills it: unknown, not dead.
    if (max > 0 && current > 0) return clamp01(current / max);
    return null;
  }
  const max = finite(entity?.maxHealth, 0);
  if (max > 0 && Number.isFinite(Number(entity?.health))) return clamp01(Number(entity.health) / max);
  return null;
}

function isAlive(/** @type {any} */ entity) {
  const identity = scriptValues(entity, 'RTSUnitIdentity');
  if (identity && identity.alive === false) return false;
  const health = scriptValues(entity, 'RTSUnitHealth');
  if (health && health.defeated === true) return false;
  return true;
}

function positionM(/** @type {any} */ entity, /** @type {string} */ mode) {
  const point = agentPoint(entity, mode);
  return {
    x: point.x / PX,
    y: point.y / PX,
    z: mode === '3d' ? finite(entity?.elevation3d, 0) : 0
  };
}

function nearestHostile(/** @type {any[]} */ contacts, /** @type {any} */ factionId, /** @type {any} */ selfPosition) {
  if (!factionId || !selfPosition) return null;
  let best = null;
  for (const contact of contacts || []) {
    if (!contact?.position || !contact.factionId || contact.factionId === factionId) continue;
    const distanceM = Math.hypot(
      contact.position.x - selfPosition.x,
      contact.position.y - selfPosition.y
    );
    if (!best || distanceM < best.distanceM) best = {...contact, distanceM};
  }
  return best;
}

/**
 * One WarAI runtime for a Play session. tick() is called by the Play frame
 * (runtime-session); outside Play nothing runs and no memory is kept.
 */
export function createWarAIRuntime({budgetMs = 4, setDestination = setAgentDestination, resetPath = resetAgentPath} = {}) {
  const core = createCognitiveCore({budgetMs});
  /** @type {Map<any, any>} */
  const records = new Map();
  let elapsedMs = 0;

  function forget(/** @type {any} */ entity) {
    const record = records.get(entity);
    if (!record) return false;
    record.agent?.unregister();
    records.delete(entity);
    delete entity._waraiAction;
    delete entity._waraiScore;
    delete entity._waraiTargetId;
    return true;
  }

  function sense(/** @type {any} */ record, /** @type {any[]} */ entities, /** @type {string} */ mode, /** @type {Set<any>} */ inactive) {
    const self = record.entity;
    const config = record.config;
    const origin = positionM(self, mode);
    const contacts = [];
    for (const other of entities) {
      if (!other || other === self || other.enabled === false || other._sequenceDestroyed) continue;
      if (inactive.has(other.id)) continue;
      const factionId = warAIFactionId(other);
      if (!factionId || !isAlive(other)) continue;
      const position = positionM(other, mode);
      const distanceM = Math.hypot(position.x - origin.x, position.y - origin.y);
      if (distanceM > config.perceptionRangeM) continue;
      contacts.push({
        id: String(other.id),
        kind: factionId === record.factionId ? 'ally' : 'hostile',
        factionId,
        position
      });
    }
    return contacts;
  }

  function apply(/** @type {any} */ record, /** @type {any} */ decision, /** @type {any[]} */ entities, /** @type {string} */ mode) {
    const entity = record.entity;
    const config = record.config;
    const hostile = nearestHostile(
      record.agent ? record.agent.perception.list(elapsedMs) : [],
      record.factionId,
      positionM(entity, mode)
    );
    entity._waraiAction = decision.id;
    entity._waraiScore = decision.score;
    entity._waraiTargetId = hostile ? hostile.id : null;
    if (!entity.navMeshAgent || entity.navMeshAgent.enabled === false) return;

    if (decision.id === 'hold' || !hostile) {
      if (decision.switched && record.lastDestinationKey !== null) {
        resetPath(entity);
        record.lastDestinationKey = null;
      }
      return;
    }
    const origin = positionM(entity, mode);
    const dx = hostile.position.x - origin.x;
    const dy = hostile.position.y - origin.y;
    const distanceM = Math.hypot(dx, dy) || 1;
    let targetM = null;
    if (decision.id === 'engage') {
      if (distanceM <= config.preferredRangeM) {
        if (record.lastDestinationKey !== null) {
          resetPath(entity);
          record.lastDestinationKey = null;
        }
        return;
      }
      const stopM = distanceM - config.preferredRangeM;
      targetM = {x: origin.x + dx / distanceM * stopM, y: origin.y + dy / distanceM * stopM};
    } else if (decision.id === 'retreat') {
      targetM = {
        x: origin.x - dx / distanceM * config.retreatDistanceM,
        y: origin.y - dy / distanceM * config.retreatDistanceM
      };
    }
    if (!targetM) return;
    // Replan only on a switch or a real target move: A* every decision tick
    // for every unit is exactly the cost WARAI must not add at 300 units.
    const key = `${decision.id}:${hostile.id}:${Math.round(targetM.x / 2)}:${Math.round(targetM.y / 2)}`;
    if (!decision.switched && key === record.lastDestinationKey) return;
    record.lastDestinationKey = key;
    setDestination(entities, entity, {x: targetM.x * PX, y: targetM.y * PX}, mode);
  }

  function register(/** @type {any} */ entity, /** @type {any} */ config, /** @type {any} */ factionId) {
    const record = {
      entity,
      config,
      factionId,
      signature: JSON.stringify({...config, factionId}),
      agent: null,
      lastDestinationKey: null,
      entities: [],
      mode: '3d',
      inactive: new Set()
    };
    const brain = createUtilityBrain({
      switchMargin: config.switchMargin,
      minHoldMs: config.minHoldMs,
      actions: [
        {id: 'hold', score: config.holdWeight},
        {
          id: 'engage',
          score: (/** @type {any} */ ctx) => nearestHostile(ctx.contacts, ctx.factionId, ctx.selfPosition)
            ? config.engageWeight
            : 0
        },
        {
          id: 'retreat',
          enabled: (/** @type {any} */ ctx) => ctx.health01 !== null && ctx.health01 <= config.retreatBelowHealth,
          score: (/** @type {any} */ ctx) => nearestHostile(ctx.contacts, ctx.factionId, ctx.selfPosition)
            ? config.retreatWeight
            : 0
        }
      ]
    });
    record.agent = registerWarAIAgent(core, {
      id: `warai:${entity.id}`,
      factionId,
      perception: createPerceptionMemory({memoryMs: config.memorySeconds * 1000}),
      brain,
      perceptionHz: config.perceptionHz,
      decisionHz: config.decisionHz,
      sense: () => sense(record, record.entities, record.mode, record.inactive),
      context: () => ({
        selfPosition: positionM(entity, record.mode),
        health01: warAIHealth01(entity)
      }),
      apply: (/** @type {any} */ decision) => apply(record, decision, record.entities, record.mode)
    });
    records.set(entity, record);
    return record;
  }

  function tick(/** @type {any[]} */ entities, /** @type {number} */ dtSeconds, {mode = '3d'} = {}) {
    if (!Array.isArray(entities)) return {agents: 0, processed: 0};
    const dtMs = clamp(finite(dtSeconds, 0) * 1000, 0, 250);
    if (records.size === 0 && !entities.some(entity => entity?.waraiAgent)) {
      return {agents: 0, processed: 0};
    }
    const inactive = inheritedInactiveIds(entities);
    const present = new Set();
    for (const entity of entities) {
      if (!entity || !entity.waraiAgent || entity.enabled === false || entity._sequenceDestroyed) continue;
      if (inactive.has(entity.id)) continue;
      const config = normalizeConfig(entity.waraiAgent);
      if (!config.enabled) continue;
      const factionId = warAIFactionId(entity, config);
      const signature = JSON.stringify({...config, factionId});
      let record = records.get(entity);
      if (record && record.signature !== signature) {
        forget(entity);
        record = null;
      }
      if (!record) record = register(entity, config, factionId);
      record.entities = entities;
      record.mode = mode === '2d' ? '2d' : '3d';
      record.inactive = inactive;
      present.add(entity);
    }
    for (const entity of [...records.keys()]) {
      if (!present.has(entity)) forget(entity);
    }
    if (dtMs <= 0 || records.size === 0) return {agents: records.size, processed: 0};
    elapsedMs += dtMs;
    const result = core.tick(dtMs, {entities, mode});
    return {agents: records.size, processed: result.processed, elapsedMs};
  }

  function reset() {
    for (const entity of [...records.keys()]) forget(entity);
    core.reset();
    elapsedMs = 0;
  }

  function snapshot() {
    return {
      elapsedMs,
      agents: [...records.values()].map(record => ({
        entityId: record.entity.id,
        factionId: record.factionId,
        action: record.entity._waraiAction ?? null,
        targetId: record.entity._waraiTargetId ?? null,
        contacts: record.agent ? record.agent.perception.list(elapsedMs).length : 0
      }))
    };
  }

  return Object.freeze({tick, reset, snapshot});
}

const playRuntime = createWarAIRuntime();

/** Called by the Play frame; a scene without WarAI Agent costs one scan. */
export function updateWarAI(/** @type {any[]} */ entities, /** @type {number} */ dtSeconds, mode = '3d') {
  return playRuntime.tick(entities, dtSeconds, {mode});
}

/** Called when Play stops: memories and decisions never leak into the editor. */
export function resetWarAI() {
  playRuntime.reset();
}

export function warAISnapshot() {
  return playRuntime.snapshot();
}
