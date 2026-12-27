import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,createWarScriptInstance,warScriptTemplate,warScriptTemplateFor,runWarScriptPreview} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {createUnityApi} from '../js/core/script-api-unity.js';

const ok=(source)=>{const p=compileWarScript(source);assert.equal(p.ok,true,JSON.stringify(p.diagnostics));return p};
const bad=(source,pattern)=>{const p=compileWarScript(source);assert.equal(p.ok,false,'devait échouer : '+source);assert.match(p.diagnostics[0].message,pattern);return p};

// A scene run by the real WarScript runtime, with Unity-axes components.
function scene(objects,{mode='2d',scripts={}}={}){
 const logs=[];const project={id:'unity-api-test',scripts:Object.entries(scripts).map(([id,source])=>({id,name:id+'.wls',language:'warscript',source}))};
 const ctx={mode,entities:objects,project,globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:(m,level,e)=>logs.push((e?.name||'?')+': '+m)};
 const runtime=new WarScriptRuntime();
 return {ctx,logs,runtime,step(dt=.02,n=1){for(let i=0;i<n;i++){runtime.update(dt,ctx);runtime.late()}if(runtime.errors.length)throw Error(runtime.errors.join('\n'))}};
}
const attach=(id,{values={}}={})=>({scriptId:id,name:id+'.wls',enabled:true,values,unityAxes:true});

test('a new script is a Unity MonoBehaviour class named after its file',()=>{
 const p=ok(warScriptTemplate);assert.equal(p.className,'NewBehaviourScript');
 assert.match(warScriptTemplate,/using UnityEngine;/);assert.match(warScriptTemplate,/public class NewBehaviourScript : MonoBehaviour/);
 assert.equal(ok(warScriptTemplateFor('Player Controller.wls')).className,'PlayerController');
});

test('Unity C# syntax: usings, attributes, properties, out, switch, ternary, casts, $"…", lambdas, coroutines',()=>{
 const p=ok(`using UnityEngine;
using System.Collections;
using System.Collections.Generic;
namespace Game {
[RequireComponent(typeof(Rigidbody2D))]
[DisallowMultipleComponent]
public class Player : MonoBehaviour
{
    [Header("Mouvement")]
    [Tooltip("Vitesse en m/s")]
    [Range(0f, 20f)] public float speed = 6.5f;
    [SerializeField] private int lives = 3;
    [HideInInspector] public int hidden;
    [Space] [TextArea] public string bio = "";
    public KeyCode jumpKey = KeyCode.Space;
    public Color tint = Color.red;
    public Vector2 spawn = new Vector2(1, 2);
    public GameObject target;
    public static int players;
    const float Gravity = 9.81f;
    public int Score { get; private set; }
    private Rigidbody2D rb;

    void Awake() { rb = GetComponent<Rigidbody2D>(); }
    IEnumerator Start() { yield return new WaitForSeconds(0.5f); yield return null; }
    void OnCollisionEnter2D(Collision2D collision) { if (collision.gameObject.CompareTag("Enemy")) lives--; }
    void OnTriggerEnter2D(Collider2D other) { Debug.Log($"Trigger {other.name}"); }
    void Update()
    {
        float h = Input.GetAxis("Horizontal");
        rb.velocity = new Vector2(h * speed, rb.velocity.y);
        int whole = (int)(speed * 2.5f);
        string state = lives > 0 ? "vivant" : "mort";
        switch (lives) { case 3: Debug.Log("plein"); break; case 1: case 2: break; default: Debug.Log("fin"); break; }
        if (Physics2D.Raycast(transform.position, Vector2.down, 1.1f)) Debug.Log("au sol");
        if (TryGetComponent<SpriteRenderer>(out SpriteRenderer sr)) sr.flipX = h < 0;
        StartCoroutine(Blink(3));
        double d = 2.0; long big = 5;
    }
    IEnumerator Blink(int times) { int i = 0; do { i++; yield return new WaitUntil(() => i > 0); } while (i < times); }
    public void TakeDamage(int amount) => lives -= amount;
    int Twice(int x) => x * 2;
}
}`);
 assert.equal(p.className,'Player');
 const f=Object.fromEntries(p.fields.map(x=>[x.name,x]));
 assert.equal(f.speed.header,'Mouvement');assert.equal(f.speed.tooltip,'Vitesse en m/s');assert.deepEqual(f.speed.range,[0,20]);
 assert.equal(f.hidden.public,false,'HideInInspector');assert.equal(f.bio.textArea,true);assert.equal(f.players.static,true);assert.equal(f.Gravity.constant,true);
 assert.equal(f.Score.property,true);assert.equal(f.lives.serialized,true);
 assert.equal(p.methodSignatures.Start.returnType,'IEnumerator');
 assert.deepEqual(p.methodSignatures.OnCollisionEnter2D.parameters.map(x=>x.type),['Collision2D']);
});

test('clear compile errors for Unity mistakes',()=>{
 bad('public class A : MonoBehaviour { void Update(){ GetComponent<Rigidbody>().velocity.x = 2; } }',/copie/);
 bad('public class A : MonoBehaviour { void Update(){ yield return null; } }',/coroutine/);
 bad('public class A : MonoBehaviour { IEnumerator Go(){ return null; } }',/yield break/);
 bad('public class A : MonoBehaviour { void Update(){ transform.Fly(); } }',/Transform n’a pas de méthode Fly/);
 bad('public class A : MonoBehaviour { void Update(){ float v = Time.speed; } }',/Time.speed n’existe pas/);
 bad('public class A : MonoBehaviour { void Update(){ Vector3 v = 5; } }',/incompatible avec Vector3/);
 bad('public class A : MonoBehaviour { void OnCollisionEnter(int x){} }',/Collision/);
 bad('public class A : MonoBehaviour { void Update(){ Time.deltaTime = 1; } }',/lecture seule|non modifiable/);
 bad('public class A : MonoBehaviour { [Range(1)] public float a; }',/Range/);
 bad('public class A : MonoBehaviour { void Update(){ KeyCode k = KeyCode.Spacebar; } }',/KeyCode.Spacebar n’existe pas/);
});

test('historical scripts keep their exact behaviour (no Unity axes, same API)',()=>{
 const entity={id:1,name:'Old',x:64,y:128,w:32,h:32,warScripts:[{scriptId:'old',name:'Old.wls',source:'Update(){ transform.position.x += 1; transform.position.y += 1; }'}]};
 const s=scene([entity]);s.step();
 assert.equal(entity.x,128);assert.equal(entity.y,192,'legacy 2D: corner, y down (screen)');
});

test('2D: Unity axes (centre, y up), Rigidbody2D, Input with KeyCode, GetComponent',()=>{
 const hero={id:1,name:'Hero',x:0,y:0,w:64,h:64,rigidbody2d:{enabled:true,bodyType:'dynamic',mass:1,gravityScale:1,vx:0,vy:0},boxCollider2d:{enabled:true},warScripts:[attach('Hero')]};
 const s=scene([hero],{scripts:{Hero:`using UnityEngine;
public class Hero : MonoBehaviour {
  public float jump = 5f;
  public Vector3 start;
  Rigidbody2D rb;
  void Start(){ rb = GetComponent<Rigidbody2D>(); start = transform.position; transform.position = new Vector3(2, 3, 0); }
  void Update(){ if (Input.GetKeyDown(KeyCode.Space)) rb.velocity = new Vector2(rb.velocity.x, jump); if (Input.GetKey(KeyCode.D)) rb.AddForce(Vector2.right * 2f, ForceMode2D.Impulse); }
}`}});
 s.step();
 const fields=hero.warScripts[0].runtime.fields;
 assert.deepEqual(fields.start,{x:.5,y:-.5,z:0},'centre of a 64×64 object at the origin, y up');
 assert.equal(hero.x,2*64-32);assert.equal(hero.y,-3*64-32,'y up: +3 m is above the origin');
 s.ctx.keys.add(' ');s.ctx.pressedKeys.add(' ');s.ctx.keys.add('d');s.step();
 assert.equal(hero.rigidbody2d.vy,-5*64,'jump upward = negative screen y');assert.equal(hero.rigidbody2d.vx,2*64);
});

test('scripts talk to each other: GetComponent<OtherScript>(), public fields, static fields, SendMessage',()=>{
 const enemy={id:2,name:'Enemy',x:100,y:0,w:32,h:32,warScripts:[attach('Health',{values:{hp:50}})]};
 const hero={id:1,name:'Hero',x:0,y:0,w:32,h:32,warScripts:[attach('Attacker',{values:{target:2}})]};
 const s=scene([hero,enemy],{scripts:{
  Health:`using UnityEngine;
public class Health : MonoBehaviour { public int hp = 100; public static int deaths; public bool dead;
  public void TakeDamage(int amount){ hp -= amount; if (hp <= 0 && !dead) { dead = true; deaths++; SendMessage("OnDeath"); } }
  void OnDeath(){ Debug.Log("mort de " + name); } }`,
  Attacker:`using UnityEngine;
public class Attacker : MonoBehaviour { public GameObject target; public int seen;
  void Start(){ Health h = target.GetComponent<Health>(); h.TakeDamage(20); seen = h.hp; target.GetComponent<Health>().TakeDamage(40); }
  void Update(){ if (Health.deaths > 0) Debug.Log($"morts : {Health.deaths}"); } }`}});
 s.step();
 assert.equal(hero.warScripts[0].runtime.fields.seen,30);
 assert.equal(enemy.warScripts[0].runtime.fields.hp,-10);
 assert.ok(s.logs.includes('Enemy: mort de Enemy'),s.logs.join('\n'));
 assert.ok(s.logs.includes('Hero: morts : 1'),s.logs.join('\n'));
});

test('coroutines, WaitForSeconds, WaitUntil, Invoke / InvokeRepeating / CancelInvoke',()=>{
 const o={id:1,name:'Timer',x:0,y:0,w:32,h:32,warScripts:[attach('Timer')]};
 const s=scene([o],{scripts:{Timer:`using UnityEngine;
using System.Collections;
public class Timer : MonoBehaviour { public int frames; public int ticks; public string log = "";
  IEnumerator Start(){ log += "a"; yield return new WaitForSeconds(0.1f); log += "b"; yield return StartCoroutine(Child()); log += "d"; yield return new WaitUntil(() => frames >= 20); log += "e"; }
  IEnumerator Child(){ yield return null; log += "c"; }
  void Awake(){ InvokeRepeating("Tick", 0.1f, 0.1f); Invoke("Stop", 0.35f); }
  void Tick(){ ticks++; }
  void Stop(){ CancelInvoke("Tick"); }
  void Update(){ frames++; } }`}});
 s.step(.02,1);assert.equal(o.warScripts[0].runtime.fields.log,'a');
 s.step(.02,5);assert.equal(o.warScripts[0].runtime.fields.log,'ab');
 s.step(.02,3);assert.equal(o.warScripts[0].runtime.fields.log,'abcd');
 s.step(.02,20);assert.equal(o.warScripts[0].runtime.fields.log,'abcde');
 assert.equal(o.warScripts[0].runtime.fields.ticks,3,'0.1, 0.2, 0.3 then cancelled at 0.35');
});

test('OnCollisionEnter2D(Collision2D) and OnTriggerEnter2D(Collider2D) receive the other object',()=>{
 const coin={id:2,name:'Coin',x:40,y:0,w:16,h:16,tags:['Coin'],boxCollider2d:{enabled:true,isTrigger:true}};
 const hero={id:1,name:'Hero',x:0,y:0,w:32,h:32,rigidbody2d:{enabled:true,bodyType:'dynamic',vx:0,vy:0},boxCollider2d:{enabled:true},warScripts:[attach('Picker')]};
 const wall={id:3,name:'Wall',x:40,y:40,w:32,h:32,boxCollider2d:{enabled:true}};
 const s=scene([hero,coin,wall],{scripts:{Picker:`using UnityEngine;
public class Picker : MonoBehaviour { public int coins; public string hit = "";
  void OnTriggerEnter2D(Collider2D other){ if (other.CompareTag("Coin")) { coins++; Destroy(other.gameObject); } }
  void OnCollisionEnter2D(Collision2D c){ hit = c.gameObject.name; } }`}});
 s.step();
 s.runtime.contact({kind:'trigger',stage:'enter',ownerId:1,otherId:2,otherName:'Coin',dimension:'2d'});
 s.runtime.contact({kind:'collision',stage:'enter',ownerId:1,otherId:3,otherName:'Wall',dimension:'2d'});
 assert.deepEqual(s.runtime.errors,[]);
 assert.equal(hero.warScripts[0].runtime.fields.coins,1);assert.equal(hero.warScripts[0].runtime.fields.hit,'Wall');
 assert.equal(coin._sequenceDestroyed,true);
});

test('3D: Physics.Raycast with out RaycastHit, Quaternion, Vector3 math, CharacterController.Move',()=>{
 const floor={id:2,name:'Floor',x:-320,y:-320,w:640,h:64,depth3d:640,elevation3d:-1,boxCollider:{enabled:true},collision3d:true};
 const hero={id:1,name:'Hero',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:2,warScripts:[attach('Probe')]};
 const s=scene([hero,floor],{mode:'3d',scripts:{Probe:`using UnityEngine;
public class Probe : MonoBehaviour { public float distance = -1; public string what = ""; public Vector3 dir; public float angle;
  void Start(){
    if (Physics.Raycast(transform.position, Vector3.down, out RaycastHit hit, 100f)) { distance = hit.distance; what = hit.collider.gameObject.name; }
    dir = Quaternion.Euler(0, 90, 0) * Vector3.forward;
    angle = Vector3.Angle(Vector3.up, Vector3.right);
    transform.rotation = Quaternion.LookRotation(Vector3.right);
  } }`}});
 s.step();
 const f=hero.warScripts[0].runtime.fields;
 assert.equal(f.what,'Floor');assert.ok(Math.abs(f.distance-2.5)<1e-6,'distance '+f.distance);
 // ORIENT.01: rotation 90 is drawn facing −X, and scripts agree; facing +X is therefore 270 (−90).
 assert.ok(Math.abs(f.dir.x+1)<1e-6&&Math.abs(f.dir.z)<1e-6,JSON.stringify(f.dir));
 assert.ok(Math.abs(f.angle-90)<1e-6);
 assert.ok(Math.abs(hero.rotation-270)<1e-6,'yaw '+hero.rotation);
});

test('Instantiate / Destroy with Unity objects, GameObject.Find, Time.timeScale',()=>{
 const bullet={id:5,name:'Bullet',x:0,y:0,w:8,h:8};
 const gun={id:1,name:'Gun',x:0,y:0,w:32,h:32,warScripts:[attach('Gun',{values:{prefab:5}})]};
 const s=scene([gun,bullet],{scripts:{Gun:`using UnityEngine;
public class Gun : MonoBehaviour { public GameObject prefab; public string copy = ""; public bool found;
  void Start(){ GameObject b = Instantiate(prefab, new Vector3(3, 0, 0), Quaternion.identity); copy = b.name; Destroy(b, 0.05f); found = GameObject.Find("Bullet") != null; Time.timeScale = 0.5f; } }`}});
 s.step();
 const f=gun.warScripts[0].runtime.fields;
 assert.equal(f.copy,'Bullet (copie)');assert.equal(f.found,true);assert.equal(s.ctx.time.scale,.5);
 const copy=s.ctx.entities.find(o=>o.name==='Bullet (copie)');assert.ok(copy);assert.equal(copy.x,3*64-4);
});

test('runtime errors read like Unity exceptions',()=>{
 const o={id:1,name:'A',x:0,y:0,w:32,h:32,warScripts:[attach('Broken')]};
 const s=scene([o],{scripts:{Broken:`using UnityEngine;
public class Broken : MonoBehaviour { public GameObject target; void Start(){ Debug.Log(target.name); } }`}});
 s.runtime.update(.02,s.ctx);
 assert.match(s.runtime.errors[0],/NullReferenceException/);
});

test('the editor preview runs Unity scripts (Transform, coroutines, Debug.Log)',()=>{
 const r=runWarScriptPreview(`using UnityEngine;using System.Collections;
public class Spin : MonoBehaviour { public float speed = 90f;
  IEnumerator Start(){ yield return new WaitForSeconds(0.25f); Debug.Log("prêt " + transform.position); }
  void Update(){ transform.Rotate(0, speed * Time.deltaTime, 0); transform.position += Vector3.forward * Time.deltaTime; } }`,{frames:60});
 assert.equal(r.ok,true,JSON.stringify(r.diagnostics));
 assert.ok(Math.abs(r.state.position.z-1)<1e-6);assert.ok(Math.abs(r.state.rotation.y-90)<1e-6);
 assert.ok(r.logs.some(l=>l.method==='Log'&&/^prêt \(0\.00, 0\.00, 0\.2/.test(l.args[0])),JSON.stringify(r.logs.filter(l=>l.method==='Log')));
});

test('createUnityApi value helpers: Vector3/Quaternion maths and text',()=>{
 const u=createUnityApi({entity:{id:1},ctx:{entities:[]},component:{unityAxes:true},clock:{delta:0,elapsed:0},scripts:null});
 assert.deepEqual(u.call('Vector3.Lerp',[{x:0,y:0,z:0},{x:10,y:0,z:0},.5]),{x:5,y:0,z:0});
 assert.equal(u.call('Mathf.Clamp01',[2]),1);
 const p=ok('public class A : MonoBehaviour { public string s; void Start(){ s = Vector3.one.ToString(); } }');
 const inst=createWarScriptInstance(p,{unity:u,read(){throw Error('read')},write(){},call(){}});inst.run('Start');assert.equal(inst.fields.s,'(1.00, 1.00, 1.00)');
});

// ---- Bitwise operators, [Flags] enums, generics, Unity export -------------------------------------------
import {convertWarScriptToUnity} from '../script-editor/warscript-to-unity.js';
const run=(source,method='Start')=>{const p=ok(source);const i=createWarScriptInstance(p,{read(){throw Error('read')},write(){},call(){}});i.run(method);return i.fields};

test('C# bitwise operators on int and bool, and [Flags] enums (CollisionFlags)',()=>{
 const f=run(`public class A : MonoBehaviour { public int r; public bool below; public bool side; public string text; public int bits; public bool both;
  void Start(){ int mask = 1 << 3 | 1; r = (mask & 8) >> 3; r += ~0 + 1; r |= 16; r ^= 1; r <<= 1;
   CollisionFlags flags = CollisionFlags.Sides | CollisionFlags.Below;
   below = (flags & CollisionFlags.Below) != 0; side = flags.HasFlag(CollisionFlags.Sides); text = flags.ToString(); bits = (int)flags;
   both = true & !false | false; List<List<int>> nested = new List<List<int>>(); } }`);
 assert.equal(f.r,(((1|16)^1)<<1));assert.equal(f.below,true);assert.equal(f.side,true);assert.equal(f.text,'Sides, Below');assert.equal(f.bits,5);assert.equal(f.both,true);
 bad('public class A : MonoBehaviour { void Start(){ int x = 3 & 1.5f; } }',/entiers/);
 bad('public class A : MonoBehaviour { void Start(){ KeyCode k = KeyCode.A | KeyCode.B; } }',/drapeaux/);
 bad('public class A : MonoBehaviour { void Start(){ CollisionFlags f = CollisionFlags.Below | 4; } }',/CollisionFlags/);
});

test('generics written in the script: generic methods and classes, constraints, default(T)',()=>{
 const f=run(`using UnityEngine;
using System.Collections.Generic;
public class Pool<T> where T : class {
  private List<T> items = new List<T>();
  public int Count { get; private set; }
  public void Add(T item) { items.Add(item); Count = items.Count; }
  public T Take() { if (items.Count == 0) return default(T); T last = items[items.Count - 1]; items.RemoveAt(items.Count - 1); Count = items.Count; return last; }
}
public class Bullet { public int id; public Bullet(int n) { id = n; } }
public class Pair<A, B> { public A first; public B second; public Pair(A a, B b) { first = a; second = b; } }
public class Game : MonoBehaviour {
  public int maxI; public float maxF; public string first; public int taken; public int left; public string pair; public bool empty;
  T Pick<T>(T a, T b, bool firstWins) { return firstWins ? a : b; }
  T First<T>(List<T> list) where T : class { return list.Count > 0 ? list[0] : default; }
  void Start() {
    maxI = Pick<int>(3, 7, false) + 1; maxF = Pick(2.5f, 1f, true);
    first = First(new List<string> { "a", "b" });
    Pool<Bullet> pool = new Pool<Bullet>(); pool.Add(new Bullet(1)); pool.Add(new Bullet(2));
    Bullet b = pool.Take(); taken = b.id; left = pool.Count; pool.Take(); empty = pool.Take() == null;
    Pair<string, int> p = new Pair<string, int>("vies", 3); pair = p.first + p.second;
    Dictionary<string, Pool<Bullet>> pools = new Dictionary<string, Pool<Bullet>>(); pools["a"] = pool;
  }
}`);
 assert.deepEqual({...f},{maxI:8,maxF:2.5,first:'a',taken:2,left:1,pair:'vies3',empty:true});
});

test('WarScript → Unity: a Unity-style script prints back as Unity C# (attributes, coroutines, generics, flags)',()=>{
 const source=`using UnityEngine;
using System.Collections;
using System.Collections.Generic;
public class Pool<T> { List<T> items = new List<T>(); public void Add(T x) { items.Add(x); } }
public class Hero : MonoBehaviour {
  [Header("Saut")] [Range(0f, 20f)] public float jump = 6f;
  [SerializeField] private int lives = 3;
  public static int heroes;
  public int Score { get; private set; }
  private Rigidbody2D rb;
  void Awake() { rb = GetComponent<Rigidbody2D>(); }
  IEnumerator Start() { yield return new WaitForSeconds(0.5f); yield return new WaitUntil(() => lives > 0); }
  void Update() {
    if (Input.GetKeyDown(KeyCode.Space)) rb.velocity = new Vector2(rb.velocity.x, jump);
    CollisionFlags f = CollisionFlags.Below | CollisionFlags.Sides; bool ground = (f & CollisionFlags.Below) != 0;
    switch (lives) { case 0: Debug.Log($"Perdu {Score}"); break; default: break; }
  }
}`;
 const r=convertWarScriptToUnity(source);
 assert.equal(r.ok,true,JSON.stringify(r.diagnostics));
 for(const piece of ['using UnityEngine;','using System.Collections;','using System.Collections.Generic;','public class Hero : MonoBehaviour','[Header("Saut")]','[Range(0f, 20f)]','[SerializeField]','private int lives = 3;','public static int heroes;','public int Score { get; private set; }',
  'IEnumerator Start()','yield return new WaitUntil(() => lives > 0);','rb.velocity = new Vector2(rb.velocity.x, jump);','bool ground = (f & CollisionFlags.Below) != 0;','Debug.Log($"Perdu {Score}");','public class Pool<T>'])
  assert.ok(r.source.includes(piece),piece+'\n'+r.source);
 // The Unity file is still a valid WarScript: same AST shape.
 assert.equal(compileWarScript(r.source).ok,true);
});

test('WarScript → Unity maps the historical API and refuses what Unity lacks',()=>{
 const legacy=convertWarScriptToUnity('public float speed = 45;\n[Persist] public int best;\nUpdate() {\n Log("x");\n Rotate(speed * Time.deltaTime);\n transform.position.x += 0.5 * Time.deltaTime;\n Save.SetBool("seen", true);\n Animator.SetTrigger("Jump");\n Vector3 v = Vector3(1, 2, 3);\n}',{className:'Spinner'});
 assert.equal(legacy.ok,true,JSON.stringify(legacy.diagnostics));
 assert.match(legacy.source,/public class Spinner : MonoBehaviour/);assert.match(legacy.source,/void Update\(\)/);assert.match(legacy.source,/Debug\.Log\("x"\);/);
 assert.match(legacy.source,/transform\.Rotate\(0f, 0f, speed \* Time\.deltaTime\);/);
 assert.match(legacy.source,/transform\.position = new Vector3\(transform\.position\.x \+ 0\.5f \* Time\.deltaTime, transform\.position\.y, transform\.position\.z\);/);
 assert.match(legacy.source,/PlayerPrefs\.SetInt\("seen", true \? 1 : 0\);/);assert.match(legacy.source,/GetComponent<Animator>\(\)\.SetTrigger\("Jump"\);/);assert.match(legacy.source,/new Vector3\(1, 2, 3\)/);
 assert.ok(legacy.warnings.some(w=>/Persist/.test(w.message)));
 const refused=convertWarScriptToUnity('Update() { Events.Emit("hit"); Set("a", 1); }');
 assert.equal(refused.ok,false);assert.equal(refused.diagnostics.length,2);assert.match(refused.diagnostics[0].message,/Events\.Emit/);
});

test('PM.02 reusable movement scripts compile and respect configured speed',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const name of ['PlatformerMovement','TopDownMovement']){
  const source=await readFile(new URL('../examples/gameplay/2d/'+name+'.wls',import.meta.url),'utf8');ok(source);
  const hero={id:1,name:'Hero',x:0,y:0,w:64,h:64,rigidbody2d:{enabled:true,bodyType:'dynamic',mass:1,gravityScale:0,vx:0,vy:0},boxCollider2d:{enabled:true},warScripts:[attach(name,{values:{walkSpeed:3,speed:3}})]};
  const s=scene([hero],{scripts:{[name]:source}});
  s.ctx.keys.add('d');s.step();
  assert.equal(hero.rigidbody2d.vx,3*64);
  s.ctx.keys.clear();s.step();assert.equal(hero.rigidbody2d.vx,0);
 }
});

test('PM.02b jump script: authored speed, one airborne jump, landing resets budget',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../examples/gameplay/2d/PlatformerJump.wls',import.meta.url),'utf8');ok(source);
 const hero={id:1,name:'Hero',x:0,y:0,w:64,h:64,rigidbody2d:{enabled:true,bodyType:'dynamic',mass:1,gravityScale:1,vx:0,vy:0},boxCollider2d:{enabled:true},warScripts:[attach('Jump',{values:{jumpSpeed:5,maxJumps:2}})]};
 const floor={id:2,name:'Floor',x:-128,y:64,w:320,h:32,boxCollider2d:{enabled:true}};
 const s=scene([hero,floor],{scripts:{Jump:source}});
 const press=()=>{s.ctx.keys.add(' ');s.ctx.pressedKeys.add(' ');s.step();s.ctx.keys.clear();s.ctx.pressedKeys.clear();s.step()};
 s.step();press();assert.equal(hero.rigidbody2d.vy,-320);
 hero.y=-128;hero.rigidbody2d.vy=0;press();assert.equal(hero.rigidbody2d.vy,-320);
 hero.rigidbody2d.vy=0;press();assert.equal(hero.rigidbody2d.vy,0,'third jump rejected');
 hero.y=0;s.step();press();assert.equal(hero.rigidbody2d.vy,-320,'landing restores jump budget');
});
test('PM.02b coyote time and buffered landing with single jump',async()=>{
 const {readFile}=await import('node:fs/promises');
 const source=await readFile(new URL('../examples/gameplay/2d/PlatformerJump.wls',import.meta.url),'utf8');
 const hero={id:1,name:'Hero',x:0,y:0,w:64,h:64,rigidbody2d:{enabled:true,bodyType:'dynamic',mass:1,vx:0,vy:0},boxCollider2d:{enabled:true},warScripts:[attach('Jump',{values:{maxJumps:1,coyoteTime:.1,jumpBuffer:.12}})]};
 const floor={id:2,name:'Floor',x:-128,y:64,w:320,h:32,boxCollider2d:{enabled:true}};
 const s=scene([hero,floor],{scripts:{Jump:source}});
 const press=()=>{s.ctx.keys.add(' ');s.ctx.pressedKeys.add(' ');s.step();s.ctx.keys.clear();s.ctx.pressedKeys.clear();s.step()};
 s.step();hero.x=400;press();assert.equal(hero.rigidbody2d.vy,-448,'coyote jump');
 hero.rigidbody2d.vy=0;s.step(.02,10);press();assert.equal(hero.rigidbody2d.vy,0,'airborne request waits');
 hero.x=0;hero.y=0;s.step();assert.equal(hero.rigidbody2d.vy,-448,'buffered jump on landing');
});

test('PM.03 3D movement script compiles and moves a native CharacterController',async()=>{
 const {readFile}=await import('node:fs/promises');
 const {defaultCharacterController}=await import('../js/core/character-controller-3d.js');
 const source=await readFile(new URL('../examples/gameplay/3d/PlayerMovement3D.wls',import.meta.url),'utf8');ok(source);
 const hero={id:1,name:'Hero',type:'player',x:0,y:0,w:32,h:96,depth3d:32,elevation3d:0,rotation:0,characterController:defaultCharacterController(),warScripts:[attach('Move',{values:{walkSpeed:3,gravity:0,faceMovement:false}})]};
 const s=scene([hero],{mode:'3d',scripts:{Move:source}});
 s.ctx.keys.add('d');s.step(.02,5);
 assert.ok(Math.abs(hero.x-3*64*.1)<.01,'configured movement speed: '+hero.x);
 s.ctx.keys.clear();const x=hero.x;s.step(.02,5);assert.equal(hero.x,x,'released input stops horizontal movement');
});

test('PM.04 camera examples compile and execute with existing Transform APIs',async()=>{
 const {readFile}=await import('node:fs/promises');
 for(const name of ['FPSCamera','TPSCamera','RTSCamera']){
  const source=await readFile(new URL('../examples/gameplay/3d/cameras/'+name+'.wls',import.meta.url),'utf8');ok(source);
  const target={id:1,name:'Target',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0};
  const camera={id:2,name:'Camera',x:0,y:0,w:32,h:32,depth3d:32,elevation3d:10,rotation:0,sceneCamera3d:{enabled:true,mode:'free',orientation:'unity'},warScripts:[attach(name,{values:{player:1,target:1}})]};
  const s=scene([target,camera],{mode:'3d',scripts:{[name]:source}});
  const before=JSON.stringify([camera.x,camera.y,camera.elevation3d]);
  s.ctx.keys.add('d');s.step(.02,5);
  assert.notEqual(JSON.stringify([camera.x,camera.y,camera.elevation3d]),before,name+' moves the camera');
  assert.ok([camera.x,camera.y,camera.elevation3d].every(Number.isFinite));
 }
});

test('PM.05 Unity-style named actions use per-entity bindings and stable frame edges',()=>{
 const source="using UnityEngine;\npublic class RemappedInput : MonoBehaviour {\n void Update(){\n  if(Input.GetActionDown(\"use\")) transform.Translate(1f,0f,0f);\n  if(Input.GetAction(\"use\")) transform.Translate(0f,0f,1f);\n  if(Input.GetActionUp(\"use\")) transform.Translate(-1f,0f,0f);\n }\n}";ok(source);
 const owner={id:1,name:'Owner',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,inputActions:{enabled:true,customActions:{use:'v,gamepad0:button2'}},warScripts:[attach('input')]};
 const s=scene([owner],{mode:'3d',scripts:{input:source}});
 s.ctx.keys.add('e');s.step();assert.equal(owner.x,0);
 s.ctx.keys.clear();s.ctx.keys.add('v');s.ctx.pressedKeys.add('v');s.step();assert.equal(owner.x,64);
 s.ctx.previousKeys.add('v');s.ctx.pressedKeys.clear();s.step();assert.equal(owner.x,64);assert.equal(owner.y,128);
 s.ctx.keys.clear();s.step();assert.equal(owner.x,0);
 s.ctx.previousKeys.clear();s.ctx.keys.add('gamepad0:button2');s.step();assert.equal(owner.x,64);
 owner.inputActions.enabled=false;s.ctx.previousKeys.clear();s.step();assert.equal(owner.x,64);
});

test('PM.06 locomotion adapters compile and publish actual body velocity to Animator parameters',async()=>{
 const {readFile}=await import('node:fs/promises');
 const parameters=[{name:'Speed',type:'float',default:0},{name:'VerticalSpeed',type:'float',default:0},{name:'Moving',type:'bool',default:false},{name:'Grounded',type:'bool',default:false}];
 for(const mode of ['2d','3d']){
  const name=mode==='2d'?'LocomotionAnimator2D':'LocomotionAnimator3D';
  const source=await readFile(new URL('../examples/gameplay/'+mode+'/'+name+'.wls',import.meta.url),'utf8');ok(source);
  const owner={id:1,name:'Hero',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,rotation:0,animatorGraph:{entry:'idle',states:[{id:'idle',clip:'Idle',duration:1}],transitions:[],parameters:structuredClone(parameters)},warScripts:[attach(name)]};
  if(mode==='2d')owner.rigidbody2d={enabled:true,bodyType:'dynamic',mass:1,gravityScale:0,vx:192,vy:0};
  else{owner.characterController={enabled:true};owner._characterController={isGrounded:true,velocity:{x:3,y:0,z:4},collisionFlags:0,verticalSpeed:0};}
  const s=scene([owner],{mode,scripts:{[name]:source}});s.step();
  assert.equal(owner.animatorParameters.Speed,mode==='2d'?3:5);
  assert.equal(owner.animatorParameters.Moving,true);
  if(mode==='3d')assert.equal(owner.animatorParameters.Grounded,true);
  if(mode==='2d')owner.rigidbody2d.vx=0;else owner._characterController.velocity={x:0,y:0,z:0};
  s.step();assert.equal(owner.animatorParameters.Speed,0);assert.equal(owner.animatorParameters.Moving,false);
 }
});


test('SpriteRenderer.color sets instance tint without mutating texture or legacy rectangle color',()=>{
 const source='data:image/png;base64,AAAA';
 const entity={id:71,name:'Tinted',type:'prefab',x:0,y:0,w:32,h:32,color:'#8899aa',spriteDataUrl:source,spriteRenderer2d:{enabled:true,opacity:1},warScripts:[attach('tint')]};
 const script='public class Tint : MonoBehaviour { public Color readback = Color.white; void Start(){ SpriteRenderer sr=GetComponent<SpriteRenderer>(); sr.color=new Color(1f,0f,0f,0.5f); readback=sr.color; } }';
 ok(script);const s=scene([entity],{scripts:{tint:script}});s.step();
 assert.equal(entity.spriteRenderer2d.tint,'#ff0000');assert.equal(entity.spriteRenderer2d.opacity,.5);assert.equal(entity.color,'#8899aa');assert.equal(entity.spriteDataUrl,source);
});
