// WarScript v1: a bounded C#-inspired language. No JavaScript code generation.
import {SAVE_SCRIPT_CALLS,callSaveScript} from '../js/core/script-api-save.js';
import {PREFAB_SCRIPT_CALLS} from '../js/core/script-api-prefab.js';
import {EVENT_SCRIPT_CALLS,callEventsScript,createEventBus,deliverScriptEvents,beginEventFrame} from '../js/core/script-api-events.js';
const types=new Set(['float','int','bool','string','var','Vector3']);
const blocked=new Set(['__proto__','constructor','prototype']);
export const warScriptCalls=['Scene.Load','Scene.Restart','UI.SetText','UI.SetInteractable','Health.Damage','Health.Heal','Health.IsDead','Interaction.Find','Interaction.Distance','Audio.Play','Audio.Stop','Audio.SetVolume','Audio.SetSpatial','Tags.Has','Tags.Add','Tags.Remove','Tags.Count','Tags.SetActive','AI.Set','AI.Get','AI.Faction','AI.Target','AI.Follow','AI.Patrol','AI.Stop','Combat.Set','Combat.Get','Combat.AimAt','Combat.Melee','Combat.Fire','Combat.Cast','Combat.Reload','Log','Debug.Log','Move','transform.Translate','Rotate','transform.Rotate','SetVisible','SetLight','SetHealth','Get','Set','Signal','gameObject.SetActive','Animator.Play','Animator.SetFloat','Animator.SetInteger','Animator.SetBool','Animator.SetTrigger','Animator.ResetTrigger','Animator.CrossFade','Animator.SetSpeed','Animator.GetFloat','Animator.GetInteger','Animator.GetBool','Animator.IsName','Animator.GetNormalizedTime','Animator.IsInTransition','Animator.GetSpeed','RTS.Team','RTS.Stock','RTS.AddResource','RTS.Pay','RTS.Supply','RTS.SupplyCap','RTS.Train','RTS.CancelTraining','RTS.Queue','RTS.Progress','RTS.MoveTo','RTS.AttackMoveTo','RTS.Attack','RTS.Follow','RTS.Hold','RTS.Stop','RTS.HasTech','RTS.Research','RTS.ResearchProgress','RTS.Build','RTS.IsBuilding','RTS.BuildProgress','Particles.Play','Particles.Stop','Particles.Emit','FPS.Ammo','FPS.Reserve','FPS.Magazine','FPS.Weapon','FPS.Slot','FPS.Weapons','FPS.HasWeapon','FPS.Grenades','FPS.Wave','FPS.Waves','FPS.EnemiesLeft','FPS.Kills','FPS.WaveCountdown','FPS.AddAmmo','FPS.GiveWeapon','FPS.SwitchWeapon','FPS.Reload','FPS.AddGrenades','FPS.StartWaves','Input.GetKey','Input.GetKeyDown','Input.GetAction','Input.GetActionDown','Input.GetActionUp','Mathf.Sin','Mathf.Cos','Mathf.Abs','Mathf.Min','Mathf.Max','Mathf.Clamp','Vector3','Vector2',...SAVE_SCRIPT_CALLS,...PREFAB_SCRIPT_CALLS,...EVENT_SCRIPT_CALLS];
const readable=new Set(['gameObject.id','Time.deltaTime','Time.fixedDeltaTime','Time.time','transform.position','transform.position.x','transform.position.y','transform.position.z','transform.rotation.x','transform.rotation.y','transform.rotation.z','enabled','isActiveAndEnabled','gameObject.name','gameObject.activeSelf','gameObject.active','health','light.intensity','light.enabled','vehicle.maxSpeed','vehicle.acceleration','vehicle.brakeForce','vehicle.turnRate','controller.walkSpeed','controller.sprintSpeed','controller.jumpSpeed','controller.jumpForce','controller.gravity','controller.isGrounded','camera.mode','camera.distance','camera.height','camera.zoom','camera.orthographicSize','camera.fieldOfView','camera.targetId','sprite.flipX','sprite.flipY','sprite.opacity','sprite.enabled','mesh.visible','world.timeScale','collision.otherId','collision.otherName','trigger.otherId','trigger.otherName','gd.rotation2d','gd.rotation3d.x','gd.rotation3d.y','gd.rotation3d.z','gd.rotationDegrees2d','gd.rotationDegrees3d.x','gd.rotationDegrees3d.y','gd.rotationDegrees3d.z','gd.visible']);
const writable=new Set([...readable].filter(p=>!p.startsWith('Time.')&&!p.startsWith('collision.')&&!p.startsWith('trigger.')&&p!=='gameObject.name'&&p!=='gameObject.id'&&p!=='isActiveAndEnabled'&&p!=='controller.isGrounded'));
// WS.24: Events.On/Once/Off("nom", "Méthode") — a literal method name must exist here and take 0 or 1 parameter.
const eventSubscribeCalls=new Set(['Events.On','Events.Once','Events.Off']);
const failure=(token,message)=>Object.assign(Error(message),{line:token?.line||1,column:token?.column||1});
export function tokenizeWarScript(source){
 if(typeof source!=='string'||source.length>65536)throw failure(null,'WarScript est limité à 64 Ko.');
 const tokens=[];let i=0,line=1,column=1;
 const advance=s=>{for(const c of s){if(c==='\n'){line++;column=1}else column++}i+=s.length};
 while(i<source.length){
  const rest=source.slice(i),token={line,column};let match;
  if((match=/^\s+|^\/\/[^\n]*|^\/\*[\s\S]*?\*\//.exec(rest))){advance(match[0]);continue}
  if(rest.startsWith('/*'))throw failure(token,'Commentaire non terminé.');
  if((match=/^"(?:[^"\\\r\n]|\\["\\nrt])*"/.exec(rest))){token.kind='literal';token.value=JSON.parse(match[0]);advance(match[0])}
  else if((match=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?f?/.exec(rest))){token.kind='literal';token.value=Number(match[0].replace(/f$/,''));if(!Number.isFinite(token.value))throw failure(token,'Nombre non fini.');advance(match[0])}
  else if((match=/^[A-Za-z_][A-Za-z_0-9]*/.exec(rest))){token.kind='id';token.value=match[0];if(blocked.has(token.value))throw failure(token,'Identifiant réservé.');advance(match[0])}
  else if((match=/^(?:==|!=|<=|>=|&&|\|\||\+=|-=|\*=|\/=|\+\+|--|[\[\]{}();,:.=+*/%!<>-])/.exec(rest))){token.kind='symbol';token.value=match[0];advance(match[0])}
  else throw failure(token,'Caractère ou chaîne non reconnu : '+rest[0]);
  tokens.push(token);if(tokens.length>12000)throw failure(token,'Trop de symboles dans ce script.');
 }
 tokens.push({kind:'eof',value:'<fin>',line,column});return tokens;
}
const defaultValue=type=>type==='bool'?false:type==='string'?'':type==='Vector3'?{x:0,y:0,z:0}:0;
export function compileWarScript(source){
 try{
  const tokens=tokenizeWarScript(source);let cursor=0,depth=0;const fields=[],methods=Object.create(null),methodSignatures=Object.create(null),peek=()=>tokens[cursor],at=v=>peek().value===v,take=()=>tokens[cursor++];
  const expect=v=>{const token=take();if(token.value!==v)throw failure(token,'« '+v+' » attendu.');return token};
  const id=()=>{const token=take();if(token.kind!=='id'||blocked.has(token.value))throw failure(token,'Identifiant attendu.');return token};
  const path=()=>{const first=id();let name=first.value;while(at('.')){take();name+='.'+id().value}return {...first,name}};
  const end=()=>{if(at(';'))take();else if(!at('}')&&peek().kind!=='eof'&&peek().line===tokens[cursor-1]?.line)throw failure(peek(),'Point-virgule ou nouvelle ligne attendu.');};
  const precedence={'||':1,'&&':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
  function expression(min=0){
   if(++depth>40)throw failure(peek(),'Expressions trop imbriquées.');let node,token=peek();
   if(['!','-','+'].includes(token.value)){take();node={kind:'unary',op:token.value,value:expression(7),token}}
   else if(at('(')){take();node=expression();expect(')')}
   else if(token.kind==='literal'){take();node={kind:'literal',value:token.value,token}}
   else if(['true','false'].includes(token.value)){take();node={kind:'literal',value:token.value==='true',token}}
   else {if(at('new'))take();const p=path();node={kind:'read',name:p.name,token:p};if(at('(')){take();const args=[];if(!at(')'))do{if(args.length>=8)throw failure(peek(),'8 arguments maximum.');args.push(expression());if(!at(','))break;take()}while(true);expect(')');node={kind:'call',name:p.name,args,token:p}}}
   while(precedence[peek().value]!==undefined&&precedence[peek().value]>=min){const op=take();node={kind:'binary',op:op.value,left:node,right:expression(precedence[op.value]+1),token:op}}
   depth--;return node;
  }
  function declaration(){const token=take(),name=id().value;return {kind:'declare',type:token.value,name,value:at('=')?(take(),expression()):{kind:'literal',value:defaultValue(token.value),token},token}}
  function block(){if(++depth>40)throw failure(peek(),'Blocs trop imbriqués.');expect('{');const body=[];while(!at('}')){if(peek().kind==='eof')throw failure(peek(),'Bloc non terminé.');body.push(statement())}expect('}');depth--;return body}
  function statement(){
   const token=peek();
   if(at('for')){take();expect('(');let init=null,condition=null,update=null;
    if(!at(';'))init=statement();else take();
    if(!at(';'))condition=expression();expect(';');
    if(!at(')')){const left=path(),op=take();if(!['=','+=','-=','*=','/=','++','--'].includes(op.value))throw failure(op,'Affectation attendue dans for.');update={kind:'assign',name:left.name,op:op.value,value:['++','--'].includes(op.value)?{kind:'literal',value:1,token:op}:expression(),token:left}}expect(')');
    if(init&&!['declare','assign','expression'].includes(init.kind))throw failure(token,'Initialisation for invalide.');
    return {kind:'for',init,condition,update,body:at('{')?block():[statement()],token};
   }
   if(at('break')||at('continue')){take();end();return {kind:token.value,token}}
if(at('while')){take();expect('(');const condition=expression();expect(')');const body=at('{')?block():[statement()];return {kind:'while',condition,body,token}}
   if(at('if')){take();expect('(');const condition=expression();expect(')');const yes=at('{')?block():[statement()];let no=[];if(at('else')){take();no=at('{')?block():[statement()]}return {kind:'if',condition,yes,no,token}}
   if(at('return')){take();const value=at(';')||at('}')||peek().line>token.line?null:expression();end();return {kind:'return',value,token}}
   if(types.has(peek().value)){const decl=declaration();end();return decl}
   const left=expression();if(['=','+=','-=','*=','/=','++','--'].includes(peek().value)){if(left.kind!=='read')throw failure(token,'Une affectation attend une variable ou une propriété.');const op=take().value,value=['++','--'].includes(op)?{kind:'literal',value:1,token}:expression();end();return {kind:'assign',name:left.name,op,value,token}}
   if(left.kind!=='call')throw failure(token,'Appel de méthode ou affectation attendu.');end();return {kind:'expression',value:left,token};
  }
  let wrapped=false,className=null;if(at('public')&&tokens[cursor+1]?.value==='class')take();if(at('class')){take();className=id().value;if(at(':')){take();const parent=path();if(parent.name!=='MonoBehaviour')throw failure(parent,'WarScript accepte uniquement l’héritage MonoBehaviour (API Unity simplifiée).');}expect('{');wrapped=true}else if(className)throw failure(peek(),'Déclaration de classe attendue.');
  while(peek().kind!=='eof'&&!(wrapped&&at('}'))){
   let exposed=true,serialized=false,persist=false;
   // [SerializeField] shows a private field in the Inspector; [Persist] (WS.22) keeps a field between game sessions.
   while(at('[')){take();const annotation=id();if(annotation.value==='SerializeField')serialized=true;else if(annotation.value==='Persist')persist=true;else throw failure(annotation,'Attributs pris en charge : [SerializeField] et [Persist].');expect(']');}
   while(['public','private'].includes(peek().value)){if(take().value==='private')exposed=false}
   const typed=(types.has(peek().value)||at('void'))&&tokens[cursor+2]?.value==='(';
   if(types.has(peek().value)&&!typed){const field=declaration();field.public=exposed;field.serialized=serialized;if(persist)field.persist=true;fields.push(field);end()}
   else if(serialized||persist)throw failure(peek(),'Les attributs [SerializeField] et [Persist] sont réservés aux champs.');
   else {const returnType=typed?take().value:'void',name=id(),parameters=[];
    if(returnType==='var')throw failure(name,'Le retour de méthode doit avoir un type explicite.');
    expect('(');if(!at(')'))do{const type=take();if(!types.has(type.value)||type.value==='var')throw failure(type,'Type de paramètre explicite attendu.');const param=id();if(parameters.some(p=>p.name===param.value)||parameters.length>=8)throw failure(param,'Paramètre dupliqué ou limite de 8 paramètres.');parameters.push({name:param.value,type:type.value,token:param});if(!at(','))break;take()}while(true);expect(')');
    if(Object.hasOwn(methods,name.value))throw failure(name,'Méthode déjà définie.');
    if(['Awake','Start','Update','FixedUpdate','LateUpdate','OnEnable','OnDisable','OnDestroy','OnCollisionEnter2D','OnCollisionStay2D','OnCollisionExit2D','OnTriggerEnter2D','OnTriggerStay2D','OnTriggerExit2D'].includes(name.value)&&(parameters.length||returnType!=='void'))throw failure(name,'Une méthode de cycle de vie doit être void et sans paramètres.');
    methodSignatures[name.value]={returnType,parameters,explicit:typed};methods[name.value]=block();
   }
  }
  if(wrapped)expect('}');if(peek().kind!=='eof')throw failure(peek(),'Fin du script attendue.');
  if(fields.length>64||Object.keys(methods).length>32)throw failure(peek(),'64 variables et 32 méthodes maximum.');
  const names=new Set();for(const field of fields){if(names.has(field.name)||readable.has(field.name)||Object.hasOwn(methods,field.name))throw failure(field.token,'Variable déjà définie ou réservée : '+field.name);names.add(field.name)}
  function checkEventHandler(node){const named=node.name==='Events.Emit'?node.args[0]:node.name==='Events.SendTo'?node.args[1]:null;if(named?.kind==='literal'&&(typeof named.value!=='string'||!/^[A-Za-z0-9_.:-]{1,60}$/.test(named.value)))throw failure(named.token,'Nom d’événement invalide (lettres, chiffres, _ . : -, 60 caractères).');if(!eventSubscribeCalls.has(node.name))return;const [event,method]=node.args;if(event?.kind==='literal'&&(typeof event.value!=='string'||!/^[A-Za-z0-9_.:-]{1,60}$/.test(event.value)))throw failure(event.token,'Nom d’événement invalide (lettres, chiffres, _ . : -, 60 caractères).');if(method?.kind!=='literal'||typeof method.value!=='string')return;if(!Object.hasOwn(methods,method.value))throw failure(method.token,'Méthode d’événement introuvable : '+method.value);if(methodSignatures[method.value].parameters.length>1)throw failure(method.token,'Un gestionnaire d’événement prend 0 ou 1 paramètre : '+method.value)}
  function checkExpr(node,scope){if(!node)return;if(node.kind==='read'&&!scope.has(node.name)&&!readable.has(node.name))throw failure(node.token,'Variable ou propriété inconnue : '+node.name);if(node.kind==='call'){if(!warScriptCalls.includes(node.name)&&!Object.hasOwn(methods,node.name))throw failure(node.token,'Méthode inconnue : '+node.name);if(Object.hasOwn(methods,node.name)&&node.args.length!==methodSignatures[node.name].parameters.length)throw failure(node.token,'Nombre de paramètres incorrect : '+node.name);checkEventHandler(node);node.args.forEach(n=>checkExpr(n,scope))}if(node.kind==='binary'){checkExpr(node.left,scope);checkExpr(node.right,scope)}if(node.kind==='unary')checkExpr(node.value,scope)}
  for(const field of fields){checkExpr(field.value,names);const constant=n=>{if(n.kind==='call'&&!['Vector3','Vector2'].includes(n.name))throw failure(n.token,'Une valeur initiale doit être une constante ou un Vector3.');for(const child of [n.left,n.right,n.value,...(n.args||[])])if(child&&typeof child==='object'&&child.kind)constant(child)};constant(field.value);}
  function checkBody(body,scope,{loop=false,signature=null}={}){for(const node of body){
   if(node.kind==='declare'){checkExpr(node.value,scope);if(scope.has(node.name)||readable.has(node.name)||Object.hasOwn(methods,node.name))throw failure(node.token,'Variable déjà définie : '+node.name);scope.add(node.name)}
   else if(node.kind==='assign'){if(!scope.has(node.name)&&!writable.has(node.name))throw failure(node.token,'Propriété non modifiable ou variable inconnue : '+node.name);checkExpr(node.value,scope)}
   else if(node.kind==='if'){checkExpr(node.condition,scope);checkBody(node.yes,new Set(scope),{loop,signature});checkBody(node.no,new Set(scope),{loop,signature})}
   else if(node.kind==='while'||node.kind==='for'){const local=new Set(scope);if(node.init)checkBody([node.init],local,{loop,signature});checkExpr(node.condition,local);checkBody(node.body,new Set(local),{loop:true,signature});if(node.update)checkBody([node.update],local,{loop:true,signature})}
   else if(node.kind==='break'||node.kind==='continue'){if(!loop)throw failure(node.token,node.kind+' nécessite une boucle.')}
   else {if(node.kind==='return'&&signature?.explicit&&(signature.returnType==='void'?!!node.value:!node.value))throw failure(node.token,'Retour incompatible avec '+signature.returnType+'.');checkExpr(node.value,scope)}
  }}
  const returns=body=>body.some(n=>n.kind==='return'||n.kind==='if'&&returns(n.yes)&&returns(n.no));
  for(const [name,body] of Object.entries(methods)){const signature=methodSignatures[name],scope=new Set(names);for(const p of signature.parameters){if(scope.has(p.name)||readable.has(p.name)||Object.hasOwn(methods,p.name))throw failure(p.token,'Paramètre réservé ou déjà défini : '+p.name);scope.add(p.name)}checkBody(body,scope,{signature});if(signature.returnType!=='void'&&!returns(body))throw failure(body[0]?.token,'Toutes les branches doivent retourner une valeur : '+name);}
  const program={ok:true,version:2,className,fields,methods,methodSignatures,diagnostics:[]};createWarScriptInstance(program,{read(){throw Error('Variable initialisée avant sa déclaration.');},call:warScriptBuiltin});return program;
 }catch(error){return {ok:false,fields:[],methods:{},diagnostics:[{severity:'error',line:error.line||1,column:error.column||1,message:error.message}]}}
}
function clean(value){if(typeof value==='number'&&!Number.isFinite(value))throw Error('Le résultat numérique doit être fini.');if(typeof value==='string'&&value.length>4096)throw Error('Chaîne limitée à 4096 caractères.');if(value&&typeof value==='object'){if(!['x','y','z'].every(k=>Number.isFinite(value[k])))throw Error('Vector3 invalide.');return {x:value.x,y:value.y,z:value.z}}return value}
export function warScriptValue(type,value){
 clean(value);if(type==='var')return value;
 if(type==='float'&&typeof value==='number'||type==='int'&&Number.isSafeInteger(value)||type==='bool'&&typeof value==='boolean'||type==='string'&&typeof value==='string'||type==='Vector3'&&value&&typeof value==='object')return value;
 throw Error('Valeur incompatible avec '+type+'.');
}
const binary=(op,a,b)=>{const vector=v=>v&&typeof v==='object'&&['x','y','z'].every(k=>Number.isFinite(v[k]));if(['+','-'].includes(op)&&vector(a)&&vector(b))return Object.fromEntries(['x','y','z'].map(k=>[k,binary(op,a[k],b[k])]));if(op==='*'&&vector(b)&&typeof a==='number')[a,b]=[b,a];if(['*','/'].includes(op)&&vector(a)&&typeof b==='number')return Object.fromEntries(['x','y','z'].map(k=>[k,binary(op,a[k],b)]));switch(op){case '+':return clean(typeof a==='string'||typeof b==='string'?String(a)+String(b):number(a)+number(b));case '-':return number(a)-number(b);case '*':return number(a)*number(b);case '/':if(number(b)===0)throw Error('Division par zéro.');return number(a)/b;case '%':if(number(b)===0)throw Error('Modulo par zéro.');return number(a)%b;case '==':return a===b;case '!=':return a!==b;case '<':return number(a)<number(b);case '>':return number(a)>number(b);case '<=':return number(a)<=number(b);case '>=':return number(a)>=number(b)}};
const number=value=>{if(typeof value!=='number'||!Number.isFinite(value))throw Error('Nombre fini attendu.');return value};
export function createWarScriptInstance(program,api,{values={},saved=null}={}){
 if(!program.ok)throw Error(program.diagnostics[0]?.message||'Script invalide.');
 const fields=Object.create(null),fieldTypes=Object.fromEntries(program.fields.map(f=>[f.name,f.type]));let budget=4096,callDepth=0;
 const spend=token=>{if(--budget<0)throw failure(token,'Budget d’exécution dépassé (4096 opérations).')};
 function evaluate(node,locals){spend(node.token);try{
  if(node.kind==='literal')return structuredClone(node.value);
  if(node.kind==='read')return Object.hasOwn(locals,node.name)?locals[node.name].value:Object.hasOwn(fields,node.name)?fields[node.name]:api.read(node.name);
  if(node.kind==='unary'){const v=evaluate(node.value,locals);return node.op==='!'?!v:node.op==='-'?-number(v):number(v)}
  if(node.kind==='binary'){const a=evaluate(node.left,locals);if(node.op==='&&')return !!a&&!!evaluate(node.right,locals);if(node.op==='||')return !!a||!!evaluate(node.right,locals);return clean(binary(node.op,a,evaluate(node.right,locals)))}
  if(node.kind==='call'){const args=node.args.map(arg=>evaluate(arg,locals));if(Object.hasOwn(program.methods,node.name)){return invoke(node.name,args)}return clean(api.call(node.name,args))}
 }catch(error){throw error.line?error:failure(node.token,error.message)}}
 function execute(body,locals){for(const node of body){spend(node.token);try{
  if(node.kind==='declare')locals[node.name]={type:node.type,value:warScriptValue(node.type,evaluate(node.value,locals))};
  else if(node.kind==='assign'){const old=Object.hasOwn(locals,node.name)?locals[node.name].value:Object.hasOwn(fields,node.name)?fields[node.name]:api.read(node.name),v=evaluate(node.value,locals),value=clean(node.op==='='?v:binary(node.op[0],old,v));if(Object.hasOwn(locals,node.name))locals[node.name].value=warScriptValue(locals[node.name].type,value);else if(Object.hasOwn(fields,node.name))fields[node.name]=warScriptValue(fieldTypes[node.name],value);else api.write(node.name,value)}
  else if(node.kind==='if'){const result=execute(evaluate(node.condition,locals)?node.yes:node.no,Object.assign(Object.create(null),locals));if(result)return result}
  else if(node.kind==='while'||node.kind==='for'){const scoped=Object.assign(Object.create(null),locals);if(node.init)execute([node.init],scoped);while(!node.condition||evaluate(node.condition,scoped)){spend(node.token);const result=execute(node.body,Object.assign(Object.create(null),scoped));if(result?.control==='break')break;if(result&&!result.control)return result;if(node.update)execute([node.update],scoped)}}
  else if(node.kind==='break'||node.kind==='continue')return {control:node.kind};
  else if(node.kind==='return')return {value:node.value?evaluate(node.value,locals):null};
  else evaluate(node.value,locals);
 }catch(error){throw error.line?error:failure(node.token,error.message)}}return null}
 function invoke(name,args=[]){if(++callDepth>8){callDepth--;throw Error('Profondeur de méthodes dépassée (8 appels).');}try{
  const signature=program.methodSignatures?.[name],parameters=signature?.parameters||[],locals=Object.create(null);if(args.length!==parameters.length)throw Error('Nombre de paramètres incorrect : '+name);
  parameters.forEach((p,i)=>locals[p.name]={type:p.type,value:warScriptValue(p.type,structuredClone(args[i]))});
  const result=execute(program.methods[name]||[],locals)?.value??null;return signature&&signature.returnType!=='void'?warScriptValue(signature.returnType,result):result;
 }finally{callDepth--}}
 for(const field of program.fields){const value=saved&&Object.hasOwn(saved,field.name)?saved[field.name]:(field.public||field.serialized)&&Object.hasOwn(values,field.name)?values[field.name]:evaluate(field.value,Object.create(null));fields[field.name]=warScriptValue(field.type,structuredClone(value))}
 return {fields,run(name,args=[]){budget=4096;return invoke(name,args)}};
}
export const warScriptTemplate='// WarScript · C# simplifié · rotation en degrés/seconde\npublic float speed = 45;\n\nStart() {\n    Log("WarScript prêt !");\n}\n\nUpdate() {\n    Rotate(speed * Time.deltaTime);\n}\n';

export function warScriptBuiltin(name,args){
 const arities={'Vector2':2,'Vector3':3,'Mathf.Sin':1,'Mathf.Cos':1,'Mathf.Abs':1,'Mathf.Min':2,'Mathf.Max':2,'Mathf.Clamp':3};
 if(args.length!==arities[name])throw Error('Arguments invalides pour '+name+'.');args.forEach(number);
 switch(name){case 'Vector2':return {x:args[0],y:args[1],z:0};case 'Vector3':return {x:args[0],y:args[1],z:args[2]};case 'Mathf.Sin':return Math.sin(args[0]);case 'Mathf.Cos':return Math.cos(args[0]);case 'Mathf.Abs':return Math.abs(args[0]);case 'Mathf.Min':return Math.min(...args);case 'Mathf.Max':return Math.max(...args);case 'Mathf.Clamp':return Math.min(args[2],Math.max(args[1],args[0]));default:throw Error('Méthode inconnue : '+name)}
}


/**
 * Deterministic WarScript preview for Script Studio, NOT an Engine scene.
 * It uses only the existing bounded WarScript VM, never eval or JS transpilation.
 * Calls affecting actual scene actors are recorded as simulated operations.
 */
export function runWarScriptPreview(source,{frames=60,fps=60,maxLogs=120}={}){
 const compiled=compileWarScript(source);
 if(!compiled.ok)return {ok:false,diagnostics:compiled.diagnostics,logs:[],state:null,simulated:true};
 if(!Number.isSafeInteger(frames)||frames<0||frames>300||!Number.isFinite(fps)||fps<1||fps>120)throw Error('Cadence ou nombre de frames invalide.');
 const state={position:{x:0,y:0,z:0},rotation:{x:0,y:0,z:0},visible:true,active:true,health:100,time:0};
 const logs=[];let overflow=false,deltaTime=1/fps;
 let previewIds=999;
 // WS.24: events really run in the preview, on a private bus; only this script (id 1) listens.
 const previewBus=createEventBus(),previewComponent={runtime:{subscriptions:[]}},previewSelf={id:1};
 const previewPrefs=new Map(),previewSaveContext={project:{id:'preview'},storage:{getItem:(/** @type {string} */k)=>previewPrefs.get(k)??null,setItem:(/** @type {string} */k,/** @type {string} */v)=>{previewPrefs.set(k,v)},removeItem:(/** @type {string} */k)=>{previewPrefs.delete(k)}}};
 const emit=(name,args)=>{
  if(logs.length<maxLogs)logs.push({frame:Math.round(state.time*fps),method:name,args:structuredClone(args)});
  else overflow=true;
 };
 const isVector=v=>v&&typeof v==='object'&&['x','y','z'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k]));
 const number=v=>{if(typeof v!=='number'||!Number.isFinite(v))throw Error('Nombre requis.');return v;};
 const positionFor=(name)=>({
  'transform.position':state.position,
  'transform.position.x':state.position.x,
  'transform.position.y':state.position.y,
  'transform.position.z':state.position.z,
  'transform.rotation.x':state.rotation.x,
  'transform.rotation.y':state.rotation.y,
  'transform.rotation.z':state.rotation.z,
  'Time.deltaTime':deltaTime,
  'Time.fixedDeltaTime':deltaTime,
  'Time.time':state.time,
  'enabled':true,
  'isActiveAndEnabled':state.active,
  'gameObject.activeSelf':state.active,
  'gameObject.active':state.active,
  'gameObject.name':'PreviewObject','gameObject.id':1,
  'health':state.health
 })[name];
 const api={
  read(name){const value=positionFor(name);if(value===undefined)throw Error('Propriété indisponible en aperçu : '+name);return structuredClone(value);},
  write(name,value){
   if(name==='health'){state.health=number(value);return;}
   if(name==='gameObject.activeSelf'||name==='gameObject.active'){state.active=Boolean(value);return;}
   if(name==='transform.position'){if(!isVector(value))throw Error('Vector3 attendu.');state.position={...value};return;}
   for(const [prefix,target] of [['transform.position.',state.position],['transform.rotation.',state.rotation]]){
    if(name.startsWith(prefix)){const axis=name.slice(prefix.length);if(!['x','y','z'].includes(axis))break;target[axis]=number(value);return;}
   }
   emit('write:'+name,[value]);
  },
  call(name,args){
   if(name==='Vector3'||name.startsWith('Mathf.'))return warScriptBuiltin(name,args);
   if(name==='Log'||name==='Debug.Log'){emit('Log',args);return null;}
   if(name==='Move'||name==='transform.Translate'){
    const v=args.length===1&&isVector(args[0])?args[0]:args.length===3?{x:number(args[0]),y:number(args[1]),z:number(args[2])}:null;
    if(v){for(const axis of ['x','y','z'])state.position[axis]+=v[axis];emit(name,args);return null;}
    if(args.length===1&&typeof args[0]==='number'){state.position.x+=args[0];emit(name,args);return null;}
   }
   if(name==='Rotate'||name==='transform.Rotate'){
    const v=args.length===1?{x:0,y:number(args[0]),z:0}:args.length===3?{x:number(args[0]),y:number(args[1]),z:number(args[2])}:null;
    if(v){for(const axis of ['x','y','z'])state.rotation[axis]+=v[axis];emit(name,args);return null;}
   }
   if(name==='SetVisible'){state.visible=Boolean(args[0]);emit(name,args);return null;}
   if(name==='SetHealth'){state.health=number(args[0]);emit(name,args);return null;}
   if(name==='gameObject.SetActive'){state.active=Boolean(args[0]);emit(name,args);return null;}
   if(name==='Combat.Get')return 0;
   if(name==='AI.Get'){if(['state','behavior'].includes(args[0]))return 'idle';if(['relation','faction'].includes(args[0]))return 'neutral';if(['enabled','pathfinding','requireLineOfSight','visible','detected'].includes(args[0]))return false;return 0;}
   if(name==='Get'||['Input.GetKey','Input.GetKeyDown','Input.GetAction','Input.GetActionDown','Input.GetActionUp'].includes(name))return name==='Get'?0:false;
   if(name==='Signal'||name==='Set'||name.startsWith('Animator.')||name.startsWith('Combat.')||name.startsWith('AI.')||name==='SetLight'){emit('simulated:'+name,args);return null;}
   // Extensions (RTS, FPS, Particle System): no game runs in the editor preview, so calls are recorded and reads give a neutral value.
   // Tags (groups): the preview has no scene, so reads give a neutral value.
   if(name.startsWith('Tags.')){emit('simulated:'+name,args);return name==='Tags.Has'?false:name==='Tags.Count'?0:null;}
   if(name.startsWith('RTS.')||name.startsWith('FPS.')||name.startsWith('Particles.')){emit('simulated:'+name,args);return ['FPS.Weapon','RTS.Team'].includes(name)?'':['FPS.HasWeapon','RTS.Pay'].includes(name)?false:0;}
   if(['Scene.Load','Scene.Restart'].includes(name)){emit('simulated:'+name,args);return null;}
   if(['UI.SetText','UI.SetInteractable'].includes(name)){emit('simulated:'+name,args);return null;}
   if(['Audio.Play','Audio.Stop','Audio.SetVolume','Audio.SetSpatial'].includes(name)){emit('simulated:'+name,args);return null;}
   if(name==='Interaction.Find'||name==='Interaction.Distance'){emit('simulated:'+name,args);return name==='Interaction.Find'?0:-1;}
   if(['Health.Damage','Health.Heal','Health.IsDead'].includes(name)){emit('simulated:'+name,args);return name==='Health.IsDead'?false:null;}
   // WS.22: persistent variables and JSON really run in the preview (in memory); game slots are simulated.
   if(['Save.Game','Save.Load','Save.Exists','Save.DeleteSlot','Save.AutoSave','Save.SlotCount','Save.SlotName','Save.SlotDate','Save.SlotAge'].includes(name)){emit('simulated:'+name,args);return ({'Save.Exists':false,'Save.SlotCount':0,'Save.SlotName':'','Save.SlotDate':'','Save.SlotAge':-1})[name]??null;}
   // WS.23: objects are simulated; Instantiate gives new ids from 1000, Find finds nothing.
   if(PREFAB_SCRIPT_CALLS.includes(name)){emit('simulated:'+name,args);if(name==='Instantiate')return ++previewIds;return ({'Find':0,'FindWithTag':0,'CountWithTag':0,'GameObject.Exists':false,'GameObject.Name':'','GameObject.Position':{x:0,y:0,z:0},'GameObject.Parent':0})[name]??null;}
   if(EVENT_SCRIPT_CALLS.includes(name)){if(['Events.Emit','Events.SendTo','SendMessage'].includes(name))emit('simulated:'+name,args);return callEventsScript(previewSelf,{},previewComponent,name,args,previewBus);}
   if(name.startsWith('Save.')||name.startsWith('JSON.')){const result=callSaveScript(previewSaveContext,name,args);if(name.startsWith('Save.Set')||name.startsWith('Save.Delete'))emit('simulated:'+name,args);return result;}
   throw Error('API WarScript non simulée : '+name);
  }
 };
 try{
  const instance=createWarScriptInstance(compiled,api);
  const listener={entity:previewSelf,component:previewComponent,active:true,parameters:(/** @type {string} */m)=>Object.hasOwn(compiled.methods,m)?compiled.methodSignatures[m].parameters.length:null};
  const deliver=()=>{beginEventFrame(previewBus);deliverScriptEvents([listener],(_,method,args)=>{instance.run(method,args)},(_,message)=>{throw Error(message)},previewBus)};
  if(Object.hasOwn(compiled.methods,'Awake'))instance.run('Awake');
  if(Object.hasOwn(compiled.methods,'Start'))instance.run('Start');
  for(let i=0;i<frames;i++){
   state.time=i*deltaTime;
   if(Object.hasOwn(compiled.methods,'FixedUpdate'))instance.run('FixedUpdate');
   if(Object.hasOwn(compiled.methods,'Update'))instance.run('Update');
   deliver();
   if(Object.hasOwn(compiled.methods,'LateUpdate'))instance.run('LateUpdate');
  }
  state.time=frames*deltaTime;
  return {ok:true,diagnostics:[],logs,fields:structuredClone(instance.fields),state,frames,overflow,simulated:true};
 }catch(error){return {ok:false,diagnostics:[{severity:'error',line:error.line||1,column:error.column||1,message:error.message}],logs,state,simulated:true};}
}


// GDScript v0.4: source tokens -> indentation-aware AST -> bounded WarScript.
// Only this restricted profile is accepted. No generated JavaScript is executed.
const gdError=(token,message)=>Object.assign(Error(message),{line:token?.line||1,column:token?.column||1});
const gdTypes=new Set(['float','int','bool','String','Vector2','Vector3']);
const gdHooks={_ready:'Start',_process:'Update',_physics_process:'FixedUpdate',_enter_tree:'Awake',_exit_tree:'OnDestroy'};
export function tokenizeGDScript(source){
 if(typeof source!=='string'||source.length>65536)throw gdError(null,'GDScript limité à 64 Ko.');
 const tokens=[],indents=[0],lines=source.replace(/\r\n?/g,'\n').split('\n');let style=null;
 const push=(kind,value,line,column)=>{if(tokens.length>=12000)throw gdError({line,column},'Trop de symboles GDScript.');tokens.push({kind,value,line,column});};
 for(const [i,raw] of lines.entries()){
  const line=i+1,prefix=raw.match(/^[ \t]*/)[0];if(!raw.slice(prefix.length).trim()||raw.slice(prefix.length).startsWith('#'))continue;
  if(prefix.includes(' ')&&prefix.includes('\t'))throw gdError({line,column:1},'Indentation mixte.');
  if(prefix){const next=prefix.includes('\t')?'tabs':'spaces';if(style&&style!==next)throw gdError({line,column:1},'Indentation mixte.');style=next;}
  const indent=prefix.replace(/\t/g,'    ').length;
  if(indent>indents.at(-1)){if(indents.length>=40)throw gdError({line,column:1},'Blocs trop imbriqués.');indents.push(indent);push('indent','<indent>',line,1);}
  while(indent<indents.at(-1)){indents.pop();push('dedent','<dedent>',line,1);}
  if(indent!==indents.at(-1))throw gdError({line,column:1},'Indentation incohérente.');
  let j=prefix.length;
  while(j<raw.length){
   const rest=raw.slice(j),column=j+1;let m;
   if(rest[0]==='#')break;
   if((m=/^[ \t]+/.exec(rest))){j+=m[0].length;continue;}
   if((m=/^"(?:[^"\\\r\n]|\\["\\nrt])*"/.exec(rest))){push('string',JSON.parse(m[0]),line,column);}
   else if((m=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(rest))){if(!Number.isFinite(Number(m[0])))throw gdError({line,column},'Nombre non fini.');push('number',m[0],line,column);}
   else if((m=/^[A-Za-z_]\w*/.exec(rest))){if(blocked.has(m[0]))throw gdError({line,column},'Identifiant réservé.');push('id',m[0],line,column);}
   else if((m=/^(?:->|==|!=|<=|>=|\+=|-=|\*=|\/=|&&|\|\||[().,:@=+\-*/%<>!])/.exec(rest))){push('symbol',m[0],line,column);}
   else throw gdError({line,column},'Caractère ou chaîne non reconnu : '+rest[0]);
   j+=m[0].length;
  }
  push('newline','<newline>',line,raw.length+1);
 }
 while(indents.length>1){indents.pop();push('dedent','<dedent>',lines.length,1);}
 push('eof','<eof>',lines.length,1);return tokens;
}
export function parseGDScript(source){
 const ts=tokenizeGDScript(source);let i=0,depth=0;const peek=()=>ts[i]||ts.at(-1),take=()=>ts[i++]||ts.at(-1);
 const at=v=>peek().kind!=='string'&&peek().kind!=='number'&&peek().value===v;
 const expect=v=>{if(!at(v))throw gdError(peek(),'« '+v+' » attendu.');return take()};
 const id=()=>{const t=take();if(t.kind!=='id')throw gdError(t,'Identifiant attendu.');return t;};
 const type=allowVoid=>{const t=id();if(!gdTypes.has(t.value)&&!(allowVoid&&t.value==='void'))throw gdError(t,'Type GDScript non pris en charge.');return t.value};
 const end=()=>expect('<newline>');
 const precedence={'or':1,'||':1,'and':2,'&&':2,'==':3,'!=':3,'<':4,'>':4,'<=':4,'>=':4,'+':5,'-':5,'*':6,'/':6,'%':6};
 function expression(min=0){
  if(++depth>40)throw gdError(peek(),'Expressions trop imbriquées.');
  const t=peek();let node;
  if(['not','!','-','+'].some(at)){take();node={kind:'unary',token:t,op:t.value,value:expression(7)};}
  else if(at('(')){take();node=expression();expect(')');}
  else if(t.kind==='number'||t.kind==='string'||at('true')||at('false')){take();node={kind:'literal',token:t,value:t.value,literalType:t.kind==='id'?'bool':t.kind};}
  else{const first=id(),parts=[first.value];while(at('.')){take();parts.push(id().value);}node={kind:'path',token:first,parts};if(at('(')){take();const args=[];if(!at(')')){while(true){if(args.length>=8)throw gdError(peek(),'8 arguments maximum.');args.push(expression());if(!at(','))break;take();if(at(')'))break;}}expect(')');node={kind:'call',token:first,parts,args};}}
  while(peek().kind!=='string'&&Object.hasOwn(precedence,peek().value)&&precedence[peek().value]>=min){const op=take();node={kind:'binary',token:op,op:op.value,left:node,right:expression(precedence[op.value]+1)};}
  depth--;return node;
 }
 function declaration(exposed=false){const token=expect('var'),name=id().value;let declared=null;if(at(':')){take();declared=type(false);}expect('=');const value=expression();end();return {kind:'var',token,name,declared,value,exposed};}
 function body(){expect(':');end();expect('<indent>');const statements=[];while(!at('<dedent>')){if(at('<eof>'))throw gdError(peek(),'Bloc non terminé.');statements.push(statement());}expect('<dedent>');if(!statements.length)throw gdError(peek(),'Bloc vide.');return statements;}
 function statement(){
  const token=peek();
  if(at('var'))return declaration();
  if(at('if')){take();const branches=[{token,condition:expression(),body:body()}];while(at('elif')){const t=take();branches.push({token:t,condition:expression(),body:body()});}let otherwise=null;if(at('else')){const t=take();otherwise={token:t,body:body()};}return {kind:'if',token,branches,otherwise};}
  if(at('while')){take();const condition=expression();return {kind:'while',token,condition,body:body()};}
  if(at('for')){take();const name=id().value;expect('in');expect('range');expect('(');const count=take();if(count.kind!=='number'||!/^\d+$/.test(count.value)||Number(count.value)>1024)throw gdError(count,'range attend un entier littéral entre 0 et 1024.');expect(')');return {kind:'for',token,name,count:Number(count.value),body:body()};}
  if(['pass','break','continue'].some(at)){take();end();return {kind:token.value,token};}
  if(at('return')){take();const value=at('<newline>')?null:expression();end();return {kind:'return',token,value};}
  const left=expression();if(['=','+=','-=','*=','/='].some(at)){if(left.kind!=='path')throw gdError(token,'Cible d’affectation invalide.');const op=take().value,value=expression();end();return {kind:'assign',token,left,op,value};}
  if(left.kind!=='call')throw gdError(token,'Appel de fonction ou affectation attendu.');end();return {kind:'expression',token,value:left};
 }
 const ast={kind:'script',base:null,className:null,fields:[],functions:[]};let declarations=false;
 while(!at('<eof>')){
  if(at('extends')){const t=take();if(ast.base||declarations)throw gdError(t,'extends doit précéder les déclarations.');const b=id();if(!['Node','Node2D','Node3D'].includes(b.value))throw gdError(b,'Classe de base non prise en charge.');ast.base=b.value;end();continue;}
  if(at('class_name')){const t=take();if(ast.className||declarations)throw gdError(t,'class_name doit précéder les déclarations.');ast.className=id().value;end();continue;}
  declarations=true;
  if(at('@')){take();expect('export');ast.fields.push(declaration(true));continue;}
  if(at('var')){ast.fields.push(declaration());continue;}
  if(at('func')){const token=take(),name=id().value;expect('(');const params=[];if(!at(')')){while(true){const p=id();let declared=null;if(at(':')){take();declared=type(false);}if(params.length>=8||params.some(x=>x.name===p.value))throw gdError(p,'Paramètres dupliqués ou trop nombreux.');params.push({name:p.value,type:declared,token:p});if(!at(','))break;take();if(at(')'))break;}}expect(')');let returns='void';if(at('->')){take();returns=type(true);}ast.functions.push({kind:'function',token,name,params,returns,body:body()});continue;}
  throw gdError(peek(),'Déclaration GDScript non prise en charge.');
 }
 if(!ast.base)throw gdError(ts[0],'extends Node, Node2D ou Node3D requis.');return ast;
}
function lowerGDScript(ast){
 const lines=[],map=[],fields=new Set(ast.fields.map(f=>f.name)),methods=new Set(ast.functions.map(f=>f.name)),base=ast.base;
 const emit=(line,token)=>{lines.push(line);map.push(token);};
 const type=t=>t==='String'?'string':t==='Vector2'?'Vector3':t;
 const builtins={print:'Log',sin:'Mathf.Sin',cos:'Mathf.Cos',abs:'Mathf.Abs',min:'Mathf.Min',max:'Mathf.Max',clamp:'Mathf.Clamp',deg_to_rad:'WLGdDegToRad',rad_to_deg:'WLGdRadToDeg'};
 const spatial=t=>{if(base==='Node')throw gdError(t,'API réservée à Node2D ou Node3D.');};
 function path(node,scope,delta){
  const parts=node.parts,explicit=parts[0]==='self',p=explicit?parts.slice(1):parts,prop=p[0],axis=p[1];
  if(!explicit&&prop===delta&&p.length===1)return 'Time.deltaTime';
  if(!explicit&&(scope.has(prop)||fields.has(prop)))return parts.join('.');
  if(!explicit&&p.length===1&&prop==='PI')return '3.141592653589793';
  if(!explicit&&p.length===2&&['Vector2','Vector3'].includes(prop)&&axis==='ZERO')return prop==='Vector2'?'Vector2(0,0)':'Vector3(0,0,0)';
  if(prop==='name'&&p.length===1)return 'gameObject.name';
  if(['position','rotation','rotation_degrees','visible'].includes(prop)){
   spatial(node.token);if(p.length>2||axis&&!['x','y','z'].includes(axis))throw gdError(node.token,'Axe invalide.');
   if(prop==='visible'){if(axis)throw gdError(node.token,'visible est scalaire.');return 'gd.visible';}
   if(prop==='position'){if(base==='Node2D'&&axis==='z')throw gdError(node.token,'Node2D ne possède pas de position.z.');return 'transform.position'+(axis?'.'+axis:'');}
   if(base==='Node2D'){if(axis)throw gdError(node.token,'Rotation Node2D scalaire.');return prop==='rotation'?'gd.rotation2d':'gd.rotationDegrees2d';}
   if(!axis)throw gdError(node.token,'Rotation Node3D : axe x/y/z requis.');return (prop==='rotation'?'gd.rotation3d.':'gd.rotationDegrees3d.')+axis;
  }
  if(explicit)throw gdError(node.token,'Propriété self non prise en charge.');return parts.join('.');
 }
 function expr(node,scope,delta){
  if(node.kind==='literal')return node.literalType==='string'?JSON.stringify(node.value):node.value;
  if(node.kind==='path')return path(node,scope,delta);
  if(node.kind==='unary')return '('+(node.op==='not'?'!':node.op)+expr(node.value,scope,delta)+')';
  if(node.kind==='binary')return '('+expr(node.left,scope,delta)+' '+({and:'&&',or:'||'}[node.op]||node.op)+' '+expr(node.right,scope,delta)+')';
  const name=node.parts.join('.'),mapped=!methods.has(name)&&Object.hasOwn(builtins,name)?builtins[name]:name;
  return mapped+'('+node.args.map(a=>expr(a,scope,delta)).join(', ')+')';
 }
 function infer(n){if(n.kind==='binary'){
  const left=infer(n.left),right=infer(n.right),vector=t=>t==='Vector2'||t==='Vector3';
  if(['==','!=','<','>','<=','>=','and','or','&&','||'].includes(n.op))return 'bool';
  if(n.op==='+'&&(left==='String'||right==='String'))return 'String';
  if(['+','-'].includes(n.op)&&vector(left)&&vector(right))return left==='Vector3'||right==='Vector3'?'Vector3':'Vector2';
  if(['*','/'].includes(n.op)&&vector(left)&&!vector(right))return left;
  if(n.op==='*'&&vector(right)&&!vector(left))return right;
  return 'float';
 }if(n.kind==='unary'&&['not','!'].includes(n.op))return 'bool';if(n.kind==='literal'){if(n.literalType==='bool')return 'bool';if(n.literalType==='string')return 'String';if(n.literalType==='number'&&/^\d+$/.test(n.value))return 'int';}if(n.kind==='unary'&&n.op==='-'&&n.value.kind==='literal'&&n.value.literalType==='number'&&/^\d+$/.test(n.value.value))return 'int';if((n.kind==='call'||n.kind==='path')&&['Vector2','Vector3'].includes(n.parts[0]))return n.parts[0];return 'float';}
 function block(body,scope,delta){for(const n of body){const e=v=>expr(v,scope,delta),t=n.token;
  if(n.kind==='var'){emit(type(n.declared||'var')+' '+n.name+' = '+e(n.value)+';',t);scope.add(n.name);}
  else if(n.kind==='assign'){emit(path(n.left,scope,delta)+' '+n.op+' '+e(n.value)+';',t);}
  else if(n.kind==='if'){for(const [i,b] of n.branches.entries()){emit((i?'else if':'if')+' ('+e(b.condition)+') {',b.token);block(b.body,new Set(scope),delta);emit('}',b.token);}if(n.otherwise){emit('else {',n.otherwise.token);block(n.otherwise.body,new Set(scope),delta);emit('}',n.otherwise.token);}}
  else if(n.kind==='while'){emit('while ('+e(n.condition)+') {',t);block(n.body,new Set(scope),delta);emit('}',t);}
  else if(n.kind==='for'){emit('for (int '+n.name+' = 0; '+n.name+' < '+n.count+'; '+n.name+' += 1) {',t);block(n.body,new Set([...scope,n.name]),delta);emit('}',t);}
  else if(n.kind==='return'){emit('return'+(n.value?' '+e(n.value):'')+';',t);}
  else if(n.kind==='pass'){emit('// pass',t);}
  else if(n.kind==='break'||n.kind==='continue'){emit(n.kind+';',t);}
  else if(n.kind==='expression'){
   const call=n.value,name=call.parts.join('.'),args=call.args;
   if(!methods.has(name)&&['rotate','rotate_x','rotate_y','rotate_z','translate','global_translate','show','hide'].includes(name)){
    spatial(t);const arity=['show','hide'].includes(name)?0:1;if(args.length!==arity)throw gdError(t,'Nombre d’arguments incorrect : '+name);
    if(name==='show'||name==='hide')emit('SetVisible('+(name==='show')+');',t);
    else if(name==='translate'||name==='global_translate')emit('transform.position += '+e(args[0])+';',t);
    else{const angle='('+e(args[0])+') * 57.29577951308232';if(name==='rotate'){if(base!=='Node2D')throw gdError(t,'rotate(angle) requiert Node2D.');emit('Rotate('+angle+');',t);}else{if(base!=='Node3D')throw gdError(t,'rotate_x/y/z requiert Node3D.');emit('Rotate('+['x','y','z'].map(a=>a===name.at(-1)?angle:'0').join(', ')+');',t);}}
   }else emit(e(call)+';',t);
  }
 }}
 for(const f of ast.fields)emit((f.exposed?'public ':'private ')+type(f.declared||infer(f.value))+' '+f.name+' = '+expr(f.value,new Set(),null)+';',f.token);
 for(const f of ast.functions){
  const hook=Object.hasOwn(gdHooks,f.name)?gdHooks[f.name]:null,frame=['_process','_physics_process'].includes(f.name);
  if(hook){if(f.returns!=='void'||f.params.length!==(frame?1:0)||frame&&f.params[0].type&&!['float'].includes(f.params[0].type))throw gdError(f.token,'Paramètres du callback incompatibles.');}
  else if(f.name.startsWith('_')||Object.values(gdHooks).includes(f.name)||['LateUpdate','OnEnable','OnDisable','WLGdDegToRad','WLGdRadToDeg'].includes(f.name)||f.params.some(p=>!p.type))throw gdError(f.token,'Fonction réservée ou paramètres non typés.');
  emit(type(f.returns)+' '+(hook||f.name)+'('+(hook?'':f.params.map(p=>type(p.type)+' '+p.name).join(', '))+') {',f.token);
  block(f.body,new Set(f.params.map(p=>p.name)),frame?f.params[0].name:null);emit('}',f.token);
 }
 const last=ast.functions.at(-1)?.token||ast.fields.at(-1)?.token||{line:1,column:1};
 // Generated helpers must not reserve any user field or function names.
 let parameter='wlGdAngleArgument';while(fields.has(parameter)||methods.has(parameter))parameter+='_';
 emit('float WLGdDegToRad(float '+parameter+') { return '+parameter+' * 0.017453292519943295; }',last);
 emit('float WLGdRadToDeg(float '+parameter+') { return '+parameter+' * 57.29577951308232; }',last);
 return {source:lines.join('\n'),map};
}
export function compileGDScript(source){
 try{const ast=parseGDScript(source),lowered=lowerGDScript(ast),result=compileWarScript(lowered.source);
 return {...result,className:ast.className,gdBase:ast.base,diagnostics:result.diagnostics.map(d=>{const t=lowered.map[d.line-1];return {...d,line:t?.line||d.line,column:t?.column||d.column};})};
 }catch(e){return {ok:false,fields:[],methods:{},diagnostics:[{severity:'error',line:e.line||1,column:e.column||1,message:e.message}]};}
}
