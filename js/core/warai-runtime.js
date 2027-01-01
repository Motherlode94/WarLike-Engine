// @ts-nocheck
// WarAI — branchement Inspector + Play (WARAI.03 + WARAI.04).
//
// Pose un composant « WarAI Agent » sur une unité : pendant Play, le runtime
// perçoit les unités actives dans la portée ET en ligne de vue (segment
// œil -> torse contre les colliders solides, WARAI.04), retient leur
// dernière position connue (WARAI.02), choisit une action par utilité
// (Tenir / Engager / Couvert / Replier) et l'applique via le Nav Mesh Agent
// de l'objet quand il en a un. Le tir (hitscan) n'a lieu que ligne de vue
// dégagée et à portée ; le couvert est un point derrière un décor tagué,
// invisible depuis l'hostile. Même code pour toutes les factions : la
// faction ne sert qu'à classer allié/hostile, jamais à donner un avantage.
// Sans Nav Mesh Agent, la décision reste lisible sur l'objet (_waraiAction)
// pour les scripts, mais rien ne bouge tout seul.

import {createCognitiveCore} from './cognitive-core.js';
import {createPerceptionMemory,createUtilityBrain,registerWarAIAgent} from './warai-agent.js';
import {agentPoint, resetAgentPath, setAgentDestination} from './nav-mesh-agent.js';
import {inheritedInactiveIds} from './active-hierarchy.js';
import {collisionBox3d, segmentBox3d, solidBody3d} from './collision-3d.js';
import {defaultWarAIAgent,warAIAgentLabels} from './warai-component.js';
export {defaultWarAIAgent,warAIAgentLabels};

const PX = 64; // 64 scene pixels = 1 m, as in nav-mesh-agent.js.
const finite = (/** @type {any} */ value, /** @type {number} */ fallback = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (/** @type {number} */ value, /** @type {number} */ min, /** @type {number} */ max) =>
  Math.min(max, Math.max(min, value));
const clamp01 = (/** @type {any} */ value) => clamp(finite(value, 0), 0, 1);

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
    minHoldMs: clamp(finite(c.minHoldMs, d.minHoldMs), 0, 60000),
    requireLineOfSight: c.requireLineOfSight !== false,
    eyeHeightM: clamp(finite(c.eyeHeightM, d.eyeHeightM), 0, 100),
    aimHeightM: clamp(finite(c.aimHeightM, d.aimHeightM), 0, 100),
    unitsBlockSight: c.unitsBlockSight === true,
    fireEnabled: c.fireEnabled !== false,
    fireRangeM: clamp(finite(c.fireRangeM, d.fireRangeM), 0, 2000),
    fireIntervalSeconds: clamp(finite(c.fireIntervalSeconds, d.fireIntervalSeconds), 0.05, 600),
    fireDamage: clamp(finite(c.fireDamage, d.fireDamage), 0, 100000),
    coverEnabled: c.coverEnabled !== false,
    coverTag: typeof c.coverTag === 'string' && c.coverTag.trim() ? c.coverTag.trim() : d.coverTag,
    coverSearchRangeM: clamp(finite(c.coverSearchRangeM, d.coverSearchRangeM), 0, 2000),
    coverStandOffM: clamp(finite(c.coverStandOffM, d.coverStandOffM), 0, 100),
    coverBelowHealth: clamp01(c.coverBelowHealth ?? d.coverBelowHealth),
    coverHoldSeconds: clamp(finite(c.coverHoldSeconds, d.coverHoldSeconds), 0, 600),
    coverWeight: clamp01(c.coverWeight ?? d.coverWeight)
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

function centerPx(entity, mode) {
  const point = agentPoint(entity, mode);
  return {x: point.x, y: point.y};
}

/**
 * Line of sight eye -> chest against solid colliders (WARAI.04), reusing
 * the engine AABB segment test. Units do not block unless asked; terrain
 * heightfields are ground, not walls, and never block. A blocker the eye
 * already stands inside (posted at cover) does not block either.
 */
export function warAIHasLineOfSight(entities, from, to, {
  mode = '3d', inactive = new Set(), unitsBlockSight = false,
  eyeHeightM = 1.5, aimHeightM = 1.4
} = {}) {
  if (!Array.isArray(entities) || !from || !to) return false;
  const a = centerPx(from, mode);
  const b = centerPx(to, mode);
  const eye = {x: a.x, y: a.y, z: (finite(from.elevation3d, 0) + eyeHeightM) * PX};
  const chest = {x: b.x, y: b.y, z: (finite(to.elevation3d, 0) + aimHeightM) * PX};
  for (const other of entities) {
    if (!other || other === from || other === to || other.enabled === false) continue;
    if (other._sequenceDestroyed || inactive.has(other.id)) continue;
    if (!unitsBlockSight && warAIFactionId(other)) continue;
    if (mode === '3d') {
      if (other.terrainHeightfield || !solidBody3d(other)) continue;
      const t = segmentBox3d(eye, chest, collisionBox3d(other));
      if (t !== null && t > 0.01 && t < 0.999) return false;
    } else {
      if (other.solid2d !== true) continue;
      const box = {x: finite(other.x), y: finite(other.y), z: -1e9,
        w: Math.max(1, finite(other.w, 32)), d: Math.max(1, finite(other.h, 32)), h: 2e9};
      const t = segmentBox3d(eye, chest, box);
      if (t !== null && t > 0.01 && t < 0.999) return false;
    }
  }
  return true;
}

/**
 * Apply hitscan damage to whatever health the scene exposes, in order:
 * RTSUnitHealth script fields, health01, health/maxHealth. A target with
 * no health system only records the hit: WarAI invents no death.
 */
export function warAIApplyDamage(target, damage) {
  const amount = Math.max(0, finite(damage, 0));
  if (!target || amount <= 0) return false;
  target._waraiDamageTaken = finite(target._waraiDamageTaken, 0) + amount;
  const scripts = Array.isArray(target.warScripts) ? target.warScripts : [];
  const script = scripts.find(s => s && s.enabled !== false &&
    (s.name === 'RTSUnitHealth' || s.name === 'RTSUnitHealth.wls'));
  if (script) {
    const fields = script.runtime && script.runtime.fields && typeof script.runtime.fields === 'object'
      ? script.runtime.fields
      : (script.values && typeof script.values === 'object' ? script.values : null);
    if (fields) {
      if (fields.defeated === true) return false;
      const max = Math.max(1, finite(fields.maxHealth, 100));
      // Authored health stays 0 until Start fills it: start from full.
      const current = finite(fields.health, 0) > 0 ? finite(fields.health, 0) : max;
      fields.health = Math.max(0, current - amount);
      fields.totalDamageReceived = finite(fields.totalDamageReceived, 0) + amount;
      if (fields.health <= 0) fields.defeated = true;
      return true;
    }
  }
  if (Number.isFinite(Number(target.health01))) {
    const max = Math.max(1, finite(target.maxHealth, 100));
    target.health01 = clamp01(Number(target.health01) - amount / max);
    return true;
  }
  if (Number.isFinite(Number(target.health)) && finite(target.maxHealth, 0) > 0) {
    target.health = Math.max(0, Number(target.health) - amount);
    return true;
  }
  return false;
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
    delete entity._waraiLineOfSightClear;
    delete entity._waraiShotsFired;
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
      const visible = !config.requireLineOfSight || warAIHasLineOfSight(entities, self, other, {
        mode, inactive, unitsBlockSight: config.unitsBlockSight,
        eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
      });
      contacts.push({
        id: String(other.id),
        kind: factionId === record.factionId ? 'ally' : 'hostile',
        factionId,
        position,
        visible,
        entity: other
      });
    }
    record.currentContacts = contacts;
    const seenHostile = contacts.some(c => c.kind === 'hostile' && c.visible);
    self._waraiLineOfSightClear = seenHostile;
    // Only what is actually seen feeds the memory: a wall stops perception,
    // the last known position then ages and is forgotten (WARAI.02).
    return contacts.filter(c => c.visible).map(({entity: _entity, ...contact}) => contact);
  }

  // Best stand point behind a tagged cover decor: near, not inside the
  // decor, and invisible from the hostile when possible (same scoring as
  // the RTSUnitCombat script, so both systems agree on what cover is).
  function findCoverPoint(record, hostile, entities, mode, inactive) {
    const config = record.config;
    if (!config.coverEnabled || !hostile) return null;
    const origin = positionM(record.entity, mode);
    let best = null;
    for (const cover of entities) {
      if (!cover || cover === record.entity || cover.enabled === false) continue;
      if (cover._sequenceDestroyed || inactive.has(cover.id)) continue;
      if (cover.tag !== config.coverTag) continue;
      const center = positionM(cover, mode);
      const dx = center.x - hostile.position.x;
      const dy = center.y - hostile.position.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.01) continue;
      const stand = {
        x: center.x + dx / length * config.coverStandOffM,
        y: center.y + dy / length * config.coverStandOffM
      };
      const travelM = Math.hypot(stand.x - origin.x, stand.y - origin.y);
      if (travelM > config.coverSearchRangeM || travelM < 0.8) continue;
      const halfW = Math.max(1, finite(cover.w, 32)) / PX / 2 + 0.2;
      const halfD = Math.max(1, finite(mode === '3d' ? cover.depth3d : cover.h, finite(cover.h, 32))) / PX / 2 + 0.2;
      if (Math.abs(stand.x - center.x) < halfW && Math.abs(stand.y - center.y) < halfD) continue;
      const hostileEntity = hostile.entity || entities.find(e => e && String(e.id) === String(hostile.id));
      const probe = {id: '__warai_cover_probe__', x: stand.x * PX - PX / 2, y: stand.y * PX - PX / 2,
        w: PX, h: PX, depth3d: PX, elevation3d: finite(record.entity.elevation3d, 0)};
      const hidden = !!hostileEntity && !warAIHasLineOfSight(entities, probe, hostileEntity, {
        mode, inactive, unitsBlockSight: config.unitsBlockSight,
        eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
      });
      const score = travelM + (hidden ? 0 : 4);
      if (!best || score < best.score) best = {...stand, score, hidden, coverId: String(cover.id)};
    }
    return best;
  }

  function tryFire(record, entities, mode, inactive) {
    const entity = record.entity;
    const config = record.config;
    if (!config.fireEnabled || elapsedMs < record.nextShotAtMs) return false;
    const action = entity._waraiAction;
    if (action !== 'hold' && action !== 'engage' && action !== 'cover') return false;
    const origin = positionM(entity, mode);
    let target = null;
    for (const contact of record.currentContacts || []) {
      if (contact.kind !== 'hostile' || !contact.visible || !contact.entity) continue;
      const other = contact.entity;
      if (other.enabled === false || other._sequenceDestroyed || inactive.has(other.id)) continue;
      if (!isAlive(other)) continue;
      const position = positionM(other, mode);
      const distanceM = Math.hypot(position.x - origin.x, position.y - origin.y);
      if (distanceM > config.fireRangeM) continue;
      if (!target || distanceM < target.distanceM) target = {entity: other, distanceM};
    }
    if (!target) return false;
    // Line of sight is rechecked at the shot, never from memory.
    if (config.requireLineOfSight && !warAIHasLineOfSight(entities, entity, target.entity, {
      mode, inactive, unitsBlockSight: config.unitsBlockSight,
      eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
    })) return false;
    record.nextShotAtMs = elapsedMs + config.fireIntervalSeconds * 1000;
    entity._waraiShotsFired = finite(entity._waraiShotsFired, 0) + 1;
    entity._waraiLastShotAtMs = elapsedMs;
    target.entity._waraiLastHitAtMs = elapsedMs;
    target.entity._waraiLastHitById = String(entity.id);
    warAIApplyDamage(target.entity, config.fireDamage);
    return true;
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
    } else if (decision.id === 'cover' && record.coverPoint) {
      targetM = {x: record.coverPoint.x, y: record.coverPoint.y};
    } else if (decision.id === 'retreat') {
      targetM = {
        x: origin.x - dx / distanceM * config.retreatDistanceM,
        y: origin.y - dy / distanceM * config.retreatDistanceM
      };
    }
    if (!targetM) return;
    // Replan only on a switch or a real target move: A* every decision tick
    // for every unit is exactly the cost WARAI must not add at 300 units.
    const key = `${decision.id}:${hostile.id}:${Math.round(targetM.x)}:${Math.round(targetM.y)}`;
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
      currentContacts: [],
      coverPoint: null,
      nextShotAtMs: 0,
      lastHealth01: null,
      lastDamagedAtMs: -Infinity,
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
          id: 'cover',
          enabled: (/** @type {any} */ ctx) => ctx.coverAvailable === true,
          score: (/** @type {any} */ ctx) => ctx.underFire || (ctx.health01 !== null && ctx.health01 <= config.coverBelowHealth)
            ? config.coverWeight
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
      context: () => {
        const health01 = warAIHealth01(entity);
        if (health01 !== null && record.lastHealth01 !== null && health01 < record.lastHealth01 - 1e-9) {
          record.lastDamagedAtMs = elapsedMs;
        }
        if (health01 !== null) record.lastHealth01 = health01;
        const lastHitAtMs = finite(entity._waraiLastHitAtMs, -Infinity);
        const underFire = elapsedMs - Math.max(record.lastDamagedAtMs, lastHitAtMs) <= config.coverHoldSeconds * 1000;
        const hostile = nearestHostile(
          record.agent ? record.agent.perception.list(elapsedMs) : [],
          record.factionId,
          positionM(entity, record.mode)
        );
        record.coverPoint = findCoverPoint(record, hostile, record.entities, record.mode, record.inactive);
        return {
          selfPosition: positionM(entity, record.mode),
          health01,
          underFire,
          coverAvailable: !!record.coverPoint && !!hostile &&
            (underFire || (health01 !== null && health01 <= config.coverBelowHealth))
        };
      },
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
    for (const record of records.values()) tryFire(record, entities, record.mode, inactive);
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
        contacts: record.agent ? record.agent.perception.list(elapsedMs).length : 0,
        visibleContacts: (record.currentContacts || []).filter(c => c.visible).length,
        lineOfSightClear: record.entity._waraiLineOfSightClear === true,
        shotsFired: finite(record.entity._waraiShotsFired, 0),
        coverPoint: record.coverPoint ? {x: record.coverPoint.x, y: record.coverPoint.y} : null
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
