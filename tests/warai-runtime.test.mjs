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
