import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript, createWarScriptInstance} from '../script-editor/warscript.js';

// The reachable-objects guard (countReachable) used to re-walk the whole field
// graph after EVERY method entry of EVERY script instance — including pure
// readers such as RTSUnitHealth.IsAlive(), called thousands of times per frame
// by perception scans. The interpreter now re-checks only when the call could
// have changed the graph (field/member/index writes, collection mutation,
// native invoke, object creation); tick() still checks every instance once
// per frame, so a graph grown by another script or from outside is caught in
// the same frame. These tests pin both halves of that contract.

const code = source => {
  const c = compileWarScript(source);
  assert.deepEqual(c.diagnostics, []);
  return c;
};

test('guard: a writing call that grows the graph past the limit still throws at that call', () => {
  const p = code(`class Node { public Node next; }
public Node head;
public void Grow(){ for (int i = 0; i < 255; i++) { Node n = new Node(); n.next = head; head = n; } }
public int Peek(){ return 1; }`);
  const instance = createWarScriptInstance(p, {});
  let threw = null;
  // 255 new nodes per call (under the 256-per-call creation cap); the chain
  // crosses the 4096 reachable-objects limit after ~17 calls.
  for (let i = 0; i < 40 && !threw; i++) {
    try { instance.run('Grow'); } catch (error) { threw = error; }
  }
  assert.ok(threw, 'growing past the limit must throw');
  assert.match(threw.message, /Trop d’objets en mémoire/);
});

test('guard: a read-only call does not re-walk the graph, tick() still catches outside growth', () => {
  const p = code(`public int n = 0;
public int Peek(){ return 1; }`);
  const instance = createWarScriptInstance(p, {});
  instance.run('Peek');
  // Grow the graph from outside the interpreter (the shape an Inspector edit,
  // a save restore or another script's write would take): a 5000-deep chain.
  let chain = null;
  for (let i = 0; i < 5000; i++) chain = {next: chain};
  instance.fields.external = chain;
  // A pure reader changes nothing: no traversal, no throw from run()…
  assert.equal(instance.run('Peek'), 1);
  // …but the per-frame tick() check is unconditional and catches it.
  assert.throws(() => instance.tick(0.016), /Trop d’objets en mémoire/);
});

test('guard: ordinary scripts keep running frame after frame', () => {
  const p = code(`public int count = 0;
public bool Ready(){ return count >= 0; }
void Update(){ if (Ready()) count++; }`);
  const instance = createWarScriptInstance(p, {});
  for (let i = 0; i < 30; i++) { instance.run('Update'); instance.tick(0.016); }
  assert.equal(instance.fields.count, 30);
});
