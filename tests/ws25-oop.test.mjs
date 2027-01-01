// WS.25 — Object-oriented WarScript: classes, inheritance, encapsulation, constructors.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,runWarScriptPreview} from '../script-editor/warscript.js';
import {convertWarScriptToCSharp} from '../script-editor/warscript-to-csharp.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {snapshotScriptValue,restoreScriptValue,countReachable} from '../js/core/script-api-oop.js';
import {callSaveScript} from '../js/core/script-api-save.js';

const weapons=`abstract class Arme {
    public string Nom { get; private set; }
    protected int degats;
    private int munitions = 3;
    public Arme(string nom, int d) { Nom = nom; degats = d; }
    public abstract int Degats();
    public bool Tirer() { if (munitions <= 0) { return false; } munitions--; return true; }
    public int Munitions { get { return munitions; } }
}
class Epee : Arme {
    public Epee() : base("Épée", 25) { }
    public override int Degats() { return degats * 2; }
}
class Hache : Epee {
    public override int Degats() { return base.Degats() + 1; }
}
`;
const messageOf=source=>compileWarScript(source).diagnostics[0]?.message;
const run=(source,frames=1)=>{const p=runWarScriptPreview(source,{frames});assert.equal(p.ok,true,p.diagnostics?.[0]?.message);return p};

test('constructors, inheritance, abstract and virtual methods, base calls, properties, is / as',()=>{
 const p=run(weapons+`public int total;public string label;public bool sword;public bool axeIsAxe;
Arme arme;
Start() {
    arme = new Hache();
    total = arme.Degats();
    label = arme.Nom + " / " + arme;
    sword = arme is Epee;
    Hache h = arme as Hache;
    axeIsAxe = h != null && h == arme;
    arme.Tirer(); arme.Tirer();
    total = total * 100 + arme.Munitions;
}`);
 assert.equal(p.fields.total,5101,'Hache → Epee.Degats ×2 +1 = 51, then 1 shot left');
 assert.equal(p.fields.label,'Épée / Hache','the property set by the base constructor; an object prints as its class');
 assert.equal(p.fields.sword,true);assert.equal(p.fields.axeIsAxe,true);
 assert.equal(p.fields.arme.$class,'Hache');
});

test('encapsulation is checked by the compiler: private, protected, read-only properties, constructors',()=>{
 assert.match(messageOf(weapons+'Start(){Epee e=new Epee();int m=e.munitions;}'),/munitions est privé dans Arme/);
 assert.match(messageOf(weapons+'Start(){Epee e=new Epee();int d=e.degats;}'),/degats est protégé dans Arme/);
 assert.match(messageOf(weapons+'Start(){Epee e=new Epee();e.Nom="x";}'),/Nom est privé dans Arme/);
 assert.match(messageOf(weapons+'Start(){Epee e=new Epee();e.Munitions=1;}'),/lecture seule/);
 assert.match(messageOf('class A{public int X{get;}}\nStart(){A a=new A();a.X=2;}'),/lecture seule \(modifiable dans A seulement\)/);
 assert.match(messageOf('class A{private A(){}}\nStart(){A a=new A();}'),/constructeur de A n’est pas public/);
 assert.match(messageOf('class A{private int x;}\nclass B:A{public int Get(){return x;}}'),/x est privé dans A/,'a subclass does not see private members');
 assert.equal(compileWarScript('class A{protected int x;}\nclass B:A{public int Get(){return x;}}').ok,true,'but sees protected ones');
});

test('inheritance rules: override, abstract, base constructor, cycles, names',()=>{
 assert.match(messageOf('class A{public void F(){}}\nclass B:A{public override void F(){}}'),/n’est pas virtual dans A/);
 assert.match(messageOf('class A{public virtual void F(){}}\nclass B:A{public void F(){}}'),/Ajoute override/);
 assert.match(messageOf('class A{public virtual int F(){return 1;}}\nclass B:A{public override float F(){return 1;}}'),/garder la signature/);
 assert.match(messageOf('abstract class A{public abstract void F();}\nclass B:A{}'),/doit redéfinir la méthode abstract F/);
 assert.match(messageOf('abstract class A{}\nStart(){A a=new A();}'),/abstract : crée une de ses sous-classes/);
 assert.match(messageOf('class A{public A(int x){}}\nclass B:A{}'),/doit appeler base\(int x\)/);
 assert.match(messageOf('class A:B{}\nclass B:A{}'),/Héritage circulaire/);
 assert.match(messageOf('Start(){}\nclass A:MonoBehaviour{}'),/Seul le script lui-même hérite de MonoBehaviour/);
 assert.match(messageOf('class Events{}\nStart(){}'),/Nom de classe réservé/);
 assert.match(messageOf('class A{public static int n;}\nStart(){A a=new A();int k=a.n;}'),/n est static : écris A\.n/);
 assert.match(messageOf('class A{}\nclass B{}\nStart(){A a=new B();}'),/B n’est pas un A\./);
 assert.match(messageOf('class A{}\nclass B:A{}\nStart(){A a=new A();B b=a;}'),/utilise « as B »/);
 assert.match(messageOf('class A{}\nStart(){int n=new A();}'),/ne va pas dans une variable int/);
 assert.match(messageOf('class A{}\nStart(){A a=null;int n=a+1;}'),/impossible sur un objet/);
});

test('objects are references: shared objects and cycles, null references at run time',()=>{
 const p=run(`class Noeud { public int v; public Noeud suivant; public Noeud(int x){ v = x; } }
Noeud tete;public int count;public bool same;
Start(){ tete = new Noeud(1); tete.suivant = new Noeud(2); tete.suivant.suivant = tete; Noeud n = tete; for (int i = 0; i < 5; i++) { count = count + n.v; n = n.suivant; } Noeud alias = tete; alias.v = 10; same = tete.v == 10; }`);
 assert.equal(p.fields.count,7);assert.equal(p.fields.same,true,'two variables, one object');
 assert.deepEqual(p.fields.tete.suivant.suivant,{$ref:1},'the preview shows the cycle');
 const nul=runWarScriptPreview('class A{public int v;}\nA a;public int n;\nStart(){n=a.v;}',{frames:0});
 assert.equal(nul.ok,false);assert.match(nul.diagnostics[0].message,/Référence nulle : v/);
});

test('a script keeps its objects between frames and through a game save (shared objects and cycles)',()=>{
 const source=`class Compteur { public int n; public Compteur autre; public void Plus(){ n++; } }
Compteur a;Compteur b;public int seen;
Start(){ a = new Compteur(); b = a; a.autre = a; }
Update(){ a.Plus(); seen = b.n; }`;
 const entities=[{id:1,name:'A',type:'object',x:0,y:0,w:8,h:8,warScripts:[{scriptId:'s',name:'S.wls',source}]}];
 const ctx={mode:'2d',entities,project:{scripts:[]},globals:{},keys:new Set(),pressedKeys:new Set(),signal(){}};
 const runtime=new WarScriptRuntime();for(let i=0;i<3;i++)runtime.update(.02,ctx);
 assert.deepEqual(runtime.errors,[]);
 const stored=entities[0].warScripts[0].runtime.fields;assert.equal(stored.seen,3);
 assert.deepEqual(stored.b,{$ref:1},'b is stored as a reference to a');
 const saved=JSON.parse(JSON.stringify(entities)),again=new WarScriptRuntime(),loaded={...ctx,entities:saved};
 again.update(.02,loaded);
 assert.deepEqual(again.errors,[]);
 assert.equal(saved[0].warScripts[0].runtime.fields.seen,4,'after loading, a and b are still the same object');
});

test('JSON.Stringify / JSON.Parse keep classes and cycles; the snapshot helpers round-trip',()=>{
 const a={$class:'A',v:1},b={$class:'A',v:2,other:a};a.other=b;
 const back=restoreScriptValue(JSON.parse(JSON.stringify(snapshotScriptValue({a,b}))));
 assert.equal(back.a.other,back.b);assert.equal(back.b.other,back.a);
 const ctx={project:{id:'t'},storage:{getItem:()=>null,setItem(){},removeItem(){}}};
 const text=callSaveScript(ctx,'JSON.Stringify',[a]);assert.match(text,/"\$class":"A"/);
 const parsed=callSaveScript(ctx,'JSON.Parse',[text]);assert.equal(parsed.other.other,parsed);
 const p=run('class P { public int x; public P(int v){ x = v; } }\npublic int x;\nStart(){ string t = JSON.Stringify(new P(7)); P copy = JSON.Parse(t); x = copy.x; }');
 assert.equal(p.fields.x,7);
 assert.throws(()=>countReachable({list:Array.from({length:5},()=>({$class:'A'}))},4),/Trop d’objets/);
});

test('class methods can use the WarScript API; limits on objects created per call',()=>{
 const p=run('class Tireur { public void Tir(){ Log("pan"); Events.Emit("tir"); } }\nStart(){ Tireur t = new Tireur(); t.Tir(); }');
 assert.ok(p.logs.some(l=>l.method==='Log'&&l.args[0]==='pan'));
 const many=runWarScriptPreview('class A{}\nStart(){ for (int i = 0; i < 300; i++) { A a = new A(); } }',{frames:0});
 assert.equal(many.ok,false);assert.match(many.diagnostics[0].message,/256 objets créés par appel/);
});

test('compatibility: wrapped scripts, nested classes, this., old scripts and the Inspector defaults',()=>{
 assert.equal(run('public class Joueur : MonoBehaviour {\n class Stat { public int v; public Stat(int x){ v = x; } }\n public int n;\n void Start() { Stat s = new Stat(4); n = s.v; this.n = this.n + 1; }\n}').fields.n,5);
 assert.equal(run('class Tourne { public float speed = 2; Update(){ Rotate(speed); } }').fields.speed,2,'a class spanning the file is still the script');
 assert.equal(run('class Point { public int x; public int y; public Point(int a, int b){ x = a; y = b; } }\npublic int sum;\nStart(){ var p = new Point(2, 3); sum = p.x + p.y; }').fields.sum,5);
 assert.equal(compileWarScript('public float speed = 45;\nStart(){ Log("ok"); }\nUpdate(){ Rotate(speed * Time.deltaTime); }').ok,true);
 assert.match(compileWarScript('Update(){controller.isGrounded=true;}').diagnostics[0].message,/non modifiable/);
 const program=compileWarScript('class A{}\npublic A a = new A();\npublic int n = 2;');assert.equal(program.ok,true,'new in a field initial value');
 assert.match(convertWarScriptToCSharp('class A{}\nStart(){}').diagnostics[0].message,/ne prend pas encore en charge les classes/);
});

test('flat script fields and cyclic graphs enforce the same reachable object limit',()=>{
 const fields=Object.assign(Object.create({inherited:{}}),{number:42,label:'OK',optional:null});
 assert.equal(countReachable(fields,1),1);
 assert.throws(()=>countReachable(fields,0),/Trop d’objets/);
 const item={owner:fields};
 fields.items=[item,item];
 assert.equal(countReachable(fields,3),3);
 assert.throws(()=>countReachable(fields,2),/Trop d’objets/);
});
