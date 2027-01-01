// @ts-nocheck
// WarAI — branchement Inspector + Play (WARAI.03 + WARAI.04 + WARAI.05).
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
// WARAI.05 : escouades (rôles chef/assaut/soutien/tireur, contacts partagés
// par radio, tir concentré, cohésion/regroupement, succession du chef) et
// suppression (monte sous le feu, décroît, ralentit le tir, pousse au
// couvert). L'API WarScript WarAI.* vit dans war-script-runtime.js.
// WARAI.06 : formations d'escouade (ligne/colonne/coin/grille, slots
// déterministes ancrés sur le chef) et couloirs de tir (jamais de tir à
// travers un allié ou un neutre). Nœuds WarNode dans logic-sequences.js.
// WARAI.08 : patrouille sur points Inspector (boucle ou aller-retour,
// attente à chaque point, interrompue par le combat), secours des blessés
// d'escouade (aller au blessé, soigner à portée, jamais ressusciter) et
// dispersion de tir (écart angulaire déterministe, croît avec la distance
// et la suppression ; 0° = ancien tir parfait).

import {createCognitiveCore} from './cognitive-core.js';
import {createPerceptionMemory,createUtilityBrain,registerWarAIAgent} from './warai-agent.js';
import {agentPoint, agentState, resetAgentPath, setAgentDestination} from './nav-mesh-agent.js';
import {setWarScriptLiveField, warScriptLiveFields, warScriptRuntime} from './war-script-runtime.js';
import {inheritedInactiveIds} from './active-hierarchy.js';
import {collisionBox3d, segmentBox3d, solidBody3d} from './collision-3d.js';
import {defaultWarAIAgent,warAIAgentLabels,warAIAgentOptions,warAISquadRoles,warAIFormations} from './warai-component.js';
export {defaultWarAIAgent,warAIAgentLabels,warAIAgentOptions,warAISquadRoles,warAIFormations};

const PX = 64; // 64 scene pixels = 1 m, as in nav-mesh-agent.js.
const finite = (/** @type {any} */ value, /** @type {number} */ fallback = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;
const clamp = (/** @type {number} */ value, /** @type {number} */ min, /** @type {number} */ max) =>
  Math.min(max, Math.max(min, value));
const clamp01 = (/** @type {any} */ value) => clamp(finite(value, 0), 0, 1);

/** Factions that are never hostile (WARAI.07 audit): civilians/neutrals. */
const NEUTRAL_FACTIONS = new Set(['neutral', 'civilian', 'none']);
export function warAIIsNeutralFaction(/** @type {any} */ factionId) {
  return factionId !== null && factionId !== undefined &&
    NEUTRAL_FACTIONS.has(String(factionId).trim().toLowerCase());
}

/** A unit-like entity even without a faction (blocks a firing lane). */
function isUnitLike(/** @type {any} */ entity) {
  return !!entity && (!!entity.waraiAgent || !!entity.navMeshAgent ||
    Number.isFinite(Number(entity.health01)) || Number.isFinite(Number(entity.health)) ||
    !!scriptValues(entity, 'RTSUnitIdentity') || !!scriptValues(entity, 'RTSUnitHealth'));
}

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
    coverWeight: clamp01(c.coverWeight ?? d.coverWeight),
    squadId: typeof c.squadId === 'string' || Number.isFinite(Number(c.squadId)) && c.squadId !== ''
      ? String(c.squadId).trim()
      : '',
    squadRole: warAISquadRoles.includes(c.squadRole) ? c.squadRole : d.squadRole,
    squadShareContacts: c.squadShareContacts !== false,
    squadRadioRangeM: clamp(finite(c.squadRadioRangeM, d.squadRadioRangeM), 0, 2000),
    squadCohesionM: clamp(finite(c.squadCohesionM, d.squadCohesionM), 0, 2000),
    squadWeight: clamp01(c.squadWeight ?? d.squadWeight),
    suppressionEnabled: c.suppressionEnabled !== false,
    suppressionPerHit: clamp01(c.suppressionPerHit ?? d.suppressionPerHit),
    suppressionDecayPerSecond: clamp(finite(c.suppressionDecayPerSecond, d.suppressionDecayPerSecond), 0, 10),
    suppressionThreshold: clamp01(c.suppressionThreshold ?? d.suppressionThreshold),
    suppressionFireSlowdown: clamp(finite(c.suppressionFireSlowdown, d.suppressionFireSlowdown), 0, 0.95),
    squadFormation: warAIFormations.includes(c.squadFormation) ? c.squadFormation : d.squadFormation,
    squadFormationSpacingM: clamp(finite(c.squadFormationSpacingM, d.squadFormationSpacingM), 0.5, 100),
    squadFormationWeight: clamp01(c.squadFormationWeight ?? d.squadFormationWeight),
    firingLaneEnabled: c.firingLaneEnabled !== false,
    firingLaneRadiusM: clamp(finite(c.firingLaneRadiusM, d.firingLaneRadiusM), 0, 20),
    patrolEnabled: c.patrolEnabled !== false,
    patrolPoints: typeof c.patrolPoints === 'string' ? c.patrolPoints : '',
    patrolLoop: c.patrolLoop !== false,
    patrolWaitSeconds: clamp(finite(c.patrolWaitSeconds, d.patrolWaitSeconds), 0, 600),
    patrolArriveM: clamp(finite(c.patrolArriveM, d.patrolArriveM), 0.1, 100),
    patrolWeight: clamp01(c.patrolWeight ?? d.patrolWeight),
    rescueEnabled: c.rescueEnabled !== false,
    rescueBelowHealth: clamp01(c.rescueBelowHealth ?? d.rescueBelowHealth),
    rescueRangeM: clamp(finite(c.rescueRangeM, d.rescueRangeM), 0, 2000),
    rescueReachM: clamp(finite(c.rescueReachM, d.rescueReachM), 0.1, 100),
    rescueHealPerSecond: clamp(finite(c.rescueHealPerSecond, d.rescueHealPerSecond), 0, 10),
    rescueWeight: clamp01(c.rescueWeight ?? d.rescueWeight),
    fireSpreadDegrees: clamp(finite(c.fireSpreadDegrees, d.fireSpreadDegrees), 0, 45),
    fireTargetRadiusM: clamp(finite(c.fireTargetRadiusM, d.fireTargetRadiusM), 0.01, 10)
  };
}

function scriptValues(/** @type {any} */ entity, /** @type {string} */ name) {
  const scripts = Array.isArray(entity?.warScripts) ? entity.warScripts : [];
  const script = scripts.find(s => s && s.enabled !== false &&
    (s.name === name || s.name === `${name}.wls`));
  if (!script) return null;
  // Live instance fields first: authored values keep health at 0 and
  // alive at its Inspector state, which made WarAI read a corpse at full
  // health (or a healthy unit at zero) for the whole Play session.
  const live = warScriptLiveFields(entity, name);
  if (live && typeof live === 'object') return live;
  if (script.runtime?.fields && typeof script.runtime.fields === 'object') return script.runtime.fields;
  return script.values && typeof script.values === 'object' ? script.values : null;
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

/** Squad of an entity: explicit component value, then RTSUnitIdentity. Null = solo. */
export function warAISquadId(/** @type {any} */ entity, /** @type {any} */ component = entity?.waraiAgent) {
  const explicit = component && typeof component === 'object' ? component.squadId : '';
  if (explicit !== '' && explicit !== null && explicit !== undefined && String(explicit).trim() !== '') {
    return String(explicit).trim();
  }
  const identity = scriptValues(entity, 'RTSUnitIdentity');
  // RTSUnitIdentity defaults squadId to 0 and squadName to "Alpha": only a
  // real squadKey, or a non-zero squad id, means the unit belongs to one.
  if (identity && typeof identity.squadKey === 'string' && identity.squadKey.trim() !== '') {
    return identity.squadKey.trim();
  }
  for (const key of ['squadId', 'squad']) {
    const value = identity?.[key];
    if (value !== undefined && value !== null && value !== '' && value !== 0 && value !== '0') {
      return String(value).trim();
    }
  }
  return null;
}

/** Deterministic role modifiers: same table for every faction (WARAI.05). */
export function warAIRoleModifiers(/** @type {string} */ role) {
  switch (role) {
    case 'assault': return {preferredRangeScale: 0.7, fireRangeScale: 1, fireIntervalScale: 1, fireDamageScale: 1, suppressionScale: 1, engageBonus: 0.05, spreadScale: 1.15};
    case 'support': return {preferredRangeScale: 1.3, fireRangeScale: 1, fireIntervalScale: 0.85, fireDamageScale: 0.8, suppressionScale: 1.6, engageBonus: 0, spreadScale: 1.3};
    case 'marksman': return {preferredRangeScale: 1.6, fireRangeScale: 1.25, fireIntervalScale: 1.4, fireDamageScale: 1.5, suppressionScale: 1, engageBonus: 0, spreadScale: 0.45};
    default: return {preferredRangeScale: 1, fireRangeScale: 1, fireIntervalScale: 1, fireDamageScale: 1, suppressionScale: 1, engageBonus: 0, spreadScale: 1};
  }
}

/**
 * Formation slot offset (WARAI.06), in metres, relative to the leader:
 * `forward` is toward the enemy, `right` is the leader's right hand.
 * Index 0 is the leader. Deterministic: same index, same slot, every
 * faction, so slots never swap or cross between two decisions.
 */
export function warAIFormationOffset(formation, index, count, spacingM) {
  const i = Math.max(0, Math.trunc(finite(index, 0)));
  const n = Math.max(1, Math.trunc(finite(count, 1)));
  const s = Math.max(0, finite(spacingM, 3));
  switch (formation) {
    case 'line': return {forward: 0, right: (i - (n - 1) / 2) * s};
    case 'column': return {forward: -i * s, right: 0};
    case 'wedge': {
      if (i === 0) return {forward: 0, right: 0};
      const rank = Math.ceil(i / 2);
      return {forward: -rank * s, right: (i % 2 === 1 ? -1 : 1) * rank * s};
    }
    case 'grid': {
      const columns = Math.ceil(Math.sqrt(n));
      const row = Math.floor(i / columns);
      const column = i % columns;
      const inRow = Math.min(columns, n - row * columns);
      return {forward: -row * s, right: (column - (inRow - 1) / 2) * s};
    }
    default: return {forward: 0, right: 0};
  }
}

/**
 * Firing lane safety (WARAI.06): the ally/neutral unit standing in the
 * segment shooter -> target, within `radiusM` of the line of fire, or
 * null when the lane is clear. Hostiles never block: they are the target
 * area. Units hugging the shooter or the target do not block either.
 */
export function warAIFiringLaneBlocker(entities, shooter, target, {
  mode = '3d', inactive = new Set(), radiusM = 0.7, meta = null
} = {}) {
  if (!Array.isArray(entities) || !shooter || !target) return null;
  const targetFaction = warAIFactionId(target);
  const a = positionM(shooter, mode);
  const b = positionM(target, mode);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < 1e-9) return null;
  for (const other of entities) {
    if (!other || other === shooter || other === target || other.enabled === false) continue;
    if (other._sequenceDestroyed || inactive.has(other.id)) continue;
    const cached = meta?.get(other);
    const factionId = cached ? cached.factionId : warAIFactionId(other);
    if (factionId && targetFaction && factionId === targetFaction) continue;
    // No faction at all: a unit in the lane still blocks the shot, a decor
    // does not (walls are the line-of-sight test's job).
    if (!factionId && !isUnitLike(other)) continue;
    if (cached ? !cached.alive : !isAlive(other)) continue;
    const p = cached ? cached.position : positionM(other, mode);
    const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq;
    if (t <= 0.05 || t >= 0.95) continue;
    const closestX = a.x + dx * t;
    const closestY = a.y + dy * t;
    if (Math.hypot(p.x - closestX, p.y - closestY) <= Math.max(0, finite(radiusM, 0.7))) return other;
  }
  return null;
}

/** Patrol points (WARAI.08): Inspector text "x,y ; x,y" in scene metres.
 * Invalid entries are skipped, never guessed; empty text = no patrol. */
export function warAIParsePatrolPoints(text) {
  if (typeof text !== 'string') return [];
  const points = [];
  for (const part of text.split(';')) {
    // A point needs exactly two finite coordinates separated by a comma.
    const raw = part.split(',');
    if (raw.length !== 2) continue;
    const x = Number(raw[0].trim());
    const y = Number(raw[1].trim());
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    points.push({x, y});
    if (points.length >= 64) break;
  }
  return points;
}

/**
 * Shot dispersion (WARAI.08): deterministic angular deviation in metres
 * at the target. Same shot number, same deviation, every faction — no
 * Math.random, so Play replays and tests are reproducible, and two units
 * firing their nth shot get the same luck. 0 degrees = the old perfect
 * hitscan. Suppression and role widen/narrow the cone.
 */
export function warAIShotDeviationM(shotIndex, distanceM, spreadDegrees, scale = 1) {
  const spread = Math.max(0, finite(spreadDegrees, 0)) * Math.max(0, finite(scale, 1));
  if (spread <= 0 || !(distanceM > 0)) return 0;
  // Deterministic hash of the shot number -> uniform in [-1, 1].
  let hash = (Math.trunc(finite(shotIndex, 0)) + 1) * 2654435761 >>> 0;
  hash ^= hash >> 13;
  hash = hash * 1274126177 >>> 0;
  const uniform = (hash / 4294967295) * 2 - 1;
  return Math.tan(spread * Math.PI / 180) * distanceM * uniform;
}

/** Health ratio when the scene exposes one; null when unknown (never guessed). */
export function warAIHealth01(/** @type {any} */ entity) {
  const health = scriptValues(entity, 'RTSUnitHealth');
  if (health) {
    if (health.defeated === true) return 0;
    const max = finite(health.maxHealth, 0);
    // RTSUnitHealth variants using currentHealth own their death flag.
    if (health.health === undefined && health.currentHealth !== undefined) {
      if (health.dead === true) return 0;
      return max > 0 ? clamp01(finite(health.currentHealth, 0) / max) : null;
    }
    const current = finite(health.health, 0);
    // Authored health stays 0 until Start fills it (live fields carry the
    // real value): unknown, not dead. A live zero after damage is defeated
    // above, or health01 below when the scene mirrors it.
    if (max > 0 && current > 0) return clamp01(current / max);
    const script = (Array.isArray(entity?.warScripts) ? entity.warScripts : [])
      .find(item => item && (item.name === 'RTSUnitHealth' || item.name === 'RTSUnitHealth.wls'));
    if (max > 0 && warScriptLiveFields(entity, 'RTSUnitHealth') &&
        (script?.runtime?.started || script?.runtime?.awakened)) return 0;
    if (!Number.isFinite(Number(entity?.health01))) return null;
  }
  if (Number.isFinite(Number(entity?.health01))) return clamp01(entity.health01);
  const max = finite(entity?.maxHealth, 0);
  if (max > 0 && Number.isFinite(Number(entity?.health))) return clamp01(Number(entity.health) / max);
  return null;
}

function isAlive(/** @type {any} */ entity) {
  const identity = scriptValues(entity, 'RTSUnitIdentity');
  if (identity && identity.alive === false) return false;
  const health = scriptValues(entity, 'RTSUnitHealth');
  if (health && health.defeated === true) return false;
  // Zero health is dead, whatever system exposes it: never keep firing
  // seven shots into a corpse whose health hit zero on the first.
  if (warAIHealth01(entity) === 0) return false;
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
  if (!factionId || warAIIsNeutralFaction(factionId) || !selfPosition) return null;
  let best = null;
  for (const contact of contacts || []) {
    if (!contact?.position || !contact.factionId || contact.factionId === factionId ||
        warAIIsNeutralFaction(contact.factionId)) continue;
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
 * Solid blockers of a frame, computed once (WARAI.07 audit): at 300 agents
 * the old per-contact scan of every entity (faction + collider per check)
 * saturated the scheduler budget and starved every decision.
 */
function frameBlockers(entities, mode, inactive) {
  const blockers = [];
  for (const other of entities) {
    if (!other || other.enabled === false || other._sequenceDestroyed) continue;
    if (inactive.has(other.id)) continue;
    const unit = !!other.waraiAgent || other.factionId !== undefined ||
      Number.isFinite(Number(other.health01)) ||
      (Array.isArray(other.warScripts) && other.warScripts.some(script =>
        script && (script.name === 'RTSUnitIdentity' || script.name === 'RTSUnitIdentity.wls')));
    if (mode === '3d') {
      if (other.terrainHeightfield || !solidBody3d(other)) continue;
      blockers.push({entity: other, box: collisionBox3d(other), unit});
    } else {
      if (other.solid2d !== true) continue;
      blockers.push({entity: other, unit,
        box: {x: finite(other.x), y: finite(other.y), z: -1e9,
          w: Math.max(1, finite(other.w, 32)), d: Math.max(1, finite(other.h, 32)), h: 2e9}});
    }
  }
  return blockers;
}

function lineOfSightAgainst(blockers, from, to, {mode = '3d', unitsBlockSight = false,
  eyeHeightM = 1.5, aimHeightM = 1.4} = {}) {
  const a = centerPx(from, mode);
  const b = centerPx(to, mode);
  const eye = {x: a.x, y: a.y, z: (finite(from.elevation3d, 0) + eyeHeightM) * PX};
  const chest = {x: b.x, y: b.y, z: (finite(to.elevation3d, 0) + aimHeightM) * PX};
  const minX = Math.min(eye.x, chest.x), maxX = Math.max(eye.x, chest.x);
  const minY = Math.min(eye.y, chest.y), maxY = Math.max(eye.y, chest.y);
  const minZ = Math.min(eye.z, chest.z), maxZ = Math.max(eye.z, chest.z);
  for (const blocker of blockers) {
    if (blocker.entity === from || blocker.entity === to) continue;
    if (!unitsBlockSight && blocker.unit) continue;
    const box = blocker.box;
    if (box.x > maxX || box.x + box.w < minX || box.y > maxY || box.y + box.d < minY ||
        box.z > maxZ || box.z + box.h < minZ) continue;
    const t = segmentBox3d(eye, chest, box);
    if (t !== null && t > 0.01 && t < 0.999) return false;
  }
  return true;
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
  return lineOfSightAgainst(frameBlockers(entities, mode, inactive), from, to,
    {mode, unitsBlockSight, eyeHeightM, aimHeightM});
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
    // Live instance fields, never the published copy: damage written into
    // component.runtime.fields was silently discarded at the next publish,
    // so script health never actually dropped in Play.
    const fields = scriptValues(target, 'RTSUnitHealth');
    if (fields) {
      if (fields.defeated === true) return false;
      const max = Math.max(1, finite(fields.maxHealth, 100));
      if (fields.health === undefined && fields.currentHealth !== undefined) {
        const before = finite(fields.currentHealth, 0);
        if (fields.dead || fields.invulnerable || before <= 0) return false;
        // Let the running script handle armor, death events and HUD state.
        const entry = warScriptRuntime.instances.get(script);
        if (entry?.entity === target && entry.instance?.fields === fields &&
            Object.hasOwn(entry.program?.methods || {}, 'TakeDamage')) {
          warScriptRuntime.invoke(entry, 'TakeDamage', false, [amount]);
        } else {
          const next = Math.max(0, before - amount);
          fields.currentHealth = next;
          if (!next) fields.dead = true;
          setWarScriptLiveField(target, 'RTSUnitHealth', 'currentHealth', next);
          if (!next) setWarScriptLiveField(target, 'RTSUnitHealth', 'dead', true);
        }
        if (Number.isFinite(Number(target.health01))) target.health01 = clamp01(fields.currentHealth / max);
        return fields.currentHealth < before;
      }
      // Authored health stays 0 until Start fills it: start from full.
      const current = finite(fields.health, 0) > 0 ? finite(fields.health, 0) : max;
      const next = Math.max(0, current - amount);
      const defeated = next <= 0;
      fields.health = next;
      fields.totalDamageReceived = finite(fields.totalDamageReceived, 0) + amount;
      if (defeated) fields.defeated = true;
      setWarScriptLiveField(target, 'RTSUnitHealth', 'health', next);
      setWarScriptLiveField(target, 'RTSUnitHealth', 'totalDamageReceived', fields.totalDamageReceived);
      if (defeated) setWarScriptLiveField(target, 'RTSUnitHealth', 'defeated', true);
      if (Number.isFinite(Number(target.health01))) target.health01 = clamp01(next / max);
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
 * Rescue heal (WARAI.08): inverse of warAIApplyDamage on the same health
 * systems, capped at full. A dead unit is never revived: health at zero
 * or defeated stays dead, the rescuer only stabilises the living.
 */
export function warAIHeal(target, health01Amount) {
  const amount = Math.max(0, finite(health01Amount, 0));
  if (!target || amount <= 0 || !isAlive(target)) return false;
  const before = warAIHealth01(target);
  if (before === null || before <= 0 || before >= 1) return false;
  const next01 = clamp01(before + amount);
  const scripts = Array.isArray(target.warScripts) ? target.warScripts : [];
  const script = scripts.find(item => item && item.enabled !== false &&
    (item.name === 'RTSUnitHealth' || item.name === 'RTSUnitHealth.wls'));
  if (script) {
    const fields = scriptValues(target, 'RTSUnitHealth');
    if (fields) {
      const max = Math.max(1, finite(fields.maxHealth, 100));
      if (fields.health === undefined && fields.currentHealth !== undefined) {
        fields.currentHealth = Math.min(max, finite(fields.currentHealth, 0) + amount * max);
        setWarScriptLiveField(target, 'RTSUnitHealth', 'currentHealth', fields.currentHealth);
      } else {
        fields.health = Math.min(max, finite(fields.health, 0) + amount * max);
        setWarScriptLiveField(target, 'RTSUnitHealth', 'health', fields.health);
      }
      if (Number.isFinite(Number(target.health01))) target.health01 = next01;
      return true;
    }
  }
  if (Number.isFinite(Number(target.health01))) { target.health01 = next01; return true; }
  if (Number.isFinite(Number(target.health)) && finite(target.maxHealth, 0) > 0) {
    target.health = Math.min(finite(target.maxHealth, 0), Number(target.health) + amount * finite(target.maxHealth, 0));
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
  // Per-frame caches (WARAI.07 audit): faction/alive/position/blockers are
  // computed once per tick and shared by every agent, instead of rescanning
  // the whole scene for every contact of every agent.
  let frame = null;
  let previousEntityState = null;
  const metaOf = (/** @type {any} */ entity) => frame?.meta.get(entity) || null;
  const positionOf = (/** @type {any} */ entity, /** @type {string} */ mode) =>
    metaOf(entity)?.position || positionM(entity, mode);
  const lineOfSight = (/** @type {any[]} */ entities, /** @type {any} */ from, /** @type {any} */ to,
    /** @type {any} */ options) => frame && frame.entities === entities
      ? lineOfSightAgainst(frame.blockers ??= frameBlockers(entities, frame.mode, frame.inactive), from, to, options)
      : warAIHasLineOfSight(entities, from, to, options);
  // Role modifiers only bite inside a squad: a solo agent keeps the exact
  // WARAI.03/04 behaviour its Inspector values describe.
  const roleMods = (/** @type {any} */ record) =>
    (record.squadMembers?.length || 0) > 1
      ? warAIRoleModifiers(record.role)
      : warAIRoleModifiers('leader');

  function forget(/** @type {any} */ entity, {stopOwnPath = false} = {}) {
    const record = records.get(entity);
    if (!record) return false;
    // Dead/disabled/removed: cancel the destination WarAI itself set, so a
    // corpse does not keep walking its combat path. A manual order (a
    // destination WarAI did not set) is never touched.
    if (stopOwnPath && record.ownDestinationPx && entity.navMeshAgent) {
      const destination = agentState(entity).destination;
      if (!destination || Math.hypot(destination.x - record.ownDestinationPx.x,
          destination.y - record.ownDestinationPx.y) <= 0.7 * PX) {
        resetPath(entity);
      }
    }
    record.agent?.unregister();
    records.delete(entity);
    delete entity._waraiAction;
    delete entity._waraiScore;
    delete entity._waraiTargetId;
    delete entity._waraiLineOfSightClear;
    delete entity._waraiShotsFired;
    delete entity._waraiRole;
    delete entity._waraiSquadId;
    delete entity._waraiSuppression;
    delete entity._waraiSuppressed;
    delete entity._waraiManualOrder;
    delete entity._waraiFormation;
    delete entity._waraiFormationSlot;
    delete entity._waraiFiringLaneBlocked;
    delete entity._waraiFiringLaneBlockerId;
    delete entity._waraiLastHitAtMs;
    delete entity._waraiLastHitById;
    delete entity._waraiPatrolIndex;
    delete entity._waraiPatrolPoint;
    delete entity._waraiRescueTargetId;
    delete entity._waraiRescuing;
    delete entity._waraiShotsHit;
    delete entity._waraiLastShotHit;
    return true;
  }

  function sense(/** @type {any} */ record, /** @type {any[]} */ entities, /** @type {string} */ mode, /** @type {Set<any>} */ inactive) {
    const self = record.entity;
    const config = record.config;
    const origin = positionOf(self, mode);
    const contacts = [];
    // meta is rebuilt in entity order each tick and includes every possible
    // faction source (component, explicit faction or RTSUnitIdentity).
    for (const other of frame?.entities === entities ? frame.meta.keys() : entities) {
      if (!other || other === self || other.enabled === false || other._sequenceDestroyed) continue;
      if (inactive.has(other.id)) continue;
      const cached = metaOf(other);
      const factionId = cached ? cached.factionId : warAIFactionId(other);
      if (!factionId || (cached ? !cached.alive : !isAlive(other))) continue;
      const position = cached ? cached.position : positionM(other, mode);
      const distanceM = Math.hypot(position.x - origin.x, position.y - origin.y);
      if (distanceM > config.perceptionRangeM) continue;
      const visible = !config.requireLineOfSight || lineOfSight(entities, self, other, {
        mode, inactive, unitsBlockSight: config.unitsBlockSight,
        eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
      });
      // No faction, or a neutral faction on either side, is never hostile:
      // a unit whose faction is unknown must not shoot everybody (audit).
      const kind = factionId === record.factionId ? 'ally'
        : record.factionId && !warAIIsNeutralFaction(record.factionId) &&
            !warAIIsNeutralFaction(factionId) ? 'hostile' : 'neutral';
      contacts.push({
        id: String(other.id),
        kind,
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
    const own = contacts.filter(c => c.visible).map(({entity: _entity, ...contact}) => contact);
    // WARAI.05 radio: squadmates share the hostiles THEY see, within radio
    // range. A shared contact feeds memory and engagement, never firing:
    // tryFire only ever uses this unit's own visible contacts.
    if (config.squadShareContacts && record.squadMembers?.length > 1) {
      const known = new Set(own.map(c => c.id));
      for (const mate of record.squadMembers) {
        if (mate === record || !mate.config.squadShareContacts) continue;
        const mateOrigin = positionOf(mate.entity, mode);
        if (Math.hypot(mateOrigin.x - origin.x, mateOrigin.y - origin.y) > config.squadRadioRangeM) continue;
        for (const contact of mate.currentContacts || []) {
          if (contact.kind !== 'hostile' || !contact.visible || known.has(contact.id)) continue;
          known.add(contact.id);
          own.push({id: contact.id, kind: 'hostile', factionId: contact.factionId,
            position: {...contact.position}, visible: true, shared: true});
        }
      }
    }
    return own;
  }

  // Best stand point behind a tagged cover decor: near, not inside the
  // decor, and invisible from the hostile when possible (same scoring as
  // the RTSUnitCombat script, so both systems agree on what cover is).
  function findCoverPoint(record, hostile, entities, mode, inactive) {
    const config = record.config;
    if (!config.coverEnabled || !hostile) return null;
    const origin = positionOf(record.entity, mode);
    let best = null;
    const hostileEntity = hostile.entity ||
      (frame?.byId.get(String(hostile.id)) || entities.find(e => e && String(e.id) === String(hostile.id)));
    // Already hidden from the hostile near a tagged cover: stay put. The
    // old search excluded the stand point the unit was already on, so it
    // left cover, got seen, came back, forever (audit oscillation).
    if (hostileEntity && !lineOfSight(entities, hostileEntity, record.entity, {
      mode, inactive, unitsBlockSight: config.unitsBlockSight,
      eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
    })) {
      const nearCover = entities.some(cover => cover && cover !== record.entity &&
        cover.enabled !== false && !cover._sequenceDestroyed && !inactive.has(cover.id) &&
        cover.tag === config.coverTag &&
        Math.hypot(positionOf(cover, mode).x - origin.x, positionOf(cover, mode).y - origin.y) <=
          config.coverSearchRangeM);
      if (nearCover) return {x: origin.x, y: origin.y, score: -10, hidden: true, coverId: 'current'};
    }
    for (const cover of entities) {
      if (!cover || cover === record.entity || cover.enabled === false) continue;
      if (cover._sequenceDestroyed || inactive.has(cover.id)) continue;
      if (cover.tag !== config.coverTag) continue;
      const center = positionOf(cover, mode);
      const dx = center.x - hostile.position.x;
      const dy = center.y - hostile.position.y;
      const length = Math.hypot(dx, dy);
      if (length < 0.01) continue;
      const stand = {
        x: center.x + dx / length * config.coverStandOffM,
        y: center.y + dy / length * config.coverStandOffM
      };
      const travelM = Math.hypot(stand.x - origin.x, stand.y - origin.y);
      if (travelM > config.coverSearchRangeM) continue;
      const halfW = Math.max(1, finite(cover.w, 32)) / PX / 2 + 0.2;
      const halfD = Math.max(1, finite(mode === '3d' ? cover.depth3d : cover.h, finite(cover.h, 32))) / PX / 2 + 0.2;
      if (Math.abs(stand.x - center.x) < halfW && Math.abs(stand.y - center.y) < halfD) continue;
      const probe = {id: '__warai_cover_probe__', x: stand.x * PX - PX / 2, y: stand.y * PX - PX / 2,
        w: PX, h: PX, depth3d: PX, elevation3d: finite(record.entity.elevation3d, 0)};
      const hidden = !!hostileEntity && !lineOfSight(entities, probe, hostileEntity, {
        mode, inactive, unitsBlockSight: config.unitsBlockSight,
        eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
      });
      // A hidden stand point the unit already occupies wins over every
      // other cover: staying in cover beats crossing open ground.
      const score = travelM + (hidden ? 0 : 4) - (hidden && travelM < 0.8 ? 10 : 0);
      if (!best || score < best.score) best = {...stand, score, hidden, coverId: String(cover.id)};
    }
    return best;
  }

  function tryFire(record, entities, mode, inactive) {
    const entity = record.entity;
    const config = record.config;
    entity._waraiFiringLaneBlocked = false;
    entity._waraiFiringLaneBlockerId = null;
    if (!config.fireEnabled || elapsedMs < record.nextShotAtMs ||
        elapsedMs < (record.nextFireCheckMs || 0)) return false;
    if (!record.factionId || warAIIsNeutralFaction(record.factionId)) return false;
    const action = entity._waraiAction;
    if (action !== 'hold' && action !== 'engage' && action !== 'cover') return false;
    const origin = positionOf(entity, mode);
    const mods = roleMods(record);
    let target = null;
    for (const contact of record.currentContacts || []) {
      if (contact.kind !== 'hostile' || !contact.visible || !contact.entity) continue;
      const other = contact.entity;
      if (other.enabled === false || other._sequenceDestroyed || inactive.has(other.id)) continue;
      if (!isAlive(other)) continue;
      const position = positionOf(other, mode);
      const distanceM = Math.hypot(position.x - origin.x, position.y - origin.y);
      if (distanceM > config.fireRangeM * mods.fireRangeScale) continue;
      // Focus fire (WARAI.05): the squad target wins over the nearest one,
      // but only when this unit sees it itself and can reach it.
      const focus = record.squadFocusId !== null && String(contact.id) === String(record.squadFocusId);
      const rank = distanceM - (focus ? 1e6 : 0);
      if (!target || rank < target.rank) target = {entity: other, distanceM, rank};
    }
    if (!target) { record.nextFireCheckMs = elapsedMs + 100; return false; }
    // Line of sight is rechecked at the shot, never from memory.
    if (config.requireLineOfSight && !lineOfSight(entities, entity, target.entity, {
      mode, inactive, unitsBlockSight: config.unitsBlockSight,
      eyeHeightM: config.eyeHeightM, aimHeightM: config.aimHeightM
    })) return false;
    // Firing lane (WARAI.06): never shoot through an ally or a neutral.
    // The shot is held, not redirected: the unit keeps its action and
    // fires again as soon as the lane clears.
    const blocker = config.firingLaneEnabled
      ? warAIFiringLaneBlocker(entities, entity, target.entity, {
          mode, inactive, radiusM: config.firingLaneRadiusM,
          meta: frame && frame.entities === entities ? frame.meta : null
        })
      : null;
    entity._waraiFiringLaneBlocked = !!blocker;
    entity._waraiFiringLaneBlockerId = blocker ? String(blocker.id) : null;
    if (blocker) { record.nextFireCheckMs = elapsedMs + 100; return false; }
    const suppressed = config.suppressionEnabled &&
      finite(entity._waraiSuppression, 0) >= config.suppressionThreshold;
    const slowdown = suppressed ? 1 / Math.max(0.05, 1 - config.suppressionFireSlowdown) : 1;
    record.nextShotAtMs = elapsedMs + config.fireIntervalSeconds * mods.fireIntervalScale * slowdown * 1000;
    const shotIndex = finite(entity._waraiShotsFired, 0);
    entity._waraiShotsFired = shotIndex + 1;
    entity._waraiLastShotAtMs = elapsedMs;
    // Dispersion (WARAI.08): angular deviation grows with distance, doubles
    // under suppression, narrows for a marksman. A miss still suppresses at
    // half rate (rounds cracking past) but deals no damage and does not
    // count as a hit for cover direction.
    const deviationM = Math.abs(warAIShotDeviationM(shotIndex, target.distanceM,
      config.fireSpreadDegrees, (mods.spreadScale || 1) * (suppressed ? 2 : 1)));
    const hit = deviationM <= config.fireTargetRadiusM;
    entity._waraiLastShotHit = hit;
    entity._waraiLastShotDeviationM = deviationM;
    if (hit) {
      entity._waraiShotsHit = finite(entity._waraiShotsHit, 0) + 1;
      target.entity._waraiLastHitAtMs = elapsedMs;
      target.entity._waraiLastHitById = String(entity.id);
      warAIApplyDamage(target.entity, config.fireDamage * mods.fireDamageScale);
    }
    if (config.suppressionEnabled && target.entity.waraiAgent?.suppressionEnabled !== false) {
      target.entity._waraiSuppression = clamp01(
        finite(target.entity._waraiSuppression, 0) +
        config.suppressionPerHit * mods.suppressionScale * (hit ? 1 : 0.5));
    }
    return true;
  }

  function apply(/** @type {any} */ record, /** @type {any} */ decision, /** @type {any[]} */ entities, /** @type {string} */ mode) {
    const entity = record.entity;
    const config = record.config;
    const contacts = record.decisionContacts || (record.agent ? record.agent.perception.list(elapsedMs) : []);
    const focused = record.squadFocusId !== null
      ? contacts.find(c => String(c.id) === String(record.squadFocusId) && c.factionId !== record.factionId &&
          !warAIIsNeutralFaction(c.factionId))
      : null;
    const hostile = focused
      ? {...focused, distanceM: Math.hypot(focused.position.x - positionOf(entity, mode).x,
          focused.position.y - positionOf(entity, mode).y)}
      : nearestHostile(contacts, record.factionId, positionOf(entity, mode));
    entity._waraiAction = decision.id;
    entity._waraiScore = decision.score;
    entity._waraiTargetId = hostile ? hostile.id : null;
    if (!entity.navMeshAgent || entity.navMeshAgent.enabled === false) return;
    // A destination WarAI did not set is a manual/external order: never
    // overwrite or cancel it with a combat destination. WarAI resumes
    // movement only once that order is reached or cleared.
    const navDestination = agentState(entity).destination;
    if (navDestination) {
      const own = record.ownDestinationPx;
      const external = !own ||
        Math.hypot(navDestination.x - own.x, navDestination.y - own.y) > 0.7 * PX;
      if (external) {
        const here = agentPoint(entity, mode);
        const remainingM = Math.hypot(navDestination.x - here.x, navDestination.y - here.y) / PX;
        const stoppingM = Math.max(0.7, finite(entity.navMeshAgent.stoppingDistance, 0));
        if (remainingM > stoppingM) {
          record.manualOrder = true;
          entity._waraiManualOrder = true;
          return;
        }
        record.manualOrder = false;
        entity._waraiManualOrder = false;
        record.ownDestinationPx = null;
        record.lastDestinationKey = null;
      }
    } else if (record.manualOrder) {
      record.manualOrder = false;
      entity._waraiManualOrder = false;
      record.lastDestinationKey = null;
    }

    if (decision.id === 'patrol' && record.patrolPointM) {
      const targetM = record.patrolPointM;
      entity._waraiPatrolIndex = record.patrolIndex;
      entity._waraiPatrolPoint = {...targetM};
      const origin = positionOf(entity, mode);
      const distanceM = Math.hypot(targetM.x - origin.x, targetM.y - origin.y);
      if (distanceM <= config.patrolArriveM) {
        // Arrived: wait at the point, then the context advances the index.
        if (record.lastDestinationKey !== null) {
          resetPath(entity);
          record.ownDestinationPx = null;
          record.lastDestinationKey = null;
        }
        return;
      }
      const key = `patrol:${record.patrolIndex}:${Math.round(targetM.x * 2)}:${Math.round(targetM.y * 2)}`;
      if (!decision.switched && key === record.lastDestinationKey) return;
      record.lastDestinationKey = key;
      record.ownDestinationPx = {x: targetM.x * PX, y: targetM.y * PX};
      setDestination(entities, entity, {x: targetM.x * PX, y: targetM.y * PX}, mode);
      return;
    }
    if (decision.id === 'rescue' && record.rescueTarget) {
      const wounded = record.rescueTarget;
      entity._waraiRescueTargetId = String(wounded.id);
      const origin = positionOf(entity, mode);
      const targetPos = positionOf(wounded, mode);
      const distanceM = Math.hypot(targetPos.x - origin.x, targetPos.y - origin.y);
      entity._waraiRescuing = distanceM <= config.rescueReachM;
      if (entity._waraiRescuing) {
        if (record.lastDestinationKey !== null) {
          resetPath(entity);
          record.ownDestinationPx = null;
          record.lastDestinationKey = null;
        }
        return;
      }
      const key = `rescue:${wounded.id}:${Math.round(targetPos.x)}:${Math.round(targetPos.y)}`;
      if (!decision.switched && key === record.lastDestinationKey) return;
      record.lastDestinationKey = key;
      record.ownDestinationPx = {x: targetPos.x * PX, y: targetPos.y * PX};
      setDestination(entities, entity, {x: targetPos.x * PX, y: targetPos.y * PX}, mode);
      return;
    }
    entity._waraiRescuing = false;
    if (decision.id !== 'rescue') entity._waraiRescueTargetId = null;
    if (decision.id === 'formation' && record.formationSlotM) {
      const targetM = record.formationSlotM;
      const key = `formation:${record.formation}:${Math.round(targetM.x * 2)}:${Math.round(targetM.y * 2)}`;
      if (!decision.switched && key === record.lastDestinationKey) return;
      record.lastDestinationKey = key;
      record.ownDestinationPx = {x: targetM.x * PX, y: targetM.y * PX};
      setDestination(entities, entity, {x: targetM.x * PX, y: targetM.y * PX}, mode);
      return;
    }
    if (decision.id === 'regroup' && record.squadLeader && record.squadLeader !== entity) {
      const origin = positionOf(entity, mode);
      const leader = positionOf(record.squadLeader, mode);
      const dx = leader.x - origin.x;
      const dy = leader.y - origin.y;
      const distanceM = Math.hypot(dx, dy) || 1;
      const stopM = Math.max(0, distanceM - config.squadCohesionM * 0.6);
      const targetM = {x: origin.x + dx / distanceM * stopM, y: origin.y + dy / distanceM * stopM};
      const key = `regroup:${record.squadLeader.id}:${Math.round(targetM.x)}:${Math.round(targetM.y)}`;
      if (!decision.switched && key === record.lastDestinationKey) return;
      record.lastDestinationKey = key;
      record.ownDestinationPx = {x: targetM.x * PX, y: targetM.y * PX};
      setDestination(entities, entity, {x: targetM.x * PX, y: targetM.y * PX}, mode);
      return;
    }
    if (decision.id !== 'retreat') {
      record.retreatPointM = null;
      record.retreatForId = null;
    }
    // Cover also works against a shooter the unit never perceived (last
    // hit direction): no known hostile is required to take cover.
    if (decision.id === 'cover' && record.coverPoint) {
      const targetM = {x: record.coverPoint.x, y: record.coverPoint.y};
      const key = `cover:${record.coverPoint.coverId}:${Math.round(targetM.x)}:${Math.round(targetM.y)}`;
      if (!decision.switched && key === record.lastDestinationKey) return;
      record.lastDestinationKey = key;
      record.ownDestinationPx = {x: targetM.x * PX, y: targetM.y * PX};
      setDestination(entities, entity, {x: targetM.x * PX, y: targetM.y * PX}, mode);
      return;
    }
    if (decision.id === 'hold' || !hostile) {
      if (decision.switched && record.lastDestinationKey !== null) {
        resetPath(entity);
        record.ownDestinationPx = null;
        record.lastDestinationKey = null;
      }
      return;
    }
    const origin = positionOf(entity, mode);
    const dx = hostile.position.x - origin.x;
    const dy = hostile.position.y - origin.y;
    const distanceM = Math.hypot(dx, dy) || 1;
    let targetM = null;
    if (decision.id === 'engage') {
      // Never stop outside weapon range: preferred 25 m with a 24 m weapon
      // parked the unit where it could not shoot at all.
      const fireRangeM = config.fireEnabled
        ? config.fireRangeM * roleMods(record).fireRangeScale
        : Infinity;
      const preferredRangeM = Math.min(
        config.preferredRangeM * roleMods(record).preferredRangeScale, fireRangeM);
      if (distanceM <= preferredRangeM) {
        if (record.lastDestinationKey !== null) {
          resetPath(entity);
          record.lastDestinationKey = null;
        }
        return;
      }
      // NavMesh can finish short of its goal by stoppingDistance. Offset only
      // the approach waypoint, leaving the firing check and manual orders alone.
      // Keep 10 cm inside the limit for braking and position tolerances.
      const stoppingM = Math.max(0, finite(entity.navMeshAgent.stoppingDistance, 0));
      const approachRangeM = Math.min(preferredRangeM, Math.max(0, fireRangeM - stoppingM - 0.1));
      const stopM = distanceM - approachRangeM;
      targetM = {x: origin.x + dx / distanceM * stopM, y: origin.y + dy / distanceM * stopM};
    } else if (decision.id === 'cover' && record.coverPoint) {
      targetM = {x: record.coverPoint.x, y: record.coverPoint.y};
    } else if (decision.id === 'retreat') {
      // Anchored leg (audit): the old destination was recomputed 20 m
      // behind the unit at every decision, so retreat never ended and
      // replanned constantly. One leg, then reassess.
      const anchor = record.retreatPointM;
      const anchorReached = !anchor ||
        Math.hypot(anchor.x - origin.x, anchor.y - origin.y) < 1;
      if (anchorReached || record.retreatForId !== hostile.id) {
        record.retreatPointM = {
          x: origin.x - dx / distanceM * config.retreatDistanceM,
          y: origin.y - dy / distanceM * config.retreatDistanceM
        };
        record.retreatForId = hostile.id;
      }
      targetM = {...record.retreatPointM};
    }
    if (!targetM) return;
    // Replan only on a switch or a real target move: A* every decision tick
    // for every unit is exactly the cost WARAI must not add at 300 units.
    const key = `${decision.id}:${hostile.id}:${Math.round(targetM.x)}:${Math.round(targetM.y)}`;
    if (!decision.switched && key === record.lastDestinationKey) return;
    record.lastDestinationKey = key;
    record.ownDestinationPx = {x: targetM.x * PX, y: targetM.y * PX};
    setDestination(entities, entity, {x: targetM.x * PX, y: targetM.y * PX}, mode);
  }

  function register(/** @type {any} */ entity, /** @type {any} */ config, /** @type {any} */ factionId, carry = null) {
    const record = {
      entity,
      config,
      factionId,
      signature: JSON.stringify({...config, factionId}),
      agent: null,
      currentContacts: carry?.currentContacts || [],
      coverPoint: carry?.coverPoint || null,
      nextShotAtMs: carry?.nextShotAtMs || 0,
      lastHealth01: carry?.lastHealth01 ?? null,
      lastDamagedAtMs: carry?.lastDamagedAtMs ?? -Infinity,
      lastDestinationKey: carry?.lastDestinationKey || null,
      retreatPointM: carry?.retreatPointM || null,
      retreatForId: carry?.retreatForId || null,
      entities: [],
      mode: '3d',
      inactive: new Set(),
      squadId: warAISquadId(entity, config),
      role: config.squadRole === 'auto' ? 'assault' : config.squadRole,
      squadMembers: [],
      squadLeader: null,
      squadFocusId: null,
      ownDestinationPx: carry?.ownDestinationPx || null,
      manualOrder: carry?.manualOrder === true,
      patrolPoints: config.patrolEnabled ? warAIParsePatrolPoints(config.patrolPoints) : [],
      patrolIndex: carry?.patrolIndex || 0,
      patrolDirection: carry?.patrolDirection || 1,
      patrolWaitUntilMs: carry?.patrolWaitUntilMs || 0,
      patrolPointM: null,
      rescueTarget: null
    };
    const brain = createUtilityBrain({
      switchMargin: config.switchMargin,
      minHoldMs: config.minHoldMs,
      actions: [
        {id: 'hold', score: config.holdWeight},
        {
          id: 'engage',
          score: (/** @type {any} */ ctx) => nearestHostile(ctx.contacts, ctx.factionId, ctx.selfPosition)
            ? clamp01((config.engageWeight + (ctx.inSquad ? warAIRoleModifiers(record.role).engageBonus : 0)) *
                (ctx.suppressed ? 0.35 : 1))
            : 0
        },
        {
          id: 'cover',
          urgent: true,
          enabled: (/** @type {any} */ ctx) => ctx.coverAvailable === true,
          score: (/** @type {any} */ ctx) => ctx.underFire || ctx.suppressed ||
              (ctx.health01 !== null && ctx.health01 <= config.coverBelowHealth)
            ? config.coverWeight
            : 0
        },
        {
          id: 'regroup',
          enabled: (/** @type {any} */ ctx) => ctx.inSquad === true && ctx.isLeader !== true &&
            ctx.distanceToLeaderM !== null && ctx.distanceToLeaderM > config.squadCohesionM,
          score: () => config.squadWeight
        },
        {
          // Formation (WARAI.06) sits under Engage/Regroup/Cover/Retreat:
          // the squad forms up when nothing more urgent claims the unit.
          id: 'formation',
          enabled: (/** @type {any} */ ctx) => ctx.inSquad === true && ctx.isLeader !== true &&
            ctx.formationSlotDistanceM !== null &&
            ctx.formationSlotDistanceM > Math.max(0.6, config.squadFormationSpacingM * 0.3),
          score: () => config.squadFormationWeight
        },
        {
          // Patrol (WARAI.08) sits above Hold, below Formation/Regroup:
          // combat, cover and retreat all interrupt it, and the unit
          // resumes the route once the area is quiet again.
          id: 'patrol',
          enabled: (/** @type {any} */ ctx) => ctx.patrolAvailable === true,
          score: () => config.patrolWeight
        },
        {
          // Rescue (WARAI.08) is urgent so it beats Engage, but a rescuer
          // under fire or suppressed takes cover first (score halved),
          // and Retreat (0.95) still wins over a dying rescuer.
          id: 'rescue',
          urgent: true,
          enabled: (/** @type {any} */ ctx) => ctx.rescueAvailable === true,
          score: (/** @type {any} */ ctx) => ctx.underFire || ctx.suppressed
            ? config.rescueWeight * 0.5
            : config.rescueWeight
        },
        {
          id: 'retreat',
          urgent: true,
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
      // A config change in Play (WarScript SetSquad/SetFormation) keeps
      // the perception memory: re-registering used to erase it and to
      // mistake WarAI's own destination for a manual order (audit).
      perception: carry?.perception || createPerceptionMemory({memoryMs: config.memorySeconds * 1000}),
      blackboard: carry?.blackboard,
      brain,
      perceptionHz: config.perceptionHz,
      decisionHz: config.decisionHz,
      sense: () => sense(record, record.entities, record.mode, record.inactive),
      context: (_ctx, decisionContacts) => {
        record.decisionContacts = decisionContacts || null;
        const health01 = warAIHealth01(entity);
        if (health01 !== null && record.lastHealth01 !== null && health01 < record.lastHealth01 - 1e-9) {
          record.lastDamagedAtMs = elapsedMs;
        }
        if (health01 !== null) record.lastHealth01 = health01;
        const lastHitAtMs = finite(entity._waraiLastHitAtMs, -Infinity);
        const underFire = elapsedMs - Math.max(record.lastDamagedAtMs, lastHitAtMs) <= config.coverHoldSeconds * 1000;
        const suppression = config.suppressionEnabled ? clamp01(entity._waraiSuppression) : 0;
        const suppressed = config.suppressionEnabled && suppression >= config.suppressionThreshold;
        entity._waraiSuppression = suppression;
        entity._waraiSuppressed = suppressed;
        const origin = positionOf(entity, record.mode);
        const hostile = nearestHostile(
          decisionContacts || (record.agent ? record.agent.perception.list(elapsedMs) : []),
          record.factionId,
          origin
        );
        // Shooter never perceived (behind a wall, out of range): the last
        // hit still gives a direction to take cover from (audit).
        let coverThreat = hostile;
        if (!coverThreat && (underFire || suppressed ||
            (health01 !== null && health01 <= config.coverBelowHealth)) &&
            entity._waraiLastHitById !== undefined && entity._waraiLastHitById !== null) {
          const shooter = frame?.byId.get(String(entity._waraiLastHitById)) ||
            record.entities.find(e => e && String(e.id) === String(entity._waraiLastHitById));
          if (shooter && shooter !== entity && isAlive(shooter)) {
            coverThreat = {id: String(shooter.id), position: positionOf(shooter, record.mode), entity: shooter};
          }
        }
        record.coverPoint = findCoverPoint(record, coverThreat, record.entities, record.mode, record.inactive);
        const leaderDistanceM = record.squadLeader && record.squadLeader !== entity
          ? Math.hypot(positionOf(record.squadLeader, record.mode).x - origin.x,
              positionOf(record.squadLeader, record.mode).y - origin.y)
          : null;
        const formationSlotDistanceM = record.formationSlotM
          ? Math.hypot(record.formationSlotM.x - origin.x,
              record.formationSlotM.y - origin.y)
          : null;
        // Patrol (WARAI.08): advance the point index after arrival + wait.
        record.patrolPointM = null;
        if (record.patrolPoints.length) {
          if (record.patrolIndex >= record.patrolPoints.length) record.patrolIndex = 0;
          let point = record.patrolPoints[record.patrolIndex];
          const atPoint = Math.hypot(point.x - origin.x, point.y - origin.y) <= config.patrolArriveM;
          if (atPoint && record.patrolPoints.length > 1) {
            if (!record.patrolWaitUntilMs) {
              record.patrolWaitUntilMs = elapsedMs + config.patrolWaitSeconds * 1000;
            } else if (elapsedMs >= record.patrolWaitUntilMs) {
              record.patrolWaitUntilMs = 0;
              if (config.patrolLoop) {
                record.patrolIndex = (record.patrolIndex + 1) % record.patrolPoints.length;
              } else {
                let next = record.patrolIndex + record.patrolDirection;
                if (next < 0 || next >= record.patrolPoints.length) {
                  record.patrolDirection = -record.patrolDirection;
                  next = record.patrolIndex + record.patrolDirection;
                }
                record.patrolIndex = clamp(next, 0, record.patrolPoints.length - 1);
              }
              point = record.patrolPoints[record.patrolIndex];
            }
          } else if (!atPoint) {
            record.patrolWaitUntilMs = 0;
          }
          record.patrolPointM = point;
          entity._waraiPatrolIndex = record.patrolIndex;
          entity._waraiPatrolPoint = {...point};
        }
        // Rescue (WARAI.08): most wounded living squadmate in range.
        record.rescueTarget = null;
        if (config.rescueEnabled && record.squadMembers?.length > 1 &&
            !(health01 !== null && health01 <= config.retreatBelowHealth)) {
          let best = null;
          for (const mate of record.squadMembers) {
            if (mate === record) continue;
            const wounded = mate.entity;
            if (wounded.enabled === false || wounded._sequenceDestroyed) continue;
            if (record.inactive.has(wounded.id) || !isAlive(wounded)) continue;
            const mateHealth = warAIHealth01(wounded);
            if (mateHealth === null || mateHealth <= 0 || mateHealth > config.rescueBelowHealth) continue;
            const matePos = positionOf(wounded, record.mode);
            const distanceM = Math.hypot(matePos.x - origin.x, matePos.y - origin.y);
            if (distanceM > config.rescueRangeM) continue;
            if (!best || mateHealth < best.health ||
                mateHealth === best.health && distanceM < best.distanceM) {
              best = {entity: wounded, health: mateHealth, distanceM};
            }
          }
          record.rescueTarget = best ? best.entity : null;
        }
        entity._waraiRescueTargetId = record.rescueTarget ? String(record.rescueTarget.id) : null;
        return {
          selfPosition: origin,
          health01,
          underFire,
          suppression,
          suppressed,
          inSquad: !!record.squadId && (record.squadMembers?.length || 0) > 1,
          isLeader: record.role === 'leader',
          distanceToLeaderM: leaderDistanceM,
          formationSlotDistanceM,
          patrolAvailable: !!record.patrolPointM,
          rescueAvailable: !!record.rescueTarget,
          coverAvailable: !!record.coverPoint && !!coverThreat &&
            (underFire || suppressed || (health01 !== null && health01 <= config.coverBelowHealth))
        };
      },
      apply: (/** @type {any} */ decision) => apply(record, decision, record.entities, record.mode)
    });
    records.set(entity, record);
    return record;
  }

  // WARAI.05 squad pass, once per frame before perception/decision:
  // deterministic roles (explicit wins, auto fills leader/assault/support/
  // marksman by entity id), leader succession when the leader is gone, and
  // one focus target per squad (most perceivers, then nearest the leader).
  function coordinateSquads(/** @type {string} */ mode) {
    const squads = new Map();
    let hasSquads = false;
    for (const record of records.values()) {
      record.squadMembers = [record];
      record.squadLeader = null;
      record.squadFocusId = null;
      if (!record.squadId || !record.factionId) {
        record.role = record.config.squadRole === 'auto' ? 'assault' : record.config.squadRole;
        record.entity._waraiRole = record.role;
        record.entity._waraiSquadId = record.squadId;
        record.formation = 'none';
        record.formationSlotM = null;
        record.entity._waraiFormation = 'none';
        record.entity._waraiFormationSlot = null;
        continue;
      }
      hasSquads = true;
      const key = `${record.factionId}\u0000${record.squadId}`;
      if (!squads.has(key)) squads.set(key, []);
      squads.get(key).push(record);
    }
    const autoCycle = ['assault', 'support', 'marksman', 'assault'];
    for (const members of squads.values()) {
      members.sort((a, b) => String(a.entity.id).localeCompare(String(b.entity.id), undefined, {numeric: true}));
      let leader = members.find(m => m.config.squadRole === 'leader') || null;
      if (!leader) leader = members[0];
      let autoIndex = 0;
      for (const member of members) {
        member.squadMembers = members;
        member.squadLeader = leader.entity;
        member.role = member === leader
          ? 'leader'
          : member.config.squadRole !== 'auto' && member.config.squadRole !== 'leader'
            ? member.config.squadRole
            : autoCycle[autoIndex++ % autoCycle.length];
        member.entity._waraiRole = member.role;
        member.entity._waraiSquadId = member.squadId;
      }
      // Focus fire: hostile seen by the most members wins; ties go to the
      // one nearest the leader, then to the lowest id. Deterministic.
      const seen = new Map();
      for (const member of members) {
        for (const contact of member.currentContacts || []) {
          if (contact.kind !== 'hostile' || !contact.visible) continue;
          const entry = seen.get(contact.id) || {id: contact.id, perceivers: 0, position: contact.position};
          entry.perceivers++;
          entry.position = contact.position;
          seen.set(contact.id, entry);
        }
      }
      let focus = null;
      const leaderOrigin = positionOf(leader.entity, mode);
      for (const entry of seen.values()) {
        const distanceM = Math.hypot(entry.position.x - leaderOrigin.x, entry.position.y - leaderOrigin.y);
        const rank = [-entry.perceivers, distanceM, String(entry.id)];
        if (!focus || rank[0] < focus.rank[0] ||
            rank[0] === focus.rank[0] && (rank[1] < focus.rank[1] ||
              rank[1] === focus.rank[1] && rank[2] < focus.rank[2])) {
          focus = {...entry, rank};
        }
      }
      for (const member of members) member.squadFocusId = focus ? focus.id : null;
      // Formation (WARAI.06): the leader's Inspector choice drives the
      // squad. Slots are anchored on the leader (index 0 stays put) and
      // face the focus hostile when there is one, else the leader's
      // rotation. Same geometry for every faction.
      // Leader's formation wins; if the leader has none, the first member
      // who set one (Inspector, WarScript SetFormation, WarNode) drives
      // the squad instead of being silently ignored (audit).
      const formationOwner = leader.config.squadFormation !== 'none' ? leader
        : members.find(member => member.config.squadFormation !== 'none') || leader;
      const formation = formationOwner.config.squadFormation;
      const spacingM = formationOwner.config.squadFormationSpacingM;
      let forward;
      if (focus) {
        const fx = focus.position.x - leaderOrigin.x;
        const fy = focus.position.y - leaderOrigin.y;
        const length = Math.hypot(fx, fy) || 1;
        forward = {x: fx / length, y: fy / length};
      } else {
        const rotation = finite(leader.entity.rotation, 0) * Math.PI / 180;
        forward = {x: Math.sin(rotation), y: -Math.cos(rotation)};
      }
      const right = {x: -forward.y, y: forward.x};
      const ordered = [leader, ...members.filter(member => member !== leader)];
      const anchor = warAIFormationOffset(formation, 0, ordered.length, spacingM);
      ordered.forEach((member, index) => {
        const offset = warAIFormationOffset(formation, index, ordered.length, spacingM);
        const localForward = offset.forward - anchor.forward;
        const localRight = offset.right - anchor.right;
        member.formation = formation;
        member.formationIndex = index;
        member.formationSlotM = formation === 'none' ? null : {
          x: leaderOrigin.x + forward.x * localForward + right.x * localRight,
          y: leaderOrigin.y + forward.y * localForward + right.y * localRight
        };
        member.entity._waraiFormation = formation;
        member.entity._waraiFormationSlot = member.formationSlotM
          ? {...member.formationSlotM}
          : null;
      });
    }
    return hasSquads;
  }

  function tick(/** @type {any[]} */ entities, /** @type {number} */ dtSeconds, {mode = '3d'} = {}) {
    if (!Array.isArray(entities)) return {agents: 0, processed: 0};
    const dtMs = clamp(finite(dtSeconds, 0) * 1000, 0, 250);
    const playMode = mode === '2d' ? '2d' : '3d';
    if (records.size === 0 && !entities.some(entity => entity?.waraiAgent ||
        finite(entity?._waraiSuppression, 0) > 0)) {
      return {agents: 0, processed: 0};
    }
    const inactive = inheritedInactiveIds(entities);
    // Frame caches, built once and shared by every agent this tick.
    const meta = new Map();
    const byId = new Map();
    for (const entity of entities) {
      if (!entity) continue;
      byId.set(String(entity.id), entity);
      // Decor without faction/health/scripts needs no meta: sense and the
      // lane test fall back to computing on the rare entity that needs it.
      if (!entity.waraiAgent && entity.factionId === undefined &&
          entity.health01 === undefined && entity.health === undefined &&
          !(Array.isArray(entity.warScripts) && entity.warScripts.length)) continue;
      meta.set(entity, {
        factionId: warAIFactionId(entity),
        alive: isAlive(entity),
        position: positionM(entity, playMode)
      });
    }
    frame = {entities, mode: playMode, inactive, meta, byId,
      blockers: null};
    const present = new Set();
    for (const entity of entities) {
      if (!entity || !entity.waraiAgent || entity.enabled === false || entity._sequenceDestroyed) continue;
      if (!meta.get(entity).alive) continue;
      if (inactive.has(entity.id)) continue;
      let record = records.get(entity);
      // Config cache: normalize + JSON signature for every agent every
      // frame was a top tick cost at 300 agents. Shallow-compare the raw
      // component instead; WarScript mutations are seen the same frame.
      const raw = entity.waraiAgent;
      const factionId = meta.get(entity).factionId;
      if (record && record.componentRef === raw && record.factionId === factionId &&
          record.rawSnapshot && record.rawKeys &&
          record.rawKeys.every(key => raw[key] === record.rawSnapshot[key]) &&
          Object.keys(raw).length === record.rawKeys.length) {
        record.entities = entities;
        record.mode = playMode;
        record.inactive = inactive;
        present.add(entity);
        continue;
      }
      const config = normalizeConfig(raw);
      if (!config.enabled) continue;
      const signature = JSON.stringify({...config, factionId});
      if (record && record.signature !== signature) {
        const carry = {
          perception: record.agent?.perception,
          blackboard: record.agent?.blackboard,
          currentContacts: record.currentContacts,
          coverPoint: record.coverPoint,
          nextShotAtMs: record.nextShotAtMs,
          lastHealth01: record.lastHealth01,
          lastDamagedAtMs: record.lastDamagedAtMs,
          lastDestinationKey: record.lastDestinationKey,
          retreatPointM: record.retreatPointM,
          retreatForId: record.retreatForId,
          ownDestinationPx: record.ownDestinationPx,
          manualOrder: record.manualOrder,
          patrolIndex: record.patrolIndex,
          patrolDirection: record.patrolDirection,
          patrolWaitUntilMs: record.patrolWaitUntilMs
        };
        forget(entity);
        record = register(entity, config, factionId, carry);
      }
      if (!record) record = register(entity, config, factionId);
      record.componentRef = raw;
      record.rawSnapshot = {...raw};
      record.rawKeys = Object.keys(raw);
      record.entities = entities;
      record.mode = playMode;
      record.inactive = inactive;
      present.add(entity);
    }
    for (const entity of [...records.keys()]) {
      if (!present.has(entity)) forget(entity, {stopOwnPath: true});
    }
    if (dtMs <= 0) return {agents: records.size, processed: 0};
    elapsedMs += dtMs;
    // Suppression decays on every entity that carries it, WarAI component
    // or not: a player unit hit by WarAI must not stay suppressed forever.
    const defaults = defaultWarAIAgent();
    for (const entity of entities) {
      if (!entity || !(entity._waraiSuppression > 0)) continue;
      const decay = clamp(finite(entity.waraiAgent?.suppressionDecayPerSecond,
        defaults.suppressionDecayPerSecond), 0, 10);
      const threshold = clamp01(entity.waraiAgent?.suppressionThreshold ??
        defaults.suppressionThreshold);
      entity._waraiSuppression = Math.max(0,
        clamp01(entity._waraiSuppression) - decay * dtMs / 1000);
      entity._waraiSuppressed = entity._waraiSuppression >= threshold;
    }
    if (records.size === 0) return {agents: 0, processed: 0, elapsedMs};
    // A contact known dead, disabled or removed is forgotten at once, not
    // at memory expiry: no engaging a corpse for eight seconds (audit).
    // The sweep only runs when something actually died or left the scene.
    let contactsStale = previousEntityState === null;
    if (previousEntityState) {
      for (const [id, was] of previousEntityState) {
        const other = byId.get(id);
        if (!other || (was.alive && !meta.get(other)?.alive) ||
            (was.enabled && other.enabled === false) ||
            (!was.inactive && inactive.has(other.id))) { contactsStale = true; break; }
      }
    }
    previousEntityState = new Map([...meta].map(([entity, cached]) => [String(entity.id), {
      alive: cached.alive !== false,
      enabled: entity.enabled !== false,
      inactive: inactive.has(entity.id)
    }]));
    for (const record of contactsStale ? records.values() : []) {
      const perception = record.agent?.perception;
      if (perception) {
        for (const contactId of perception.ids(elapsedMs)) {
          const other = byId.get(String(contactId));
          if (!other || other.enabled === false || other._sequenceDestroyed ||
              inactive.has(other.id) || !meta.get(other)?.alive) {
            perception.forget(contactId);
          }
        }
      }
      record.currentContacts = (record.currentContacts || []).filter(contact => {
        const other = contact.entity || byId.get(String(contact.id));
        return other && other.enabled !== false && !other._sequenceDestroyed &&
          !inactive.has(other.id) && meta.get(other)?.alive;
      });
    }
    const hasSquads = coordinateSquads(playMode);
    const result = core.tick(dtMs, {entities, mode: playMode});
    // Fresh contacts from this frame's perception decide the focus target
    // before anyone fires, not one frame later.
    if (hasSquads) coordinateSquads(playMode);
    for (const record of records.values()) tryFire(record, entities, record.mode, inactive);
    // Rescue healing (WARAI.08): only while actually at the wounded
    // squadmate, hands busy — no firing from the rescue action.
    for (const record of records.values()) {
      if (record.entity._waraiAction !== 'rescue' || !record.rescueTarget) continue;
      const origin = positionOf(record.entity, record.mode);
      const targetPos = positionOf(record.rescueTarget, record.mode);
      const inReach = Math.hypot(targetPos.x - origin.x, targetPos.y - origin.y) <=
        record.config.rescueReachM;
      record.entity._waraiRescuing = inReach;
      if (inReach) {
        warAIHeal(record.rescueTarget, record.config.rescueHealPerSecond * dtMs / 1000);
      }
    }
    return {agents: records.size, processed: result.processed, elapsedMs};
  }

  function reset() {
    for (const entity of [...records.keys()]) forget(entity);
    previousEntityState = null;
    frame = null;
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
        squadId: record.squadId,
        role: record.role,
        squadSize: record.squadMembers?.length || 1,
        focusTargetId: record.squadFocusId,
        formation: record.formation || 'none',
        formationSlot: record.formationSlotM ? {...record.formationSlotM} : null,
        firingLaneBlocked: record.entity._waraiFiringLaneBlocked === true,
        patrolIndex: record.patrolPoints.length ? record.patrolIndex : null,
        patrolPoint: record.patrolPointM ? {...record.patrolPointM} : null,
        rescueTargetId: record.rescueTarget ? String(record.rescueTarget.id) : null,
        rescuing: record.entity._waraiRescuing === true,
        shotsHit: finite(record.entity._waraiShotsHit, 0),
        suppression: clamp01(record.entity._waraiSuppression),
        suppressed: record.entity._waraiSuppressed === true,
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
