// WS.26 — Collections: arrays, List<T>, Dictionary<K,V>, indexing and foreach.
import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWarScript,runWarScriptPreview} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {createCollection,callCollection,readIndex,writeIndex,readCollectionMember,foreachItems,MAX_COLLECTION_ITEMS} from '../js/core/script-api-collections.js';
import {warScriptValue} from '../script-editor/warscript.js';

const messageOf=source=>compileWarScript(source).diagnostics[0]?.message;
const run=(source,frames=1)=>{const p=runWarScriptPreview(source,{frames});assert.equal(p.ok,true,p.diagnostics?.[0]?.message);return p};
const runError=source=>{const p=runWarScriptPreview(source,{frames:1});assert.equal(p.ok,false);return p.diagnostics[0].message};

test('arrays: literals, new T[n] with default values, indexing, Length, foreach',()=>{
 const p=run(`public int sum;public int len;public string names;public float zero;
int[] scores = { 3, 1, 2 };
Start(){ scores[1] = 5; foreach (int s in scores) { sum = sum + s; } len = scores.Length;
 string[] noms = new string[] { "Léa", "Tom" }; for (int i = 0; i < noms.Length; i++) { names = names + noms[i]; }
 float[] vide = new float[3]; zero = vide[2]; }`);
 assert.deepEqual([p.fields.sum,p.fields.len,p.fields.names,p.fields.zero],[10,3,'LéaTom',0]);
 assert.deepEqual(p.fields.scores.items,[3,5,2]);
 assert.match(messageOf('int[] a = new int[2];\nStart(){ a.Add(1); }'),/taille fixe, utilise List<int>/);
 assert.match(messageOf('int[] a;\nStart(){ int n = a.Count; }'),/un tableau utilise Length/);
 assert.match(runError('int[] a = new int[2];\nStart(){ a[2] = 1; }'),/Index 2 hors limites \(0 à 1\)/);
});

test('List<T>: Add, Insert, Remove, RemoveAt, Contains, IndexOf, Sort, Reverse, AddRange, ToArray, Count',()=>{
 const p=run(`public string out;public int count;public bool has;public int index;public bool removed;
Start(){ List<int> l = new List<int> { 4, 2, 9 };
 l.Add(1); l.Insert(0, 7); removed = l.Remove(9); l.RemoveAt(0); has = l.Contains(2); index = l.IndexOf(1);
 l.Sort(); l.AddRange(new List<int> { 8 }); l.Reverse(); int[] copy = l.ToArray(); count = l.Count;
 foreach (int n in copy) { out = out + n + ","; } }`);
 assert.deepEqual([p.fields.out,p.fields.count,p.fields.has,p.fields.index,p.fields.removed],['8,4,2,1,',4,true,2,true]);
 assert.match(messageOf('List<int> l;\nStart(){ int n = l.Length; }'),/une List utilise Count/);
 assert.match(messageOf('class A{}\nList<A> l;\nStart(){ l.Sort(); }'),/Sort trie des nombres/);
 assert.match(runError('List<int> l;\nStart(){ l.Add(1); }'),/Référence nulle/,'a collection field starts null, as in C#');
 assert.match(runError('Start(){ List<int> l = new List<int>(); int v = l[0]; }'),/la collection est vide/);
});

test('Dictionary<K,V>: initializer, [key] read / write / +=, Add, ContainsKey, Remove, GetValueOrDefault, Keys, Values, foreach pairs',()=>{
 const p=run(`public string out;public int stock;public int keys;public int values;public bool has;public bool removed;
Dictionary<string, int> inv = new Dictionary<string, int> { { "bois", 3 }, { "pierre", 1 } };
Start(){ inv["bois"] += 2; inv["fer"] = 7; inv.Add("or", 1); removed = inv.Remove("pierre"); has = inv.ContainsKey("fer");
 stock = inv["bois"] + inv.GetValueOrDefault("diamant", 100);
 foreach (var p in inv) { out = out + p.Key + "=" + p.Value + ";"; }
 keys = inv.Keys.Count; foreach (int v in inv.Values) { values = values + v; }
 Dictionary<int, string> byId = new Dictionary<int, string>(); byId[3] = "trois"; out = out + byId[3]; }`);
 assert.deepEqual([p.fields.out,p.fields.stock,p.fields.keys,p.fields.values,p.fields.has,p.fields.removed],['bois=5;fer=7;or=1;trois',105,3,13,true,true]);
 assert.match(messageOf('Dictionary<float,int> d;'),/clé de dictionnaire est int ou string/);
 assert.match(runError('Dictionary<string,int> d = new Dictionary<string,int>();\nStart(){ int v = d["x"]; }'),/Clé absente.*ContainsKey/);
 assert.match(runError('Dictionary<string,int> d = new Dictionary<string,int>();\nStart(){ d.Add("a",1); d.Add("a",2); }'),/Clé déjà présente/);
});

test('collections of objects and nested collections; collections are references',()=>{
 const p=run(`class Arme { public string nom; public int prix; public Arme(string n, int p){ nom = n; prix = p; } }
public int total;public int cells;public bool shared;
List<Arme> sac = new List<Arme>();
Start(){ sac.Add(new Arme("Épée", 10)); sac.Add(new Arme("Arc", 7)); foreach (Arme a in sac) { total = total + a.prix; }
 sac[0].prix = 1; total = total * 10 + sac[0].prix;
 List<int[]> grid = new List<int[]> { new int[2], new int[] { 1, 2, 3 } }; foreach (int[] row in grid) { cells = cells + row.Length; }
 List<Arme> alias = sac; alias.Clear(); shared = sac.Count == 0; }`);
 assert.deepEqual([p.fields.total,p.fields.cells,p.fields.shared],[171,5,true]);
});

test('the compiler checks element, key and collection types; foreach rules',()=>{
 assert.match(messageOf('Start(){ List<int> l = new List<int>(); List<float> f = l; }'),/incompatible avec List<float> \(c’est un List<int>\)/);
 assert.match(messageOf('Start(){ var x = { 1, 2 }; }'),/Précise le type de \{ … \}/);
 assert.match(messageOf('Start(){ foreach (int x in 5) {} }'),/foreach parcourt/);
 assert.match(messageOf('Update(){ foreach(var x in things){} }'),/inconnue : things/);
 assert.match(messageOf('class A{}\nclass B{}\nStart(){ List<A> l = new List<A>(); l.Add(new B()); }'),/B n’est pas un A/);
 assert.match(messageOf('Start(){ Dictionary<string,int> d = new Dictionary<string,int> { { "a" } }; }'),/\{ clé, valeur \}/);
 assert.match(messageOf('Start(){ List<int> l = new List<int>(); int n = l["a"]; }'),/index de tableau ou de List est un entier/);
 assert.match(messageOf('Start(){ List<int> l = new List<int>(); l.Count = 2; }'),/lecture seule/);
 assert.match(runError('List<int> l = new List<int>{1,2};\nStart(){ foreach (int x in l) { l.Add(x); } }'),/changé pendant foreach/);
 assert.equal(run('List<int> l = new List<int>{1,2};\npublic int n;\nStart(){ foreach (int x in l.ToArray()) { l.Add(x); } n = l.Count; }').fields.n,4,'iterate over a copy');
});

test('strings: Length, [i] and foreach over characters',()=>{
 const p=run('public int len;public string first;public int vowels;\nStart(){ string mot = "WarLike"; len = mot.Length; first = mot[0]; foreach (string c in mot) { if (c == "a" || c == "i" || c == "e") { vowels++; } } }');
 assert.deepEqual([p.fields.len,p.fields.first,p.fields.vowels],[7,'W',3]);
});

test('collections survive frames and game saves with shared references; limits',()=>{
 const source=`List<int> a = new List<int>();\nList<int> b;\npublic int seen;\nStart(){ b = a; }\nUpdate(){ a.Add(a.Count); seen = b.Count; }`;
 const entities=[{id:1,name:'A',type:'object',x:0,y:0,w:8,h:8,warScripts:[{scriptId:'s',name:'S.wls',source}]}];
 const ctx={mode:'2d',entities,project:{scripts:[]},globals:{},keys:new Set(),pressedKeys:new Set(),signal(){}};
 const runtime=new WarScriptRuntime();for(let i=0;i<3;i++)runtime.update(.02,ctx);
 assert.deepEqual(runtime.errors,[]);
 const saved=JSON.parse(JSON.stringify(entities));assert.deepEqual(saved[0].warScripts[0].runtime.fields.b,{$ref:1});
 const again=new WarScriptRuntime();again.update(.02,{...ctx,entities:saved});
 assert.deepEqual(again.errors,[]);assert.equal(saved[0].warScripts[0].runtime.fields.seen,4,'a and b are still one list after loading');
 const typed=(t,v)=>warScriptValue(t,v);
 assert.throws(()=>createCollection('List<int>',Array(MAX_COLLECTION_ITEMS+1).fill(0),typed),/limitée à 4096/);
 const list=createCollection('List<int>',[1],typed);assert.throws(()=>callCollection(list,'Add',['x'],typed,()=>{}),/incompatible avec int/);
 const dict=createCollection('Dictionary<string,int>',[['a',1]],typed);writeIndex(dict,'b',2,typed);
 assert.equal(readIndex(dict,'b'),2);assert.equal(readCollectionMember(dict,'Count'),2);assert.deepEqual(foreachItems(dict).map(p=>p.Key),['a','b']);
 assert.equal(run('public string t;\nStart(){ List<string> l = new List<string> { "a" }; t = "" + l; }').fields.t,'List<string>(1)');
});
