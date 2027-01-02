// PERF — the synchronous executor (execSync) must be indistinguishable from the
// generator executor (exec) for every body that cannot yield: same results, same
// control flow, same budget errors. Bodies with a yield keep the generator path.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,createWarScriptInstance,runWarScriptPreview} from '../script-editor/warscript.js';

const run=(source,frames=1)=>{const p=runWarScriptPreview(source,{frames});assert.equal(p.ok,true,p.diagnostics?.[0]?.message);return p};

test('control flow battery through the fast path: loops, switch, foreach, try/catch/finally',()=>{
 const p=run(`public int total;public int caught;public int fin;
Start() {
    int s = 0;
    for (int i = 0; i < 10; i++) { if (i == 3) continue; if (i == 8) break; s += i; }
    int j = 0; while (j < 5) { s += 2; j++; }
    do { s += 1; j--; } while (j > 3);
    switch (s) { case 36: s += 100; break; default: s += 1000; break; }
    var list = new List<int>(); list.Add(1); list.Add(2); list.Add(3);
    foreach (int v in list) { s += v; }
    try { throw new Exception("boom"); } catch (Exception e) { caught = s; } finally { fin = 7; }
    total = s;
}`);
 assert.equal(p.fields.caught,1043);
 assert.equal(p.fields.fin,7);
 assert.equal(p.fields.total,1043);
});

test('nested blocks, local functions and lambdas keep their scoping on the fast path',()=>{
 const p=run(`public int total;public int outer;
Start() {
    int x = 5;
    if (x > 0) { int y = 3; x += y; }
    int Add(int a, int b) { return a + b; }
    Func<int, int> mul = (int a) => { return a * 2; };
    total = Add(x, mul(10));
    outer = x;
}`);
 assert.equal(p.fields.outer,8);
 assert.equal(p.fields.total,28);
});

test('return values propagate through nested blocks and multi-statement groups',()=>{
 const p=run(`public int total;
int Pick(int n) {
    if (n > 0) {
        while (true) {
            if (n > 1) { return 42; }
            return 1;
        }
    }
    return -1;
}
Start() { total = Pick(5) + Pick(1) + Pick(0); }`);
 assert.equal(p.fields.total,42);
});

test('budget is still enforced identically on the fast path (runaway loop)',()=>{
 const program=compileWarScript(`public int n;
Update() { while (true) { n++; } }`);
 assert.equal(program.ok,true);
 const instance=createWarScriptInstance(program,{unity:null,read(){return null},write(){},call(){return null}});
 assert.throws(()=>instance.run('Update'),/Budget d’exécution dépassé/);
});

test('a body with yield break only, and a real coroutine, keep working (generator path)',()=>{
 const p=run(`public int steps;public string log;
IEnumerator Co() { steps++; yield break; }
IEnumerator Wait() { log += "a"; yield return null; log += "b"; }
Start() { StartCoroutine(Co()); StartCoroutine(Wait()); }`,3);
 assert.equal(p.fields.steps,1);
 assert.equal(p.fields.log,'ab');
});

test('an IEnumerator body is not drained synchronously by mistake',()=>{
 const p=run(`public string log;
IEnumerator Co() { log += "x"; yield return null; log += "y"; }
Start() { var c = Co(); log += "s"; }`,2);
 assert.equal(p.fields.log,'s');
});
