import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
  createWarAIRuntime,
  defaultWarAIAgent,
  warAIAgentLabels,
  warAIFactionId,
  warAIHealth01
} from '../js/core/warai-runtime.js';
import {defaultNavMeshAgent} from '../js/core/nav-mesh-agent.js';
const fakeNav = () => createWarAIRuntime({setDestination:(entities,entity,point)=>{entity._testDestination=point},resetPath:(entity)=>{entity._testDestination=null}});

const PX = 64;
function unit(id, factionId, xM, extra = {}) {
  return {
    id,
    name: `unit-${id}`,
    x: xM * PX,
    y: 0,
    w: PX,
    h: PX,
    depth3d: PX,
    elevation3d: 0,
    warScripts: [{name: 'RTSUnitIdentity.wls', enabled: true, values: {factionId, alive: true}}],
    ...extra
  };
}
function agentUnit(id, factionId, xM, extra = {}) {
  return unit(id, factionId, xM, {
    navMeshAgent: defaultNavMeshAgent(),
    waraiAgent: {...defaultWarAIAgent(), minHoldMs: 0},
    ...extra
  });
}
function run(runtime, entities, frames = 6) {
  for (let i = 0; i < frames; i++) runtime.tick(entities, 0.25, {mode: '3d'});
}

test('WarAI Agent component is Inspector-ready with a label per field', () => {
  const defaults = defaultWarAIAgent();
  assert.deepEqual(Object.keys(warAIAgentLabels).sort(), Object.keys(defaults).sort());
  const definitions = readFileSync(new URL('../js/core/component-definitions.js', import.meta.url), 'utf8');
  assert.match(definitions, /id:'waraiAgent',name:'WarAI Agent'/);
  const play2d = readFileSync(new URL('../js/core/play-2d.js', import.meta.url), 'utf8');
  assert.match(play2d, /updateWarAI\(state\.entities,dt,'2d'\)/);
  const play3d = readFileSync(new URL('../js/core/viewport-3d-game-flow.js', import.meta.url), 'utf8');
  assert.match(play3d, /updateWarAI\(state\.entities,dt,'3d'\)/);
  const session = readFileSync(new URL('../js/core/play-session.js', import.meta.url), 'utf8');
  assert.match(session, /resetWarAI/);
});

test('faction and health are read from the scene, never guessed', () => {
  assert.equal(warAIFactionId(unit(1, 0, 0)), '0');
  assert.equal(warAIFactionId(unit(2, 1, 0), {factionId: 'rdc'}), 'rdc');
  assert.equal(warAIFactionId({id: 3}), null);
  assert.equal(warAIHealth01({health01: 0.4}), 0.4);
  assert.equal(warAIHealth01({
    warScripts: [{name: 'RTSUnitHealth.wls', enabled: true, values: {health: 25, maxHealth: 100}}]
  }), 0.25);
  assert.equal(warAIHealth01({
    warScripts: [{name: 'RTSUnitHealth.wls', enabled: true, values: {health: 0, maxHealth: 100}}]
  }), null, 'authored health 0 before Start is unknown, not dead');
});

test('Play tick perceives a hostile in range and engages via NavMesh', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0);
  const hostile = unit(2, 1, 40);
  const ally = unit(3, 0, 5);
  run(runtime, [self, hostile, ally]);
  assert.equal(self._waraiAction, 'engage');
  assert.equal(self._waraiTargetId, '2');
  assert.ok(self._testDestination, 'destination set on the Nav Mesh Agent');
  assert.ok(self._testDestination.x > self.x, 'moves toward the hostile');
  assert.ok(self._testDestination.x < hostile.x, 'stops at the preferred range, not on the hostile');
  assert.equal(runtime.snapshot().agents[0].contacts, 2, 'ally and hostile both perceived');
  runtime.reset();
  assert.equal(self._waraiAction, undefined, 'reset clears runtime decision from the object');
});

test('holds with no hostile in range and ignores allies as targets', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0);
  const ally = unit(2, 0, 5);
  const farHostile = unit(3, 1, 500);
  run(runtime, [self, ally, farHostile]);
  assert.equal(self._waraiAction, 'hold');
  assert.equal(self._waraiTargetId, null);
});

test('retreats away from the hostile when health is low', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 1, 0, {health01: 0.1});
  const hostile = unit(2, 0, 30);
  run(runtime, [self, hostile]);
  assert.equal(self._waraiAction, 'retreat');
  assert.ok(self._testDestination && self._testDestination.x < self.x, 'destination away from the hostile');
});

test('both factions run the same code with no advantage', () => {
  const runtime = fakeNav();
  const a = agentUnit(1, 0, 0);
  const b = agentUnit(2, 1, 40);
  run(runtime, [a, b]);
  assert.equal(a._waraiAction, 'engage');
  assert.equal(b._waraiAction, 'engage');
  assert.equal(a._waraiScore, b._waraiScore);
});

test('disabled or removed agents are unregistered and cleaned', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0);
  const hostile = unit(2, 1, 40);
  run(runtime, [self, hostile]);
  assert.equal(runtime.snapshot().agents.length, 1);
  self.waraiAgent.enabled = false;
  runtime.tick([self, hostile], 0.25, {mode: '3d'});
  assert.equal(runtime.snapshot().agents.length, 0);
  assert.equal(self._waraiAction, undefined);
  self.waraiAgent.enabled = true;
  run(runtime, [self, hostile]);
  assert.equal(runtime.snapshot().agents.length, 1);
  runtime.tick([hostile], 0.25, {mode: '3d'});
  assert.equal(runtime.snapshot().agents.length, 0, 'removed entity leaves no orphan agent');
});

import {warAIApplyDamage, warAIHasLineOfSight} from '../js/core/warai-runtime.js';

function wall(id, xM, extra = {}) {
  return {id, name: `wall-${id}`, x: xM * PX - PX / 2, y: -2 * PX, w: PX, h: 3 * PX,
    depth3d: 4 * PX, elevation3d: 0, solid3d: true, ...extra};
}

test('WARAI.04 line of sight: a solid wall blocks perception, memory ages out', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0);
  const hostile = unit(2, 1, 20);
  const blocker = wall(3, 10);
  assert.equal(warAIHasLineOfSight([self, hostile, blocker], self, hostile), false);
  assert.equal(warAIHasLineOfSight([self, hostile], self, hostile), true);
  run(runtime, [self, hostile, blocker]);
  assert.equal(self._waraiAction, 'hold', 'hostile behind a wall is not perceived');
  assert.equal(self._waraiTargetId, null);
  assert.equal(self._waraiLineOfSightClear, false);
  assert.equal(runtime.snapshot().agents[0].contacts, 0);
  // Wall removed: the same hostile is seen and engaged.
  run(runtime, [self, hostile]);
  assert.equal(self._waraiAction, 'engage');
  assert.equal(self._waraiLineOfSightClear, true);
});

test('WARAI.04 fire: hitscan only with clear line of sight, at cadence, same for both factions', () => {
  const runtime = fakeNav();
  const a = agentUnit(1, 0, 0, {health01: 1});
  const b = agentUnit(2, 1, 15, {health01: 1});
  a.waraiAgent.preferredRangeM = 20;
  b.waraiAgent.preferredRangeM = 20;
  run(runtime, [a, b], 12); // 3 s of Play
  assert.ok(a._waraiShotsFired >= 2, `a fired ${a._waraiShotsFired}`);
  assert.equal(a._waraiShotsFired, b._waraiShotsFired, 'same cadence, no faction advantage');
  assert.ok(b.health01 < 1 && a.health01 < 1, 'damage applied both ways');
  assert.equal(a.health01, b.health01);
  // Behind a wall: no shot at all, even in range.
  const runtime2 = fakeNav();
  const c = agentUnit(1, 0, 0, {health01: 1});
  const d = unit(2, 1, 15, {health01: 1});
  run(runtime2, [c, d, wall(3, 7)], 12);
  assert.equal(c._waraiShotsFired ?? 0, 0);
  assert.equal(d.health01, 1);
});

test('WARAI.04 damage lands on RTSUnitHealth fields and invents no death', () => {
  const target = unit(2, 1, 10, {warScripts: [
    {name: 'RTSUnitIdentity.wls', enabled: true, values: {factionId: 1, alive: true}},
    {name: 'RTSUnitHealth.wls', enabled: true, values: {health: 0, maxHealth: 100, defeated: false}}
  ]});
  assert.equal(warAIApplyDamage(target, 30), true);
  assert.equal(target.warScripts[1].values.health, 70, 'authored health 0 starts from full');
  const bare = unit(3, 1, 10);
  assert.equal(warAIApplyDamage(bare, 30), false, 'no health system: hit recorded only');
  assert.equal(bare._waraiDamageTaken, 30);
});

test('WARAI.04 cover: under fire, the unit posts behind tagged cover', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 0.5});
  const hostile = unit(2, 1, 30);
  const cover = wall(3, -4, {tag: 'Cover'});
  run(runtime, [self, hostile, cover]);
  assert.equal(self._waraiAction, 'cover');
  assert.ok(self._testDestination, 'destination set toward cover');
  assert.ok(self._testDestination.x < self.x, 'cover is behind the unit, away from the hostile');
  const snap = runtime.snapshot().agents[0];
  assert.ok(snap.coverPoint && snap.coverPoint.x < -4, 'stand point behind the decor');
  // Healthy and not under fire: no cover, plain engage.
  const runtime2 = fakeNav();
  const healthy = agentUnit(1, 0, 0, {health01: 1});
  run(runtime2, [healthy, unit(2, 1, 30), wall(3, -4, {tag: 'Cover'})]);
  assert.equal(healthy._waraiAction, 'engage');
});
