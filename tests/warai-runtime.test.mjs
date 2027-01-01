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
import {defaultNavMeshAgent, setAgentDestination, updateNavMeshAgents} from '../js/core/nav-mesh-agent.js';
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

import {warAIApplyDamage, warAIHasLineOfSight, warAISquadId, warAIParsePatrolPoints, warAIShotDeviationM, warAIHeal} from '../js/core/warai-runtime.js';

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
  // Cadence/health equality is measured without dispersion (WARAI.08
  // covers spread separately): suppression timing alone must not differ.
  a.waraiAgent.fireSpreadDegrees = 0;
  b.waraiAgent.fireSpreadDegrees = 0;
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

function squadUnit(id, factionId, xM, squadId, extra = {}) {
  const entity = agentUnit(id, factionId, xM, extra);
  entity.waraiAgent.squadId = squadId;
  return entity;
}

test('WARAI.05 squad roles are deterministic and the leader is succeeded', () => {
  const runtime = fakeNav();
  const members = [1, 2, 3, 4].map(id => squadUnit(id, 0, id * 2, 'alpha'));
  members[2].waraiAgent.squadRole = 'marksman';
  run(runtime, members);
  assert.deepEqual(members.map(m => m._waraiRole), ['leader', 'assault', 'marksman', 'support']);
  assert.ok(members.every(m => m._waraiSquadId === 'alpha'));
  // Leader gone: the next member takes over, explicit roles are kept.
  run(runtime, members.slice(1));
  assert.deepEqual(members.slice(1).map(m => m._waraiRole), ['leader', 'marksman', 'assault']);
  const snap = runtime.snapshot().agents;
  assert.ok(snap.every(a => a.squadSize === 3 && a.squadId === 'alpha'));
});

test('WARAI.05 radio shares contacts: a blind member engages, never fires blind', () => {
  const runtime = fakeNav();
  const leader = squadUnit(1, 0, 0, 'alpha');
  const member = squadUnit(2, 0, -50, 'alpha');
  member.waraiAgent.perceptionRangeM = 10;
  member.waraiAgent.preferredRangeM = 10;
  const hostile = unit(3, 1, 40, {health01: 1});
  run(runtime, [leader, member, hostile]);
  assert.equal(member._waraiAction, 'engage', 'shared contact feeds the decision');
  assert.equal(member._waraiTargetId, '3');
  assert.equal(member._waraiLineOfSightClear, false, 'own eyes still see nothing');
  assert.equal(member._waraiShotsFired ?? 0, 0, 'no firing on a shared contact');
  assert.ok(member._testDestination && member._testDestination.x > member.x);
  // Radio off: the same member knows nothing of the hostile.
  const runtime2 = fakeNav();
  const leader2 = squadUnit(1, 0, 0, 'alpha');
  const member2 = squadUnit(2, 0, -10, 'alpha');
  member2.waraiAgent.perceptionRangeM = 10;
  member2.waraiAgent.squadShareContacts = false;
  run(runtime2, [leader2, member2, unit(3, 1, 40)]);
  assert.notEqual(member2._waraiAction, 'engage');
  assert.equal(member2._waraiTargetId, null);
});

test('WARAI.05 focus fire: the squad shoots the leader-nearest shared target', () => {
  const runtime = fakeNav();
  const leader = squadUnit(1, 0, 0, 'alpha', {health01: 1});
  const member = squadUnit(2, 0, 20, 'alpha', {health01: 1});
  leader.waraiAgent.preferredRangeM = 30;
  member.waraiAgent.preferredRangeM = 30;
  const focus = unit(10, 1, 8, {health01: 1});
  const nearer = unit(11, 1, 24, {health01: 1});
  run(runtime, [leader, member, focus, nearer], 12);
  assert.equal(member._waraiTargetId, '10', 'focus beats the nearer hostile');
  assert.ok(focus.health01 < 1, 'focus target took squad fire');
  assert.equal(nearer.health01, 1, 'the nearer hostile was not shot by the squad');
});

test('WARAI.05 cohesion: a stray member regroups on the leader', () => {
  const runtime = fakeNav();
  const leader = squadUnit(1, 0, 0, 'alpha');
  const stray = squadUnit(2, 0, 40, 'alpha');
  run(runtime, [leader, stray]);
  assert.equal(leader._waraiAction, 'hold');
  assert.equal(stray._waraiAction, 'regroup');
  assert.ok(stray._testDestination && stray._testDestination.x < stray.x,
    'destination back toward the leader');
  assert.ok(stray._testDestination.x > leader.x, 'stops inside cohesion, not on the leader');
});

test('WARAI.05 suppression rises under fire, decays, slows fire and pushes to cover', () => {
  const runtime = fakeNav();
  const shooter = agentUnit(1, 0, 0, {health01: 1});
  const target = agentUnit(2, 1, 15, {health01: 1});
  shooter.waraiAgent.preferredRangeM = 20;
  shooter.waraiAgent.suppressionPerHit = 0.5;
  target.waraiAgent.preferredRangeM = 20;
  run(runtime, [shooter, target], 12);
  assert.ok(target._waraiSuppression >= 0.6, `suppression ${target._waraiSuppression}`);
  assert.equal(target._waraiSuppressed, true);
  const peak = target._waraiSuppression;
  run(runtime, [target], 8);
  assert.ok(target._waraiSuppression < peak, 'suppression decays out of contact');
  // Suppressed fire is slower, same Inspector cadence.
  const countShots = suppressed => {
    const rt = fakeNav();
    const a = agentUnit(1, 0, 0, {health01: 1});
    a.waraiAgent.preferredRangeM = 20;
    a.waraiAgent.suppressionDecayPerSecond = 0;
    if (suppressed) a._waraiSuppression = 1;
    run(rt, [a, unit(2, 1, 15, {health01: 1})], 12);
    return a._waraiShotsFired ?? 0;
  };
  assert.ok(countShots(true) < countShots(false), 'suppressed unit fires slower');
  // Suppressed and healthy: cover beats engage when a tagged cover exists.
  const runtime2 = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 1});
  self.waraiAgent.suppressionDecayPerSecond = 0;
  self._waraiSuppression = 0.9;
  run(runtime2, [self, unit(2, 1, 30), wall(3, -4, {tag: 'Cover'})]);
  assert.equal(self._waraiAction, 'cover');
});

test('WARAI.05 squad id: RTSUnitIdentity defaults mean solo, squadKey wins', () => {
  assert.equal(warAISquadId(unit(1, 0, 0)), null, 'no squad fields: solo');
  const authored = unit(2, 0, 0, {warScripts: [{name: 'RTSUnitIdentity.wls', enabled: true,
    values: {factionId: 0, squadId: 0, squadName: 'Alpha', squadKey: ''}}]});
  assert.equal(warAISquadId(authored), null, 'authored defaults are not a squad');
  authored.warScripts[0].values.squadKey = 'RDC-INF-01';
  assert.equal(warAISquadId(authored), 'RDC-INF-01');
  authored.warScripts[0].values.squadKey = '';
  authored.warScripts[0].values.squadId = 3;
  assert.equal(warAISquadId(authored), '3');
  assert.equal(warAISquadId(authored, {squadId: 'bravo'}), 'bravo', 'component wins');
});

import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime, createScriptApi, warScriptRuntime} from '../js/core/war-script-runtime.js';

test('WARAI.05 WarScript API: WarAI.* calls and warai.* reads in Play', () => {
  const source = `using UnityEngine;
public class Probe : MonoBehaviour {
  public string action; public float suppression; public bool suppressed; public string role;
  void Start(){
    action = WarAI.GetAction();
    WarAI.Suppress(0.8f);
    suppression = WarAI.GetSuppression();
    suppressed = WarAI.IsSuppressed();
    WarAI.SetSquad("bravo", "support");
    role = warai.role;
  }
}`;
  const program = compileWarScript(source);
  assert.equal(program.ok, true, JSON.stringify(program.diagnostics));
  const host = agentUnit(1, 0, 0);
  host.waraiAgent.factionId = '0';
  host.warScripts = [];
  host._waraiAction = 'engage';
  host._waraiRole = 'assault';
  host.warScripts.push({scriptId: 'probe', name: 'probe.wls', enabled: true, values: {}, unityAxes: true});
  const runtime = new WarScriptRuntime();
  const ctx = {mode: '3d', entities: [host],
    project: {id: 'p', scripts: [{id: 'probe', name: 'probe.wls', language: 'warscript', source}]},
    globals: {}, keys: new Set(), pressedKeys: new Set(), previousKeys: new Set(),
    time: {scale: 1, frame: 0, targetFrameRate: -1}, pointer: {}, log: () => {}};
  runtime.update(0.02, ctx);
  runtime.late();
  assert.deepEqual(runtime.errors, []);
  const fields = host.warScripts.at(-1).runtime.fields;
  assert.equal(fields.action, 'engage');
  assert.equal(fields.suppression, 0.8);
  assert.equal(fields.suppressed, true);
  assert.equal(fields.role, 'assault');
  assert.equal(host.waraiAgent.squadId, 'bravo');
  assert.equal(host.waraiAgent.squadRole, 'support');
  // Invalid role and unknown method fail with a clear French error.
  const api = createScriptApi(host, ctx, {delta: 0.02, elapsed: 0},
    {name: 'probe.wls', enabled: true, values: {}});
  assert.throws(() => api.call('WarAI.SetRole', ['sniper']), /Rôle WarAI invalide/);
  assert.throws(() => api.call('WarAI.Fly', []), /Méthode WarAI inconnue/);
  const bare = unit(9, 0, 0);
  const bareApi = createScriptApi(bare, {...ctx, entities: [bare]}, {delta: 0.02, elapsed: 0},
    {name: 'probe.wls', enabled: true, values: {}});
  assert.throws(() => bareApi.call('WarAI.SetRole', ['assault']), /Composant WarAI Agent absent/);
  assert.equal(bareApi.call('WarAI.GetAction', []), '', 'reads stay neutral without the component');
});

import {agentState} from '../js/core/nav-mesh-agent.js';

test('regression: preferred range beyond weapon range still closes to shoot', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 1});
  self.waraiAgent.preferredRangeM = 25;
  self.waraiAgent.fireRangeM = 24;
  const hostile = unit(2, 1, 25, {health01: 1});
  run(runtime, [self, hostile], 4);
  assert.equal(self._waraiAction, 'engage');
  assert.ok(self._testDestination, 'moves instead of parking at 25 m');
  const destinationM = self._testDestination.x / PX;
  assert.ok(25 - destinationM <= 24, `stops within weapon range, destination ${destinationM} m`);
  // Already inside weapon range: fires.
  const runtime2 = fakeNav();
  const shooter = agentUnit(1, 0, 1, {health01: 1});
  shooter.waraiAgent.preferredRangeM = 25;
  shooter.waraiAgent.fireRangeM = 24;
  run(runtime2, [shooter, unit(2, 1, 25, {health01: 1})], 8);
  assert.ok(shooter._waraiShotsFired >= 1, 'shoots at 24 m');
});

test('engagement reaches firing range with real NavMesh stopping distances', () => {
  for (const stoppingDistance of [0, 0.15, 0.5]) {
    const runtime = createWarAIRuntime();
    const self = agentUnit(1, 0, 0);
    self.navMeshAgent.stoppingDistance = stoppingDistance;
    self.waraiAgent.preferredRangeM = 25;
    self.waraiAgent.fireRangeM = 24;
    const target = unit(2, 1, 40, {health01: 1});
    const entities = [self, target];
    for (let frame = 0; frame < 720; frame++) {
      const shots = self._waraiShotsFired ?? 0;
      runtime.tick(entities, 1 / 60, {mode: '3d'});
      if ((self._waraiShotsFired ?? 0) > shots) {
        assert.ok(Math.hypot(target.x - self.x, target.y - self.y) <= 24 * PX,
          'never fire outside weapon range');
      }
      updateNavMeshAgents(entities, 1 / 60, '3d');
    }
    assert.ok(self._waraiShotsFired > 0, 'must fire with stoppingDistance=' + stoppingDistance);
    assert.equal(self.navMeshAgent.stoppingDistance, stoppingDistance);
    assert.equal(self.waraiAgent.fireRangeM, 24);
  }
});

test('engagement leaves an agent at the weapon limit in place', () => {
  const runtime = createWarAIRuntime();
  const self = agentUnit(1, 0, 0);
  self.navMeshAgent.stoppingDistance = 0.5;
  self.waraiAgent.preferredRangeM = 25;
  self.waraiAgent.fireRangeM = 24;
  run(runtime, [self, unit(2, 1, 24, {health01: 1})]);
  assert.ok(self._waraiShotsFired > 0);
  assert.equal(agentState(self).destination, null);
});

test('regression: live RTSUnitHealth drops per shot, death stops the firing', () => {
  const source = `using UnityEngine;
public class RTSUnitHealth : MonoBehaviour {
  public int maxHealth = 100;
  public int health;
  public bool defeated;
  void Start(){ health = maxHealth; }
}`;
  const shooter = agentUnit(1, 0, 0, {health01: 1});
  shooter.waraiAgent.factionId = '0';
  shooter.waraiAgent.preferredRangeM = 20;
  shooter.warScripts = [];
  const target = unit(2, 1, 15, {
    factionId: 1,
    health01: 1,
    warScripts: [{scriptId: 'health', name: 'RTSUnitHealth.wls', enabled: true,
      values: {maxHealth: 16}, unityAxes: true}]
  });
  const scripts = warScriptRuntime;
  scripts.stop();
  const ctx = {mode: '3d', entities: [shooter, target],
    project: {id: 'p', scripts: [{id: 'health', name: 'RTSUnitHealth.wls', language: 'warscript', source}]},
    globals: {}, keys: new Set(), pressedKeys: new Set(), previousKeys: new Set(),
    time: {scale: 1, frame: 0, targetFrameRate: -1}, pointer: {}, log: () => {}};
  const runtime = fakeNav();
  const healthOf = () => target.warScripts[0].runtime.fields.health;
  let firstShotHealth = null;
  for (let frame = 0; frame < 20; frame++) {
    scripts.update(0.25, ctx);
    runtime.tick([shooter, target], 0.25, {mode: '3d'});
    if (firstShotHealth === null && shooter._waraiShotsFired === 1) firstShotHealth = healthOf();
  }
  assert.equal(firstShotHealth, 8, 'first shot: live health 16 -> 8, not zero, not lost');
  scripts.late();
  assert.deepEqual(scripts.errors, []);
  assert.equal(healthOf(), 0);
  assert.equal(target.warScripts[0].runtime.fields.defeated, true);
  assert.equal(target.health01, 0, 'mirrored health01 follows the script');
  assert.equal(shooter._waraiShotsFired, 2, 'no extra shots into the corpse');
  scripts.stop();
});

test('regression: at 20% health the unit leaves engage for cover/retreat at once', () => {
  for (const [retreatBelowHealth, expected] of [[0.25, 'retreat'], [0.1, 'cover']]) {
    const runtime = fakeNav();
    const self = agentUnit(1, 0, 0, {health01: 1});
    self.waraiAgent.minHoldMs = 1000;
    self.waraiAgent.switchMargin = 0.08;
    self.waraiAgent.retreatBelowHealth = retreatBelowHealth;
    const hostile = unit(2, 1, 30);
    const cover = wall(3, -4, {tag: 'Cover'});
    run(runtime, [self, hostile, cover], 4);
    assert.equal(self._waraiAction, 'engage', 'healthy: engage first');
    self.health01 = 0.2;
    run(runtime, [self, hostile, cover], 4);
    assert.equal(self._waraiAction, expected,
      `20% health must not stay suicidal in engage (retreatBelow=${retreatBelowHealth})`);
  }
});

test('regression: a manual order is never overwritten by a combat destination', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 1});
  self.waraiAgent.preferredRangeM = 10;
  const hostile = unit(2, 1, 15, {health01: 1});
  run(runtime, [self, hostile], 4);
  assert.equal(self._waraiAction, 'engage');
  const combatDestination = self._testDestination;
  assert.ok(combatDestination, 'combat destination was set first');
  // Manual order: advance 100 m, far from the old combat destination.
  agentState(self).destination = {x: 100 * PX, y: PX / 2};
  hostile.x = 20 * PX;
  run(runtime, [self, hostile], 8);
  assert.deepEqual(agentState(self).destination, {x: 100 * PX, y: PX / 2},
    'manual destination untouched');
  assert.equal(self._testDestination, combatDestination,
    'WarAI issued no new destination over the manual order');
  assert.equal(self._waraiManualOrder, true);
  // Order reached: WarAI movement resumes.
  self.x = 100 * PX - PX / 2;
  run(runtime, [self, hostile], 4);
  assert.equal(self._waraiManualOrder, false);
});

import {warAIFormationOffset, warAIFiringLaneBlocker} from '../js/core/warai-runtime.js';

test('WARAI.06 formation offsets are deterministic and anchored on the leader', () => {
  assert.deepEqual(warAIFormationOffset('wedge', 0, 4, 3), {forward: 0, right: 0});
  assert.deepEqual(warAIFormationOffset('wedge', 1, 4, 3), {forward: -3, right: -3});
  assert.deepEqual(warAIFormationOffset('wedge', 2, 4, 3), {forward: -3, right: 3});
  assert.deepEqual(warAIFormationOffset('wedge', 3, 4, 3), {forward: -6, right: -6});
  assert.deepEqual(warAIFormationOffset('column', 2, 4, 3), {forward: -6, right: 0});
  assert.deepEqual(warAIFormationOffset('line', 0, 3, 3), {forward: 0, right: -3});
  assert.deepEqual(warAIFormationOffset('line', 2, 3, 3), {forward: 0, right: 3});
  assert.deepEqual(warAIFormationOffset('grid', 3, 4, 3), {forward: -3, right: 1.5});
  assert.deepEqual(warAIFormationOffset('none', 2, 4, 3), {forward: 0, right: 0});
});

test('WARAI.06 squad forms up on the leader formation, combat still wins', () => {
  const runtime = fakeNav();
  const leader = squadUnit(1, 0, 0, 'alpha', {rotation: 90});
  leader.waraiAgent.squadFormation = 'wedge';
  leader.waraiAgent.squadFormationSpacingM = 3;
  const left = squadUnit(2, 0, 6, 'alpha');
  const right = squadUnit(3, 0, -6, 'alpha');
  run(runtime, [leader, left, right]);
  assert.equal(leader._waraiAction, 'hold', 'leader anchors the formation');
  assert.equal(left._waraiFormation, 'wedge');
  assert.equal(left._waraiAction, 'formation');
  assert.equal(right._waraiAction, 'formation');
  // Leader centre (0.5, 0.5) m, facing +x: wings 3 m back, 3 m aside.
  assert.ok(Math.abs(left._testDestination.x / PX - -2.5) < 0.01, 'left wing slot x');
  assert.ok(Math.abs(left._testDestination.y / PX - -2.5) < 0.01, 'left wing slot y');
  assert.ok(Math.abs(right._testDestination.x / PX - -2.5) < 0.01, 'right wing slot x');
  assert.ok(Math.abs(right._testDestination.y / PX - 3.5) < 0.01, 'right wing slot y');
  // Hostile in range: Engage (0.9) beats Formation (0.55).
  const hostile = unit(9, 1, 15, {health01: 1});
  run(runtime, [leader, left, right, hostile], 8);
  assert.equal(left._waraiAction, 'engage', 'combat breaks formation');
  // No formation configured: WARAI.05 behaviour, members just hold.
  const runtime2 = fakeNav();
  const leader2 = squadUnit(1, 0, 0, 'alpha');
  const member2 = squadUnit(2, 0, 6, 'alpha');
  run(runtime2, [leader2, member2]);
  assert.equal(member2._waraiFormation, 'none');
  assert.equal(member2._waraiAction, 'hold');
});

test('WARAI.06 firing lane: never shoot through an ally, fire when clear', () => {
  const runtime = fakeNav();
  const shooter = agentUnit(1, 0, 0, {health01: 1});
  const ally = unit(2, 0, 10, {health01: 1});
  const hostile = unit(3, 1, 20, {health01: 1});
  run(runtime, [shooter, ally, hostile], 12);
  assert.equal(shooter._waraiAction, 'engage');
  assert.equal(shooter._waraiShotsFired ?? 0, 0, 'ally in the lane: shot held');
  assert.equal(shooter._waraiFiringLaneBlocked, true);
  assert.equal(shooter._waraiFiringLaneBlockerId, '2');
  assert.equal(hostile.health01, 1, 'no damage through the ally');
  // Ally steps aside: the lane clears and fire resumes.
  ally.y = 5 * PX;
  run(runtime, [shooter, ally, hostile], 12);
  assert.equal(shooter._waraiFiringLaneBlocked, false);
  assert.ok(shooter._waraiShotsFired >= 1, 'fires once the lane is clear');
  assert.ok(hostile.health01 < 1);
  // Lane check disabled in the Inspector: old behaviour, shot goes out.
  const runtime2 = fakeNav();
  const shooter2 = agentUnit(1, 0, 0, {health01: 1});
  shooter2.waraiAgent.firingLaneEnabled = false;
  run(runtime2, [shooter2, unit(2, 0, 10, {health01: 1}), unit(3, 1, 20, {health01: 1})], 12);
  assert.ok(shooter2._waraiShotsFired >= 1, 'disabled lane check fires');
  // Geometry helper: hostiles and bystanders off the line never block.
  const a = unit(1, 0, 0);
  const b = unit(3, 1, 20);
  assert.equal(warAIFiringLaneBlocker([a, unit(4, 1, 10), b], a, b, {}), null,
    'a hostile in the lane is not a blocker');
  assert.equal(warAIFiringLaneBlocker([a, unit(5, 2, 10, {y: 5 * PX}), b], a, b, {}), null,
    'a neutral off the line does not block');
  assert.equal(warAIFiringLaneBlocker([a, unit(6, 2, 10), b], a, b, {})?.id, 6,
    'a neutral on the line blocks');
});

test('WARAI.06 WarNode nodes: catalogued, conditions read state, instructions drive the agent', async () => {
  const {sequenceInstructions, sequenceConditions, conditionPass, updateSequences, resetSequences} =
    await import('../js/core/logic-sequences.js');
  const {instructionLabels, conditionLabels, actionGroup, actionFields, conditionFields} =
    await import('../js/core/blueprint-catalog.js');
  for (const type of ['waraiSetSquad', 'waraiSetRole', 'waraiSetFormation',
      'waraiSetEnabled', 'waraiSuppress', 'waraiClearSuppression']) {
    assert.ok(sequenceInstructions.includes(type), type + ' is a runtime instruction');
    assert.ok(instructionLabels[type], type + ' has a French label');
    assert.equal(actionGroup(type), 'WarAI', type + ' has the WarAI group');
    assert.ok(Array.isArray(actionFields(type)), type + ' exposes fields');
  }
  for (const type of ['waraiActionIs', 'waraiSuppressed', 'waraiHasTarget',
      'waraiLineOfSightClear', 'waraiFiringLaneBlocked']) {
    assert.ok(sequenceConditions.includes(type), type + ' is a runtime condition');
    assert.ok(conditionLabels[type], type + ' has a French label');
    assert.ok(Array.isArray(conditionFields(type)), type + ' exposes fields');
  }
  const soldier = agentUnit(1, 0, 0);
  soldier._waraiAction = 'formation';
  soldier._waraiSuppressed = true;
  soldier._waraiTargetId = '9';
  soldier._waraiLineOfSightClear = true;
  soldier._waraiFiringLaneBlocked = false;
  const ctx = {entities: [soldier], player: null};
  assert.equal(conditionPass({type: 'waraiActionIs', value: 'formation'}, soldier, ctx), true);
  assert.equal(conditionPass({type: 'waraiActionIs', value: 'engage'}, soldier, ctx), false);
  assert.equal(conditionPass({type: 'waraiSuppressed'}, soldier, ctx), true);
  assert.equal(conditionPass({type: 'waraiHasTarget'}, soldier, ctx), true);
  assert.equal(conditionPass({type: 'waraiLineOfSightClear'}, soldier, ctx), true);
  assert.equal(conditionPass({type: 'waraiFiringLaneBlocked'}, soldier, ctx), false);
  // Instructions run in Play through a start sequence on the object.
  resetSequences();
  soldier.sequence = {enabled: true, event: 'start', conditions: [], instructions: [
    {type: 'waraiSetSquad', value: 'bravo', role: 'leader'},
    {type: 'waraiSetFormation', value: 'wedge'},
    {type: 'waraiSuppress', value: 0.5}
  ]};
  updateSequences(0.016, {playing: true, entities: [soldier], player: null, mode: '3d',
    keys: new Set(), pressedKeys: new Set()});
  assert.equal(soldier.waraiAgent.squadId, 'bravo');
  assert.equal(soldier.waraiAgent.squadRole, 'leader');
  assert.equal(soldier.waraiAgent.squadFormation, 'wedge');
  assert.equal(soldier._waraiSuppression, 0.5);
  resetSequences();
});

// WARAI.07 audit regressions: every test below reproduced a defect in
// Play simulation before its fix.

test('WARAI.07 audit: no faction or neutral faction never engages or fires', () => {
  const runtime = fakeNav();
  const lost = agentUnit(1, 0, 0, {health01: 1});
  lost.warScripts = [];
  lost.waraiAgent.factionId = '';
  const a = unit(2, 0, 10, {health01: 1});
  const b = unit(3, 1, 12, {health01: 1});
  run(runtime, [lost, a, b], 8);
  assert.equal(lost._waraiShotsFired ?? 0, 0, 'unknown faction shoots nobody');
  assert.equal(a.health01, 1);
  assert.equal(b.health01, 1);
  const runtime2 = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 1});
  const neutral = unit(2, 'neutral', 10, {health01: 1});
  run(runtime2, [self, neutral], 8);
  assert.notEqual(self._waraiAction, 'engage', 'neutral is never a target');
  assert.equal(self._waraiShotsFired ?? 0, 0);
  assert.equal(neutral.health01, 1);
  // A unit without a faction in the firing lane still blocks the shot.
  const blocker = unit(4, 0, 5, {health01: 1});
  blocker.warScripts = [];
  assert.equal(warAIFiringLaneBlocker([self, unit(5, 1, 20), blocker], self, unit(5, 1, 20))?.id, 4);
});

test('WARAI.07 audit: dead or removed hostile is forgotten at once', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0);
  const hostile = unit(2, 1, 40, {health01: 1});
  run(runtime, [self, hostile], 4);
  assert.equal(self._waraiAction, 'engage');
  hostile.health01 = 0;
  run(runtime, [self, hostile], 4);
  assert.equal(self._waraiAction, 'hold', 'no engaging a corpse until memory expiry');
  assert.equal(self._waraiTargetId, null);
  const runtime2 = fakeNav();
  const self2 = agentUnit(1, 0, 0);
  const hostile2 = unit(2, 1, 40);
  run(runtime2, [self2, hostile2], 4);
  run(runtime2, [self2], 4);
  assert.equal(self2._waraiAction, 'hold', 'removed hostile forgotten too');
  assert.equal(self2._waraiTargetId, null);
});

test('WARAI.07 audit: cover does not oscillate once posted behind the decor', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 0.5});
  const hostile = unit(2, 1, 30, {health01: 1});
  const cover = wall(3, -4, {tag: 'Cover'});
  const actions = [];
  for (let i = 0; i < 80; i++) {
    runtime.tick([self, hostile, cover], 0.25, {mode: '3d'});
    if (self._testDestination) {
      const cx = self.x + PX / 2, cy = self.y + PX / 2;
      const dx = self._testDestination.x - cx, dy = self._testDestination.y - cy;
      const distance = Math.hypot(dx, dy), step = Math.min(distance, 4 * PX * 0.25);
      if (distance > 0) { self.x += dx / distance * step; self.y += dy / distance * step; }
    }
    actions.push(self._waraiAction);
  }
  const switches = actions.filter((action, i) => i > 0 && action !== actions[i - 1]).length;
  assert.ok(switches <= 2, `cover/engage oscillation: ${switches} switches`);
  assert.equal(actions[actions.length - 1], 'cover');
});

test('WARAI.07 audit: retreat is one anchored leg, not a perpetual destination', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 0.1});
  const hostile = unit(2, 1, 30, {health01: 1});
  const destinations = [];
  for (let i = 0; i < 20; i++) {
    runtime.tick([self, hostile], 0.25, {mode: '3d'});
    if (self._testDestination) destinations.push(Math.round(self._testDestination.x / PX));
    self.x -= 4 * PX * 0.25; // simulate the retreat movement
  }
  assert.equal(self._waraiAction, 'retreat');
  assert.equal(new Set(destinations).size, 1, `destination kept moving: ${destinations}`);
});

test('WARAI.07 audit: dead agent path cancelled, manual order preserved', () => {
  const runtime = createWarAIRuntime();
  const self = agentUnit(1, 0, 0, {health01: 1});
  const hostile = unit(2, 1, 40);
  run(runtime, [self, hostile], 4);
  assert.ok(agentState(self).destination, 'WarAI destination set');
  self.health01 = 0;
  run(runtime, [self, hostile], 2);
  assert.equal(agentState(self).destination, null, 'corpse does not keep walking');
  const runtime2 = createWarAIRuntime();
  const ordered = agentUnit(1, 0, 0, {health01: 1});
  run(runtime2, [ordered, unit(2, 1, 40)], 4);
  setAgentDestination([ordered], ordered, {x: -50 * PX, y: 0}, '3d');
  ordered.waraiAgent.enabled = false;
  runtime2.tick([ordered], 0.25, {mode: '3d'});
  assert.ok(agentState(ordered).destination, 'manual order survives WarAI disable');
});

test('WARAI.07 audit: config change in Play keeps memory and own destination', () => {
  const runtime = createWarAIRuntime();
  const self = agentUnit(1, 0, 0);
  const hostile = unit(2, 1, 40);
  run(runtime, [self, hostile], 4);
  assert.equal(self._waraiAction, 'engage');
  self.waraiAgent.squadFormation = 'wedge'; // WarScript SetFormation path
  hostile.x = 20 * PX;
  run(runtime, [self, hostile], 6);
  assert.equal(self._waraiManualOrder ?? false, false,
    'own destination is not mistaken for a manual order after config change');
  assert.equal(self._waraiTargetId, '2', 'perception memory survived the config change');
});

test('WARAI.07 audit: suppression decays without component, respects opt-out', () => {
  const runtime = fakeNav();
  const shooter = agentUnit(1, 0, 0, {health01: 1});
  const target = unit(2, 1, 10, {health01: 1});
  run(runtime, [shooter, target], 4);
  assert.ok(target._waraiSuppression > 0, 'hit suppressed the target');
  shooter.x = -100 * PX;
  run(runtime, [shooter, target], 40);
  assert.equal(target._waraiSuppression, 0, 'suppression decays on a non-WarAI unit');
  const runtime2 = fakeNav();
  const shooter2 = agentUnit(1, 0, 0, {health01: 1});
  const immune = agentUnit(2, 1, 10, {health01: 1});
  immune.waraiAgent.suppressionEnabled = false;
  run(runtime2, [shooter2, immune], 8);
  assert.equal(immune._waraiSuppression ?? 0, 0, 'suppressionEnabled=false is respected');
});

test('WARAI.07 audit: cover against a shooter never perceived', () => {
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0, {health01: 1});
  const hostile = unit(2, 1, 20, {health01: 1});
  const blocker = wall(3, 10);
  const cover = wall(4, 3, {tag: 'Cover'});
  cover.y = 2 * PX;
  run(runtime, [self, hostile, blocker, cover], 4);
  assert.equal(self._waraiAction, 'hold', 'hostile behind the wall is not perceived');
  self.health01 = 0.5;
  self._waraiLastHitAtMs = 1000;
  self._waraiLastHitById = '2';
  run(runtime, [self, hostile, blocker, cover], 8);
  assert.equal(self._waraiAction, 'cover', 'last hit direction is enough to take cover');
});

test('WARAI.07 audit: formation set on a member drives the squad', () => {
  const runtime = fakeNav();
  const members = [1, 2, 3, 4].map(id => {
    const member = agentUnit(id, 0, id * 2);
    member.waraiAgent.squadId = 'alpha';
    return member;
  });
  members[2].waraiAgent.squadFormation = 'wedge';
  run(runtime, members, 8);
  assert.ok(members.every(member => member._waraiFormation === 'wedge'),
    'member SetFormation is not silently ignored');
});

test('WARAI.07 audit: 300 agents all decide and fire (no scheduler starvation)', () => {
  const runtime = fakeNav();
  const entities = [];
  for (let i = 0; i < 300; i++) {
    const member = agentUnit(i + 1, i % 2, (i % 20) * 8, {health01: 1});
    member.y = Math.floor(i / 20) * 8 * PX;
    entities.push(member);
  }
  for (let i = 0; i < 50; i++) entities.push(wall(1000 + i, i * 3));
  for (let i = 0; i < 180; i++) runtime.tick(entities, 1 / 60, {mode: '3d'});
  const snap = runtime.snapshot();
  assert.ok(snap.agents.length > 200, `agents alive ${snap.agents.length}`);
  assert.ok(snap.agents.every(agent => agent.action !== null),
    'every agent reached a decision at 300 units');
  assert.ok(snap.agents.reduce((sum, agent) => sum + agent.shotsFired, 0) > 0,
    'units actually fire at 300 units');
});

test('currentHealth agents decide and receive damage through the live script',()=>{
 const source=`using UnityEngine;
 public class RTSUnitHealth : MonoBehaviour {
  public float currentHealth = 20f;
  public float maxHealth = 40f;
  public bool dead = false;
  public void TakeDamage(float amount){ currentHealth -= amount * 0.5f; if(currentHealth <= 0f) dead=true; }
 }`;
 const self=agentUnit(1,'blue',0);
 self.waraiAgent.factionId='blue';
 self.waraiAgent.fireEnabled=false;
 self.warScripts=[{scriptId:'h',name:'RTSUnitHealth.wls',enabled:true,values:{}}];
 const entities=[self,unit(2,'red',40,{factionId:'red',warScripts:[]})],runtime=fakeNav();
 warScriptRuntime.stop();
 try{
  warScriptRuntime.update(.1,{mode:'3d',entities,project:{id:'iron',scripts:[{id:'h',name:'RTSUnitHealth.wls',language:'warscript',source}]},
   globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}});
  assert.equal(warAIHealth01(self),.5);
  run(runtime,entities);
  assert.equal(self._waraiAction,'engage');
  assert.equal(warAIApplyDamage(self,20),true);
  assert.equal(warAIHealth01(self),.25);
  assert.equal(warAIApplyDamage(self,20),true);
  assert.equal(warAIHealth01(self),0);
  assert.equal(runtime.tick(entities,.1).agents,0);
  assert.deepEqual(warScriptRuntime.errors,[]);
 }finally{warScriptRuntime.stop()}
});
test('perception picks up a faction assigned to scenery between ticks',()=>{
 const runtime=fakeNav(),self=agentUnit(1,'blue',0);
 const target={id:2,x:4*PX,y:0,w:PX,h:PX,depth3d:PX};
 run(runtime,[self,target]);
 assert.equal(self._waraiTargetId,null);
 target.factionId='red';
 run(runtime,[self,target]);
 assert.equal(self._waraiAction,'engage');
 assert.equal(String(self._waraiTargetId),'2');
});


test('WARAI.08 patrol: Inspector points, wait, loop and ping-pong', () => {
  assert.deepEqual(warAIParsePatrolPoints('10,0 ; 20,5; bad; 1,2,3 ; -3, 4'),
    [{x: 10, y: 0}, {x: 20, y: 5}, {x: -3, y: 4}]);
  assert.deepEqual(warAIParsePatrolPoints(''), []);
  const runtime = fakeNav();
  const self = agentUnit(1, 0, 0);
  self.waraiAgent.patrolPoints = '10,0 ; 20,0';
  self.waraiAgent.patrolWaitSeconds = 1;
  run(runtime, [self]);
  assert.equal(self._waraiAction, 'patrol');
  assert.equal(self._waraiPatrolIndex, 0);
  assert.ok(self._testDestination && self._testDestination.x === 10 * PX,
    'destination is the first patrol point');
  // Arrive at point 0, wait, then head to point 1.
  self.x = 10 * PX;
  run(runtime, [self], 2);
  assert.equal(self._waraiPatrolIndex, 0, 'waiting at the point');
  run(runtime, [self], 6);
  assert.equal(self._waraiPatrolIndex, 1, 'advanced after the wait');
  assert.ok(self._testDestination && self._testDestination.x === 20 * PX);
  // Loop back to point 0 after the last point.
  self.x = 20 * PX;
  run(runtime, [self], 10);
  assert.equal(self._waraiPatrolIndex, 0, 'loop wraps to the first point');
  // Combat interrupts the patrol.
  const hostile = unit(2, 1, 45, {health01: 1});
  run(runtime, [self, hostile]);
  assert.equal(self._waraiAction, 'engage', 'hostile interrupts patrol');
  // Ping-pong without loop.
  const rt2 = fakeNav();
  const walker = agentUnit(1, 0, 20);
  walker.waraiAgent.patrolPoints = '0,0 ; 10,0 ; 20,0';
  walker.waraiAgent.patrolLoop = false;
  walker.waraiAgent.patrolWaitSeconds = 0;
  run(rt2, [walker], 4);
  assert.equal(walker._waraiPatrolIndex, 0);
  walker.x = 0;
  run(rt2, [walker], 4);
  assert.equal(walker._waraiPatrolIndex, 1, 'ping-pong heads back instead of wrapping');
});

test('WARAI.08 rescue: goes to the wounded squadmate, heals, never revives', () => {
  const runtime = fakeNav();
  const rescuer = squadUnit(1, 0, 0, 'alpha', {health01: 1});
  const wounded = squadUnit(2, 0, 10, 'alpha', {health01: 0.2});
  wounded.waraiAgent.fireEnabled = false;
  run(runtime, [rescuer, wounded]);
  assert.equal(rescuer._waraiAction, 'rescue');
  assert.equal(rescuer._waraiRescueTargetId, '2');
  assert.ok(rescuer._testDestination && rescuer._testDestination.x > rescuer.x,
    'moves toward the wounded squadmate');
  // In reach: healing over time, capped at full.
  rescuer.x = 9 * PX;
  const before = wounded.health01;
  run(runtime, [rescuer, wounded], 8); // 2 s at 0.06/s
  assert.equal(rescuer._waraiRescuing, true);
  assert.ok(wounded.health01 > before + 0.08, `healed ${before} -> ${wounded.health01}`);
  run(runtime, [rescuer, wounded], 80);
  assert.ok(wounded.health01 <= 1, 'heal capped at full health');
  // Dead is dead: no rescue, no revive.
  const rt2 = fakeNav();
  const medic = squadUnit(1, 0, 0, 'alpha', {health01: 1});
  const dead = squadUnit(2, 0, 5, 'alpha', {health01: 0});
  run(rt2, [medic, dead]);
  assert.notEqual(medic._waraiAction, 'rescue');
  assert.equal(warAIHeal(dead, 0.5), false);
  assert.equal(dead.health01, 0);
  // Solo unit has nobody to rescue; healthy squadmate needs none.
  const rt3 = fakeNav();
  const solo = agentUnit(1, 0, 0, {health01: 1});
  run(rt3, [solo, unit(2, 0, 5, {health01: 0.2})]);
  assert.notEqual(solo._waraiAction, 'rescue');
});

test('WARAI.08 dispersion: deterministic, grows with distance, 0 degrees is perfect', () => {
  assert.equal(warAIShotDeviationM(3, 24, 0), 0);
  assert.equal(warAIShotDeviationM(3, 24, 1.2), warAIShotDeviationM(3, 24, 1.2),
    'same shot number, same deviation, every faction');
  const near = Math.abs(warAIShotDeviationM(5, 6, 2));
  const far = Math.abs(warAIShotDeviationM(5, 24, 2));
  assert.ok(far > near * 3.9, 'deviation scales with distance');
  // Long range with wide spread: some shots miss, no damage on a miss.
  const runtime = fakeNav();
  const shooter = agentUnit(1, 0, 0, {health01: 1});
  shooter.waraiAgent.preferredRangeM = 30;
  shooter.waraiAgent.fireRangeM = 30;
  shooter.waraiAgent.fireSpreadDegrees = 3;
  shooter.waraiAgent.fireIntervalSeconds = 0.25;
  const target = unit(2, 1, 24, {health01: 1});
  run(runtime, [shooter, target], 40);
  assert.ok(shooter._waraiShotsFired >= 8, `fired ${shooter._waraiShotsFired}`);
  assert.ok(shooter._waraiShotsHit < shooter._waraiShotsFired, 'some shots miss at range');
  assert.ok(shooter._waraiShotsHit > 0, 'some shots still hit');
  assert.ok(Math.abs((1 - target.health01) - shooter._waraiShotsHit * 0.08) < 1e-9,
    'damage only from hits');
  // Close range, default spread: every shot lands inside the target radius.
  const rt2 = fakeNav();
  const close = agentUnit(1, 0, 0, {health01: 1});
  close.waraiAgent.preferredRangeM = 20;
  run(rt2, [close, unit(2, 1, 10, {health01: 1})], 12);
  assert.equal(close._waraiShotsHit, close._waraiShotsFired);
});
