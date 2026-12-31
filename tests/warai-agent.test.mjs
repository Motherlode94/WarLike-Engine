import test from 'node:test';
import assert from 'node:assert/strict';
import {createCognitiveCore} from '../js/core/cognitive-core.js';
import {
  createBlackboard,
  createPerceptionMemory,
  createUtilityBrain,
  registerWarAIAgent
} from '../js/core/warai-agent.js';

test('blackboard facts expire instead of becoming eternal truth', () => {
  const board = createBlackboard();
  board.set('objectif', 'pont', {nowMs: 1000, ttlMs: 5000, confidence: 0.8, source: 'chef'});
  board.set('faction', 'rdc', {nowMs: 1000});
  assert.equal(board.get('objectif', 5999), 'pont');
  assert.equal(board.entry('objectif', 5999).confidence, 0.8);
  assert.equal(board.get('objectif', 6000), undefined);
  assert.equal(board.has('objectif', 6000), false);
  assert.deepEqual(board.snapshot(6000).map(fact => fact.key), ['faction']);
  assert.throws(() => board.set('  ', 1), /Invalid WarAI fact id/);
});

test('perception keeps last known position and forgets with decaying confidence', () => {
  const memory = createPerceptionMemory({memoryMs: 8000});
  memory.observe({id: 'hostile-1', kind: 'infantry', factionId: 'hostile', position: {x: 10, y: 0, z: 4}}, 0);
  memory.observe({id: 'allie-1', kind: 'infantry', factionId: 'rdc', position: {x: 1, y: 0, z: 1}}, 0);
  const seen = memory.get('hostile-1', 0);
  assert.equal(seen.confidence, 1);
  assert.deepEqual(seen.position, {x: 10, y: 0, z: 4});
  const fading = memory.get('hostile-1', 4000);
  assert.equal(fading.confidence, 0.5);
  assert.equal(fading.ageMs, 4000);
  assert.deepEqual(fading.position, {x: 10, y: 0, z: 4}, 'dernière position connue conservée');
  assert.deepEqual(
    memory.list(4000, {excludeFactionId: 'rdc'}).map(contact => contact.id),
    ['hostile-1'],
    'même mémoire pour toutes les factions, filtrage seulement'
  );
  assert.equal(memory.get('hostile-1', 8000), null, 'oubli complet après memoryMs');
  memory.observe({id: 'hostile-1', position: {x: 12, y: 0, z: 4}}, 9000);
  assert.equal(memory.get('hostile-1', 9000).observations, 1, 'réobservation après oubli repart à neuf');
});

test('utility brain clamps scores, breaks ties deterministically, handles disabled actions', () => {
  const brain = createUtilityBrain({
    actions: [
      {id: 'patrouiller', score: 0.4},
      {id: 'poursuivre', score: ctx => ctx.contacts.length ? 2 : 0},
      {id: 'fuir', score: 0.9, enabled: ctx => ctx.sante < 0.2}
    ]
  });
  let decision = brain.decide({contacts: [], sante: 1}, 0);
  assert.equal(decision.id, 'patrouiller');
  decision = brain.decide({contacts: [{id: 'h'}], sante: 1}, 1000);
  assert.equal(decision.id, 'poursuivre');
  assert.equal(decision.score, 1, 'score borné à 1');
  decision = brain.decide({contacts: [], sante: 0.1}, 2000);
  assert.equal(decision.id, 'fuir');

  const tie = createUtilityBrain({actions: [{id: 'a', score: 0.5}, {id: 'b', score: 0.5}]});
  assert.equal(tie.decide({}, 0).id, 'a', 'premier maximum déclaré, jamais un hasard');
  assert.throws(() => createUtilityBrain({actions: []}), /at least one action/);
  assert.throws(
    () => createUtilityBrain({actions: [{id: 'a', score: 1}, {id: 'a', score: 0}]}),
    /Duplicate WarAI action/
  );
});

test('hysteresis and minimum hold stop decision oscillation', () => {
  let scores = {tenir: 0.6, avancer: 0.5};
  const brain = createUtilityBrain({
    switchMargin: 0.08,
    minHoldMs: 1000,
    actions: [
      {id: 'tenir', score: () => scores.tenir},
      {id: 'avancer', score: () => scores.avancer}
    ]
  });
  assert.equal(brain.decide({}, 0).id, 'tenir');
  scores = {tenir: 0.6, avancer: 0.65};
  assert.equal(brain.decide({}, 2000).id, 'tenir', 'rivale à peine meilleure : pas de bascule');
  scores = {tenir: 0.6, avancer: 0.9};
  assert.equal(brain.decide({}, 2500).id, 'avancer', 'nettement meilleure et délai tenu : bascule');
  scores = {tenir: 0.95, avancer: 0.9};
  assert.equal(brain.decide({}, 2600).id, 'avancer', 'minHoldMs empêche le retour immédiat');
  assert.equal(brain.decide({}, 3600).id, 'avancer', 'marge non franchie : stabilité');
  scores = {tenir: 1, avancer: 0.5};
  assert.equal(brain.decide({}, 3700).id, 'tenir');
  assert.equal(brain.snapshot().switches, 2);
});

test('registered agent perceives before deciding inside the cognitive core', () => {
  const core = createCognitiveCore({budgetMs: 0});
  const applied = [];
  const agent = registerWarAIAgent(core, {
    id: 'escouade-alpha',
    factionId: 'rdc',
    perceptionHz: 10,
    decisionHz: 5,
    sense: () => [{id: 'hostile-1', kind: 'infantry', factionId: 'hostile', position: {x: 30, y: 0, z: 0}}],
    brain: createUtilityBrain({
      actions: [
        {id: 'patrouiller', score: 0.3},
        {id: 'engager', score: ctx => ctx.contacts.some(c => c.factionId !== ctx.factionId) ? 0.9 : 0}
      ]
    }),
    apply: decision => applied.push(decision.id)
  });
  core.tick(200, {});
  assert.deepEqual(applied, ['engager'], 'perception puis décision dans le même tick');
  assert.equal(agent.blackboard.get('warai.action', 200), 'engager');
  assert.equal(agent.snapshot(200).contacts[0].id, 'hostile-1');
  assert.equal(agent.unregister(), true);
  core.tick(1000, {});
  assert.deepEqual(applied, ['engager'], 'désinscrit : plus aucune réflexion');
});

test('agent registration rolls back perception if decision registration fails', () => {
  const core = createCognitiveCore({budgetMs: 0});
  core.register({id: 'x:decision', tick() {}});
  assert.throws(() => registerWarAIAgent(core, {
    id: 'x',
    brain: createUtilityBrain({actions: [{id: 'tenir', score: 1}]})
  }), /Duplicate cognitive agent/);
  assert.deepEqual(
    core.snapshot().agents.map(agent => agent.id),
    ['x:decision'],
    'aucun agent perception orphelin'
  );
});
