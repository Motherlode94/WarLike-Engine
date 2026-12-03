// WarScript C# lot 2: text and numbers, LINQ, enums, properties, exceptions, nullable, switch expressions,
// optional/named/params arguments, local functions, interfaces, structs, delegates and static classes.
import test from 'node:test';import assert from 'node:assert/strict';
import {compileWarScript} from '../script-editor/warscript.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';
import {formatNumber,formatString} from '../js/core/script-api-text.js';

const wrap=body=>'using UnityEngine;\nusing System;\nusing System.Linq;\nusing System.Collections.Generic;\npublic class T : MonoBehaviour {\n'+body+'\n}';
/** Compiles and runs Start() once; returns the script's fields. */
function run(body){
 const source=wrap(body),program=compileWarScript(source);
 assert.equal(program.ok,true,program.diagnostics[0]?.message);
 const o={id:1,name:'O',type:'object',x:0,y:0,w:32,h:32,warScripts:[{scriptId:'t',name:'T.wls',enabled:true,values:{},unityAxes:true}]};
 const ctx={mode:'2d',entities:[o],project:{id:'p',scripts:[{id:'t',name:'T.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log(){}};
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);runtime.late();
 return {fields:o.warScripts[0].runtime?.fields||{},errors:runtime.errors};
}
const value=(body,name='r')=>{const {fields,errors}=run(body);assert.deepEqual(errors,[]);return fields[name]};
const error=body=>{const p=compileWarScript(wrap(body));assert.equal(p.ok,false,'should not compile');return p.diagnostics[0].message};
const runError=body=>{const {errors}=run(body);assert.ok(errors.length,'should fail at run time');return errors[0]};

test('string methods, string statics and parsing',()=>{
 assert.equal(value('public string r; void Start(){ string s="Hello World"; r = s.ToUpper()+"|"+s.ToLower()+"|"+s.Substring(6)+"|"+s.Substring(0,5)+"|"+s.Split(\' \')[1]+"|"+s.Replace("l","L")+"|"+"  x ".Trim()+"|"+s.IndexOf("o")+"|"+s.PadLeft(13,\'*\'); }'),
  'HELLO WORLD|hello world|World|Hello|World|HeLLo WorLd|x|4|**Hello World');
 assert.equal(value('public bool r; void Start(){ r = "abc".StartsWith("ab") && "abc".EndsWith("c") && "abc".Contains("b") && string.IsNullOrEmpty("") && !string.IsNullOrWhiteSpace(" a "); }'),true);
 assert.equal(value('public string r; void Start(){ List<int> xs = new List<int>{1,2,3}; r = string.Join(", ", xs) + ";" + string.Join("-", new string[]{"a","b"}) + ";" + string.Concat("a", 1, "b"); }'),'1, 2, 3;a-b;a1b');
 assert.equal(value('public int r; void Start(){ r = int.Parse("42") + (int.TryParse("7", out int v) ? v : 0) + (int.TryParse("x", out int w) ? 100 : w); }'),49);
 assert.equal(value('public float r; void Start(){ r = float.Parse("1.5") + Math.Max(2, 3) + (float)Math.Round(2.5) + Math.Abs(-1); }'),7.5,'banker’s rounding: Math.Round(2.5) = 2');
 assert.equal(value('public int r; void Start(){ r = int.MaxValue - 2147483600 + (char.IsDigit(\'5\') ? 1 : 0) + (char.IsLetter(\'5\') ? 10 : 0); }'),48);
 assert.match(runError('void Start(){ int n = int.Parse("douze"); }'),/n’est pas un nombre entier/);
 assert.match(runError('void Start(){ string s = "abc".Substring(5); }'),/Substring : index 5 hors de la chaîne/);
 assert.match(error('void Start(){ string s = "abc".Shout(); }'),/string n’a pas de méthode Shout/);
 assert.match(error('void Start(){ int n = string.Splice("a"); }'),/string\.Splice n’existe pas/);
});

test('number formatting: ToString(format), $"{x:F2}" and string.Format',()=>{
 assert.equal(value('public string r; void Start(){ float f = 3.14159f; int n = 1234567; r = f.ToString("F2")+"|"+$"{f:F1}"+"|"+n.ToString("N0")+"|"+(7).ToString()+"|"+$"{5:D3}"+"|"+$"{0.25f:P0}"+"|"+string.Format("{0}-{1:0.0}", 1, 2.25f)+"|"+$"{(n > 10 ? "big" : "small")}"; }'),
  '3.14|3.1|1,234,567|7|005|25 %|1-2.3|big');
 assert.equal(formatNumber(255,'X'),'FF');assert.equal(formatNumber(1234.5,'#,##0.00'),'1,234.50');assert.equal(formatNumber(0.5,'0%'),'50%');
 assert.equal(formatString('{{x}} {0,4}|{1,-3}|',[7,'a'],String),'{x}    7|a  |');
 assert.match(error('void Start(){ int n = 3; string s = n.ToString(2); }'),/ToString\(format\) attend un format texte/);
});

test('LINQ on arrays and lists, List predicates and Dictionary.TryGetValue',()=>{
 assert.equal(value('public int r; void Start(){ List<int> xs = new List<int>{5,1,4}; r = xs.Where(x => x > 1).Count() + xs.Sum() + xs.Max() + (xs.Any(x => x == 4) ? 100 : 0) + xs.OrderBy(x => x).First() + xs.OrderByDescending(x => x).Last(); }'),119);
 assert.equal(value('public string r; void Start(){ int[] a = {3, 1, 3, 2}; List<int> d = a.Distinct().ToList(); List<int> sq = a.Select(x => x * x).ToList(); r = string.Join(",", d) + "|" + string.Join(",", sq) + "|" + a.Skip(1).Take(2).Sum() + "|" + a.Average() + "|" + a.Contains(2) + "|" + a.FirstOrDefault(x => x > 9); }'),
  '3,1,2|9,1,9,4|4|2.25|true|0');
 assert.equal(value('public string r; void Start(){ List<string> n = new List<string>{"ana","bob","al"}; r = n.Find(s => s.StartsWith("b")) + n.FindAll(s => s.StartsWith("a")).Count + n.FindIndex(s => s == "al") + n.Exists(s => s.Length > 2) + n.RemoveAll(s => s.Length == 2) + n.Count; int total = 0; n.ForEach(s => total += s.Length); r += total; }'),
  'bob22true126');
 assert.equal(value('public int r; Dictionary<string,int> d = new Dictionary<string,int>(); void Start(){ d["a"] = 2; if (d.TryGetValue("a", out int v)) r = v; if (!d.TryGetValue("zz", out var w)) r += w + 10; }'),12);
 assert.match(runError('void Start(){ List<int> xs = new List<int>(); int m = xs.Max(); }'),/InvalidOperationException : Max sur une séquence vide/);
 assert.match(error('void Start(){ int[] a = {1}; a.Find(x => x > 0); }'),/n’a pas de méthode Find/,'Find is a List method, not an array one');
 assert.match(error('void Start(){ List<int> xs = new List<int>(); int n = xs.Where(3).Count(); }'),/Where attend une lambda/);
});

test('enums of the script: values, switch, casts, ToString, Inspector defaults',()=>{
 assert.equal(value('public enum State { Idle, Run, Jump } public State st = State.Run; public int r; void Start(){ switch(st){ case State.Run: r = 1; break; default: r = 2; break; } r += (int)State.Jump; }'),3);
 assert.equal(value('enum Level { Low = 1, Mid = 5, High } public string r; void Start(){ Level l = (Level)6; r = l.ToString() + (int)Level.Mid + (l == Level.High) + Level.Low; }'),'High5trueLow');
 const p=compileWarScript(wrap('public enum Mode { A, B } public Mode mode; void Start(){}'));
 assert.equal(p.ok,true);assert.deepEqual(p.enums.Mode.members,['A','B']);
 assert.equal(value('public enum Mode { A, B } public Mode mode; public string r; void Start(){ r = mode.ToString(); }'),'A','an enum field defaults to its first value');
 assert.equal(value('[System.Flags] enum Dir { None = 0, Up = 1, Down = 2, Left = 4 } public bool r; void Start(){ Dir d = Dir.Up | Dir.Left; r = d.HasFlag(Dir.Left) && !d.HasFlag(Dir.Down); }'),true);
 assert.match(error('enum State { Idle } void Start(){ State s = State.Fly; }'),/State\.Fly n’existe pas \(valeurs : Idle\)/);
 assert.match(error('enum State { Idle } void Start(){ State s = 2; }'),/State attendu/);
 assert.match(error('enum State { Idle } void Start(){ int n = State.Idle; }'),/convertis avec \(int\)/);
});

test('properties with bodies, expression-bodied members',()=>{
 assert.equal(value('int _hp = 5; public int Hp { get { return _hp; } set { _hp = Mathf.Clamp(value, 0, 10); } } public bool Dead => _hp <= 0; public int r; void Start(){ Hp = 50; r = Hp; Hp -= 3; r += Hp; Hp++; r += Hp * (Dead ? 0 : 1); }'),25);
 assert.equal(value('class Box { int w = 2; public int Area => w * w; public int Twice(int k) => k * 2; } public int r; void Start(){ Box b = new Box(); r = b.Area + b.Twice(5); }'),14);
 assert.match(error('int _hp; public int Hp { get { return _hp; } } void Start(){ Hp = 3; }'),/lecture seule \(pas de set\)/);
});

test('exceptions: throw, try/catch/finally, typed catch, when filters, run-time errors',()=>{
 assert.equal(value('public string r; void Start(){ try { throw new System.Exception("boom"); } catch (System.Exception e) { r = e.Message; } finally { r += "!"; } }'),'boom!');
 assert.equal(value('public string r; void Start(){ int[] a = new int[2]; try { a[5] = 1; } catch (NullReferenceException) { r = "null"; } catch (IndexOutOfRangeException e) { r = "index"; } }'),'index');
 assert.equal(value('public string r; void Start(){ try { int z = 0; int n = 3 / z; } catch (Exception e) when (e.Message.Contains("zéro")) { r = "div"; } }'),'div');
 assert.equal(value('public int r; int Risky(int v){ if (v > 2) throw new ArgumentException("trop grand"); return v; } void Start(){ for (int i = 0; i < 5; i++) { try { r += Risky(i); } catch (ArgumentException) { r += 100; } } }'),203);
 assert.equal(value('public string r; void Start(){ try { try { throw new InvalidOperationException("a"); } catch (Exception) { r = "in"; throw; } } catch (InvalidOperationException e) { r += "|" + e.Message; } }'),'in|a');
 assert.match(runError('void Start(){ throw new Exception("non rattrapée"); }'),/Exception : non rattrapée/);
 assert.match(runError('void Start(){ try { while (true) { } } catch (Exception) { } }'),/Budget d’exécution/,'the execution budget cannot be caught');
 assert.match(error('void Start(){ throw; }'),/s’utilise dans un catch/);
 assert.match(error('void Start(){ try { } }'),/try attend un catch ou un finally/);
});

test('nullable values, ?. and ??, is patterns, class casts',()=>{
 assert.equal(value('public int r; void Start(){ int? a = null; r = a ?? 7; if (!a.HasValue) r += 1; a = 3; if (a.HasValue) r += a.Value; }'),11);
 assert.equal(value('class Node { public Node next; public int v = 4; } public int r; void Start(){ Node n = new Node(); r = n.next?.v ?? 5; n.next = new Node(); r += n.next?.v ?? 0; }'),9);
 assert.equal(value('class A { public int k = 1; } class B : A { public int extra = 10; } public int r; void Start(){ A x = new B(); if (x is B b) r = b.extra; r += ((B)x).extra + x.k; }'),21);
 assert.match(runError('class A {} class B : A {} void Start(){ A a = new A(); B b = (B)a; }'),/InvalidCastException : impossible de convertir A en B/);
 assert.match(runError('void Start(){ int? a = null; int b = a.Value; }'),/n’a pas de valeur/);
});

test('switch expressions with constants, relational patterns, guards and discard',()=>{
 assert.equal(value('public string r; string Grade(int s) => s switch { >= 90 => "A", >= 50 => "B", _ => "C" }; void Start(){ int k = 2; r = k switch { 1 => "one", 2 => "two", _ => "many" } + Grade(95) + Grade(60) + Grade(1); }'),'twoABC');
 assert.match(runError('public string r; void Start(){ int k = 7; r = k switch { 1 => "one" }; }'),/SwitchExpressionException/);
});

test('optional, named and params arguments; local functions; several declarations',()=>{
 assert.equal(value('int Add(int a, int b = 10){ return a + b; } int Sum(params int[] v){ int s = 0; foreach (int i in v) s += i; return s; } public int r; void Start(){ r = Add(1) + Add(1, b: 2) + Add(b: 1, a: 1) + Sum(1, 2, 3) + Sum() + Sum(new int[]{ 4 }); }'),26);
 assert.equal(value('public int r; void Start(){ int k = 3; int Sq(int v){ return v * v + k; } int Fact(int n) => n <= 1 ? 1 : n * Fact(n - 1); r = Sq(4) + Fact(4); }'),43);
 assert.equal(value('public int r; void Start(){ int a = 1, b = 2, c; c = a + b; for (int i = 0, j = 10; i < j; i += 5) r++; r += c; }'),5);
 assert.match(error('int Add(int a, int b = 10){ return a + b; } void Start(){ Add(1, c: 2); }'),/Add n’a pas de paramètre c/);
 assert.match(error('int Add(int a, int b = 10){ return a + b; } void Start(){ Add(); }'),/Paramètre a manquant/);
 assert.match(error('void F(int a = 1, int b){ } void Start(){ }'),/les suivants ont aussi une valeur par défaut/);
});

test('interfaces, structs, delegates and static classes',()=>{
 assert.equal(value('interface IDamage { void Hit(int d); int Hp(); } class Box : IDamage { int hp = 10; public void Hit(int d){ hp -= d; } public int Hp(){ return hp; } } public int r; void Start(){ IDamage x = new Box(); x.Hit(3); r = x.Hp(); if (x is Box) r += 100; List<IDamage> all = new List<IDamage>{ x }; r += all.Count; }'),108);
 assert.match(error('interface IDamage { void Hit(int d); } class Box : IDamage { } void Start(){ }'),/Box doit implémenter IDamage\.Hit/);
 assert.equal(value('struct P { public int x; public int y; public P(int a, int b){ x = a; y = b; } } public int r; void Start(){ P p = new P(1, 2); P q = p; q.x = 9; P z = new P(); r = p.x * 100 + q.x * 10 + z.x + p.y; }'),192);
 assert.equal(value('struct P { public int x; } void Bump(P p){ p.x = 50; } public int r; void Start(){ P p = new P(); p.x = 1; Bump(p); r = p.x; }'),1,'a struct is passed by value');
 assert.equal(value('public event System.Action<int> OnHit; Func<int,int> twice = x => x * 2; public int r; void Start(){ OnHit += v => r += v; OnHit += v => r += v * 10; OnHit?.Invoke(2); Action<int> once = v => r += 1000; OnHit += once; OnHit(1); OnHit -= once; OnHit.Invoke(0); r += twice(4); }'),1041);
 assert.match(runError('Action a; void Start(){ a(); }'),/le délégué est null/);
 assert.equal(value('static class Util { public static int Calls; public const int K = 3; public static int Twice(int v) => v * 2; public static int Next(){ Calls++; return Calls; } } public int r; void Start(){ r = Util.Twice(Util.K) + Util.Next() + Util.Next() + Util.Calls; }'),11);
 assert.match(error('static class Util { public static int K = 1; } void Start(){ Util u = new Util(); }'),/classe static/);
 assert.match(error('class C { int n; public static int Get(){ return n; } } void Start(){ }'),/champ d’instance : inaccessible dans une méthode static/);
});

test('single-character strings no longer break the parser',()=>{
 assert.equal(value('public string r; void Start(){ r = "!" + "{" + "(" + "-" + string.Join(",", "a,b".Split(\',\')) + "a.b".Split(\'.\').Length; }'),'!{(-a,b2');
});
