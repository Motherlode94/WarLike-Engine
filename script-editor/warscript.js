// WarScript v1: a bounded C#-inspired language. No JavaScript code generation.
import {SAVE_SCRIPT_CALLS,callSaveScript} from '../js/core/script-api-save.js';
import {PREFAB_SCRIPT_CALLS} from '../js/core/script-api-prefab.js';
import {PHYSICS3D_SCRIPT_CALLS,PHYSICS3D_SCRIPT_READS} from '../js/core/script-api-physics-3d.js';
import {SOCKET2D_SCRIPT_CALLS} from '../js/core/script-api-sockets-2d.js';
import {MAX_CLASSES,MAX_CLASS_MEMBERS,MAX_NEW_PER_RUN,isScriptObject,classChain,isSubclassOf,findMember,dispatchMethod,canAccess,accessError,countReachable,restoreWarScriptFields,snapshotWarScriptFields} from '../js/core/script-api-oop.js';
import {isCollectionType,arrayElement,listElement,dictionaryTypes,pairTypes,foreachElement,collectionMemberType,collectionMethod,isCollectionValue,isPairValue,collectionTypeOf,collectionVersion,createCollection,createArray,readIndex,writeIndex,readCollectionMember,foreachItems,callCollection} from '../js/core/script-api-collections.js';
import {STRING_METHODS,NUMBER_METHODS,SYSTEM_STATICS,callString,callNumber,callSystemStatic,readSystemStatic,formatValue} from '../js/core/script-api-text.js';
import {linqMethod,linqReturnType,callLinq,tryGetValue} from '../js/core/script-api-linq.js';
import {EVENT_SCRIPT_CALLS,callEventsScript,createEventBus,deliverScriptEvents,beginEventFrame} from '../js/core/script-api-events.js';
import {UNITY_VALUE_TYPES,UNITY_OBJECT_TYPES,UNITY_ENUMS,UNITY_FLAG_ENUMS,enumNumber,enumFromNumber,UNITY_MEMBERS,UNITY_METHODS,UNITY_STATICS,UNITY_STATIC_WRITES,UNITY_SELF_CALLS,UNITY_SELF_READS,isUnityType,isNative,isEnum,isVector,isQuaternion,isColor,unityBinary,unityTruthy,unityValue,unityText,createUnityApi} from '../js/core/script-api-unity.js';
const types=new Set(['float','int','bool','string','var','Vector3',...UNITY_VALUE_TYPES,...UNITY_OBJECT_TYPES,...Object.keys(UNITY_ENUMS)]);
// C# numeric types WarScript keeps as its two number types.
const typeAliases=Object.freeze({double:'float',decimal:'float',long:'int',short:'int',byte:'int',uint:'int',ulong:'int',ushort:'int',sbyte:'int',Single:'float',Int32:'int',Boolean:'bool',String:'string',char:'string',Char:'string'});
// Unity types a script may build with new: new Vector3(…), new WaitForSeconds(…).
const unityConstructible=new Set(['Vector2','Vector3','Quaternion','Color','WaitForSeconds','WaitForSecondsRealtime','WaitForFixedUpdate','WaitForEndOfFrame','WaitUntil','WaitWhile','Ray']);
// MonoBehaviour functions the VM itself runs (coroutines, Invoke).
const vmCalls=new Set(['StartCoroutine','StopCoroutine','StopAllCoroutines','Invoke','InvokeRepeating','CancelInvoke','IsInvoking']);
// Unity static classes and enums: a capitalised name that is one of them is never another script's type.
const unityNamespaces=new Set([...Object.keys(UNITY_STATICS),...Object.keys(UNITY_ENUMS)]);
const blocked=new Set(['__proto__','constructor','prototype']);
export const warScriptCalls=['Scene.Load','Scene.Unload','Scene.Restart','UI.SetText','UI.SetInteractable','Interaction.Find','Interaction.Distance','Audio.Play','Audio.Stop','Audio.SetVolume','Audio.SetSpatial','Tags.Has','Tags.Add','Tags.Remove','Tags.Count','Tags.SetActive','Materials.SetColor','Materials.Clear','Materials.ApplyPalette','Log','Debug.Log','Move','transform.Translate','Rotate','transform.Rotate','SetVisible','SetLight','Get','Set','Signal','gameObject.SetActive','Animator.Play','Animator.SetFloat','Animator.SetInteger','Animator.SetBool','Animator.SetTrigger','Animator.ResetTrigger','Animator.CrossFade','Animator.SetSpeed','Animator.GetFloat','Animator.GetInteger','Animator.GetBool','Animator.IsName','Animator.GetNormalizedTime','Animator.IsInTransition','Animator.PlayInFixedTime','Animator.CrossFadeInFixedTime','Animator.GetLayerWeight','Animator.SetLayerWeight','Animator.GetLayerCount','Animator.Rebind','Animator.StringToHash','Animator.HasState','Animator.GetCurrentStateInfo','Animator.GetNextStateInfo','Animator.GetTransitionInfo','Animator.GetLayerName','Animator.GetLayerIndex','Animator.GetParameterCount','Animator.GetCurrentClipInfo','Animator.GetNextClipInfo','Animator.GetCurrentClipInfoCount','Animator.GetNextClipInfoCount','Animator.GetParameter','Animator.GetParameters','Animator.GetEnabled','Animator.SetEnabled','Animator.GetApplyRootMotion','Animator.SetApplyRootMotion','Animator.GetUpdateMode','Animator.SetUpdateMode','Animator.GetCullingMode','Animator.SetCullingMode','Animator.GetKeepStateOnDisable','Animator.SetKeepStateOnDisable','Animator.Update','Animator.SetIKPosition','Animator.SetIKPositionWeight','Animator.SetIKRotation','Animator.SetIKRotationWeight','Animator.GetIKPosition','Animator.GetIKPositionWeight','Animator.GetIKRotation','Animator.GetIKRotationWeight','Animator.SetIKHintPosition','Animator.SetIKHintPositionWeight','Animator.GetIKHintPosition','Animator.GetIKHintPositionWeight','Animator.SetLookAtPosition','Animator.SetLookAtWeight','Animator.GetDeltaPosition','Animator.GetDeltaRotation','Animator.GetVelocity','Animator.GetAngularVelocity','Animator.ApplyBuiltinRootMotion','Animator.GetSpeed','Particles.Play','Particles.Stop','Particles.Emit','WarAI.GetAction','WarAI.GetRole','WarAI.GetSquadId','WarAI.GetTargetId','WarAI.GetSuppression','WarAI.IsSuppressed','WarAI.HasLineOfSight','WarAI.GetShotsFired','WarAI.SetSquad','WarAI.SetRole','WarAI.SetEnabled','WarAI.Suppress','WarAI.ClearSuppression','WarAI.GetFormation','WarAI.SetFormation','WarAI.IsFiringLaneBlocked','WarAI.SetPatrol','WarAI.GetPatrolIndex','WarAI.GetRescueTargetId','WarAI.IsRescuing','WarAI.GetShotsHit','Input.GetKey','Input.GetKeyDown','Input.GetAction','Input.GetActionDown','Input.GetActionUp','Mathf.Sin','Mathf.Cos','Mathf.Abs','Mathf.Min','Mathf.Max','Mathf.Clamp','Vector3','Vector2',...SAVE_SCRIPT_CALLS,...PREFAB_SCRIPT_CALLS,...EVENT_SCRIPT_CALLS,...PHYSICS3D_SCRIPT_CALLS,...SOCKET2D_SCRIPT_CALLS,'Rigidbody.SetVelocityX','Rigidbody.SetVelocityY','Rigidbody.SetVelocityZ','Rigidbody.GetVelocityX','Rigidbody.GetVelocityY','Rigidbody.GetVelocityZ','Rigidbody.AddImpulse','Rigidbody.AddForce','Rigidbody.IsGrounded','Rigidbody.SetGravityScale','Rigidbody.GetMass'];
const readable=new Set(['gameObject.id','Time.deltaTime','Time.fixedDeltaTime','Time.time','transform.position','transform.position.x','transform.position.y','transform.position.z','transform.rotation.x','transform.rotation.y','transform.rotation.z','enabled','isActiveAndEnabled','gameObject.name','gameObject.activeSelf','gameObject.active','light.intensity','light.enabled','camera.mode','camera.distance','camera.height','camera.zoom','camera.orthographicSize','camera.fieldOfView','camera.targetId','camera.deadZoneWidth','camera.deadZoneHeight','camera.lookAheadX','camera.lookAheadY','camera.boundsEnabled','camera.boundsMinX','camera.boundsMinY','camera.boundsMaxX','camera.boundsMaxY','sprite.flipX','sprite.flipY','sprite.opacity','sprite.enabled','mesh.visible','collision.otherId','collision.otherName','trigger.otherId','trigger.otherName','gd.rotation2d','gd.rotation3d.x','gd.rotation3d.y','gd.rotation3d.z','gd.rotationDegrees2d','gd.rotationDegrees3d.x','gd.rotationDegrees3d.y','gd.rotationDegrees3d.z','gd.visible','warai.action','warai.role','warai.squadId','warai.suppression','warai.suppressed','warai.targetId','warai.shotsFired','warai.lineOfSightClear','warai.formation','warai.firingLaneBlocked','warai.patrolIndex','warai.rescueTargetId','warai.rescuing','warai.shotsHit',...PHYSICS3D_SCRIPT_READS]);
const writable=new Set([...readable].filter(p=>!p.startsWith('warai.')&&!p.startsWith('Time.')&&!p.startsWith('collision.')&&!p.startsWith('trigger.')&&p!=='gameObject.name'&&p!=='gameObject.id'&&p!=='isActiveAndEnabled'&&!p.startsWith('controller.')));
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
  if(rest.startsWith('$"')){
   // C# interpolated string: $"Score : {score}" ({{ and }} are braces; {x:F2} formats a number; a hole may
   // hold strings and parentheses: {(ok ? "oui" : "non")}).
   const parts=[];let text='',k=2;const esc={'"':'"','\\':'\\',n:'\n',r:'\r',t:'\t'};
   for(;;){const c=rest[k];
    if(c===undefined||c==='\n'||c==='\r')throw failure(token,'Chaîne $"…" non terminée.');
    if(c==='"'){k++;break}
    if(c==='\\'){const e=esc[rest[k+1]];if(e===undefined)throw failure(token,'Échappement non reconnu dans la chaîne $"…".');text+=e;k+=2;continue}
    if(c==='{'&&rest[k+1]==='{'){text+='{';k+=2;continue}if(c==='}'&&rest[k+1]==='}'){text+='}';k+=2;continue}
    if(c==='{'){let m=k+1,depth=0,cut=-1;
     for(;;m++){const h=rest[m];if(h===undefined||h==='\n')throw failure(token,'} manquant dans la chaîne $"…".');
      if(h==='"'||h==="'"){m++;while(rest[m]!==undefined&&rest[m]!==h&&rest[m]!=='\n'){if(rest[m]==='\\')m++;m++}continue}
      if('([{'.includes(h))depth++;else if(')]'.includes(h))depth--;else if(h==='}'){if(depth===0)break;depth--}
      else if(h===':'&&depth===0&&cut<0&&rest[m+1]!==':')cut=m}
     const whole=rest.slice(k+1,m),inner=cut<0?whole:rest.slice(k+1,cut);if(!inner.trim())throw failure(token,'{ } vide dans la chaîne $"…".');
     if(text)parts.push(text);text='';parts.push(cut<0?{source:inner}:{source:inner,format:rest.slice(cut+1,m)});k=m+1;continue}
    text+=c;k++}
   if(text)parts.push(text);token.kind='interp';token.value='$"…"';token.parts=parts;advance(rest.slice(0,k));
  }
  else if((match=/^"(?:[^"\\\r\n]|\\["\\nrt])*"/.exec(rest))){token.kind='literal';token.value=JSON.parse(match[0]);advance(match[0])}
  else if((match=/^'(?:[^'\\\r\n]|\\['\\nrt])'/.exec(rest))){token.kind='literal';token.value=match[0].length===3?match[0][1]:JSON.parse('"'+match[0].slice(1,-1)+'"');advance(match[0])}
  else if((match=/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?[fFdDmM]?/.exec(rest))){token.kind='literal';token.value=Number(match[0].replace(/[fFdDmM]$/,''));token.float=/[.eEfFdDmM]/.test(match[0]);if(!Number.isFinite(token.value))throw failure(token,'Nombre non fini.');advance(match[0])}
  else if((match=/^[A-Za-z_][A-Za-z_0-9]*/.exec(rest))){token.kind='id';token.value=match[0];if(blocked.has(token.value))throw failure(token,'Identifiant réservé.');advance(match[0])}
  else if((match=/^(?:==|!=|<=|>=|&&|\|\||\+=|-=|\*=|\/=|%=|&=|\|=|\^=|<<=|<<|\+\+|--|=>|\?\?|[\[\]{}();,:.=+*/%!<>?&|^~-])/.exec(rest))){token.kind='symbol';token.value=match[0];advance(match[0])}
  else throw failure(token,'Caractère ou chaîne non reconnu : '+rest[0]);
  tokens.push(token);if(tokens.length>12000)throw failure(token,'Trop de symboles dans ce script.');
 }
 tokens.push({kind:'eof',value:'<fin>',line,column});return tokens;
}
// Numbers start at 0; objects (WS.25 classes) start at null.
const defaultValue=type=>type==='bool'?false:type==='string'?'':type==='Vector3'?{x:0,y:0,z:0}:['int','float','var'].includes(type)?0:null;
const accessWords=['public','private','protected'];
// A class may not take the name of a type, a keyword or an API namespace.
const reservedClassNames=()=>new Set([...types,'void','class','new','null','this','base','true','false','MonoBehaviour','if','else','for','while','return','break','continue','is','as',...warScriptCalls.map(n=>n.split('.')[0]),...[...readable].map(n=>n.split('.')[0])]);
/** `using …;` directives, `namespace X { }` and attributes on the class ([RequireComponent(typeof(Rigidbody))],
 * [System.Serializable], …) change nothing for WarScript: they are removed before parsing (top level only). */
function stripUnityPreamble(tokens){
 const out=[];let depth=0;
 for(let k=0;k<tokens.length;k++){
  const t=tokens[k];
  if(depth===0&&t.value==='using'&&t.kind==='id'){while(k<tokens.length&&tokens[k].value!==';')k++;continue}
  if(depth===0&&t.value==='namespace'&&t.kind==='id'){
   let j=k+1;while(tokens[j]&&tokens[j].value!=='{')j++;let level=0,close=-1;for(let m=j;m<tokens.length;m++){if((tokens[m].value==='{'&&tokens[m].kind!=='literal'))level++;else if((tokens[m].value==='}'&&tokens[m].kind!=='literal')&&--level===0){close=m;break}}
   if(close>0){tokens=[...tokens.slice(0,k),...tokens.slice(j+1,close),...tokens.slice(close+1)];k--;continue}
  }
  if(depth===0&&(t.value==='['&&t.kind!=='literal')){
   let level=0,end=-1;for(let m=k;m<tokens.length;m++){if((tokens[m].value==='['&&tokens[m].kind!=='literal'))level++;else if((tokens[m].value===']'&&tokens[m].kind!=='literal')&&--level===0){end=m;break}}
   // Only attributes of a class ([RequireComponent(…)], [DisallowMultipleComponent]); field attributes stay.
   let next=end+1;while(next>0&&tokens[next]){if((tokens[next].value==='['&&tokens[next].kind!=='literal')){let l=0,e=-1;for(let m=next;m<tokens.length;m++){if((tokens[m].value==='['&&tokens[m].kind!=='literal'))l++;else if((tokens[m].value===']'&&tokens[m].kind!=='literal')&&--l===0){e=m;break}}if(e<0)break;next=e+1;continue}if(['public','internal','sealed','abstract','partial'].includes(tokens[next].value)){next++;continue}break}
   if(end>0&&tokens[next]?.value==='class'){k=end;continue}
  }
  if(t.value==='partial'&&depth===0)continue;
  if((t.value==='{'&&t.kind!=='literal'))depth++;else if((t.value==='}'&&t.kind!=='literal'))depth--;
  out.push(t);
 }
 return out;
}
// C# interfaces (interface IDegats { void Toucher(int d); }) become abstract classes with public abstract
// methods; a class lists them after its base (class Caisse : IDegats). The names go in `out`.
function rewriteInterfaces(tokens,out,structs=new Set()){
 const res=[];
 for(let k=0;k<tokens.length;k++){const t=tokens[k];
  if(t.kind==='id'&&t.value==='struct'&&tokens[k+1]?.kind==='id'){structs.add(tokens[k+1].value);res.push({...t,value:'class'});continue}
  if(t.kind==='id'&&t.value==='System'&&tokens[k+1]?.value==='.'&&['Action','Func'].includes(tokens[k+2]?.value)){k++;continue}
  if(t.kind==='id'&&t.value==='UnityEngine'&&tokens[k+1]?.value==='.'&&tokens[k+2]?.value==='Events'&&tokens[k+3]?.value==='.'&&tokens[k+4]?.value==='UnityAction'){k+=3;continue}
  if(t.kind==='id'&&t.value==='interface'&&tokens[k+1]?.kind==='id'){
   const name=tokens[k+1];out.add(name.value);res.push({...t,value:'abstract'},{...t,value:'class'},name);let j=k+2;
   while(tokens[j]&&tokens[j].value!=='{')res.push(tokens[j++]);if(!tokens[j])throw failure(name,'{ attendu après interface '+name.value+'.');res.push(tokens[j++]);
   while(tokens[j]&&tokens[j].value!=='}'){const start=j;let level=0;while(tokens[j]&&!(level===0&&(tokens[j].value===';'&&tokens[j].kind!=='literal'))){if((tokens[j].value==='{'&&tokens[j].kind!=='literal'))throw failure(tokens[j],'Interface '+name.value+' : seules des méthodes (void Nom(…);) sont prises en charge ; pour une propriété, écris une méthode int GetVie();');if((tokens[j].value==='('&&tokens[j].kind!=='literal'))level++;else if((tokens[j].value===')'&&tokens[j].kind!=='literal'))level--;j++}
    if(!tokens[j])throw failure(name,'interface '+name.value+' non terminée.');
    const member=tokens.slice(start,j+1).filter(x=>x.value!=='public');res.push({...tokens[start],value:'public'},{...tokens[start],value:'abstract'},...member);j++}
   if(!tokens[j])throw failure(name,'interface '+name.value+' non terminée.');res.push(tokens[j]);k=j;continue}
  res.push(t)}
 return res;
}
// C# enums of the script (enum Etat { Repos, Course = 5 }): taken out of the tokens before parsing; a value is
// {$enum:'Etat', value:'Course', index:5} (index is its number).
function extractEnums(tokens,out){
 const res=[];
 for(let k=0;k<tokens.length;k++){const t=tokens[k];
  if(t.kind==='id'&&t.value==='enum'&&tokens[k+1]?.kind==='id'){
   let flags=false;while(res.length&&['public','private','internal','protected'].includes(res.at(-1).value))res.pop();
   // [Flags] / [System.Flags] just before the enum.
   if((res.at(-1)?.value===']'&&res.at(-1)?.kind!=='literal')){let m=res.length-1;while(m>=0&&res[m].value!=='[')m--;const inside=res.slice(m+1,-1).map(x=>x.value).join('');if(inside==='Flags'||inside==='System.Flags'){flags=true;res.length=m}}
   const name=tokens[k+1];let j=k+2;if((tokens[j]?.value===':'&&tokens[j]?.kind!=='literal'))j+=2;
   if(tokens[j]?.value!=='{')throw failure(tokens[j]||name,'{ attendu après enum '+name.value+'.');j++;
   const members=[],values=[];let next=flags?1:0;
   while(tokens[j]&&tokens[j].value!=='}'){
    const m=tokens[j];if(m.kind!=='id')throw failure(m,'Nom de valeur attendu dans enum '+name.value+'.');j++;
    let v=next;if((tokens[j]?.value==='='&&tokens[j]?.kind!=='literal')){j++;const neg=tokens[j]?.value==='-';if(neg)j++;const lit=tokens[j];if(lit?.kind!=='literal'||!Number.isInteger(lit.value))throw failure(lit||m,'enum '+name.value+' : valeur entière attendue après =.');v=neg?-lit.value:lit.value;j++}
    if(members.includes(m.value))throw failure(m,name.value+'.'+m.value+' est déjà défini.');
    members.push(m.value);values.push(v);next=flags?(v>0?v*2:1):v+1;
    if((tokens[j]?.value===','&&tokens[j]?.kind!=='literal')){j++;continue}
    if(tokens[j]?.value!=='}')throw failure(tokens[j]||m,', ou } attendu dans enum '+name.value+'.');
   }
   if(!tokens[j])throw failure(name,'enum '+name.value+' non terminé.');
   if(!members.length)throw failure(name,'enum '+name.value+' sans valeur.');
   if(Object.hasOwn(out,name.value)||types.has(name.value)||Object.hasOwn(UNITY_STATICS,name.value))throw failure(name,'Nom d’enum déjà utilisé : '+name.value);
   out[name.value]={members,values,...(flags?{flags:true}:{})};k=j;if((tokens[k+1]?.value===';'&&tokens[k+1]?.kind!=='literal'))k++;continue}
  res.push(t)}
 return res;
}
/** A user enum value from its number (an unnamed number keeps its number, as in C#). */
export function userEnumValue(type,def,n){if(def.flags&&!def.values.includes(n)){const names=def.members.filter((m,i)=>def.values[i]&&(n&def.values[i])===def.values[i]);if(names.length)return {$enum:type,value:names.join(', '),index:n}}const i=def.values.indexOf(n);return {$enum:type,value:i<0?String(n):def.members[i],index:n}}
// A Unity file may declare helper classes before or after its MonoBehaviour: they move inside it, where
// WarScript reads the classes of a script (Bullet, Pool<T>…).
function hoistMonoBehaviour(tokens){
 const tops=[];let depth=0;
 for(let k=0;k<tokens.length;k++){const t=tokens[k];
  if(depth===0&&t.value==='class'&&tokens[k+1]?.kind==='id'){let start=k;while(start>0&&['public','internal','sealed','abstract','static','partial'].includes(tokens[start-1].value))start--;
   let open=k;while(tokens[open]&&tokens[open].value!=='{')open++;let level=0,close=-1;for(let m=open;m<tokens.length;m++){if((tokens[m].value==='{'&&tokens[m].kind!=='literal'))level++;else if((tokens[m].value==='}'&&tokens[m].kind!=='literal')&&--level===0){close=m;break}}
   if(close<0)return tokens;const header=tokens.slice(k,open);tops.push({start,open,close,mono:header.some((x,i)=>(x.value===':'&&x.kind!=='literal')&&header[i+1]?.value==='MonoBehaviour')});k=close;continue}
  if((t.value==='{'&&t.kind!=='literal'))depth++;else if((t.value==='}'&&t.kind!=='literal'))depth--}
 const mono=tops.filter(c=>c.mono);if(mono.length!==1||tops.length<2)return tokens;
 const main=mono[0],others=tops.filter(c=>c!==main);
 // Only whole-file layouts: nothing but classes at the top level.
 const covered=new Set();for(const c of tops)for(let m=c.start;m<=c.close;m++)covered.add(m);
 if(tokens.some((t,i)=>t.kind!=='eof'&&!covered.has(i)))return tokens;
 const moved=others.flatMap(c=>tokens.slice(c.start,c.close+1));
 return [...tokens.slice(main.start,main.open+1),...moved,...tokens.slice(main.open+1,main.close+1),tokens.at(-1)];
}
export function compileWarScript(source){
 try{
  const enums=Object.create(null),interfaces=new Set(),structs=new Set();let tokens=hoistMonoBehaviour(rewriteInterfaces(extractEnums(stripUnityPreamble(tokenizeWarScript(source)),enums),interfaces,structs));let cursor=0,depth=0;const fields=[],methods=Object.create(null),methodSignatures=Object.create(null),computed=Object.create(null),peek=()=>tokens[cursor],at=v=>peek().value===v&&peek().kind!=='literal',take=()=>tokens[cursor++];
  // WS.25: the script may be wrapped in `class Nom : MonoBehaviour { }` (or a class spanning the whole file);
  // every other `class` declares a data class. Class names are known before parsing (forward references).
  const closing=open=>{let level=0;for(let k=open;k<tokens.length;k++){if((tokens[k].value==='{'&&tokens[k].kind!=='literal'))level++;else if((tokens[k].value==='}'&&tokens[k].kind!=='literal')&&--level===0)return k}return -1};
  let className=null;
  let wrapperAt=-1;{const k=tokens[0]?.value==='public'&&tokens[1]?.value==='class'?1:0;if(tokens[k]?.value==='class'&&tokens[k+1]?.kind==='id'){let j=k+2;const mono=(tokens[j]?.value===':'&&tokens[j]?.kind!=='literal')&&tokens[j+1]?.value==='MonoBehaviour';if((tokens[j]?.value===':'&&tokens[j]?.kind!=='literal')){j+=2;while((tokens[j]?.value==='.'&&tokens[j]?.kind!=='literal'))j+=2}if(mono||(tokens[j]?.value==='{'&&tokens[j]?.kind!=='literal')&&closing(j)===tokens.length-2)wrapperAt=k}}
  const classNames=new Set(),classes=Object.create(null),reservedNames=reservedClassNames();
  tokens.forEach((t,k)=>{if(t.value==='class'&&k!==wrapperAt&&tokens[k+1]?.kind==='id'){const n=tokens[k+1];if(reservedNames.has(n.value))throw failure(n,'Nom de classe réservé : '+n.value);if(classNames.has(n.value))throw failure(n,'Classe déjà définie : '+n.value);classNames.add(n.value)}});
  if(classNames.size>MAX_CLASSES)throw failure(tokens[0],MAX_CLASSES+' classes maximum par script.');
  // Generics written in the script: class Pool<T>, T Max<T>(T a, T b). Type parameters are erased (like Java):
  // inside the generic code a T value is checked when it runs; Pool<Enemy> is the class Pool.
  const genericParams=new Set(),genericClasses=new Set();
  const notParamBefore=new Set(['return','new','yield','else','case','throw','in','is','as','out','ref','await','typeof','sizeof']);
  const typeParamList=k=>{if(tokens[k]?.value!=='<')return null;const names=[];let j=k+1;for(;;){const t=tokens[j];if(t?.kind!=='id')return null;names.push(t);j++;if((tokens[j]?.value===','&&tokens[j]?.kind!=='literal')){j++;continue}if((tokens[j]?.value==='>'&&tokens[j]?.kind!=='literal'))return {names,end:j+1};return null}};
  tokens.forEach((t,k)=>{
   if(t.kind!=='id'||tokens[k+1]?.value!=='<')return;
   const list=typeParamList(k+1);if(!list)return;
   const isClassHeader=tokens[k-1]?.value==='class';
   const before=tokens[k-1],declares=isClassHeader||(tokens[list.end]?.value==='('&&tokens[list.end]?.kind!=='literal')&&before&&(before.kind==='id'&&!notParamBefore.has(before.value)||(before.value==='>'&&before.kind!=='literal')||(before.value===']'&&before.kind!=='literal'));
   if(!declares)return;
   const fresh=list.names.filter(n=>!types.has(n.value)&&!classNames.has(n.value)&&!Object.hasOwn(typeAliases,n.value)&&!unityNamespaces.has(n.value));
   if(fresh.length!==list.names.length)return;
   for(const n of list.names)genericParams.add(n.value);
   if(isClassHeader)genericClasses.add(t.value);
  });
  const mentionsGeneric=t=>typeof t==='string'&&genericParams.size>0&&t.split(/[^A-Za-z0-9_]+/).some(w=>genericParams.has(w));
  const skipAngles=()=>{if(!at('<'))return '';let level=0,text='';do{const t=take();if(t.kind==='eof')throw failure(t,'> manquant.');if((t.value==='<'&&t.kind!=='literal'))level++;else if((t.value==='>'&&t.kind!=='literal'))level--;text+=t.value+((t.value===','&&t.kind!=='literal')?' ':'')}while(level>0);return text};
  const skipWhere=()=>{let text='';while(at('where')){text+=(text?' ':'')+take().value;while(!at('{')&&!at('=>')&&!at('where')&&!at(';')&&peek().kind!=='eof'){const t=take();text+=((t.value===','&&t.kind!=='literal')||(t.value===':'&&t.kind!=='literal')?'':' ')+t.value+((t.value===','&&t.kind!=='literal')||(t.value===':'&&t.kind!=='literal')?' ':'')}}return text.replace(/ +/g,' ').trim()};
  const methodTypeParams=()=>{if(!at('<'))return [];const list=typeParamList(cursor);if(!list)throw failure(peek(),'Paramètres de type attendus : <T> ou <T, U>.');cursor=list.end;return list.names.map(n=>n.value)};
  const eraseGenerics=text=>{for(const name of genericClasses){let i=0;for(;;){i=text.indexOf(name+'<',i);if(i<0)break;if(i>0&&/[A-Za-z0-9_]/.test(text[i-1])){i++;continue}let j=i+name.length,level=0;do{if(text[j]==='<')level++;else if(text[j]==='>')level--;j++}while(level>0&&j<text.length);text=text.slice(0,i+name.length)+text.slice(j)}}return text};
  // Another script's class (GetComponent<PlayerHealth>(), public PlayerHealth target;): any capitalised name
  // that is not a WarScript type, a class of this script, a Unity static class or an API namespace.
  const legacyNamespaces=new Set([...warScriptCalls.map(n=>n.split('.')[0]),...[...readable].map(n=>n.split('.')[0])]);
  const externalTypes=new Set();
  // First place each name of another script (or unknown type) appears, for project diagnostics.
  /** @type {Map<string,{line:number,column:number}>} */
  const externalRefs=new Map();const noteExternal=(name,token)=>{externalTypes.add(name);if(!externalRefs.has(name)&&!/^(List|Dictionary|HashSet|Queue|Stack|KeyValuePair|IEnumerable|IEnumerator|IList|IDictionary|Action|Func|UnityAction)$/.test(name))externalRefs.set(name,{line:token?.line||1,column:token?.column||1})};
  const isExternal=v=>typeof v==='string'&&/^[A-Z][A-Za-z0-9_]*$/.test(v)&&!genericParams.has(v)&&!types.has(v)&&!classNames.has(v)&&!unityNamespaces.has(v)&&!legacyNamespaces.has(v)&&!Object.hasOwn(typeAliases,v)&&!Object.hasOwn(enums,v)&&v!=='MonoBehaviour'&&v!==className;
  const isType=v=>types.has(v)||Object.hasOwn(enums,v)||classNames.has(v)||genericParams.has(v)||Object.hasOwn(typeAliases,v)||isExternal(v);
  // WS.26: int[], List<T>, Dictionary<K,V> (types are kept as text, e.g. "List<Arme>").
  const typeAt=k=>{const t=tokens[k];if(!t||t.kind!=='id')return -1;let j=k+1;
   // Delegates: Action, Action<int>, Func<int,bool>, UnityAction (one WarScript type: Delegate).
   if(['Action','Func','UnityAction'].includes(t.value)){if(tokens[j]?.value==='<'&&tokens[j]?.kind!=='literal'){let level=0;do{const x=tokens[j];if(!x)return -1;if(x.value==='<')level++;else if(x.value==='>')level--;else if(x.kind!=='id'&&x.value!==','&&x.value!=='['&&x.value!==']')return -1;j++}while(level>0)}else if(t.value==='Func')return -1;return j}
   if(t.value==='List'||t.value==='Dictionary'){if(tokens[j]?.value!=='<')return -1;j++;for(let a=0;a<(t.value==='List'?1:2);a++){if(a){if(tokens[j]?.value!==',')return -1;j++}const e=typeAt(j);if(e<0)return -1;j=e}if(tokens[j]?.value!=='>')return -1;j++}
   else if(genericClasses.has(t.value)&&(tokens[j]?.value==='<'&&tokens[j]?.kind!=='literal')){j++;for(;;){const e=typeAt(j);if(e<0)return -1;j=e;if((tokens[j]?.value===','&&tokens[j]?.kind!=='literal')){j++;continue}if(tokens[j]?.value!=='>')return -1;j++;break}}
   else if(!isType(t.value))return -1;
   if((tokens[j]?.value==='?'&&tokens[j]?.kind!=='literal')&&tokens[j+1]?.kind==='id'&&['=',';',',',')'].includes(tokens[j+2]?.value))j++;
   if((tokens[j]?.value==='['&&tokens[j]?.kind!=='literal')&&(tokens[j+1]?.value===']'&&tokens[j+1]?.kind!=='literal'))j+=2;return j};
  const parseType=()=>{const end=typeAt(cursor);if(end<0)throw failure(peek(),'Type attendu : int, float, bool, string, Vector3, un type Unity (GameObject, Rigidbody…), une classe, un tableau, List<…> ou Dictionary<…>.');let text='';while(cursor<end){const t=take();if(t.kind==='id'&&isExternal(t.value))noteExternal(t.value,t);text+=t.kind==='id'&&Object.hasOwn(typeAliases,t.value)?typeAliases[t.value]:t.value}lastRawType=text;if(/^(Action|Func|UnityAction)\b/.test(text))return 'Delegate';if(text.endsWith('?')){const base=text.slice(0,-1);return ['int','float','bool','Vector2','Vector3','Quaternion','Color'].includes(base)||Object.hasOwn(enums,base)||Object.hasOwn(UNITY_ENUMS,base)?'var':eraseGenerics(base)}return eraseGenerics(text)};
  let lastRawType='';const raw=type=>lastRawType!==type?{rawType:lastRawType}:{};
  // The default value of a declaration without = (an enum starts at its 0 value, or its first one).
  const implicitValue=(type,token)=>{if(Object.hasOwn(enums,type)){const d=enums[type],i=d.values.includes(0)?d.values.indexOf(0):0;return {kind:'enumValue',type,value:{$enum:type,value:d.members[i],index:d.values[i]},token,implicit:true}}return {kind:'literal',value:defaultValue(type),token,implicit:true}};
  const declarationAhead=()=>{const e=typeAt(cursor);return e>0&&tokens[e]?.kind==='id'&&!['is','as','in'].includes(tokens[e].value)};
  const expect=v=>{const token=take();if(token.value!==v)throw failure(token,'« '+v+' » attendu.');return token};
  const id=()=>{const token=take();if(token.kind!=='id'||blocked.has(token.value))throw failure(token,'Identifiant attendu.');return token};
  const path=()=>{const first=id();let name=first.value;while(at('.')){take();name+='.'+id().value}return {...first,name}};
  const argument=()=>{
   // out RaycastHit hit · out var hit · out hit (C# out parameters of Unity methods).
   if(at('out')||at('ref')){const t=take();
    // ref (Unity: Mathf.SmoothDamp(…, ref velocity, …)): an existing variable, read before the call and written after.
    if(t.value==='ref'){const target=path();return {kind:'out',ref:true,declare:false,name:target.name,token:target}}
    if(at('var')){take();const n=id();return {kind:'out',declare:true,type:'var',name:n.value,token:n}}
    if(declarationAhead()){const type=parseType(),r=raw(type),n=id();return {kind:'out',declare:true,type,name:n.value,token:n,...r}}
    const target=path();return {kind:'out',declare:false,name:target.name,token:target}}
   return expression()};
  const argList=()=>{expect('(');const args=[];if(!at(')'))do{if(args.length>=8)throw failure(peek(),'8 arguments maximum.');if(peek().kind==='id'&&(tokens[cursor+1]?.value===':'&&tokens[cursor+1]?.kind!=='literal')){const n=take();take();args.push({kind:'named',name:n.value,value:argument(),token:n});if(!at(','))break;take();continue}args.push(argument());if(!at(','))break;take()}while(true);expect(')');return args};
  // GetComponent<Rigidbody>(): a generic argument right before the parentheses.
  const genericAhead=()=>{if(!at('<'))return false;let j=cursor+1;for(;;){const end=typeAt(j);if(end<0)return false;j=end;if((tokens[j]?.value===','&&tokens[j]?.kind!=='literal')){j++;continue}return (tokens[j]?.value==='>'&&tokens[j]?.kind!=='literal')&&(tokens[j+1]?.value==='('&&tokens[j+1]?.kind!=='literal')}};
  const parseGeneric=()=>{expect('<');const type=parseType();while(at(',')){take();parseType()}expect('>');return type};
  const paramList=()=>{const parameters=[];expect('(');if(!at(')'))do{const isParams=at('params')&&!!take();const typeToken=peek();if(typeAt(cursor)<0||at('var'))throw failure(typeToken,'Type de paramètre explicite attendu.');const type=parseType(),r=raw(type),param=id();if(parameters.some(p=>p.name===param.value)||parameters.length>=8)throw failure(param,'Paramètre dupliqué ou limite de 8 paramètres.');
   if(parameters.at(-1)?.params)throw failure(param,'params est le dernier paramètre.');if(isParams&&arrayElement(type)===undefined)throw failure(param,'params attend un tableau : params int[] valeurs.');
   const def=at('=')?(take(),expression()):null;if(!def&&!isParams&&parameters.some(p=>p.default))throw failure(param,'Après un paramètre optionnel, les suivants ont aussi une valeur par défaut.');
   parameters.push({name:param.value,type,token:param,...r,...(def?{default:def}:{}),...(isParams?{params:true}:{})});if(!at(','))break;take()}while(true);expect(')');return parameters};
  const end=()=>{if(at(';'))take();else if(!at('}')&&peek().kind!=='eof'&&peek().line===tokens[cursor-1]?.line)throw failure(peek(),'Point-virgule ou nouvelle ligne attendu.');};
  // C# precedence: ?? < || < && < | < ^ < & < == != < relational < << >> < + - < * / %.
  const precedence={'??':1,'||':2,'&&':3,'|':4,'^':5,'&':6,'==':7,'!=':7,'<':8,'>':8,'<=':8,'>=':8,'is':8,'as':8,'<<':9,'>>':9,'+':10,'-':10,'*':11,'/':11,'%':11};
  // x >> 2 : two '>' tokens side by side (kept apart in the tokenizer for List<List<int>>).
  const shiftAhead=()=>at('>')&&(tokens[cursor+1]?.value==='>'&&tokens[cursor+1]?.kind!=='literal')&&tokens[cursor+1].line===peek().line&&tokens[cursor+1].column===peek().column+1;
  function expression(min=0){
   if(++depth>40)throw failure(peek(),'Expressions trop imbriquées.');let node,token=peek();
   if(token.kind!=='literal'&&['!','-','+','~'].includes(token.value)){take();node={kind:'unary',op:token.value,value:expression(12),token}}
   else if(lambdaAhead()){
    // Lambdas: () => condition (WaitUntil), v => Debug.Log(v), (float v) => { … } (AddListener).
    const params=[];
    if(at('(')){take();while(!at(')')){let type='var';if(declarationAhead())type=parseType();const n=id();if(params.some(p=>p.name===n.value)||params.length>=4)throw failure(n,'Paramètre de lambda dupliqué ou plus de 4 paramètres.');params.push({name:n.value,type,token:n});if(!at(','))break;take()}expect(')')}
    else {const n=id();params.push({name:n.value,type:'var',token:n})}
    expect('=>');if(at('{'))node={kind:'lambda',params,block:block(),token};
    else {const body=expression();
     // x => score += x : an assignment as the lambda's body.
     if(['=','+=','-=','*=','/=','%=','&=','|=','^=','<<=','++','--'].includes(peek().value)){if(!['read','member','index'].includes(body.kind))throw failure(token,'Une affectation attend une variable ou une propriété.');const op=take().value,value=['++','--'].includes(op)?{kind:'literal',value:1,token}:expression();node={kind:'lambda',params,block:[{kind:'assign',name:body.kind==='read'?body.name:null,target:body,op,value,token}],token}}
     else node={kind:'lambda',params,body,token}}}
   else if(at('(')&&castable(tokens[cursor+1])&&(tokens[cursor+2]?.value===')'&&tokens[cursor+2]?.kind!=='literal')&&operandStart(tokens[cursor+3])){
    // (int)x · (float)x · (GameObject)Instantiate(…)
    take();const t=take();take();node={kind:'cast',type:Object.hasOwn(typeAliases,t.value)?typeAliases[t.value]:t.value,...(t.value==='char'||t.value==='Char'?{char:true}:{}),value:expression(12),token:t}}
   else if(at('(')){take();node=expression();expect(')')}
   else if(token.kind==='interp'){take();node={kind:'interp',parts:token.parts.map(part=>typeof part==='string'?part:part.format?{kind:'formatted',value:subExpression(part.source,token),format:part.format,token}:subExpression(part.source,token)),token}}
   else if(token.kind==='literal'){take();node={kind:'literal',value:token.value,token}}
   else if(['true','false'].includes(token.value)){take();node={kind:'literal',value:token.value==='true',token}}
   else if(at('default')){take();let value=null,written=null;if(at('(')){take();const type=parseType();written=lastRawType;expect(')');value=mentionsGeneric(type)?null:defaultValue(type)}node={kind:'literal',value,token,isDefault:true,...(written?{defaultType:written}:{})}}
   else if(at('{'))node=collectionLiteral();
   else if(at('new')&&(['List','Dictionary'].includes(tokens[cursor+1]?.value)||(tokens[cursor+2]?.value==='['&&tokens[cursor+2]?.kind!=='literal')&&typeAt(cursor+1)>0)){
    // WS.26: new List<int>() { … }, new Dictionary<string,int>(), new int[5], new int[] { 1, 2 }
    const t=take();if(['List','Dictionary'].includes(peek().value)){const type=parseType(),r=raw(type);if(!at('{')||at('(')){expect('(');expect(')')}node={kind:'new',...r,collection:type,items:at('{')?collectionLiteral().items:[],token:t}}
    else {const element=tokens[cursor].value;take();if(at('[')&&(tokens[cursor+1]?.value===']'&&tokens[cursor+1]?.kind!=='literal')){take();take();if(!at('{'))throw failure(peek(),'{ … } attendu après new '+element+'[].');node={kind:'new',collection:element+'[]',items:collectionLiteral().items,token:t}}else{expect('[');const size=expression();expect(']');node={kind:'new',collection:element+'[]',size,token:t}}}
   }
   else {const created=at('new')&&!!take();const p=path();
    if(created&&classNames.has(p.name)){const typeArgs=genericClasses.has(p.name)?skipAngles():'';if(!at('('))throw failure(peek(),'« ( » attendu après new '+p.name+'.');node={kind:'new',className:p.name,args:argList(),token:p,...(typeArgs?{typeArgs}:{})}}
    else if(created&&unityConstructible.has(p.name)){if(!at('('))throw failure(peek(),'« ( » attendu après new '+p.name+'.');node={kind:'newNative',type:p.name,args:argList(),token:p}}
    else if(created)throw failure(p,'new '+p.name+' : type inconnu (classe du script, collection, Vector2/3, Quaternion, Color, WaitForSeconds…).');
    else if(p.name==='null')node={kind:'literal',value:null,token:p};
    else if(genericAhead()){const generic=parseGeneric();node={kind:'call',name:p.name,generic,args:argList(),token:p}}
    else {node={kind:'read',name:p.name,token:p};if(at('('))node={kind:'call',name:p.name,args:argList(),token:p}}}
   // WS.25: members of a call result, of new or of parentheses: Trouver().nom, (a as Epee).Taille()
   let safe=false;
   while(at('.')||at('[')||at('?')&&(tokens[cursor+1]?.value==='.'&&tokens[cursor+1]?.kind!=='literal')||at('switch')&&(tokens[cursor+1]?.value==='{'&&tokens[cursor+1]?.kind!=='literal')){
    if(at('switch')){const t=take();take();const arms=[];
     while(!at('}')){if(arms.length>=64)throw failure(peek(),'64 branches maximum dans switch.');let pattern;if(at('_')){take();pattern=null}else if(['<','>','<=','>='].includes(peek().value)){const op=take().value;pattern={op,value:expression(10)}}else pattern={op:'==',value:expression(10)}
      let guard=null;if(at('when')){take();guard=expression()}expect('=>');arms.push({pattern,guard,result:expression(),token:t});if(!at(','))break;take()}
     expect('}');if(!arms.length)throw failure(t,'switch { … } sans branche.');node={kind:'switchExpr',value:node,arms,token:t};continue}
    if(at('?')){take();safe=true}
    if(at('[')){const t=take();node={kind:'index',object:node,index:expression(),token:t};expect(']');continue}take();const m=id();const generic=genericAhead()?parseGeneric():undefined;node=at('(')?{kind:'invoke',object:node,name:m.value,args:argList(),token:m,...(generic?{generic}:{}),...(safe?{nullSafe:true}:{})}:{kind:'member',object:node,name:m.value,token:m,...(safe?{nullSafe:true}:{})}}
   while(shiftAhead()&&9>=min||precedence[peek().value]!==undefined&&precedence[peek().value]>=min){if(shiftAhead()){const op=take();take();node={kind:'binary',op:'>>',left:node,right:expression(10),token:op};continue}const op=take();if(op.value==='is'||op.value==='as'){node={kind:'binary',op:op.value,left:node,type:id().value,token:op};if(op.value==='is'&&peek().kind==='id'&&!['and','or','when'].includes(peek().value)&&!precedence[peek().value])node.bind=id().value;continue}node={kind:'binary',op:op.value,left:node,right:expression(precedence[op.value]+1),token:op}}
   // condition ? a : b (lowest precedence, right-associative).
   if(min===0&&at('?')){const q=take(),yes=expression();expect(':');node={kind:'ternary',condition:node,yes,no:expression(),token:q}}
   depth--;return node;
  }
  // $"…{expression}…": each { } part is parsed as its own small expression.
  function subExpression(source,token){
   const saved=tokens,savedCursor=cursor;
   try{tokens=tokenizeWarScript(source).map(t=>({...t,line:token.line,column:token.column}));cursor=0;const node=expression();if(peek().kind!=='eof')throw failure(token,'Expression invalide dans $"…" : '+source);return node}
   finally{tokens=saved;cursor=savedCursor}
  }
  function lambdaAhead(){if(peek().kind==='id'&&tokens[cursor+1]?.value==='=>')return true;if(!at('('))return false;let j=cursor+1,level=1;while(tokens[j]&&level>0){if((tokens[j].value==='('&&tokens[j].kind!=='literal'))level++;else if((tokens[j].value===')'&&tokens[j].kind!=='literal'))level--;j++}return tokens[j]?.value==='=>'}
  function castable(t){return !!t&&t.kind==='id'&&(['int','float','bool','string'].includes(t.value)||Object.hasOwn(typeAliases,t.value)||Object.hasOwn(UNITY_ENUMS,t.value)||Object.hasOwn(enums,t.value)||classNames.has(t.value)||UNITY_OBJECT_TYPES.includes(t.value)||UNITY_VALUE_TYPES.includes(t.value))}
  function operandStart(t){return !!t&&(t.kind==='id'||t.kind==='literal'||t.kind==='interp'||['(','-','!','~'].includes(t.value))}
  function collectionLiteral(){const token=expect('{'),items=[];while(!at('}')){if(items.length>=256)throw failure(peek(),'256 éléments maximum dans { … } : utilise Add.');items.push(at('{')?collectionLiteral():expression());if(!at(','))break;take()}expect('}');return {kind:'collection',items,token}}
  function declaration(){const token=peek(),type=parseType(),r=raw(type),name=id().value;return {kind:'declare',...r,type,name,value:at('=')?(take(),expression()):implicitValue(type,token),token}}
  function block(){if(++depth>40)throw failure(peek(),'Blocs trop imbriqués.');expect('{');const body=[];while(!at('}')){if(peek().kind==='eof')throw failure(peek(),'Bloc non terminé.');body.push(statement())}expect('}');depth--;return body}
  function statement(){
   const token=peek();
   if(at('for')){take();expect('(');let init=null,condition=null,update=null;
    if(!at(';'))init=statement();else take();
    if(!at(';'))condition=expression();expect(';');
    if(!at(')')){const left=path(),op=take();if(!['=','+=','-=','*=','/=','%=','&=','|=','^=','<<=','++','--'].includes(op.value))throw failure(op,'Affectation attendue dans for.');update={kind:'assign',name:left.name,op:op.value,value:['++','--'].includes(op.value)?{kind:'literal',value:1,token:op}:expression(),token:left}}expect(')');
    if(init&&!['declare','assign','expression','multi'].includes(init.kind))throw failure(token,'Initialisation for invalide.');
    return {kind:'for',init,condition,update,body:at('{')?block():[statement()],token};
   }
   if(at('break')||at('continue')){take();end();return {kind:token.value,token}}
   // throw new Exception("…"); · throw; (in a catch) · try { } catch (Exception e) { } finally { }
   if(at('throw')){take();if(at(';')||at('}')){end();return {kind:'rethrow',token}}let value;
    if(at('new')&&tokens[cursor+1]?.kind==='id'){const save=cursor;take();const n=path().name;if(/(^|\.)[A-Za-z]*Exception$/.test(n)&&at('(')){value={kind:'newException',type:n.split('.').at(-1),args:argList(),token}}else cursor=save}
    if(!value)value=expression();end();return {kind:'throw',value,token}}
   if(at('try')){take();const body=block(),catches=[];let fin=null;
    while(at('catch')){const c=take();let type='Exception',name=null,when=null;if(at('(')){take();type=path().name.split('.').at(-1);if(!/Exception$/.test(type))throw failure(c,'catch attend un type d’exception (Exception, NullReferenceException…).');if(peek().kind==='id')name=id().value;expect(')')}if(at('when')){take();expect('(');when=expression();expect(')')}catches.push({type,name,when,body:block(),token:c})}
    if(at('finally')){take();fin=block()}if(!catches.length&&!fin)throw failure(token,'try attend un catch ou un finally.');return {kind:'try',body,catches,fin,token}}
   // Local function: int Carre(int v) { return v * v; } inside a method.
   {const st=at('static')?1:0,e=tokens[cursor+st]?.value==='void'?cursor+st+1:typeAt(cursor+st);
    if(e>0&&tokens[e]?.kind==='id'&&(tokens[e+1]?.value==='('&&tokens[e+1]?.kind!=='literal')){let j=e+2,level=1;while(tokens[j]&&level>0){if((tokens[j].value==='('&&tokens[j].kind!=='literal'))level++;else if((tokens[j].value===')'&&tokens[j].kind!=='literal'))level--;j++}
     if((tokens[j]?.value==='{'&&tokens[j]?.kind!=='literal')||tokens[j]?.value==='=>'){if(st)take();const returnType=at('void')?take().value:parseType();const name=id();const parameters=paramList();let body;
      if(at('=>')){const arrow=take();if(returnType==='void')body=[statement()];else{const value=expression();end();body=[{kind:'return',value,token:arrow}]}}else body=block();
      return {kind:'localFn',name:name.value,returnType,parameters,body,token}}}}
   if(at('yield')){take();const w=take();if(w.value==='break'){end();return {kind:'yieldBreak',token}}if(w.value!=='return')throw failure(w,'yield return … ou yield break attendu.');const value=at(';')?{kind:'literal',value:null,token}:expression();end();return {kind:'yield',value,token}}
   if(at('const')){take();const decl=declaration();decl.constant=true;end();return decl}
   if(at('do')){take();const body=at('{')?block():[statement()];const w=take();if(w.value!=='while')throw failure(w,'while (…) attendu après do { … }.');expect('(');const condition=expression();expect(')');end();return {kind:'doWhile',condition,body,token}}
   if(at('switch')){take();expect('(');const value=expression();expect(')');expect('{');const sections=[];let fallback=null;
    while(!at('}')){if(peek().kind==='eof')throw failure(token,'switch non terminé.');const labels=[];let isDefault=false;
     while(at('case')||at('default')){const k=take();if(k.value==='default'){isDefault=true;expect(':')}else{labels.push(expression());expect(':')}}
     if(!labels.length&&!isDefault)throw failure(peek(),'case … : ou default : attendu.');
     const body=[];while(!at('case')&&!at('default')&&!at('}'))body.push(statement());
     const section={labels,body,token};sections.push(section);if(isDefault){if(fallback)throw failure(token,'Un seul default par switch.');fallback=section}}
    expect('}');return {kind:'switch',value,sections,fallback,token}}
   if(at('foreach')){take();expect('(');const type=at('var')?take().value:parseType(),r=type==='var'?{}:raw(type),name=id();const word=take();if(word.value!=='in')throw failure(word,'« in » attendu : foreach (int x in liste).');const source=expression();expect(')');return {kind:'foreach',...r,type,name:name.value,source,body:at('{')?block():[statement()],token}}
if(at('while')){take();expect('(');const condition=expression();expect(')');const body=at('{')?block():[statement()];return {kind:'while',condition,body,token}}
   if(at('if')){take();expect('(');const condition=expression();expect(')');const yes=at('{')?block():[statement()];let no=[];if(at('else')){take();no=at('{')?block():[statement()]}return {kind:'if',condition,yes,no,token}}
   if(at('return')){take();const value=at(';')||at('}')||peek().line>token.line?null:expression();end();return {kind:'return',value,token}}
   if(declarationAhead()||['int','float','bool','string','var','Vector3'].includes(peek().value)&&typeAt(cursor)===cursor+1&&tokens[cursor+1]?.value!=='['&&tokens[cursor+1]?.value!=='.'){const decl=declaration();
    // int a = 1, b = 2;
    if(at(',')){const list=[decl];while(at(',')){take();const n=id();list.push({kind:'declare',type:decl.type,...(decl.rawType?{rawType:decl.rawType}:{}),name:n.value,value:at('=')?(take(),expression()):implicitValue(decl.type,n),token:n})}end();return {kind:'multi',list,token}}
    end();return decl}
   const left=expression();if(['=','+=','-=','*=','/=','%=','&=','|=','^=','<<=','++','--'].includes(peek().value)){if(!['read','member','index'].includes(left.kind))throw failure(token,'Une affectation attend une variable ou une propriété.');const op=take().value,value=['++','--'].includes(op)?{kind:'literal',value:1,token}:expression();end();return {kind:'assign',name:left.kind==='read'?left.name:null,target:left,op,value,token}}
   if(!['call','invoke','new'].includes(left.kind))throw failure(token,'Appel de méthode ou affectation attendu.');end();return {kind:'expression',value:left,token};
  }
  // WS.25: class Nom [: Base] { champs, propriétés, constructeur, méthodes }
  function parseClass(){
   let isAbstract=false,isStaticClass=false;while(['public','private','internal','abstract','sealed','static'].includes(peek().value)){const m=take().value;if(m==='abstract')isAbstract=true;if(m==='static')isStaticClass=true}
   expect('class');const name=id();let base=null,baseArgs='';const typeParamsText=skipAngles();
   const implemented=[];
   if(at(':')&&structs.has(name.value)&&!interfaces.has(tokens[cursor+1]?.value))throw failure(peek(),'Une struct n’hérite pas d’une classe (seulement d’interfaces).');
   if(at(':')){take();for(;;){const b=id();const args=skipAngles();if(b.value==='MonoBehaviour')throw failure(b,'Seul le script lui-même hérite de MonoBehaviour : une classe de données hérite d’une autre classe du script.');if(!classNames.has(b.value))throw failure(b,'Classe de base ou interface inconnue : '+b.value);if(interfaces.has(b.value)&&!interfaces.has(name.value)){if(implemented.includes(b.value))throw failure(b,b.value+' est déjà listée.');implemented.push(b.value)}else{if(base||implemented.length)throw failure(b,'Une seule classe de base, placée en premier (class A : Base, IInterface).');base=b.value;baseArgs=args}if(!at(','))break;take()}}
   const where=skipWhere();const cls={...(typeParamsText?{typeParamsText}:{}),...(baseArgs?{baseArgs}:{}),...(where?{where}:{}),name:name.value,base,...(implemented.length?{interfaces:implemented}:{}),...(interfaces.has(name.value)?{isInterface:true}:{}),...(structs.has(name.value)?{struct:true}:{}),...(isStaticClass?{static:true}:{}),abstract:isAbstract,fields:[],methods:Object.create(null),ctor:null,token:name};classes[name.value]=cls;
   const taken=n=>cls.fields.some(f=>f.name===n)||Object.hasOwn(cls.methods,n);
   expect('{');
   while(!at('}')){
    if(peek().kind==='eof')throw failure(peek(),'Classe non terminée : '+name.value);
    if(cls.fields.length+Object.keys(cls.methods).length>=MAX_CLASS_MEMBERS)throw failure(peek(),MAX_CLASS_MEMBERS+' membres maximum par classe.');
    if(at('['))throw failure(peek(),'Les attributs [SerializeField] et [Persist] sont réservés aux champs du script.');
    let access=null,virtual=false,override=false,abstract=false,isStatic=isStaticClass?null:false,isConst=false;
    for(;;){const v=peek().value;
     if(accessWords.includes(v)){if(access)throw failure(peek(),'Un seul niveau d’accès par membre.');access=take().value}
     else if(v==='virtual'){take();virtual=true}else if(v==='override'){take();override=true}else if(v==='abstract'){take();abstract=true}else if(v==='event')take();
     else if(v==='static'){take();isStatic=true}else if(v==='const'||v==='readonly'){if(take().value==='const'){isConst=true;isStatic=true}}
     else if(v==='class')throw failure(peek(),'Déclare les classes au niveau du script, pas dans une autre classe.');
     else break}
    access??='private';
    if(isStaticClass&&!isStatic&&!at(name.value))throw failure(peek(),'Une classe static ne contient que des membres static.');
    if(at(name.value)&&(tokens[cursor+1]?.value==='('&&tokens[cursor+1]?.kind!=='literal')){
     const t=take();if(cls.ctor)throw failure(t,'Un seul constructeur par classe.');if(virtual||override||abstract)throw failure(t,'Un constructeur ne peut pas être virtual, override ou abstract.');
     const parameters=paramList();let baseArgs=null;
     if(at(':')){take();const b=take();if(b.value!=='base')throw failure(b,'« base » attendu après « : ».');if(!base)throw failure(b,name.value+' n’a pas de classe de base.');baseArgs=argList()}
     cls.ctor={parameters,access,baseArgs,body:block(),token:t};continue}
    const typeToken=peek();if(at('var')||!at('void')&&typeAt(cursor)<0)throw failure(typeToken,'Type attendu : int, float, bool, string, Vector3, void, une classe ou une collection.');
    const typeName=at('void')?take().value:parseType(),typeRaw=typeName==='void'?{}:raw(typeName);
    const member=id();if(member.value===name.value)throw failure(member,'Un membre ne peut pas porter le nom de sa classe.');if(taken(member.value))throw failure(member,'Membre déjà défini : '+member.value);
    const memberTypeParams=at('<')&&typeParamList(cursor)&&(tokens[typeParamList(cursor).end]?.value==='('&&tokens[typeParamList(cursor).end]?.kind!=='literal')?methodTypeParams():[];
    if(at('(')){
     const m={name:member.value,returnType:typeName,...(typeRaw.rawType?{rawReturn:typeRaw.rawType}:{}),parameters:paramList(),access,virtual,override,abstract,body:null,owner:name.value,token:member,...(memberTypeParams.length?{typeParams:memberTypeParams}:{})};const where=skipWhere();if(where)m.where=where;
     if(isStatic){if(virtual||override||abstract)throw failure(member,'Une méthode static n’est ni virtual, ni override, ni abstract.');m.static=true}
     if(abstract){if(!isAbstract)throw failure(member,'Une méthode abstract exige une classe abstract.');if(virtual)throw failure(member,'abstract est déjà virtual.');expect(';')}
     else if(at('=>')){const arrow=take();if(typeName==='void')m.body=[statement()];else{const value=expression();end();m.body=[{kind:'return',value,token:arrow}]}}else m.body=block();
     cls.methods[member.value]=m;continue}
    if(typeName==='void')throw failure(member,'Un champ ne peut pas être void.');
    if(virtual||override||abstract)throw failure(member,'virtual, override et abstract s’appliquent aux méthodes.');
    const field={name:member.value,type:typeName,...typeRaw,access,token:member,value:null,...(isStatic?{static:true}:{}),...(isConst?{constant:true}:{})};
    if(isConst&&!at('='))throw failure(member,'Une constante a une valeur : const int K = 3;');
    if(at('{')){
     take();const property={get:null,set:null};
     while(!at('}')){const accessorAccess=accessWords.includes(peek().value)?take().value:access,k=take();
      if(k.value!=='get'&&k.value!=='set')throw failure(k,'get ou set attendu.');if(property[k.value]!==null)throw failure(k,k.value+' déjà défini.');property[k.value]=accessorAccess;
      if(at(';')){take();continue}
      const accessor=k.value+'_'+member.value;cls.methods[accessor]={name:accessor,returnType:k.value==='get'?typeName:'void',parameters:k.value==='set'?[{name:'value',type:typeName,token:k}]:[],access:'public',body:block(),owner:name.value,accessor:true,token:k};property[k.value==='get'?'getter':'setter']=accessor}
     expect('}');
     if(!property.get)throw failure(member,'Une propriété doit avoir un get.');
     if(property.set&&!!property.getter!==!!property.setter)throw failure(member,'Propriété : get et set sont soit automatiques tous les deux, soit avec un corps tous les deux.');
     field.property=property;
     if(property.getter&&at('='))throw failure(peek(),'Une propriété calculée n’a pas de valeur initiale.');
    }
    if(!field.property&&at('=>')){const arrow=take(),value=expression(),accessor='get_'+member.value;cls.methods[accessor]={name:accessor,returnType:typeName,parameters:[],access:'public',body:[{kind:'return',value,token:arrow}],owner:name.value,accessor:true,token:arrow};field.property={get:access,set:null,getter:accessor};cls.fields.push(field);end();continue}
    field.value=at('=')?(take(),expression()):implicitValue(typeName,member);
    cls.fields.push(field);end();
   }
   expect('}');
  }
  let wrapped=false;if(wrapperAt>=0){if(at('public'))take();take();className=id().value;if(at(':')){take();const parent=path();if(parent.name!=='MonoBehaviour')throw failure(parent,'WarScript accepte uniquement l’héritage MonoBehaviour (API Unity simplifiée).');}expect('{');wrapped=true}else if(className)throw failure(peek(),'Déclaration de classe attendue.');
  while(peek().kind!=='eof'&&!(wrapped&&at('}'))){
   {let k=cursor;while(['public','private','internal','abstract','sealed','static'].includes(tokens[k]?.value))k++;if(tokens[k]?.value==='class'){parseClass();continue}}
   let exposed=true,serialized=false,persist=false,isStatic=false,isConst=false,readonly=false;const meta={};
   // Unity attributes: [SerializeField] [Header("…")] [Range(0,10)] [Tooltip("…")] [HideInInspector] [Space] [TextArea] [Min(0)]
   // [Persist] (WS.22) keeps a field between game sessions. Several attributes may share one pair of brackets.
   const literalArg=()=>{const neg=at('-')?(take(),-1):1;const t=take();if(t.kind!=='literal')throw failure(t,'Valeur littérale attendue dans l’attribut.');return typeof t.value==='number'?neg*t.value:t.value};
   while(at('[')){take();do{const annotation=id(),a=annotation.value;const args=[];
     if(at('(')){take();if(!at(')'))do{args.push(literalArg());if(!at(','))break;take()}while(true);expect(')')}
     if(a==='SerializeField')serialized=true;else if(a==='Persist')persist=true;
     else if(a==='Header')meta.header=String(args[0]??'');else if(a==='Tooltip')meta.tooltip=String(args[0]??'');
     else if(a==='Range'){if(args.length!==2||args.some(v=>typeof v!=='number'))throw failure(annotation,'[Range(min, max)] attend deux nombres.');meta.range=[args[0],args[1]]}
     else if(a==='Min'){if(typeof args[0]!=='number')throw failure(annotation,'[Min(valeur)] attend un nombre.');meta.min=args[0]}
     else if(a==='HideInInspector')meta.hidden=true;else if(a==='Space')meta.space=true;else if(a==='TextArea'||a==='Multiline')meta.textArea=true;
     else if(['NonSerialized','System.NonSerialized','ContextMenu','ExecuteAlways','DisallowMultipleComponent'].includes(a)){}
     else throw failure(annotation,'Attribut non pris en charge : ['+a+']. Attributs reconnus : SerializeField, Header, Range, Tooltip, HideInInspector, Space, TextArea, Min, Persist.');
     if(!at(','))break;take()}while(true);expect(']')}
   for(;;){const v=peek().value;
    if(v==='public'||v==='internal')take();else if(v==='private'||v==='protected'){take();exposed=false}
    else if(v==='event'){take();exposed=false}
    else if(v==='static'){take();isStatic=true}else if(v==='readonly'){take();readonly=true}else if(v==='const'){take();isConst=true;exposed=false}
    else if(v==='virtual'||v==='override'||v==='sealed'||v==='new'&&tokens[cursor+1]?.kind==='id'&&tokens[cursor+2]?.value!=='(')take();
    else if(v==='async')throw failure(peek(),'async n’existe pas en WarScript : utilise une coroutine (IEnumerator + yield return).');
    else break}
   const typeEnd=typeAt(cursor);
   const callAt=k=>(tokens[k]?.value==='('&&tokens[k]?.kind!=='literal')||!!typeParamList(k)&&(tokens[typeParamList(k).end]?.value==='('&&tokens[typeParamList(k).end]?.kind!=='literal');
   const fieldAhead=typeEnd>0&&tokens[typeEnd]?.kind==='id'&&!callAt(typeEnd+1);
   const typed=at('void')&&callAt(cursor+2)||typeEnd>0&&tokens[typeEnd]?.kind==='id'&&callAt(typeEnd+1);
   if(fieldAhead){
    const field=declaration();field.public=exposed&&!meta.hidden&&field.type!=='Delegate';field.serialized=serialized;if(persist)field.persist=true;
    Object.assign(field,meta);if(isStatic)field.static=true;if(isConst){field.constant=true;field.static=true}if(readonly)field.readonly=true;
    // Auto-property: public int Health { get; private set; } = 3;  (a plain field for the script).
    // Computed property: int Hp { get { return _hp; } set { _hp = value; } } or bool IsDead => hp <= 0;
    // becomes the methods get_Hp() / set_Hp(value), called wherever the script reads or writes Hp.
    const bodied=()=>{let k=cursor+1;while(tokens[k]&&tokens[k].value!=='}'){if(['public','private','protected','internal'].includes(tokens[k].value)){k++;continue}if(['get','set','init'].includes(tokens[k].value)&&tokens[k+1]?.value!==';')return true;if((tokens[k+1]?.value===';'&&tokens[k+1]?.kind!=='literal')){k+=2;continue}return false}return false};
    if(field.value.implicit&&(at('=>')||at('{')&&bodied())){
     if(isConst||readonly||persist||serialized)throw failure(field.token,'Une propriété calculée n’est ni const, ni readonly, ni sérialisée.');
     const prop={type:field.type,get:null,set:null,token:field.token,...(isStatic?{static:true}:{})};
     const accessor=(kind,token,body)=>{const n=kind+'_'+field.name;if(Object.hasOwn(methods,n))throw failure(token,'Méthode déjà définie : '+n);methods[n]=body;methodSignatures[n]={returnType:kind==='get'?field.type:'void',parameters:kind==='set'?[{name:'value',type:field.type,token}]:[],explicit:true,accessor:field.name};prop[kind]=n};
     if(at('=>')){const arrow=take();const value=expression();end();accessor('get',arrow,[{kind:'return',value,token:arrow}])}
     else{take();while(!at('}')){if(['public','private','protected','internal'].includes(peek().value))take();const k=take();if(!['get','set','init'].includes(k.value))throw failure(k,'get ou set attendu.');const kind=k.value==='init'?'set':k.value;if(prop[kind])throw failure(k,kind+' déjà défini.');
       if(at(';'))throw failure(k,'Propriété : get et set ont tous les deux un corps (ou aucun des deux pour une auto-propriété).');
       if(at('=>')){const arrow=take();if(kind==='get'){const value=expression();end();accessor('get',arrow,[{kind:'return',value,token:arrow}])}else{const st=statement();accessor('set',arrow,[st])}}
       else accessor(kind,k,block())}
      expect('}');if(!prop.get)throw failure(field.token,'Une propriété doit avoir un get.')}
     if(Object.hasOwn(computed,field.name))throw failure(field.token,'Propriété déjà définie : '+field.name);computed[field.name]=prop}
    else if(at('{')&&field.value.kind==='literal'&&!tokens.slice(cursor-1,cursor).some(t=>(t.value==='='&&t.kind!=='literal'))){take();let setAccess='public';
     while(!at('}')){const acc=['public','private','protected','internal'].includes(peek().value)?take().value:null;const k=take();
      if(k.value!=='get'&&k.value!=='set'&&k.value!=='init')throw failure(k,'get ou set attendu.');if(!at(';'))throw failure(peek(),'Propriété : get et set ont tous les deux un corps (ou aucun des deux pour une auto-propriété).');take();if(k.value!=='get'&&acc&&acc!=='public')setAccess=acc}
     expect('}');field.property=true;if(setAccess!=='public')field.readonlyOutside=true;
     if(at('=')){take();field.value=expression()}
     if(at(';'))take();fields.push(field)}
    else {fields.push(field);end()}}
   else if(serialized||persist||Object.keys(meta).length)throw failure(peek(),'Ces attributs s’appliquent aux champs.');
   else if(isConst||readonly)throw failure(peek(),'const et readonly s’appliquent aux champs.');
   else {const returnType=typed?(at('void')?take().value:parseType()):'void',returnRaw=typed&&returnType!=='void'?raw(returnType):{},name=id(),parameters=[],typeParams=methodTypeParams();
    if(returnType==='var')throw failure(name,'Le retour de méthode doit avoir un type explicite.');
    parameters.push(...paramList());const where=skipWhere();
    if(Object.hasOwn(methods,name.value))throw failure(name,'Méthode déjà définie.');
    const collisionMessage=/^On(Collision|Trigger)(Enter|Stay|Exit)(2D)?$/.test(name.value);
    if(collisionMessage){const want=name.value.startsWith('OnCollision')?(name.value.endsWith('2D')?'Collision2D':'Collision'):(name.value.endsWith('2D')?'Collider2D':'Collider');
     if(returnType!=='void')throw failure(name,name.value+' doit être void.');
     if(parameters.length>1||parameters.length===1&&parameters[0].type!==want)throw failure(name,name.value+' prend au plus un paramètre de type '+want+'.')}
    else if(['Awake','Update','FixedUpdate','LateUpdate','OnEnable','OnDisable','OnDestroy'].includes(name.value)&&(parameters.length||returnType!=='void'))throw failure(name,'Une méthode de cycle de vie doit être void et sans paramètres.');
    else if(name.value==='Start'&&(parameters.length||!['void','IEnumerator'].includes(returnType)))throw failure(name,'Start doit être void ou IEnumerator, sans paramètres.');
    methodSignatures[name.value]={returnType,parameters,explicit:typed,...(isStatic?{static:true}:{}),...(typeParams.length?{typeParams}:{}),...(returnRaw.rawType?{rawReturn:returnRaw.rawType}:{}),...(where?{where}:{})};
    if(at('=>')){const arrow=take();if(returnType==='void')methods[name.value]=[statement()];else{const value=expression();end();methods[name.value]=[{kind:'return',value,token:arrow}]}}
    else methods[name.value]=block();
   }
  }
  if(wrapped)expect('}');if(peek().kind!=='eof')throw failure(peek(),'Fin du script attendue.');
  // Source/token and execution budgets bound complexity; declarations have no separate count cap.
  function checkEventHandler(node){const named=node.name==='Events.Emit'?node.args[0]:node.name==='Events.SendTo'?node.args[1]:null;if(named?.kind==='literal'&&(typeof named.value!=='string'||!/^[A-Za-z0-9_.:-]{1,60}$/.test(named.value)))throw failure(named.token,'Nom d’événement invalide (lettres, chiffres, _ . : -, 60 caractères).');if(!eventSubscribeCalls.has(node.name))return;const [event,method]=node.args;if(event?.kind==='literal'&&(typeof event.value!=='string'||!/^[A-Za-z0-9_.:-]{1,60}$/.test(event.value)))throw failure(event.token,'Nom d’événement invalide (lettres, chiffres, _ . : -, 60 caractères).');if(method?.kind!=='literal'||typeof method.value!=='string')return;if(!Object.hasOwn(methods,method.value))throw failure(method.token,'Méthode d’événement introuvable : '+method.value);if(methodSignatures[method.value].parameters.length>1)throw failure(method.token,'Un gestionnaire d’événement prend 0 ou 1 paramètre : '+method.value)}
  for(const [n,p] of Object.entries(computed))if(fields.some(f=>f.name===n)||Object.hasOwn(methods,n)||readable.has(n))throw failure(p.token,'Nom déjà utilisé : '+n);
  const names=new Map();for(const field of fields){if(names.has(field.name)||readable.has(field.name)||Object.hasOwn(methods,field.name)||classNames.has(field.name))throw failure(field.token,'Variable déjà définie ou réservée : '+field.name);names.set(field.name,field.type)}
  // ---- WS.25: classes are checked once (inheritance, overrides, constructors), then every body with static types.
  const isClass=t=>typeof t==='string'&&Object.hasOwn(classes,t);
  // WS.26: a declared type must exist; collections nest (List<int[]>), dictionary keys are int or string.
  const checkType=(t,token,top=true)=>{if(t==='void')return;if(t==='var'){if(!top)throw failure(token,'var ne s’utilise pas dans un type de collection.');return}
   const a=arrayElement(t);if(a!==undefined)return checkType(a,token,false);const l=listElement(t);if(l!==undefined)return checkType(l,token,false);
   const d=dictionaryTypes(t);if(d){if(!['int','string'].includes(d[0]))throw failure(token,'Une clé de dictionnaire est int ou string.');return checkType(d[1],token,false)}
   if(!types.has(t)&&t!=='Delegate'&&!classNames.has(t)&&!externalTypes.has(t)&&!genericParams.has(t)&&!Object.hasOwn(enums,t))throw failure(token,'Type inconnu : '+t)};
  for(const f of fields)checkType(f.type,f.token);
  for(const sig of Object.values(methodSignatures)){checkType(sig.returnType,null);for(const p of sig.parameters)checkType(p.type,p.token)}
  for(const cls of Object.values(classes)){for(const f of cls.fields)checkType(f.type,f.token);for(const m of Object.values(cls.methods)){checkType(m.returnType,m.token);for(const p of m.parameters)checkType(p.type,p.token)}for(const p of cls.ctor?.parameters||[])checkType(p.type,p.token)}
  for(const cls of Object.values(classes)){
   const seen=new Set();for(let c=cls;c;c=c.base?classes[c.base]:null){if(seen.has(c.name))throw failure(cls.token,'Héritage circulaire : '+cls.name);seen.add(c.name)}
   classChain(classes,cls.name);
   const parent=cls.base;
   for(const field of cls.fields)if(parent&&findMember(classes,parent,field.name))throw failure(field.token,field.name+' existe déjà dans '+parent+'.');
   for(const m of Object.values(cls.methods)){if(m.accessor)continue;
    const inherited=parent?findMember(classes,parent,m.name):null;
    if(inherited?.field)throw failure(m.token,m.name+' existe déjà dans '+inherited.owner+'.');
    if(inherited?.method){const b=inherited.method;
     if(!(b.virtual||b.abstract||b.override))throw failure(m.token,m.name+' n’est pas virtual dans '+inherited.owner+' : ajoute virtual là-bas.');
     if(!m.override)throw failure(m.token,'Ajoute override pour redéfinir '+m.name+'.');
     if(b.returnType!==m.returnType||b.parameters.length!==m.parameters.length||b.parameters.some((p,i)=>p.type!==m.parameters[i].type))throw failure(m.token,'override '+m.name+' doit garder la signature de '+inherited.owner+'.');
     if(b.access!==m.access)throw failure(m.token,'override '+m.name+' doit garder l’accès '+b.access+'.');
    }else if(m.override)throw failure(m.token,'Aucune méthode virtual '+m.name+' à redéfinir.');
   }
   if(cls.struct){if(cls.abstract)throw failure(cls.token,'Une struct ne peut pas être abstract.');const holds=(t,seen)=>Object.hasOwn(classes,t)&&classes[t].struct&&(t===cls.name&&seen.size>0||!seen.has(t)&&classes[t].fields.some(f=>holds(f.type,new Set([...seen,t]))));if(cls.fields.some(f=>holds(f.type,new Set([cls.name]))))throw failure(cls.token,'La struct '+cls.name+' se contient elle-même (utilise une class).');for(const other of Object.values(classes))if(other.base===cls.name)throw failure(other.token,'On n’hérite pas d’une struct : '+cls.name+'.')}
   if(!cls.abstract)for(const c of classChain(classes,cls.name))for(const iface of c.interfaces||[])for(const ic of classChain(classes,iface))for(const m of Object.values(ic.methods)){const impl=dispatchMethod(classes,cls.name,m.name);if(!impl?.body)throw failure(cls.token,cls.name+' doit implémenter '+ic.name+'.'+m.name+'.');if(impl.access!=='public')throw failure(impl.token,cls.name+'.'+m.name+' implémente '+ic.name+' : elle doit être public.')}
   if(!cls.abstract)for(const c of classChain(classes,cls.name))for(const m of Object.values(c.methods))if(m.abstract&&!dispatchMethod(classes,cls.name,m.name)?.body)throw failure(cls.token,cls.name+' doit redéfinir la méthode abstract '+m.name+' (ou être abstract).');
   if(parent){const baseCtor=classes[parent].ctor,need=baseCtor?baseCtor.parameters.length:0,given=cls.ctor?.baseArgs?.length??0;
    if(need!==given)throw failure(cls.ctor?.token||cls.token,cls.name+' doit appeler base('+(baseCtor?baseCtor.parameters.map(p=>p.type+' '+p.name).join(', '):'')+') dans son constructeur.');
    if(baseCtor&&baseCtor.access==='private')throw failure(cls.token,'Le constructeur de '+parent+' est privé.')}
  }
  // Static types: a type name, 'number', 'null', or undefined when unknown (API results, var).
  const assignable=(target,source,token)=>{
   if(source===undefined||target==='var'||mentionsGeneric(target)||mentionsGeneric(source))return;
   if(target==='Delegate'){if(['lambda','null','Delegate'].includes(source))return;throw failure(token,'Un délégué (Action, Func) reçoit une lambda ou une méthode : x => …');}
   if(source==='Delegate')throw failure(token,'Un délégué ne va pas dans une variable '+target+'.');
   if(isCollectionType(target)){if(source==='null'||source===target)return;throw failure(token,'Valeur incompatible avec '+target+(isCollectionType(source)?' (c’est un '+source+')':'')+'.')}
   if(isCollectionType(source))throw failure(token,'Une collection '+source+' ne va pas dans une variable '+target+'.');
   if(pairTypes(source)&&!pairTypes(target))throw failure(token,'Une paire clé/valeur ne va pas dans '+target+' : utilise .Key ou .Value.');
   if(isClass(target)){if(source==='null')return;if(!isClass(source))throw failure(token,'Valeur incompatible avec '+target+'.');if(!isSubclassOf(classes,source,target))throw failure(token,source+' n’est pas un '+target+(isSubclassOf(classes,target,source)?' : utilise « as '+target+' ».':'.'));return}
   if(isClass(source))throw failure(token,'Un objet '+source+' ne va pas dans une variable '+target+'.');
   if(objectType(target)){if(source==='null'||source==='lambda')return;if(plain(source)||valueType(source))throw failure(token,'Valeur '+source+' incompatible avec '+target+'.');return}
   if(source==='null')throw failure(token,'null est réservé aux objets (classes, GameObject, composants).');
   if(valueType(target)&&target!==source&&!((target==='Vector2'||target==='Vector3')&&(source==='Vector2'||source==='Vector3'))&&(plain(source)||unityish(source)))throw failure(token,'Valeur '+source+' incompatible avec '+target+'.');
   if(Object.hasOwn(enums,target)&&source!==undefined&&source!==target&&source!=='var')throw failure(token,target+' attendu (par exemple '+target+'.'+enums[target].members[0]+').');
   if(Object.hasOwn(enums,source)&&source!==target&&target!=='var'&&target!==undefined)throw failure(token,'Un '+source+' ne va pas dans une variable '+target+' : convertis avec ('+target+').');
   if(Object.hasOwn(UNITY_ENUMS,target)&&source!==target&&(plain(source)||unityish(source)))throw failure(token,target+' attendu (par exemple '+target+'.'+UNITY_ENUMS[target][1]+').');
   if(plain(target)&&(objectType(source)||valueType(source)))throw failure(token,'Un '+source+' ne va pas dans une variable '+target+'.');
  };
  const rewrite=(node,next)=>{for(const k of Object.keys(node))delete node[k];Object.assign(node,next)};
  const memberOf=(type,name,token,ctx,{write=false,call=false}={})=>{
   const found=findMember(classes,type,name);if(!found)throw failure(token,type+' n’a pas de membre '+name+'.');
   if(found.method){if(!call)throw failure(token,name+' est une méthode : ajoute des parenthèses.');if(!canAccess(classes,ctx.cls,found.owner,found.method.access))throw failure(token,accessError(name,found.owner,found.method.access));return found}
   if(call)throw failure(token,name+' est un champ, pas une méthode.');
   const p=found.field.property,access=p?(write?(p.set??(p.getter?null:'private')):p.get):found.field.access;
   if(access===null)throw failure(token,'La propriété '+name+' est en lecture seule.');
   if(!canAccess(classes,ctx.cls,found.owner,access))throw failure(token,write&&p&&!p.set?'La propriété '+name+' est en lecture seule (modifiable dans '+found.owner+' seulement).':accessError(name,found.owner,access));
   return found;
  };
  const checkArgs=(parameters,args,argTypes,token,label)=>{if(args.length!==parameters.length)throw failure(token,'Nombre de paramètres incorrect : '+label);parameters.forEach((p,i)=>assignable(p.type,argTypes[i],args[i].token||token))};
  // Optional (int b = 10), named (b: 2) and params (params int[] v) arguments are filled in once, here.
  const normalizeArgs=(parameters,node,scope,label)=>{
   const args=node.args;if(!args.some(a=>a.kind==='named')&&!parameters.some(p=>p.default||p.params))return;
   const out=new Array(parameters.length).fill(null),rest=[],last=parameters.at(-1);let i=0,named=false;
   for(const a of args){
    if(a.kind==='named'){named=true;const k=parameters.findIndex(p=>p.name===a.name);if(k<0)throw failure(a.token,label+' n’a pas de paramètre '+a.name+'.');if(out[k])throw failure(a.token,'Paramètre '+a.name+' déjà donné.');out[k]=a.value;continue}
    if(named)throw failure(a.token||node.token,'Un argument sans nom ne suit pas un argument nommé.');
    if(last?.params&&i>=parameters.length-1){rest.push(a);i++;continue}
    if(i>=parameters.length)throw failure(a.token||node.token,'Nombre de paramètres incorrect : '+label);out[i++]=a}
   if(last?.params&&!out[parameters.length-1]){const one=rest[0];const direct=rest.length===1&&(one.kind==='new'&&!!one.collection||one.kind==='read'&&!one.name.includes('.')&&arrayElement(scope.get(one.name))!==undefined||one.kind==='literal'&&one.value===null);out[parameters.length-1]=direct?one:{kind:'new',collection:last.type,items:rest,token:node.token}}
   parameters.forEach((p,k)=>{if(!out[k]){if(!p.default)throw failure(node.token,'Paramètre '+p.name+' manquant : '+label+'.');out[k]=structuredClone(p.default)}});
   node.args=out};
  const localSigs=[];
  const ownField=(ctx,n)=>!!ctx.cls&&!!findMember(classes,ctx.cls,n)?.field;
  // ---- Unity types: GameObject, Rigidbody, Vector2…, enums, and other scripts' classes (PlayerHealth).
  const valueType=t=>t==='Vector2'||t==='Vector3'||t==='Quaternion'||t==='Color';
  const unityish=t=>typeof t==='string'&&(isUnityType(t)||externalTypes.has(t));
  const objectType=t=>typeof t==='string'&&(UNITY_OBJECT_TYPES.includes(t)||externalTypes.has(t));
  const plain=t=>['number','int','float','string','bool'].includes(t);
  // GetComponent<T>() returns T; Instantiate(x) returns the type of x; FindObjectsOfType<T>() returns T[].
  const starType=(r,node,argTypes)=>{if(r!=='*')return r==='void'?undefined:r;const g=node.generic;if(g)return /^Find(Objects)Of/.test(node.name.split('.').at(-1))&&node.name.endsWith('sOfType')||/^GetComponents(InChildren|InParent)?$/.test(node.name.split('.').at(-1))?g+'[]':g;if(node.name.endsWith('Instantiate'))return unityish(argTypes[0])?argTypes[0]:undefined;return undefined};
  const intExpr=(n,t)=>t==='int'||n.kind==='literal'&&typeof n.value==='number'&&Number.isInteger(n.value)&&!n.token?.float||n.kind==='unary'&&intExpr(n.value,t)||n.kind==='cast'&&n.type==='int';
  const checkGeneric=node=>{if(node.generic){checkType(node.generic,node.token);if(!unityish(node.generic))throw failure(node.token,'<'+node.generic+'> : type de composant attendu (Rigidbody, Collider2D, un autre script…).')}};
  const unityCallType=(node,r,argTypes)=>{checkGeneric(node);if(node.name==='Random.Range'){if(node.args.length!==2)throw failure(node.token,'Random.Range(min, max) attend deux nombres.');node.floats=!node.args.every((a,i)=>intExpr(a,argTypes[i]));return node.floats?'float':'int'}return starType(r,node,argTypes)};
  // A value of a type parameter (T, List<T>) is checked when it runs.
  function resolve(node,scope,ctx){const t=resolveRaw(node,scope,ctx);return mentionsGeneric(t)?undefined:t}
  function resolveRaw(node,scope,ctx){
   if(!node)return undefined;
   switch(node.kind){
    case 'literal':return node.value===null?'null':typeof node.value==='number'?'number':typeof node.value==='boolean'?'bool':typeof node.value==='string'?'string':'Vector3';
    case 'this':if(ctx.static)throw failure(node.token,'this n’existe pas dans une méthode static.');return ctx.cls;
    case 'unitySelf':return UNITY_SELF_READS[node.name];
    case 'unityStatic':if(node.write&&!UNITY_STATIC_WRITES.has(node.name))throw failure(node.token,node.name+' est en lecture seule.');return node.type;
    case 'scriptStatic':return undefined;
    case 'enumValue':return node.type;
    case 'classStatic':{const f=findMember(classes,node.cls,node.name).field;if(node.write&&f.constant)throw failure(node.token,node.cls+'.'+node.name+' est une constante.');return node.type}
    case 'named':throw failure(node.token,'Argument nommé ('+node.name+': …) : seulement pour les méthodes de ce script.');
    case 'newException':throw failure(node.token,'new '+node.type+'(…) s’utilise avec throw.');
    case 'switchExpr':{const t=resolve(node.value,scope,ctx);let result;
     for(const arm of node.arms){if(arm.pattern){const l=resolve(arm.pattern.value,scope,ctx);if(arm.pattern.op!=='=='&&l!==undefined&&!['number','int','float'].includes(l))throw failure(arm.token,'Un motif '+arm.pattern.op+' compare des nombres.');if(arm.pattern.op==='=='&&t!==undefined&&l!==undefined&&t!=='var'&&!(['number','int','float'].includes(t)&&['number','int','float'].includes(l))&&t!==l&&l!=='null')throw failure(arm.token,'Le motif '+l+' ne correspond pas au type '+t+'.')}
      if(arm.guard)resolve(arm.guard,scope,ctx);const r=resolve(arm.result,scope,ctx);if(r==='null'||r===undefined)continue;if(result===undefined)result=r;else if(result!==r)result=['number','int','float'].includes(result)&&['number','int','float'].includes(r)?'number':undefined}
     return result}
    case 'newNative':{const argTypes=node.args.map(a=>resolve(a,scope,ctx));
     if(node.type==='WaitUntil'||node.type==='WaitWhile'){if(node.args.length!==1||!['lambda','methodRef'].includes(node.args[0].kind))throw failure(node.token,'new '+node.type+'(() => condition) attend une lambda.')}
     else if(node.args.some(a=>a.kind==='lambda'))throw failure(node.token,'Une lambda () => … s’utilise avec new WaitUntil / new WaitWhile.');
     if(['Vector2','Vector3','Quaternion','Color'].includes(node.type))argTypes.forEach((t,i)=>{if(t!==undefined&&!['number','int','float'].includes(t))throw failure(node.args[i].token||node.token,'new '+node.type+'(…) attend des nombres.')});
     return node.type}
    case 'lambda':{const local=new Map(scope);for(const p of node.params||[]){if(local.has(p.name)||readable.has(p.name))throw failure(p.token,'Paramètre de lambda déjà défini : '+p.name);if(p.type!=='var')checkType(p.type,p.token);local.set(p.name,p.type)}
     if(node.block)checkBody(node.block,local,{...ctx,signature:{explicit:false,returnType:'void'}});else node.bodyType=resolve(node.body,local,ctx);return 'lambda'}
    case 'methodRef':return 'lambda';
    case 'cast':{const t=resolve(node.value,scope,ctx);if(['int','float'].includes(node.type)&&t!==undefined&&!['number','int','float','string'].includes(t)&&!Object.hasOwn(UNITY_ENUMS,t)&&!Object.hasOwn(enums,t))throw failure(node.token,'Conversion ('+node.type+') impossible depuis '+t+'.');return node.type}
    case 'interp':for(const part of node.parts)if(typeof part!=='string')resolve(part.kind==='formatted'?part.value:part,scope,ctx);return 'string';
    case 'ternary':{resolve(node.condition,scope,ctx);const a=resolve(node.yes,scope,ctx),b=resolve(node.no,scope,ctx);return a==='null'?b:b==='null'?a:a===b?a:a==='number'||b==='number'?(['number','int','float'].includes(a)&&['number','int','float'].includes(b)?'number':undefined):undefined}
    case 'out':{
     if(node.declare){checkType(node.type,node.token);if(scope.has(node.name)||readable.has(node.name)||classNames.has(node.name))throw failure(node.token,'Variable déjà définie : '+node.name);scope.set(node.name,node.type);return undefined}
     const target={kind:'read',name:node.name,token:node.token,write:true};node.target=target;resolve(target,scope,ctx);return undefined}
    case 'read':{
     const segs=node.name.split('.'),first=segs[0];
     if(first==='this'&&!ctx.cls){if(segs.length===1)throw failure(node.token,'this s’utilise dans une classe ; dans le script, écris directement le nom du champ.');node.name=segs.slice(1).join('.');return resolve(node,scope,ctx)}
     if(first==='base')throw failure(node.token,'base sert à appeler une méthode : base.Methode().');
     let start,rest;
     if(first==='this'){start={kind:'this',token:node.token};rest=segs.slice(1)}
     else if(scope.has(first)){const t=scope.get(first);if(segs.length===1)return t;if(!isClass(t)&&t!=='Vector3'&&t!=='var'&&t!=='string'&&t!=='Exception'&&t!=='Delegate'&&!isCollectionType(t)&&!pairTypes(t)&&!unityish(t)&&!mentionsGeneric(t)){if(!ctx.cls&&readable.has(node.name))return undefined;throw failure(node.token,'Variable ou propriété inconnue : '+node.name)}start={kind:'read',name:first,token:node.token};rest=segs.slice(1)}
     else if(ownField(ctx,first)&&findMember(classes,ctx.cls,first).field.static){const f=findMember(classes,ctx.cls,first);start={kind:'classStatic',cls:f.owner,name:first,type:f.field.type,token:node.token,...(node.write&&segs.length===1?{write:true}:{})};rest=segs.slice(1)}
     else if(ownField(ctx,first)){if(ctx.static)throw failure(node.token,first+' est un champ d’instance : inaccessible dans une méthode static.');start={kind:'this',token:node.token};rest=segs}
     else if(classNames.has(first)&&segs.length>=2&&!scope.has(first)){const f=findMember(classes,first,segs[1]);if(!f?.field?.static)throw failure(node.token,first+'.'+segs[1]+(f?.method?' est une méthode : ajoute des parenthèses.':f?' n’est pas static : passe par un objet '+first+'.':' n’existe pas.'));if(!canAccess(classes,ctx.cls,f.owner,f.field.access))throw failure(node.token,accessError(segs[1],f.owner,f.field.access));start={kind:'classStatic',cls:f.owner,name:segs[1],type:f.field.type,token:node.token,...(node.write&&segs.length===2?{write:true}:{})};rest=segs.slice(2)}
     else if(!ctx.cls&&Object.hasOwn(computed,first)){if(node.write&&segs.length===1)throw failure(node.token,first+' est une propriété calculée : affecte-la directement (Hp = …).');start={kind:'call',name:computed[first].get,args:[],token:node.token};rest=segs.slice(1)}
     else if(!ctx.cls&&segs.length===1&&Object.hasOwn(methods,first)){rewrite(node,{kind:'methodRef',name:first,token:node.token});return 'lambda'}
     // transform.position is a Vector3 in WarScript as in C#: typed, so `transform.position + v` compiles like Unity code.
     else if(readable.has(node.name))return node.name==='transform.position'?'Vector3':undefined;
     else if(!ctx.cls&&Object.hasOwn(UNITY_SELF_READS,first)){start={kind:'unitySelf',name:first,token:node.token,...(node.write&&segs.length===1?{write:true}:{})};rest=segs.slice(1)}
     else if(Object.hasOwn(enums,first)&&segs.length>=2&&!scope.has(first)){const def=enums[first],i=def.members.indexOf(segs[1]);if(i<0)throw failure(node.token,first+'.'+segs[1]+' n’existe pas (valeurs : '+def.members.join(', ')+').');if(node.write)throw failure(node.token,'Une valeur d’enum ne se modifie pas.');start={kind:'enumValue',type:first,value:{$enum:first,value:segs[1],index:def.values[i]},token:node.token};rest=segs.slice(2)}
     else if(Object.hasOwn(UNITY_ENUMS,first)&&segs.length>=2){if(!UNITY_ENUMS[first].includes(segs[1]))throw failure(node.token,first+'.'+segs[1]+' n’existe pas.');start={kind:'unityStatic',name:first+'.'+segs[1],type:first,token:node.token};rest=segs.slice(2)}
     else if(Object.hasOwn(SYSTEM_STATICS,first)&&segs.length===2&&!scope.has(first)){const t=SYSTEM_STATICS[first].props[segs[1]];if(t===undefined)throw failure(node.token,first+'.'+segs[1]+(SYSTEM_STATICS[first].methods[segs[1]]!==undefined?' est une méthode : ajoute des parenthèses.':' n’existe pas.'));rewrite(node,{kind:'sysStatic',cls:first,name:segs[1],token:node.token});return t}
     else if(Object.hasOwn(UNITY_STATICS,first)&&segs.length>=2){const t=UNITY_STATICS[first].props[segs[1]];if(t===undefined)throw failure(node.token,first+'.'+segs[1]+(UNITY_STATICS[first].methods[segs[1]]!==undefined?' est une méthode : ajoute des parenthèses.':' n’existe pas.'));start={kind:'unityStatic',name:first+'.'+segs[1],type:t,token:node.token,...(node.write&&segs.length===2?{write:true}:{})};rest=segs.slice(2)}
     else if(isExternal(first)&&segs.length>=2){noteExternal(first,node.token);start={kind:'scriptStatic',script:first,name:segs[1],token:node.token,...(node.write&&segs.length===2?{write:true}:{})};rest=segs.slice(2)}
     else throw failure(node.token,'Variable ou propriété inconnue : '+node.name);
     let next=start;rest.forEach((name,i)=>{next={kind:'member',object:next,name,token:node.token,...(node.write&&i===rest.length-1?{write:true}:{})}});
     rewrite(node,next);return resolve(node,scope,ctx);
    }
    case 'member':{
     const t=resolve(node.object,scope,ctx);
     if(t==='string'||isCollectionType(t)||pairTypes(t)){const m=t==='string'?(node.name==='Length'?'int':undefined):collectionMemberType(t,node.name);if(!m)throw failure(node.token,t+' n’a pas de membre '+node.name+(listElement(t)&&node.name==='Length'?' : une List utilise Count.':arrayElement(t)&&node.name==='Count'?' : un tableau utilise Length.':'.'));if(node.write)throw failure(node.token,node.name+' est en lecture seule.');return m}
     if(t==='Exception'){if(!['Message','StackTrace','Source'].includes(node.name))throw failure(node.token,'Exception n’a pas de membre '+node.name+' (Message, StackTrace).');if(node.write)throw failure(node.token,node.name+' est en lecture seule.');node.kind='exceptionMember';return 'string'}
     if(t==='Vector3'&&['x','y','z'].includes(node.name)&&!node.write)return 'number';
     if(unityish(t)){
      const table=UNITY_MEMBERS[t];
      if(table&&!Object.hasOwn(table,node.name))throw failure(node.token,t+' n’a pas de membre '+node.name+(UNITY_METHODS[t]?.[node.name]!==undefined?' : c’est une méthode, ajoute des parenthèses.':'.'));
      if(node.write&&valueType(t)&&!['read','this','member'].includes(node.object.kind))throw failure(node.token,'Impossible de modifier '+node.name+' d’une copie : écris var v = …; v.'+node.name+' = …; puis réaffecte v (comme en C#).');
      node.kind='unityMember';return table?table[node.name]:undefined}
     if(isClass(t)){const f=memberOf(t,node.name,node.token,ctx,{write:!!node.write});if(f.field.static)throw failure(node.token,node.name+' est static : écris '+f.owner+'.'+node.name+'.');return f.field.type}
     if(t===undefined||t==='var'){node.dynamic=true;node.from=ctx.cls;return undefined}
     throw failure(node.token,'Pas de membre '+node.name+' sur une valeur '+t+'.');
    }
    case 'call':{
     const segs=node.name.split('.'),first=segs[0];
     if(segs.length===1&&(scope.get(first)==='Delegate'||ownField(ctx,first)&&findMember(classes,ctx.cls,first).field.type==='Delegate')){for(const a of node.args)resolve(a,scope,ctx);rewrite(node,{kind:'delegateInvoke',object:{kind:'read',name:first,token:node.token},name:'Invoke',args:node.args,token:node.token});resolve(node.object,scope,ctx);return undefined}
     if(segs.length===1&&typeof scope.get(first)==='string'&&scope.get(first).startsWith('λ')){const sig=localSigs[Number(scope.get(first).slice(1))];normalizeArgs(sig.parameters,node,scope,first);const argTypes=node.args.map(a=>resolve(a,scope,ctx));checkArgs(sig.parameters,node.args,argTypes,node.token,first);node.kind='localCall';return sig.returnType==='void'?undefined:sig.returnType}
     if(segs.length===1&&!ctx.cls&&Object.hasOwn(methods,node.name))normalizeArgs(methodSignatures[node.name].parameters,node,scope,node.name);
     const staticCall=(found,label)=>{if(!canAccess(classes,ctx.cls,found.owner,found.method.access))throw failure(node.token,accessError(label,found.owner,found.method.access));normalizeArgs(found.method.parameters,node,scope,label);const argTypes=node.args.map(a=>resolve(a,scope,ctx));checkArgs(found.method.parameters,node.args,argTypes,node.token,label);node.kind='staticInvoke';node.cls=found.owner;node.method=found.method.name;return found.method.returnType==='void'?undefined:found.method.returnType};
     if(segs.length===1&&ctx.cls&&findMember(classes,ctx.cls,first)?.method?.static)return staticCall(findMember(classes,ctx.cls,first),first);
     if(segs.length===1&&ctx.cls&&ctx.static&&findMember(classes,ctx.cls,first)?.method)throw failure(node.token,first+' est une méthode d’instance : inaccessible dans une méthode static.');
     if(segs.length===2&&classNames.has(first)&&!scope.has(first)){const f=findMember(classes,first,segs[1]);if(!f?.method)throw failure(node.token,first+'.'+segs[1]+' n’existe pas.');if(!f.method.static)throw failure(node.token,first+'.'+segs[1]+' n’est pas static : appelle-la sur un objet '+first+'.');return staticCall(f,segs[1])}
     if(segs.length===1&&ctx.cls&&findMember(classes,ctx.cls,first)?.method){rewrite(node,{kind:'invoke',object:{kind:'this',token:node.token},name:first,args:node.args,token:node.token});return resolve(node,scope,ctx)}
     if(first==='this'&&!ctx.cls&&segs.length>1){node.name=segs.slice(1).join('.');return resolve(node,scope,ctx)}
     if(first==='base'){
      if(!ctx.owner||segs.length!==2)throw failure(node.token,'base.Methode() s’utilise dans une classe qui hérite d’une autre.');
      const parent=classes[ctx.owner].base;if(!parent)throw failure(node.token,ctx.owner+' n’a pas de classe de base.');
      const found=memberOf(parent,segs[1],node.token,ctx,{call:true});if(!found.method.body)throw failure(node.token,segs[1]+' est abstract dans '+found.owner+'.');normalizeArgs(found.method.parameters,node,scope,segs[1]);
      const argTypes=node.args.map(a=>resolve(a,scope,ctx));checkArgs(found.method.parameters,node.args,argTypes,node.token,segs[1]);
      rewrite(node,{kind:'baseInvoke',cls:found.owner,name:segs[1],args:node.args,token:node.token});return found.method.returnType==='void'?undefined:found.method.returnType;
     }
     if(segs.length>1&&(first==='this'||ownField(ctx,first)||scope.has(first)&&!String(scope.get(first)).startsWith('λ'))){rewrite(node,{kind:'invoke',object:{kind:'read',name:segs.slice(0,-1).join('.'),token:node.token},name:segs.at(-1),args:node.args,token:node.token,...(node.generic?{generic:node.generic}:{})});return resolve(node,scope,ctx)}
     const argTypes=node.args.map(a=>resolve(a,scope,ctx));
     if(segs.length===1&&!ctx.cls&&Object.hasOwn(methods,node.name)){if(node.args.some(a=>a.kind==='out'))throw failure(node.token,'out s’utilise avec les méthodes Unity (Physics.Raycast, TryGetComponent…).');const sig=methodSignatures[node.name];checkArgs(sig.parameters,node.args,argTypes,node.token,node.name);if(node.generic&&sig.typeParams?.[0]===sig.returnType)return node.generic;return sig.explicit&&sig.returnType!=='void'?sig.returnType:undefined}
     // SendMessage("Méthode"[, valeur]) is Unity's; SendMessage(id, "Méthode", valeur) the historical event API.
     const unitySend=node.name==='SendMessage'&&!ctx.cls&&(node.args.length===1||argTypes[0]==='string'||node.args[0]?.kind==='literal'&&typeof node.args[0].value==='string');
     if(warScriptCalls.includes(node.name)&&!unitySend&&!node.generic&&!node.args.some(a=>a.kind==='out')){checkEventHandler(node);if(argTypes.some(isClass)&&!['Log','Debug.Log','Events.Emit','Events.SendTo','SendMessage','JSON.Stringify'].includes(node.name))throw failure(node.token,node.name+' n’accepte pas d’objet : passe un champ (obj.nom).');return undefined}
     if(segs.length===1&&vmCalls.has(first)&&!ctx.cls){node.kind='vmCall';
      if(first==='StartCoroutine'&&node.args.length<1)throw failure(node.token,'StartCoroutine(Methode()) attend une coroutine.');
      const named=node.args[0];if(['Invoke','InvokeRepeating'].includes(first)||first!=='StartCoroutine'&&named?.kind==='literal'&&typeof named.value==='string'){if(named?.kind==='literal'&&typeof named.value==='string'&&!Object.hasOwn(methods,named.value))throw failure(named.token,'Méthode introuvable : '+named.value)}
      return first==='IsInvoking'?'bool':first==='StartCoroutine'?'Coroutine':undefined}
     if(segs.length===1&&Object.hasOwn(UNITY_SELF_CALLS,first)&&!ctx.cls){node.kind='unityCall';return unityCallType(node,UNITY_SELF_CALLS[first],argTypes)}
     if(segs.length===2&&Object.hasOwn(SYSTEM_STATICS,first)&&!scope.has(first)&&SYSTEM_STATICS[first].methods[segs[1]]!==undefined){node.kind='sysCall';node.cls=first;node.method=segs[1];if(['Max','Min','Abs','Clamp'].includes(segs[1])&&first==='Math'&&node.args.every((a,i)=>intExpr(a,argTypes[i])))return 'int';return SYSTEM_STATICS[first].methods[segs[1]]}
     if(segs.length===2&&Object.hasOwn(SYSTEM_STATICS,first)&&!scope.has(first))throw failure(node.token,first+'.'+segs[1]+' n’existe pas dans WarScript.');
     if(segs.length===2&&Object.hasOwn(UNITY_STATICS,first)&&UNITY_STATICS[first].methods[segs[1]]!==undefined){node.kind='unityCall';return unityCallType(node,UNITY_STATICS[first].methods[segs[1]],argTypes)}
     if(segs.length>=2&&(!ctx.cls&&Object.hasOwn(UNITY_SELF_READS,first)&&!scope.has(first)||unityNamespaces.has(first)&&segs.length>2||isExternal(first))){rewrite(node,{kind:'invoke',object:{kind:'read',name:segs.slice(0,-1).join('.'),token:node.token},name:segs.at(-1),args:node.args,token:node.token,...(node.generic?{generic:node.generic}:{})});return resolve(node,scope,ctx)}
     if(segs.length===2&&Object.hasOwn(UNITY_STATICS,first))throw failure(node.token,first+'.'+segs[1]+' n’existe pas dans l’API Unity de WarScript.');
     throw failure(node.token,'Méthode inconnue : '+node.name);
    }
    case 'invoke':{
     const t=resolve(node.object,scope,ctx),linq=collectionMethod(t,node.name)?null:linqMethod(t,node.name);
     if(isClass(t)){const f=findMember(classes,t,node.name);if(f?.method)normalizeArgs(f.method.parameters,node,scope,node.name)}
     if(t==='Delegate'){if(node.name!=='Invoke')throw failure(node.token,'Un délégué s’appelle avec Invoke(…) ou directement : action(…).');for(const a of node.args)resolve(a,scope,ctx);node.kind='delegateInvoke';return undefined}
     if(t==='Exception'){if(node.name!=='ToString'||node.args.length)throw failure(node.token,'Exception : seule ToString() est une méthode.');node.kind='exceptionMember';node.name='ToString';return 'string'}
     // A LINQ lambda without types (x => x > 1) takes the element type.
     if(linq&&linq.fn===0&&node.args[0]?.kind==='lambda')for(const p of node.args[0].params||[])if(p.type==='var')p.type=linq.element;
     const argTypes=node.args.map(a=>resolve(a,scope,ctx));
     if(Object.hasOwn(enums,t)){if(!['ToString','Equals','CompareTo','HasFlag','GetHashCode'].includes(node.name))throw failure(node.token,t+' n’a pas de méthode '+node.name+'.');node.kind='textInvoke';return node.name==='ToString'?'string':['Equals','HasFlag'].includes(node.name)?'bool':'int'}
     if(t==='string'){const sig=STRING_METHODS[node.name];if(!sig)throw failure(node.token,'string n’a pas de méthode '+node.name+'.');if(node.args.length<sig.min||node.args.length>sig.max)throw failure(node.token,'Nombre de paramètres incorrect : '+node.name);node.kind='textInvoke';return sig.returns}
     if(['int','float','bool','number','char'].includes(t)){const sig=NUMBER_METHODS[node.name];if(!sig)throw failure(node.token,'Pas de méthode '+node.name+' sur une valeur '+t+'.');if(node.args.length<sig.min||node.args.length>sig.max)throw failure(node.token,'Nombre de paramètres incorrect : '+node.name);if(node.args.length&&node.name==='ToString'&&argTypes[0]!==undefined&&argTypes[0]!=='string')throw failure(node.token,'ToString(format) attend un format texte ("F2", "0.00"…).');node.kind='textInvoke';return sig.returns}
     if(linq){if(node.args.length<linq.min||node.args.length>linq.max)throw failure(node.token,'Nombre de paramètres incorrect : '+node.name);if(linq.fn===0&&node.args.length&&!['lambda','methodRef'].includes(node.args[0].kind))throw failure(node.token,node.name+' attend une lambda : x => …');
      if(['Take','Skip'].includes(node.name)&&argTypes[0]!==undefined&&!['int','number'].includes(argTypes[0]))throw failure(node.token,node.name+' attend un entier.');
      node.kind='linqInvoke';node.selected=node.args[0]?.bodyType;return linqReturnType(linq,node.args[0]?.bodyType,node.args.length)}
     if(dictionaryTypes(t)&&node.name==='TryGetValue'){const d=dictionaryTypes(t);if(node.args.length!==2||node.args[1].kind!=='out')throw failure(node.token,'TryGetValue(clé, out valeur) attend deux paramètres, le second avec out.');assignable(d[0],argTypes[0],node.token);const o=node.args[1];if(o.declare&&o.type!=='var'&&o.type!==d[1])throw failure(node.token,'out '+o.type+' : la valeur du dictionnaire est '+d[1]+'.');if(o.declare&&o.type==='var'){o.type=d[1];scope.set(o.name,d[1])}node.kind='tryGetValue';return 'bool'}
     if(isClass(t)){const found=memberOf(t,node.name,node.token,ctx,{call:true});if(found.method.static)throw failure(node.token,node.name+' est static : écris '+found.owner+'.'+node.name+'(…).');checkArgs(found.method.parameters,node.args,argTypes,node.token,node.name);return found.method.returnType==='void'?undefined:found.method.returnType}
     if(isCollectionType(t)){const sig=collectionMethod(t,node.name);if(!sig)throw failure(node.token,t+' n’a pas de méthode '+node.name+(arrayElement(t)?' : un tableau a une taille fixe, utilise List<'+arrayElement(t)+'>.':'.'));if(node.args.length!==sig.params.length)throw failure(node.token,'Nombre de paramètres incorrect : '+node.name);sig.params.forEach((p,i)=>assignable(p,argTypes[i],node.args[i].token||node.token));if(node.name==='Sort'&&!['int','float','string','bool'].includes(listElement(t)))throw failure(node.token,'Sort trie des nombres, des chaînes ou des booléens.');return sig.returns==='void'?undefined:sig.returns}
     if(unityish(t)){
      const table=UNITY_METHODS[t];
      if(table&&!Object.hasOwn(table,node.name))throw failure(node.token,t+' n’a pas de méthode '+node.name+(UNITY_MEMBERS[t]?.[node.name]!==undefined?' : c’est une propriété, sans parenthèses.':'.'));
      node.kind='unityInvoke';checkGeneric(node);return table?starType(table[node.name],node,argTypes):undefined}
     if(t===undefined||t==='var'){node.dynamic=true;node.from=ctx.cls;return undefined}
     throw failure(node.token,'Pas de méthode '+node.name+' sur une valeur '+t+'.');
    }
    case 'index':{
     const t=resolve(node.object,scope,ctx),k=resolve(node.index,scope,ctx),d=dictionaryTypes(t);
     if(d){assignable(d[0],k,node.token);return d[1]}
     const e=arrayElement(t)??listElement(t);if(e!==undefined){if(k!==undefined&&!['number','int','float'].includes(k))throw failure(node.token,'Un index de tableau ou de List est un entier.');return e}
     if(t==='string'){if(node.write)throw failure(node.token,'Une chaîne ne se modifie pas caractère par caractère.');return 'string'}
     if(t===undefined||t==='var')return undefined;
     throw failure(node.token,'Une valeur '+t+' ne s’indexe pas avec [ ].');
    }
    case 'collection':if(!node.type)throw failure(node.token,'Précise le type de { … } : int[] a = { … } ou new List<int> { … }.');checkLiteral(node.type,node.items,node.token,scope,ctx);return node.type;
    case 'new':{
     if(node.collection){checkType(node.collection,node.token);if(node.size){const k=resolve(node.size,scope,ctx);if(k!==undefined&&!['number','int','float'].includes(k))throw failure(node.token,'La taille d’un tableau est un entier.')}else checkLiteral(node.collection,node.items,node.token,scope,ctx);return node.collection}
     const cls=classes[node.className];if(cls.static)throw failure(node.token,node.className+' est une classe static : utilise '+node.className+'.Membre.');if(cls.abstract)throw failure(node.token,node.className+' est abstract : crée une de ses sous-classes.');
     if(cls.ctor&&!canAccess(classes,ctx.cls,node.className,cls.ctor.access))throw failure(node.token,'Le constructeur de '+node.className+' n’est pas public.');
     if(cls.struct&&!node.args.length)return node.className;if(cls.ctor)normalizeArgs(cls.ctor.parameters,node,scope,'new '+node.className);const argTypes=node.args.map(a=>resolve(a,scope,ctx));checkArgs(cls.ctor?.parameters||[],node.args,argTypes,node.token,'new '+node.className);return node.className;
    }
    case 'binary':{
     const a=resolve(node.left,scope,ctx);
     if(node.op==='is'||node.op==='as'){if(!isClass(node.type))throw failure(node.token,node.op+' attend un nom de classe.');if(a!==undefined&&a!=='var'&&a!=='null'&&!isClass(a))throw failure(node.token,node.op+' s’applique à un objet.');if(node.bind){if(scope.has(node.bind)||readable.has(node.bind))throw failure(node.token,'Variable déjà définie : '+node.bind);scope.set(node.bind,node.type)}return node.op==='is'?'bool':node.type}
     const b=resolve(node.right,scope,ctx);
     if(node.op==='??')return a==='null'?b:a;
     if(['==','!=','&&','||','<','>','<=','>='].includes(node.op))return 'bool';
     {const vec=x=>x==='Vector3'||x==='Vector2',num=x=>x===undefined||['number','int','float'].includes(x);
      if(['+','-'].includes(node.op)&&vec(a)&&vec(b))return a==='Vector3'||b==='Vector3'?'Vector3':'Vector2';
      if(node.op==='*'&&a==='Quaternion'&&(b==='Quaternion'||vec(b)))return b;
      if(['*','/'].includes(node.op)&&(vec(a)||a==='Color')&&num(b))return a;
      if(node.op==='*'&&num(a)&&(vec(b)||b==='Color'))return b;
      if(['+','-','*'].includes(node.op)&&a==='Color'&&b==='Color')return 'Color';
      const isEnumType=x=>Object.hasOwn(UNITY_ENUMS,x);
      if(['&','|','^'].includes(node.op)&&isEnumType(a)){if(b!==undefined&&b!==a)throw failure(node.token,a+' '+node.op+' '+b+' : les deux côtés doivent être des '+a+'.');if(!UNITY_FLAG_ENUMS[a])throw failure(node.token,a+' n’est pas une énumération à drapeaux ([Flags]).');return a}
      if(['&','|','^','<<','>>'].includes(node.op)){if(['&','|','^'].includes(node.op)&&a==='bool'&&b==='bool')return 'bool';if(['&','|','^'].includes(node.op)&&a===b&&Object.hasOwn(enums,a))return a;for(const [t,n] of [[a,node.left],[b,node.right]])if(t!==undefined&&!['int','number'].includes(t)||n.kind==='literal'&&n.token?.float)throw failure(node.token,'Opérateur '+node.op+' : entiers (int) attendus.');return 'int'}
      if(objectType(a)||objectType(b)||valueType(a)||valueType(b)||isEnumType(a)||isEnumType(b))if(node.op!=='+'||a!=='string'&&b!=='string')throw failure(node.token,'Opération '+node.op+' impossible entre '+(a??'?')+' et '+(b??'?')+'.')}
     if(node.op==='+'&&(a==='string'||b==='string'))return 'string';
     if(isClass(a)||isClass(b))throw failure(node.token,'Opération '+node.op+' impossible sur un objet.');
     return a==='Vector3'||b==='Vector3'?'Vector3':a==='number'&&b==='number'?'number':undefined;
    }
    case 'unary':{const t=resolve(node.value,scope,ctx);if(isClass(t))throw failure(node.token,'Opération impossible sur un objet.');if(node.op==='~'){if(t!==undefined&&!['int','number'].includes(t))throw failure(node.token,'~ s’applique à un entier.');return 'int'}return node.op==='!'?'bool':t}
   }
   return undefined;
  }
  function checkLiteral(type,items,token,scope,ctx){
   const d=dictionaryTypes(type),element=arrayElement(type)??listElement(type);
   const one=(expected,item)=>{if(item.kind==='collection')item.type=expected;assignable(expected,resolve(item,scope,ctx),item.token||token)};
   for(const item of items){
    if(d){if(item.kind!=='collection'||item.items.length!==2)throw failure(item.token||token,'Un élément de dictionnaire s’écrit { clé, valeur }.');item.pair=true;one(d[0],item.items[0]);one(d[1],item.items[1])}
    else one(element,item);
   }
  }
  // Field initial values: constants, Vector3 or new (objects).
  const pureStatic=n=>/^(Vector2|Vector3|Quaternion|Color|Mathf)\./.test(n.name);
  const constant=n=>{if(n.kind==='call'&&!['Vector3','Vector2'].includes(n.name)||n.kind==='unityCall'&&!pureStatic(n)||['read','member','invoke','this','baseInvoke','unitySelf','unityMember','unityInvoke','vmCall','scriptStatic'].includes(n.kind)||n.kind==='lambda'&&!n.delegateField||n.kind==='unityStatic'&&/^(Time|Input|Random|Camera|Screen|Application|Physics|Physics2D)\./.test(n.name))throw failure(n.token,'Une valeur initiale doit être une constante (nombre, Vector3.up, new Vector3(…), KeyCode.Space…) ou new.');for(const child of [n.left,n.right,n.value,n.yes,n.no,n.condition,...(n.args||[])])if(child&&typeof child==='object'&&child.kind)constant(child)};
  const expect_=(type,value)=>{if(value?.kind==='collection'&&isCollectionType(type))value.type=type};
  for(const field of fields){if(field.type==='Delegate'&&field.value?.kind==='lambda')field.value.delegateField=true;expect_(field.type,field.value);assignable(field.type,resolve(field.value,new Map(),{cls:null}),field.token);constant(field.value)}
  for(const cls of Object.values(classes))for(const field of cls.fields)if(field.value){expect_(field.type,field.value);assignable(field.type,resolve(field.value,new Map(),{cls:cls.name,owner:cls.name}),field.token);constant(field.value)}
  // Default values of optional parameters are constants of the parameter's type.
  {const defaults=ps=>{for(const p of ps)if(p.default){expect_(p.type,p.default);assignable(p.type,resolve(p.default,new Map(),{cls:null}),p.token);constant(p.default)}};
   for(const sig of Object.values(methodSignatures))defaults(sig.parameters);for(const cls of Object.values(classes)){for(const m of Object.values(cls.methods))defaults(m.parameters);if(cls.ctor)defaults(cls.ctor.parameters)}}
  function checkBody(body,scope,ctx,{loop=false,inSwitch=false}={}){const signature=ctx.signature;for(const node of body){
   if(node.kind==='declare'){checkType(node.type,node.token);expect_(node.type,node.value);const t=resolve(node.value,scope,ctx);if(node.type==='var'&&!node.rawType?.endsWith('?')&&(isCollectionType(t)||pairTypes(t)||unityish(t)||['int','float','string','bool'].includes(t)))node.type=t;if(node.type==='var'&&isClass(t))node.type=t;else assignable(node.type,t,node.token);if(scope.has(node.name)||readable.has(node.name)||!ctx.cls&&Object.hasOwn(methods,node.name)||classNames.has(node.name))throw failure(node.token,'Variable déjà définie : '+node.name);scope.set(node.name,node.type)}
   else if(node.kind==='assign'){
    const target=node.target??={kind:'read',name:node.name,token:node.token};let type;
    if(target.kind==='read'&&!ctx.cls&&target.name.startsWith('this.'))target.name=target.name.slice(5);
    if(target.kind==='read'&&!ctx.cls&&!target.name.includes('.')&&!scope.has(target.name)&&Object.hasOwn(computed,target.name)){const prop=computed[target.name];if(!prop.set)throw failure(node.token,'La propriété '+target.name+' est en lecture seule (pas de set).');
     const value=node.op==='='?node.value:{kind:'binary',op:node.op==='++'?'+':node.op==='--'?'-':node.op.slice(0,-1),left:{kind:'call',name:prop.get,args:[],token:node.token},right:node.value,token:node.token};
     rewrite(node,{kind:'expression',value:{kind:'call',name:prop.set,args:[value],token:node.token},token:node.token});resolve(node.value,scope,ctx);continue}
    const first=target.kind==='read'?target.name.split('.')[0]:null;
    if(target.kind==='read'&&!target.name.includes('.')&&scope.has(first))type=scope.get(first);
    else if(target.kind==='read'&&!(first==='this'&&ctx.cls||scope.has(first)||ownField(ctx,first)||classNames.has(first))&&(writable.has(target.name)||readable.has(target.name)||!(!ctx.cls&&Object.hasOwn(UNITY_SELF_READS,first)||unityNamespaces.has(first)||isExternal(first)))){if(!writable.has(target.name))throw failure(node.token,'Propriété non modifiable ou variable inconnue : '+target.name);type=undefined}
    else {target.write=true;type=resolve(target,scope,ctx)}
    node.name=target.kind==='read'?target.name:null;
    if(node.op==='='&&type)expect_(type,node.value);const value=resolve(node.value,scope,ctx);if(node.op==='=')assignable(type,value,node.token);else if(isClass(type))throw failure(node.token,'Opération '+node.op+' impossible sur un objet.');
   }
   else if(node.kind==='if'){resolve(node.condition,scope,ctx);checkBody(node.yes,new Map(scope),ctx,{loop,inSwitch});checkBody(node.no,new Map(scope),ctx,{loop,inSwitch})}
   else if(node.kind==='multi')checkBody(node.list,scope,ctx,{loop,inSwitch});
   else if(node.kind==='throw'){if(node.value.kind==='newException'){if(node.value.args.length>1)throw failure(node.token,'new '+node.value.type+'(message) prend au plus un message.');for(const a of node.value.args)resolve(a,scope,ctx)}else{const t=resolve(node.value,scope,ctx);if(t!==undefined&&t!=='Exception'&&t!=='var')throw failure(node.token,'throw attend une exception : throw new Exception("message");')}}
   else if(node.kind==='rethrow'){if(!ctx.inCatch)throw failure(node.token,'throw; (sans valeur) s’utilise dans un catch.')}
   else if(node.kind==='try'){checkBody(node.body,new Map(scope),ctx,{loop,inSwitch});for(const c of node.catches){const local=new Map(scope);if(c.name){if(local.has(c.name)||readable.has(c.name))throw failure(c.token,'Variable déjà définie : '+c.name);local.set(c.name,'Exception')}if(c.when)resolve(c.when,local,ctx);checkBody(c.body,local,{...ctx,inCatch:true},{loop,inSwitch})}if(node.fin)checkBody(node.fin,new Map(scope),ctx,{loop,inSwitch})}
   else if(node.kind==='localFn'){if(scope.has(node.name)||readable.has(node.name))throw failure(node.token,'Nom déjà utilisé : '+node.name);checkType(node.returnType,node.token);for(const p of node.parameters){checkType(p.type,p.token);if(p.default)constant(p.default)}
    const id=localSigs.push({returnType:node.returnType,parameters:node.parameters})-1;scope.set(node.name,'λ'+id);node.sig=id;
    const local=new Map(scope);for(const p of node.parameters){if(readable.has(p.name))throw failure(p.token,'Paramètre réservé : '+p.name);local.set(p.name,p.type)}
    checkBody(node.body,local,{...ctx,signature:{explicit:true,returnType:node.returnType}});if(node.returnType!=='void'&&!returns(node.body))throw failure(node.token,'Toutes les branches doivent retourner une valeur : '+node.name)}
   else if(node.kind==='while'||node.kind==='for'){const local=new Map(scope);if(node.init)checkBody([node.init],local,ctx,{loop});resolve(node.condition,local,ctx);checkBody(node.body,new Map(local),ctx,{loop:true});if(node.update)checkBody([node.update],local,ctx,{loop:true})}
   else if(node.kind==='foreach'){
    const t=resolve(node.source,scope,ctx),element=t==='string'?'string':foreachElement(t);
    if(t!==undefined&&t!=='var'&&element===undefined)throw failure(node.token,'foreach parcourt un tableau, une List, un Dictionary ou une chaîne.');
    if(node.type==='var'){if(element!==undefined)node.type=element}else{checkType(node.type,node.token);assignable(node.type,element,node.token)}
    const local=new Map(scope);if(local.has(node.name)||readable.has(node.name)||classNames.has(node.name))throw failure(node.token,'Variable déjà définie : '+node.name);local.set(node.name,node.type);checkBody(node.body,local,ctx,{loop:true});
   }
   else if(node.kind==='break'||node.kind==='continue'){if(!loop&&!(node.kind==='break'&&inSwitch))throw failure(node.token,node.kind+' nécessite une boucle'+(node.kind==='break'?' ou un switch.':'.'))}
   else if(node.kind==='yield'||node.kind==='yieldBreak'){if(signature?.returnType!=='IEnumerator')throw failure(node.token,'yield s’utilise dans une coroutine : IEnumerator Nom() { … }.');if(node.value)resolve(node.value,scope,ctx)}
   else if(node.kind==='switch'){const t=resolve(node.value,scope,ctx);for(const section of node.sections){for(const label of section.labels){const l=resolve(label,scope,ctx);if(t!==undefined&&l!==undefined&&t!=='var'&&!(['number','int','float'].includes(t)&&['number','int','float'].includes(l))&&t!==l)throw failure(label.token||node.token,'case '+l+' ne correspond pas au type '+t+'.')}checkBody(section.body,new Map(scope),ctx,{loop,inSwitch:true})}}
   else if(node.kind==='doWhile'){checkBody(node.body,new Map(scope),ctx,{loop:true});resolve(node.condition,scope,ctx)}
   else if(node.kind==='return'){if(signature?.returnType==='IEnumerator')throw failure(node.token,'Dans une coroutine, termine avec yield break; (pas return).');if(signature?.explicit&&(signature.returnType==='void'?!!node.value:!node.value))throw failure(node.token,'Retour incompatible avec '+signature.returnType+'.');if(signature?.explicit)expect_(signature.returnType,node.value);const t=resolve(node.value,scope,ctx);if(signature?.explicit&&signature.returnType!=='void')assignable(signature.returnType,t,node.token)}
   else resolve(node.value,scope,ctx);
  }}
  function returns(body){return body.some(n=>n.kind==='return'||n.kind==='throw'||n.kind==='rethrow'||n.kind==='if'&&returns(n.yes)&&returns(n.no)||n.kind==='try'&&(n.fin&&returns(n.fin)||returns(n.body)&&n.catches.every(c=>returns(c.body))))}
  const paramScope=(base,parameters)=>{const scope=new Map(base);for(const p of parameters){if(scope.has(p.name)||readable.has(p.name)||Object.hasOwn(methods,p.name)||classNames.has(p.name))throw failure(p.token,'Paramètre réservé ou déjà défini : '+p.name);scope.set(p.name,p.type)}return scope};
  for(const [name,body] of Object.entries(methods)){const signature=methodSignatures[name];checkBody(body,paramScope(names,signature.parameters),{cls:null,signature});if(signature.returnType!=='void'&&signature.returnType!=='IEnumerator'&&!returns(body))throw failure(body[0]?.token,'Toutes les branches doivent retourner une valeur : '+name);}
  for(const cls of Object.values(classes)){
   const ctx={cls:cls.name,owner:cls.name};
   if(cls.ctor){const scope=paramScope(new Map(),cls.ctor.parameters);if(cls.ctor.baseArgs){const parent=classes[cls.base].ctor;checkArgs(parent?.parameters||[],cls.ctor.baseArgs,cls.ctor.baseArgs.map(a=>resolve(a,scope,ctx)),cls.ctor.token,'base')}checkBody(cls.ctor.body,scope,{...ctx,signature:{explicit:true,returnType:'void'}})}
   for(const m of Object.values(cls.methods))if(m.body){const signature={explicit:true,returnType:m.returnType};checkBody(m.body,paramScope(new Map(),m.parameters),{...ctx,signature,...(m.static?{static:true}:{})});if(m.returnType!=='void'&&!returns(m.body))throw failure(m.token,'Toutes les branches doivent retourner une valeur : '+cls.name+'.'+m.name)}
  }
  const program={ok:true,version:2,className,fields,methods,methodSignatures,classes,diagnostics:[],...(Object.keys(enums).length?{enums}:{}),...(genericParams.size?{genericParams:[...genericParams]}:{}),...(externalRefs.size?{externalRefs:Object.fromEntries(externalRefs)}:{})};createWarScriptInstance(program,warScriptStaticApi);return program;
 }catch(error){return {ok:false,fields:[],methods:{},diagnostics:[{severity:'error',line:error.line||1,column:error.column||1,message:error.message}]}}
}
/** Values known before Play (compiler, Inspector): constants and builtins; other API calls give null. */
// Unity values computed without a scene (field initial values, Inspector, compiler).
const offlineUnity=createUnityApi({entity:{id:0,x:0,y:0,w:32,h:32},ctx:{entities:[],mode:'2d'},component:{unityAxes:true},clock:{delta:0,elapsed:0},scripts:null});
export const warScriptStaticApi={unity:offlineUnity,read(){throw Error('Variable initialisée avant sa déclaration.');},call(name,args){return name==='Vector3'||name==='Vector2'||name.startsWith('Mathf.')?warScriptBuiltin(name,args):null}};
function clean(value){if(typeof value==='boolean'||value===null||value===undefined)return value;if(typeof value==='number'&&!Number.isFinite(value))throw Error('Le résultat numérique doit être fini.');if(typeof value==='string'&&value.length>4096)throw Error('Chaîne limitée à 4096 caractères.');if(isScriptObject(value)||isCollectionValue(value)||isPairValue(value)||isNative(value)||isEnum(value)||isQuaternion(value)||isColor(value))return value;if(value&&typeof value==='object'){if(isVector(value)&&!('z' in value))return {x:value.x,y:value.y};if(!['x','y','z'].every(k=>Number.isFinite(value[k])))throw Error('Vector3 invalide.');return {x:value.x,y:value.y,z:value.z}}return value}
/** @param {string} type @param {any} value @param {Record<string,any>} [classes] WS.25 classes of the script */
export function warScriptValue(type,value,classes){
 // The common cases first: a script assigns numbers and booleans all the time.
 if(typeof value==='number'?(type==='float'||type==='int')&&(type==='float'?Number.isFinite(value):Number.isSafeInteger(value)):type==='bool'&&typeof value==='boolean')return value;
 clean(value);if(type==='var')return value;
 if(classes&&Object.hasOwn(classes,type)){if(value===null||isScriptObject(value)&&Object.hasOwn(classes,value.$class)&&isSubclassOf(classes,value.$class,type))return value;throw Error('Valeur incompatible avec '+type+(isScriptObject(value)?' ('+value.$class+')':'')+'.')}
 if(isCollectionType(type)){if(value===null||isCollectionValue(value)&&collectionTypeOf(value)===type)return value;throw Error('Valeur incompatible avec '+type+(isCollectionValue(value)?' ('+collectionTypeOf(value)+')':'')+'.')}
 if(pairTypes(type)){if(isPairValue(value))return value;throw Error('Valeur incompatible avec '+type+'.')}
 if(isCollectionValue(value)||isPairValue(value))throw Error('Une collection ne va pas dans '+type+'.');
 if(isScriptObject(value))throw Error('Un objet '+value.$class+' ne va pas dans '+type+'.');
 if(type==='float'&&typeof value==='number'||type==='int'&&Number.isSafeInteger(value)||type==='bool'&&typeof value==='boolean'||type==='string'&&typeof value==='string')return value;
 // Unity types (Vector2/3, Quaternion, Color, enums, GameObject, components) and other scripts' classes.
 if(!['float','int','bool','string'].includes(type)&&/^[A-Z]/.test(type))return unityValue(type,value);
 throw Error('Valeur incompatible avec '+type+'.');
}
const delegate=v=>v?.$native==='Lambda'||v?.$native==='Delegate';
const delegateList=v=>v===null||v===undefined?[]:v.$native==='Delegate'?v.list:[v];
const binary=(op,a,b)=>{if((op==='+'||op==='-')&&(delegate(a)||delegate(b))&&(a==null||delegate(a))&&(b==null||delegate(b))){let list=delegateList(a).slice();if(op==='+')list.push(...delegateList(b));else for(const x of delegateList(b)){const i=list.lastIndexOf(x);if(i>=0)list.splice(i,1)}if(list.length>64)throw Error('64 méthodes maximum dans un délégué.');return list.length===0?null:list.length===1?list[0]:{$native:'Delegate',list}}const u=unityBinary(op,a,b);if(u!==undefined)return u;const vector=v=>v&&typeof v==='object'&&['x','y','z'].every(k=>Number.isFinite(v[k]));if(['+','-'].includes(op)&&vector(a)&&vector(b))return Object.fromEntries(['x','y','z'].map(k=>[k,binary(op,a[k],b[k])]));if(op==='*'&&vector(b)&&typeof a==='number')[a,b]=[b,a];if(['*','/'].includes(op)&&vector(a)&&typeof b==='number')return Object.fromEntries(['x','y','z'].map(k=>[k,binary(op,a[k],b)]));switch(op){case '+':return clean(typeof a==='string'||typeof b==='string'?text(a)+text(b):number(a)+number(b));case '-':return number(a)-number(b);case '*':return number(a)*number(b);case '/':if(number(b)===0)throw Error('Division par zéro.');return number(a)/b;case '%':if(number(b)===0)throw Error('Modulo par zéro.');return number(a)%b;case '==':return a===b;case '!=':return a!==b;case '<':return number(a)<number(b);case '>':return number(a)>number(b);case '<=':return number(a)<=number(b);case '>=':return number(a)>=number(b);
  // C# bitwise operators on int; & | ^ on bool are the non-short-circuit logical operators.
  case '&':case '|':case '^':if(typeof a==='boolean'&&typeof b==='boolean')return op==='&'?a&&b:op==='|'?a||b:a!==b;return op==='&'?integer(a)&integer(b):op==='|'?integer(a)|integer(b):integer(a)^integer(b);
  case '<<':return integer(a)<<(integer(b)&31);case '>>':return integer(a)>>(integer(b)&31)}};
// try / catch: run-time errors of WarScript map to the C# exception a Unity script expects.
const scriptException=(ex,token)=>{const e=failure(token,ex.$exception+' : '+ex.Message);e.$exception=ex;return e};
const uncatchable=error=>/Budget d’exécution|Profondeur de méthodes|objets créés par appel/.test(String(error?.message));
const exceptionType=message=>/NullReferenceException|Référence nulle|est null/.test(message)?'NullReferenceException':/IndexOutOfRange|Index -?\d+ hors|hors de la chaîne|hors limites/.test(message)?'IndexOutOfRangeException':/Division par zéro|Modulo par zéro/.test(message)?'DivideByZeroException':/Clé absente/.test(message)?'KeyNotFoundException':/Clé déjà présente|ArgumentException/.test(message)?'ArgumentException':/\.Parse|FormatException|n’est pas un nombre/.test(message)?'FormatException':/InvalidCastException/.test(message)?'InvalidCastException':/InvalidOperationException|séquence vide|La collection a changé/.test(message)?'InvalidOperationException':/SwitchExpressionException/.test(message)?'SwitchExpressionException':'Exception';
const asException=error=>error?.$exception??{$exception:exceptionType(String(error?.message)),Message:String(error?.message).replace(/^Ligne \d+[^:]*: /,''),StackTrace:''};
const exceptionMatches=(wanted,actual)=>wanted==='Exception'||wanted===actual||wanted==='SystemException'&&actual!=='Exception'||wanted==='ArgumentException'&&/^Argument/.test(actual);
const integer=value=>{if(!Number.isInteger(value))throw Error('Entier attendu pour & | ^ ~ << >>.');return value};
const text=value=>value&&typeof value==='object'&&value.$exception?value.$exception+': '+value.Message:unityText(value)??(isScriptObject(value)?value.$class:isCollectionValue(value)?collectionTypeOf(value)+'('+(Array.isArray(value.items)?value.items.length:Object.keys(value.items).length)+')':value===null?'null':String(value));
const number=value=>{if(typeof value!=='number'||!Number.isFinite(value))throw Error('Nombre fini attendu.');return value};
// Operations one call (Update, a button, a coroutine step) may run: it stops an endless loop, not a scene with many units.
// A block that declares nothing (no variable, `is` or `out` declaration, local function, lambda or exception) can run on
// the variables around it: copying them for every `if` of every unit cost more than the condition. Read once per block.
/** @type {WeakMap<object,boolean>} */
const declaring=new WeakMap();
const declares=block=>{
 if(!block||typeof block!=='object')return false;const kept=declaring.get(block);if(kept!==undefined)return kept;
 const seen=new Set(),stack=[block];let found=false;
 while(stack.length&&!found){const n=stack.pop();if(!n||typeof n!=='object'||seen.has(n))continue;seen.add(n);
  if(['declare','localFn','lambda','try','out','foreach','for'].includes(n.kind)||n.bind||n.declare){found=true;break}
  for(const [k,v] of Object.entries(n))if(k!=='token'&&v&&typeof v==='object')stack.push(v)}
 declaring.set(block,found);return found;
};
const scopeFor=(block,locals)=>declares(block)?Object.assign(Object.create(null),locals):locals;
const BUDGET=65536;
/** @param {any} program @param {any} api @param {{values?:Record<string,any>,saved?:any,statics?:Record<string,any>|null,staticsOf?:((name:string)=>Record<string,any>|null)|null}} [options] */
export function createWarScriptInstance(program,api,{values={},saved=null,statics=null,staticsOf=null}={}){
 if(!program.ok)throw Error(program.diagnostics[0]?.message||'Script invalide.');
 const fields=Object.create(null),fieldTypes=Object.fromEntries(program.fields.map(f=>[f.name,f.type])),classes=program.classes||{};let budget=BUDGET,callDepth=0,created=0;
 // The reachable-objects guard only re-walks the field graph when a call could have changed it.
 // Only storing an OBJECT can reshape the graph — the walk counts objects, so a scalar, string,
 // boolean or null store leaves the reachable set untouched: guardDirty is set by a field /
 // member / index assignment whose stored value is an object, by a collection call carrying an
 // object argument, and by a native invoke handed a script-owned object (class instance,
 // collection or array) it could store into. Object creation (created) is checked separately.
 // tick() still runs the check unconditionally once per frame, so growth caused by another
 // script, a native call or from outside is caught in the same frame.
 let guardDirty=true;
 const genericNames=new Set(program.genericParams||[]);
 const generic=type=>genericNames.size>0&&typeof type==='string'&&type.split(/[^A-Za-z0-9_]+/).some(w=>genericNames.has(w));
 const typed=(type,value)=>{if(type==='Delegate'){if(value===null||value===undefined||delegate(value))return value??null;throw Error('Un délégué reçoit une lambda ou une méthode.')}if(classes[type]?.struct&&Object.hasOwn(classes,type)){if(value===null||value===undefined)return construct(type,[],null,true);if(isScriptObject(value)&&value.$class===type)return copyStruct(value)}if(Object.hasOwn(enumDefs,type)){const def=enumDefs[type];if(value===null||value===undefined)return userEnumValue(type,def,def.values.includes(0)?0:def.values[0]);if(isEnum(value)&&value.$enum===type){const i=def.members.indexOf(value.value);return i>=0?{$enum:type,value:value.value,index:def.values[i]}:value}if(typeof value==='string'&&def.members.includes(value))return userEnumValue(type,def,def.values[def.members.indexOf(value)]);throw Error(type+' attendu.')}if(generic(type)){clean(value);if(isCollectionType(type)&&value!==null&&!isCollectionValue(value))throw Error('Valeur incompatible avec '+type+'.');return value}return warScriptValue(type,value,classes)};
 // ---- Unity API (MonoBehaviour): scene objects, value types, coroutines and Invoke.
 const U=api.unity||offlineUnity;
 const truthy=v=>U.truthy?U.truthy(v):unityTruthy(v);
 const sharedStatics=statics||(program.$statics??={});
 const staticFields=new Set(program.fields.filter(f=>f.static).map(f=>f.name));
 const enumDefs=program.enums||{};
 const unityResult=r=>r&&typeof r==='object'&&r.$array?createCollection(r.$array+'[]',r.items,typed):r;
 const coroutines=[],invokes=[];let nextCoroutine=1,tickCount=0;
 const unityArgs=(nodes,locals)=>{const outs=[];const args=nodes.map(arg=>{if(arg.kind==='out'){const slot={$out:true,$ref:arg.ref===true,value:arg.ref?evaluate({kind:'read',name:arg.name,token:arg.token},locals):null,node:arg};outs.push(slot);return slot}return evaluate(arg,locals)});return {args,outs}};
 const settleOuts=(outs,locals)=>{for(const slot of outs){const n=slot.node;
   if(n.declare){const v=slot.value===undefined?null:slot.value;locals[n.name]={type:n.type,value:n.type==='var'?v:typed(n.type,v)}}
   else assignName(n.name,slot.value,locals)}};
 const callUnity=(fn,nodes,locals)=>{const {args,outs}=unityArgs(nodes,locals);const r=fn(args);settleOuts(outs,locals);return unityResult(r)};
 const assignName=(name,value,locals)=>{if(Object.hasOwn(locals,name))locals[name].value=typed(locals[name].type,value);else if(staticFields.has(name))sharedStatics[name]=typed(fieldTypes[name],value);else if(Object.hasOwn(fields,name)){const stored=typed(fieldTypes[name],value);fields[name]=stored;if(stored&&typeof stored==='object')guardDirty=true}else api.write(name,value)};
 const readName=(name,locals)=>Object.hasOwn(locals,name)?locals[name].value:staticFields.has(name)?sharedStatics[name]:Object.hasOwn(fields,name)?fields[name]:api.read(name);
 const unityNative=v=>isNative(v)||isVector(v)||isQuaternion(v)||isColor(v)||isEnum(v);
 const otherStatics=name=>{const store=staticsOf?.(name);if(!store)throw Error(name+' : script introuvable dans la scène (ou sans champ static).');return store};
 // ---- WS.25 objects: members, virtual calls, constructors
 const nullRef=name=>Error('Référence nulle : '+name+' sur un objet null (crée-le avec new).');
 const memberInfo=(obj,node,write)=>{
  if(obj===null||obj===undefined)throw nullRef(node.name);
  if(!isScriptObject(obj))throw Error('Pas de membre '+node.name+' sur cette valeur.');
  if(!Object.hasOwn(classes,obj.$class))throw Error('Classe inconnue dans ce script : '+obj.$class);
  const found=findMember(classes,obj.$class,node.name);if(!found)throw Error(obj.$class+' n’a pas de membre '+node.name+'.');
  if(node.dynamic){const p=found.field?.property,access=found.method?found.method.access:p?(write?(p.set??(p.getter?null:'private')):p.get):found.field.access;if(access===null)throw Error('La propriété '+node.name+' est en lecture seule.');if(!canAccess(classes,node.from??null,found.owner,access))throw Error(accessError(node.name,found.owner,access))}
  return found;
 };
 function runMethod(method,self,args){
  if(++callDepth>16){callDepth--;throw Error('Profondeur de méthodes dépassée (16 appels).');}
  try{if(args.length!==method.parameters.length)throw Error('Nombre de paramètres incorrect : '+method.name);
   const locals=Object.create(null);locals.$this={type:method.owner,value:self};method.parameters.forEach((p,i)=>locals[p.name]={type:p.type,value:typed(p.type,clean(args[i]))});
   const result=execute(method.body||[],locals)?.value??null;return method.returnType==='void'?null:typed(method.returnType,result);
  }finally{callDepth--}
 }
 // ---- WS.26 collections
 const literal=(type,items,locals)=>{spend(items[0]?.token);budget-=items.length;return createCollection(type,items.map(item=>item.pair?item.items.map(i=>evaluate(i,locals)):evaluate(item,locals)),typed)};
 const charge=n=>{budget-=n;if(budget<0)throw Error('Budget d’exécution dépassé ('+BUDGET+' opérations).')};
 function getMember(obj,node){
  // int? : HasValue / Value
  if(node.name==='HasValue'&&(obj===null||obj===undefined||typeof obj==='number'||typeof obj==='boolean'||isEnum(obj)||isVector(obj)))return obj!==null&&obj!==undefined;
  if(node.name==='Value'&&!isPairValue(obj)&&(obj===null||obj===undefined||typeof obj==='number'||typeof obj==='boolean'||isEnum(obj)||isVector(obj))){if(obj===null||obj===undefined)throw Error('InvalidOperationException : la valeur nullable n’a pas de valeur (teste HasValue).');return obj}
  if(typeof obj==='string'||isCollectionValue(obj)||isPairValue(obj))return readCollectionMember(obj,node.name);
  if(unityNative(obj))return unityResult(U.get(obj,node.name));
  if(obj&&!isScriptObject(obj)&&typeof obj==='object'&&['x','y','z'].includes(node.name))return obj[node.name];
  const found=memberInfo(obj,node,false);if(found.method)throw Error(node.name+' est une méthode.');
  const getter=found.field.property?.getter;if(getter)return runMethod(classes[found.owner].methods[getter],obj,[]);
  return obj[node.name];
 }

 function setMember(obj,node,value){
  if(unityNative(obj)){U.set(obj,node.name,value);return}
  const found=memberInfo(obj,node,true);if(found.method)throw Error(node.name+' est une méthode.');
  const setter=found.field.property?.setter;if(setter){runMethod(classes[found.owner].methods[setter],obj,[value]);return}
  if(found.field.property?.getter)throw Error('La propriété '+node.name+' est en lecture seule.');
  const stored=typed(found.field.type,value);obj[node.name]=stored;if(stored&&typeof stored==='object')guardDirty=true;
 }
 function callOn(obj,node,args){
  if(typeof obj==='string')return unityResult(callString(obj,node.name,args));
  if(typeof obj==='number'||typeof obj==='boolean')return callNumber(obj,node.name,args);
  if(isCollectionValue(obj)&&!collectionMethod(collectionTypeOf(obj)||'',node.name)&&linqMethod(collectionTypeOf(obj),node.name))return clean(callLinq(obj,node.name,args,{spend:charge,truthy,fallback:defaultValue}));
  if(isCollectionValue(obj)){if(args.some(a=>a&&typeof a==='object'))guardDirty=true;return callCollection(obj,node.name,args,typed,charge)}
  if(unityNative(obj)){if(args.some(a=>a&&typeof a==='object'&&(isScriptObject(a)||isCollectionValue(a)||Array.isArray(a))))guardDirty=true;return unityResult(U.invoke(obj,node.name,args,node.generic))}
  const found=memberInfo(obj,node,false);if(!found.method)throw Error(node.name+' est un champ, pas une méthode.');
  const method=dispatchMethod(classes,obj.$class,node.name);if(!method)throw Error(node.name+' est abstract dans '+obj.$class+'.');
  return runMethod(method,obj,args);
 }
 // Static fields of the script's classes live with the script's statics (shared by its instances), created on first use.
 function classStatic(cls,name){const key=cls+'.'+name;if(!Object.hasOwn(sharedStatics,key)){const f=classes[cls].fields.find(x=>x.name===name);sharedStatics[key]=typed(f.type,f.value?evaluate(f.value,Object.create(null)):null)}return sharedStatics[key]}
 // A struct is copied when assigned, passed or returned (value type, as in C#).
 function copyStruct(v){const out={...v};for(const [k,x] of Object.entries(out))if(isScriptObject(x)&&classes[x.$class]?.struct)out[k]=copyStruct(x);return out}
 function construct(name,args,locals=null,zero=false){
  if(++created>MAX_NEW_PER_RUN)throw Error(MAX_NEW_PER_RUN+' objets créés par appel maximum.');
  if(!Object.hasOwn(classes,name)||classes[name].abstract)throw Error('Impossible de créer un objet '+name+'.');
  const obj={$class:name},scope=Object.create(null);scope.$this={type:name,value:obj};
  for(const cls of classChain(classes,name).reverse())for(const f of cls.fields)if(!f.property?.getter&&!f.static)obj[f.name]=typed(f.type,evaluate(f.value,scope));
  if(!(zero||classes[name].struct&&args.length===0))initialize(name,obj,args);return obj;
 }
 function initialize(name,obj,args){
  if(++callDepth>16){callDepth--;throw Error('Profondeur de méthodes dépassée (16 appels).');}
  try{const cls=classes[name],ctor=cls.ctor,parameters=ctor?.parameters||[];if(args.length!==parameters.length)throw Error('Nombre de paramètres incorrect : new '+name);
   const locals=Object.create(null);locals.$this={type:name,value:obj};parameters.forEach((p,i)=>locals[p.name]={type:p.type,value:typed(p.type,clean(args[i]))});
   if(cls.base)initialize(cls.base,obj,(ctor?.baseArgs||[]).map(a=>evaluate(a,locals)));
   if(ctor)execute(ctor.body,locals);
  }finally{callDepth--}
 }
 const spend=token=>{if(--budget<0)throw failure(token,'Budget d’exécution dépassé ('+BUDGET+' opérations).')};
 function evaluate(node,locals){spend(node.token);try{
  if(node.nullSafe&&node.object){const o=evaluate(node.object,locals);if(o===null||o===undefined)return null;return evaluate({...node,nullSafe:false,object:{kind:'value',value:o,token:node.token}},locals)}
   // Branch order follows the measured node mix of a real scene (reads and binary operators first):
   // kinds are mutually exclusive, so the order changes nothing but the number of comparisons.
  if(node.kind==='value')return node.value;
  if(node.kind==='literal')return node.value!==null&&typeof node.value==='object'?structuredClone(node.value):node.value;
  if(node.kind==='read')return readName(node.name,locals);
  if(node.kind==='binary'){const a=evaluate(node.left,locals);if(node.op==='is'||node.op==='as'){const ok=isScriptObject(a)&&Object.hasOwn(classes,a.$class)&&isSubclassOf(classes,a.$class,node.type);if(node.bind&&ok)locals[node.bind]={type:node.type,value:a};else if(node.bind)locals[node.bind]={type:node.type,value:null};return node.op==='is'?ok:ok?a:null}if(node.op==='&&')return truthy(a)&&truthy(evaluate(node.right,locals));if(node.op==='||')return truthy(a)||truthy(evaluate(node.right,locals));if(node.op==='??')return a??evaluate(node.right,locals);const b=evaluate(node.right,locals);if(['&','|','^'].includes(node.op)&&isEnum(a)&&isEnum(b)&&a.$enum===b.$enum&&Object.hasOwn(enumDefs,a.$enum)){const x=enumNumber(a),y=enumNumber(b);return userEnumValue(a.$enum,enumDefs[a.$enum],node.op==='&'?x&y:node.op==='|'?x|y:x^y)}return clean(binary(node.op,a,b))}
  if(node.kind==='unary'){const v=evaluate(node.value,locals);return node.op==='!'?!truthy(v):node.op==='~'?~integer(v):node.op==='-'?(isVector(v)||isColor(v)?unityBinary('*',v,-1):-number(v)):number(v)}
  if(node.kind==='unityMember')return unityResult(U.get(evaluate(node.object,locals),node.name));
  if(node.kind==='unityInvoke'){const obj=evaluate(node.object,locals);if(isScriptObject(obj)||isCollectionValue(obj))return callOn(obj,node,node.args.map(a=>evaluate(a,locals)));return callUnity(args=>U.invoke(obj,node.name,args,node.generic,args),node.args,locals)}
  if(node.kind==='call'){const args=node.args.map(arg=>evaluate(arg,locals));if(Object.hasOwn(program.methods,node.name)){return invoke(node.name,args)}return unityResult(clean(api.call(node.name,args)))}
  if(node.kind==='index')return readIndex(evaluate(node.object,locals),evaluate(node.index,locals));
  if(node.kind==='member')return getMember(evaluate(node.object,locals),node);
  if(node.kind==='invoke'){const obj=evaluate(node.object,locals);return callOn(obj,node,node.args.map(arg=>evaluate(arg,locals)))}
  if(node.kind==='ternary')return truthy(evaluate(node.condition,locals))?evaluate(node.yes,locals):evaluate(node.no,locals);
  if(node.kind==='this')return locals.$this.value;
  if(node.kind==='unitySelf'||node.kind==='unityStatic')return unityResult(U.read(node.name));
  if(node.kind==='unityCall')return callUnity(args=>{if(node.floats!==undefined)args.floats=node.floats;return U.call(node.name,args,node.generic,args)},node.args,locals);
  if(node.kind==='enumValue')return {...node.value};
  if(node.kind==='new'&&node.collection){const element=arrayElement(node.collection);if(node.size)return createArray(element,evaluate(node.size,locals),defaultValue(element));return literal(node.collection,node.items,locals)}
  if(node.kind==='new')return construct(node.className,node.args.map(arg=>evaluate(arg,locals)));
  if(node.kind==='collection')return literal(node.type,node.items,locals);
  if(node.kind==='cast'){const v=evaluate(node.value,locals);if(node.char&&typeof v==='number')return String.fromCharCode(Math.trunc(v));if(typeof v==='string'&&(node.type==='int'||node.type==='float')){if(v.length!==1)throw Error('InvalidCastException : ('+node.type+') convertit un char ; pour un texte utilise '+node.type+'.Parse(…).');return v.charCodeAt(0)}if(Object.hasOwn(classes,node.type)){if(v===null||isScriptObject(v)&&Object.hasOwn(classes,v.$class)&&isSubclassOf(classes,v.$class,node.type))return v;throw Error('InvalidCastException : impossible de convertir '+(isScriptObject(v)?v.$class:text(v))+' en '+node.type+'.')}if(isEnum(v)&&(node.type==='int'||node.type==='float'))return enumNumber(v);if(Object.hasOwn(enumDefs,node.type)&&typeof v==='number')return userEnumValue(node.type,enumDefs[node.type],Math.trunc(v));if(Object.hasOwn(UNITY_ENUMS,node.type)&&typeof v==='number')return enumFromNumber(node.type,Math.trunc(v));if(node.type==='int')return Math.trunc(number(v));if(node.type==='float')return number(v);if(node.type==='string')return text(v);if(node.type==='bool'){if(typeof v!=='boolean')throw Error('InvalidCastException : bool attendu.');return v}try{return unityValue(node.type,v)}catch{throw Error('InvalidCastException : impossible de convertir en '+node.type+'.')}}
  if(node.kind==='interp')return clean(node.parts.map(part=>typeof part==='string'?part:part.kind==='formatted'?formatValue(evaluate(part.value,locals),part.format,text):text(evaluate(part,locals))).join(''));
  // A lambda keeps its surrounding variables (by reference, like C#).
  if(node.kind==='lambda'){const captured=locals;return {$native:'Lambda',params:(node.params||[]).length,call:(args=[])=>{const scoped=Object.assign(Object.create(null),captured);(node.params||[]).forEach((p,i)=>{scoped[p.name]={type:p.type,value:typed(p.type,clean(args[i]??null))}});if(node.block)return execute(node.block,scoped)?.value??null;return evaluate(node.body,scoped)}}}
  if(node.kind==='methodRef'){const count=program.methodSignatures[node.name].parameters.length;return {$native:'Lambda',name:node.name,params:count,call:(args=[])=>invoke(node.name,args.slice(0,count))}}
  if(node.kind==='localCall'){const fn=readName(node.name,locals);return fn.call(node.args.map(a=>evaluate(a,locals)))}
  if(node.kind==='scriptStatic'){const store=otherStatics(node.script);if(!Object.hasOwn(store,node.name))throw Error(node.script+'.'+node.name+' n’est pas un champ static.');return store[node.name]}
  if(node.kind==='classStatic')return classStatic(node.cls,node.name);
  if(node.kind==='staticInvoke')return runMethod(classes[node.cls].methods[node.method],null,node.args.map(a=>evaluate(a,locals)));
  if(node.kind==='baseInvoke')return runMethod(classes[node.cls].methods[node.name],locals.$this.value,node.args.map(arg=>evaluate(arg,locals)));
  if(node.kind==='textInvoke'){const obj=evaluate(node.object,locals),args=node.args.map(arg=>evaluate(arg,locals));if(isEnum(obj)&&Object.hasOwn(enumDefs,obj.$enum)){const n=enumNumber(obj),o=isEnum(args[0])?enumNumber(args[0]):args[0];switch(node.name){case 'ToString':return obj.value;case 'Equals':return isEnum(args[0])&&args[0].$enum===obj.$enum&&n===o;case 'CompareTo':return n<o?-1:n>o?1:0;case 'HasFlag':return (n&o)===o;case 'GetHashCode':return n}}if(obj===null||obj===undefined)throw Error('NullReferenceException : '+node.name+' sur une chaîne null.');return unityResult(typeof obj==='string'?callString(obj,node.name,args):callNumber(obj,node.name,args))}
  if(node.kind==='linqInvoke'){const obj=evaluate(node.object,locals),args=node.args.map(arg=>evaluate(arg,locals));return clean(callLinq(obj,node.name,args,{spend:charge,truthy,fallback:defaultValue,selected:node.selected}))}
  if(node.kind==='delegateInvoke'){const d=evaluate(node.object,locals);if(d===null||d===undefined)throw Error('NullReferenceException : le délégué est null (aucune méthode abonnée ; utilise ?.Invoke).');const args=node.args.map(a=>evaluate(a,locals));let r=null;for(const fn of d.$native==='Delegate'?d.list.slice():[d]){if(typeof fn?.call!=='function')throw Error('Délégué invalide.');r=fn.call(args)}return r}
  if(node.kind==='switchExpr'){const v=evaluate(node.value,locals);for(const arm of node.arms){let ok=true;if(arm.pattern){const p=evaluate(arm.pattern.value,locals);if(arm.pattern.op==='=='){const u=unityBinary('==',v,p);ok=u!==undefined?u:v===p}else ok=binary(arm.pattern.op,v,p)}if(ok&&arm.guard)ok=truthy(evaluate(arm.guard,locals));if(ok)return evaluate(arm.result,locals)}throw Error('SwitchExpressionException : aucune branche ne correspond à '+text(v)+' (ajoute _ => …).')}
  if(node.kind==='tryGetValue'){const obj=evaluate(node.object,locals);if(obj===null||obj===undefined)throw Error('Référence nulle : le dictionnaire est null.');return callUnity(args=>tryGetValue(obj,args),node.args,locals)}
  if(node.kind==='sysCall')return callUnity(args=>callSystemStatic(node.cls,node.method,args,[],text),node.args,locals);
  if(node.kind==='sysStatic')return readSystemStatic(node.cls,node.name);
  if(node.kind==='vmCall')return vmCall(node.name,node.args.map(a=>evaluate(a,locals)));
  if(node.kind==='newNative'){if(node.type==='WaitUntil'||node.type==='WaitWhile'){const l=evaluate(node.args[0],locals);return {$native:node.type,fn:()=>truthy(l.call([]))}}return U.construct(node.type,node.args.map(a=>evaluate(a,locals)))}
  if(node.kind==='exceptionMember'){const e=evaluate(node.object,locals);if(!e)throw Error('Référence nulle : exception null.');return node.name==='ToString'?text(e):e[node.name]??''}
  if(node.kind==='out')throw Error('out s’utilise dans l’appel d’une méthode Unity.');
 }catch(error){throw error.line?error:failure(node.token,error.message)}}
 // Statements run as a generator so a coroutine can stop at yield return; other methods drain it at once.
 function execute(body,locals){if(!bodyHasYield(body))return execSync(body,locals);const g=exec(body,locals),r=g.next();if(!r.done)throw Error('yield return s’utilise dans une coroutine (IEnumerator).');return r.value}
 // Conservative scan, cached per body array (an AST is shared by every instance of a script):
 // any yield / yieldBreak anywhere in the body tree — nested lambda bodies included, although
 // those run through their own execute() — keeps the generator path. Only a false positive is
 // possible (a lost fast path), never a missed yield.
 const yieldScan=new WeakMap();
 function bodyHasYield(body){let found=yieldScan.get(body);if(found!==undefined)return found;found=false;const seen=new WeakSet(),stack=[body];while(stack.length&&!found){const v=stack.pop();if(!v||typeof v!=='object'||seen.has(v))continue;seen.add(v);if(v.kind==='yield'||v.kind==='yieldBreak'){found=true;break}for(const k in v){const c=v[k];if(c&&typeof c==='object')stack.push(c)}}yieldScan.set(body,found);return found}
 function* exec(body,locals){for(const node of body){spend(node.token);try{
  if(node.kind==='declare')locals[node.name]={type:node.type,value:typed(node.type,evaluate(node.value,locals))};
  else if(node.kind==='assign'&&node.target?.kind==='index'){const coll=evaluate(node.target.object,locals),key=evaluate(node.target.index,locals),v=evaluate(node.value,locals);writeIndex(coll,key,clean(node.op==='='?v:binary(node.op.slice(0,-1),readIndex(coll,key),v)),(t,val)=>{const stored=typed(t,val);if(stored&&typeof stored==='object')guardDirty=true;return stored})}
  else if(node.kind==='foreach'){const source=evaluate(node.source,locals),items=foreachItems(source),tracked=source&&typeof source==='object',version=tracked?collectionVersion(source):0;
   for(const item of items){spend(node.token);const scoped=Object.assign(Object.create(null),locals);scoped[node.name]={type:node.type,value:typed(node.type,item)};const result=yield* exec(node.body,scoped);
    if(tracked&&collectionVersion(source)!==version)throw Error('La collection a changé pendant foreach : parcours une copie (ToArray) ou utilise for.');
    if(result?.control==='break')break;if(result&&!result.control)return result}}
  else if(node.kind==='assign'&&node.target?.kind==='unityMember'){const obj=evaluate(node.target.object,locals),v=evaluate(node.value,locals);U.set(obj,node.target.name,clean(node.op==='='?v:binary(node.op.slice(0,-1),U.get(obj,node.target.name),v)))}
  else if(node.kind==='assign'&&(node.target?.kind==='unityStatic'||node.target?.kind==='unitySelf')){const v=evaluate(node.value,locals);U.write(node.target.name,clean(node.op==='='?v:binary(node.op.slice(0,-1),U.read(node.target.name),v)))}
  else if(node.kind==='assign'&&node.target?.kind==='classStatic'){const {cls,name}=node.target,f=classes[cls].fields.find(x=>x.name===name),old=classStatic(cls,name),v=evaluate(node.value,locals);sharedStatics[cls+'.'+name]=typed(f.type,clean(node.op==='='?v:binary(node.op.slice(0,-1),old,v)))}
  else if(node.kind==='assign'&&node.target?.kind==='scriptStatic'){const store=otherStatics(node.target.script);if(!Object.hasOwn(store,node.target.name))throw Error(node.target.script+'.'+node.target.name+' n’est pas un champ static.');const v=evaluate(node.value,locals);store[node.target.name]=clean(node.op==='='?v:binary(node.op.slice(0,-1),store[node.target.name],v))}
  else if(node.kind==='assign'&&node.target?.kind==='member'){const obj=evaluate(node.target.object,locals),v=evaluate(node.value,locals);setMember(obj,node.target,clean(node.op==='='?v:binary(node.op.slice(0,-1),getMember(obj,node.target),v)))}
  else if(node.kind==='assign'){const v=evaluate(node.value,locals),value=clean(node.op==='='?v:binary(node.op.slice(0,-1),readName(node.name,locals),v));assignName(node.name,value,locals)}
  else if(node.kind==='if'){const block=truthy(evaluate(node.condition,locals))?node.yes:node.no;if(block?.length){const result=yield* exec(block,scopeFor(block,locals));if(result)return result}}
  else if(node.kind==='yield'){const v=evaluate(node.value,locals);yield v}
  else if(node.kind==='yieldBreak')return {value:null};
  else if(node.kind==='switch'){const v=evaluate(node.value,locals);let chosen=node.fallback;
   for(const section of node.sections){if(section.labels.some(label=>{const l=evaluate(label,locals),u=unityBinary('==',v,l);return u!==undefined?u:v===l})){chosen=section;break}}
   if(chosen){const result=yield* exec(chosen.body,Object.assign(Object.create(null),locals));if(result&&result.control!=='break')return result}}
  else if(node.kind==='doWhile'){do{spend(node.token);const result=yield* exec(node.body,Object.assign(Object.create(null),locals));if(result?.control==='break')break;if(result&&!result.control)return result}while(truthy(evaluate(node.condition,locals)))}
  else if(node.kind==='while'||node.kind==='for'){const scoped=Object.assign(Object.create(null),locals);if(node.init)yield* exec([node.init],scoped);while(!node.condition||truthy(evaluate(node.condition,scoped))){spend(node.token);const result=yield* exec(node.body,scopeFor(node.body,scoped));if(result?.control==='break')break;if(result&&!result.control)return result;if(node.update)yield* exec([node.update],scoped)}}
  else if(node.kind==='break'||node.kind==='continue')return {control:node.kind};
  else if(node.kind==='multi')yield* exec(node.list,locals);
  else if(node.kind==='localFn'){const fn=node,scope=locals;locals[node.name]={type:'var',value:{$native:'Lambda',params:fn.parameters.length,call:(args=[])=>{if(++callDepth>16){callDepth--;throw Error('Profondeur de méthodes dépassée (16 appels).')}try{const scoped=Object.assign(Object.create(null),scope);fn.parameters.forEach((p,i)=>{scoped[p.name]={type:p.type,value:typed(p.type,clean(args[i]??null))}});const r=execute(fn.body,scoped)?.value??null;return fn.returnType==='void'?null:typed(fn.returnType,r)}finally{callDepth--}}}}}
  else if(node.kind==='throw'){const ex=node.value.kind==='newException'?{$exception:node.value.type,Message:node.value.args.length?text(evaluate(node.value.args[0],locals)):'Exception of type \''+node.value.type+'\' was thrown.',StackTrace:''}:evaluate(node.value,locals);if(!ex||!ex.$exception)throw Error('throw attend une exception : throw new Exception("message");');throw scriptException(ex,node.token)}
  else if(node.kind==='rethrow'){const ex=locals.$exception?.value;if(!ex)throw Error('throw; s’utilise dans un catch.');throw scriptException(ex,node.token)}
  else if(node.kind==='try'){let result=null,pending=null;
   try{result=yield* exec(node.body,Object.assign(Object.create(null),locals))}
   catch(error){if(uncatchable(error))throw error;const ex=asException(error);let handled=false;
    for(const c of node.catches){if(!exceptionMatches(c.type,ex.$exception))continue;const scoped=Object.assign(Object.create(null),locals);scoped.$exception={type:'Exception',value:ex};if(c.name)scoped[c.name]={type:'var',value:ex};if(c.when&&!truthy(evaluate(c.when,scoped)))continue;handled=true;
     try{result=yield* exec(c.body,scoped)}catch(inner){pending=inner}break}
    if(!handled)pending=error}
   if(node.fin){const r=yield* exec(node.fin,Object.assign(Object.create(null),locals));if(r){if(pending&&uncatchable(pending))throw pending;return r}}
   if(pending)throw pending;if(result)return result}
  else if(node.kind==='return')return {value:node.value?evaluate(node.value,locals):null};
  else evaluate(node.value,locals);
 }catch(error){throw error.line?error:failure(node.token,error.message)}}return null}
 // The same statements without the generator: a body that contains no yield (see bodyHasYield)
 // never suspends, so it runs as plain recursion instead of creating a generator per method
 // call and a sub-generator per nested block. Statement order, budget charges (spend) and
 // result objects are identical to exec, branch for branch.
 function execSync(body,locals){for(const node of body){spend(node.token);try{
  if(node.kind==='declare')locals[node.name]={type:node.type,value:typed(node.type,evaluate(node.value,locals))};
  else if(node.kind==='assign'&&node.target?.kind==='index'){const coll=evaluate(node.target.object,locals),key=evaluate(node.target.index,locals),v=evaluate(node.value,locals);writeIndex(coll,key,clean(node.op==='='?v:binary(node.op.slice(0,-1),readIndex(coll,key),v)),(t,val)=>{const stored=typed(t,val);if(stored&&typeof stored==='object')guardDirty=true;return stored})}
  else if(node.kind==='foreach'){const source=evaluate(node.source,locals),items=foreachItems(source),tracked=source&&typeof source==='object',version=tracked?collectionVersion(source):0;
   for(const item of items){spend(node.token);const scoped=Object.assign(Object.create(null),locals);scoped[node.name]={type:node.type,value:typed(node.type,item)};const result=execSync(node.body,scoped);
    if(tracked&&collectionVersion(source)!==version)throw Error('La collection a changé pendant foreach : parcours une copie (ToArray) ou utilise for.');
    if(result?.control==='break')break;if(result&&!result.control)return result}}
  else if(node.kind==='assign'&&node.target?.kind==='unityMember'){const obj=evaluate(node.target.object,locals),v=evaluate(node.value,locals);U.set(obj,node.target.name,clean(node.op==='='?v:binary(node.op.slice(0,-1),U.get(obj,node.target.name),v)))}
  else if(node.kind==='assign'&&(node.target?.kind==='unityStatic'||node.target?.kind==='unitySelf')){const v=evaluate(node.value,locals);U.write(node.target.name,clean(node.op==='='?v:binary(node.op.slice(0,-1),U.read(node.target.name),v)))}
  else if(node.kind==='assign'&&node.target?.kind==='classStatic'){const {cls,name}=node.target,f=classes[cls].fields.find(x=>x.name===name),old=classStatic(cls,name),v=evaluate(node.value,locals);sharedStatics[cls+'.'+name]=typed(f.type,clean(node.op==='='?v:binary(node.op.slice(0,-1),old,v)))}
  else if(node.kind==='assign'&&node.target?.kind==='scriptStatic'){const store=otherStatics(node.target.script);if(!Object.hasOwn(store,node.target.name))throw Error(node.target.script+'.'+node.target.name+' n’est pas un champ static.');const v=evaluate(node.value,locals);store[node.target.name]=clean(node.op==='='?v:binary(node.op.slice(0,-1),store[node.target.name],v))}
  else if(node.kind==='assign'&&node.target?.kind==='member'){const obj=evaluate(node.target.object,locals),v=evaluate(node.value,locals);setMember(obj,node.target,clean(node.op==='='?v:binary(node.op.slice(0,-1),getMember(obj,node.target),v)))}
  else if(node.kind==='assign'){const v=evaluate(node.value,locals),value=clean(node.op==='='?v:binary(node.op.slice(0,-1),readName(node.name,locals),v));assignName(node.name,value,locals)}
  else if(node.kind==='if'){const block=truthy(evaluate(node.condition,locals))?node.yes:node.no;if(block?.length){const result=execSync(block,scopeFor(block,locals));if(result)return result}}
  else if(node.kind==='yield'){evaluate(node.value,locals);throw Error('yield return s’utilise dans une coroutine (IEnumerator).')}
  else if(node.kind==='yieldBreak')return {value:null};
  else if(node.kind==='switch'){const v=evaluate(node.value,locals);let chosen=node.fallback;
   for(const section of node.sections){if(section.labels.some(label=>{const l=evaluate(label,locals),u=unityBinary('==',v,l);return u!==undefined?u:v===l})){chosen=section;break}}
   if(chosen){const result=execSync(chosen.body,Object.assign(Object.create(null),locals));if(result&&result.control!=='break')return result}}
  else if(node.kind==='doWhile'){do{spend(node.token);const result=execSync(node.body,Object.assign(Object.create(null),locals));if(result?.control==='break')break;if(result&&!result.control)return result}while(truthy(evaluate(node.condition,locals)))}
  else if(node.kind==='while'||node.kind==='for'){const scoped=Object.assign(Object.create(null),locals);if(node.init)execSync([node.init],scoped);while(!node.condition||truthy(evaluate(node.condition,scoped))){spend(node.token);const result=execSync(node.body,scopeFor(node.body,scoped));if(result?.control==='break')break;if(result&&!result.control)return result;if(node.update)execSync([node.update],scoped)}}
  else if(node.kind==='break'||node.kind==='continue')return {control:node.kind};
  else if(node.kind==='multi')execSync(node.list,locals);
  else if(node.kind==='localFn'){const fn=node,scope=locals;locals[node.name]={type:'var',value:{$native:'Lambda',params:fn.parameters.length,call:(args=[])=>{if(++callDepth>16){callDepth--;throw Error('Profondeur de méthodes dépassée (16 appels).')}try{const scoped=Object.assign(Object.create(null),scope);fn.parameters.forEach((p,i)=>{scoped[p.name]={type:p.type,value:typed(p.type,clean(args[i]??null))}});const r=execute(fn.body,scoped)?.value??null;return fn.returnType==='void'?null:typed(fn.returnType,r)}finally{callDepth--}}}}}
  else if(node.kind==='throw'){const ex=node.value.kind==='newException'?{$exception:node.value.type,Message:node.value.args.length?text(evaluate(node.value.args[0],locals)):'Exception of type \''+node.value.type+'\' was thrown.',StackTrace:''}:evaluate(node.value,locals);if(!ex||!ex.$exception)throw Error('throw attend une exception : throw new Exception("message");');throw scriptException(ex,node.token)}
  else if(node.kind==='rethrow'){const ex=locals.$exception?.value;if(!ex)throw Error('throw; s’utilise dans un catch.');throw scriptException(ex,node.token)}
  else if(node.kind==='try'){let result=null,pending=null;
   try{result=execSync(node.body,Object.assign(Object.create(null),locals))}
   catch(error){if(uncatchable(error))throw error;const ex=asException(error);let handled=false;
    for(const c of node.catches){if(!exceptionMatches(c.type,ex.$exception))continue;const scoped=Object.assign(Object.create(null),locals);scoped.$exception={type:'Exception',value:ex};if(c.name)scoped[c.name]={type:'var',value:ex};if(c.when&&!truthy(evaluate(c.when,scoped)))continue;handled=true;
     try{result=execSync(c.body,scoped)}catch(inner){pending=inner}break}
    if(!handled)pending=error}
   if(node.fin){const r=execSync(node.fin,Object.assign(Object.create(null),locals));if(r){if(pending&&uncatchable(pending))throw pending;return r}}
   if(pending)throw pending;if(result)return result}
  else if(node.kind==='return')return {value:node.value?evaluate(node.value,locals):null};
  else evaluate(node.value,locals);
 }catch(error){throw error.line?error:failure(node.token,error.message)}}return null}
 function invoke(name,args=[]){if(++callDepth>16){callDepth--;throw Error('Profondeur de méthodes dépassée (16 appels).');}try{
  const signature=program.methodSignatures?.[name],parameters=signature?.parameters||[],locals=Object.create(null);if(args.length!==parameters.length)throw Error('Nombre de paramètres incorrect : '+name);
  parameters.forEach((p,i)=>locals[p.name]={type:p.type,value:typed(p.type,clean(args[i]))});
  if(signature?.returnType==='IEnumerator')return {$native:'IEnumerator',name,gen:exec(program.methods[name]||[],locals),started:false};
  const result=execute(program.methods[name]||[],locals)?.value??null;return signature&&signature.returnType!=='void'?typed(signature.returnType,result):result;
 }finally{callDepth--}}
 // Saved fields keep shared objects and cycles (WS.25 encoding $id/$ref).
 const restored=saved?restoreWarScriptFields(saved):null;
 const objectField=(type,value)=>(typeof value==='number'||value&&typeof value==='object'&&(typeof value.$prefab==='string'||typeof value.$node==='string'))&&/^[A-Z]/.test(type)&&!['Vector2','Vector3','Quaternion','Color'].includes(type)&&!Object.hasOwn(classes,type)?U.objectField(type,value):value;
 for(const field of program.fields){
  if(field.static){if(!Object.hasOwn(sharedStatics,field.name))sharedStatics[field.name]=typed(field.type,evaluate(field.value,Object.create(null)));continue}
  const value=restored&&Object.hasOwn(restored,field.name)?restored[field.name]:(field.public||field.serialized)&&Object.hasOwn(values,field.name)?objectField(field.type,structuredClone(values[field.name])):evaluate(field.value,Object.create(null));fields[field.name]=typed(field.type,value)}
 // ---- Coroutines (StartCoroutine / yield return) and Invoke, run by tick(dt) after Update.
 const iteratorOf=(value,args=[])=>{if(typeof value==='string'){if(program.methodSignatures?.[value]?.returnType!=='IEnumerator')throw Error('StartCoroutine("'+value+'") : la méthode doit retourner IEnumerator.');return invoke(value,args)}if(!value||value.$native!=='IEnumerator')throw Error('StartCoroutine attend une coroutine : StartCoroutine(MaMethode()).');return value};
 function startCoroutine(value,args){const it=iteratorOf(value,args);if(it.started)throw Error('Cette coroutine est déjà lancée.');it.started=true;if(coroutines.length>=64)throw Error('64 coroutines actives maximum par script.');const co={id:nextCoroutine++,it,wait:null,done:false};coroutines.push(co);resume(co);return {$native:'Coroutine',id:co.id,name:it.name}}
 function waitOf(v){
  if(v===null||v===undefined||typeof v==='number'||typeof v==='boolean'||isNative(v)&&(v.$native==='WaitForFixedUpdate'||v.$native==='WaitForEndOfFrame'))return {kind:'frame'};
  if(isNative(v)&&(v.$native==='WaitForSeconds'||v.$native==='WaitForSecondsRealtime'))return {kind:'seconds',left:v.seconds,real:v.$native==='WaitForSecondsRealtime'};
  if(isNative(v)&&(v.$native==='WaitUntil'||v.$native==='WaitWhile'))return {kind:v.$native,fn:v.fn};
  if(isNative(v)&&v.$native==='IEnumerator'){const child=startCoroutine(v);return {kind:'child',id:child.id}}
  if(isNative(v)&&v.$native==='Coroutine')return {kind:'child',id:v.id};
  throw Error('yield return : null, new WaitForSeconds(…), new WaitUntil(…), une coroutine ou StartCoroutine(…) attendu.')}
 function resume(co){budget=BUDGET;created=0;let r;try{r=co.it.gen.next()}catch(error){co.done=true;throw error}if(r.done){co.done=true;return}co.wait=waitOf(r.value);co.wait.since=tickCount}
 // A wait starts counting on the next frame, as in Unity.
 function ready(co,dt,real){const w=co.wait;if(!w)return true;if(w.since===tickCount)return false;if(w.kind==='frame')return true;
  if(w.kind==='seconds'){w.left-=w.real?real:dt;return w.left<=1e-9}
  if(w.kind==='WaitUntil'){budget=BUDGET;return w.fn()}if(w.kind==='WaitWhile'){budget=BUDGET;return !w.fn()}
  if(w.kind==='child')return !coroutines.some(c=>c.id===w.id&&!c.done);return true}
 function stopCoroutine(value){
  if(typeof value==='string'){for(const c of coroutines)if(c.it.name===value)c.done=true;return null}
  if(isNative(value)&&value.$native==='Coroutine'){const c=coroutines.find(c=>c.id===value.id);if(c)c.done=true;return null}
  if(isNative(value)&&value.$native==='IEnumerator'){for(const c of coroutines)if(c.it===value)c.done=true;return null}
  if(value===null)throw Error('StopCoroutine : référence null.');throw Error('StopCoroutine attend la valeur renvoyée par StartCoroutine, ou le nom de la méthode.')}
 const methodName=v=>{if(typeof v!=='string'||!Object.hasOwn(program.methods,v))throw Error('Méthode introuvable : '+v);if(program.methodSignatures[v].parameters.length)throw Error(v+' ne doit pas avoir de paramètres pour Invoke.');return v};
 function vmCall(name,args){
  if(name==='StartCoroutine')return startCoroutine(args[0],args.slice(1));
  if(name==='StopCoroutine')return stopCoroutine(args[0]);
  if(name==='StopAllCoroutines'){for(const c of coroutines)c.done=true;return null}
  if(name==='Invoke'){invokes.push({name:methodName(args[0]),left:Math.max(0,number(args[1]??0)),rate:null});return null}
  if(name==='InvokeRepeating'){const rate=number(args[2]);if(rate<=0)throw Error('InvokeRepeating : la période doit être supérieure à 0.');invokes.push({name:methodName(args[0]),left:Math.max(0,number(args[1])),rate});return null}
  if(name==='CancelInvoke'){for(let i=invokes.length-1;i>=0;i--)if(!args.length||invokes[i].name===args[0])invokes.splice(i,1);return null}
  if(name==='IsInvoking')return invokes.some(v=>!args.length||v.name===args[0]);
  throw Error(name+' inconnu.')}
 function run(name,args=[]){budget=BUDGET;created=0;const result=invoke(name,args);if(guardDirty||created>0){countReachable(fields);guardDirty=false}if(result&&result.$native==='IEnumerator'&&!result.started)return startCoroutine(result);return result}
 return {fields,program,run,
  /** Advances Invoke timers and coroutines by dt seconds (scaled time); `real` is the unscaled time. */
  tick(dt,real=dt){
   for(const v of invokes.slice()){if(!invokes.includes(v))continue;v.left-=dt;let guard=0;while(v.left<=1e-9&&invokes.includes(v)&&guard++<16){if(v.rate===null)invokes.splice(invokes.indexOf(v),1);else v.left+=v.rate;run(v.name)}}
   for(const co of coroutines.slice()){if(co.done)continue;if(ready(co,dt,real))resume(co)}
   for(let i=coroutines.length-1;i>=0;i--)if(coroutines[i].done)coroutines.splice(i,1);
   tickCount++;
   countReachable(fields);guardDirty=false},
  stopCoroutines(){for(const c of coroutines)c.done=true;coroutines.length=0;invokes.length=0},
  /** Runs a lambda or method this script gave to AddListener, with a fresh budget. */
  callLambda(fn,args=[]){budget=BUDGET;created=0;const r=fn.call(args.slice(0,fn.params??args.length));if(guardDirty||created>0){countReachable(fields);guardDirty=false}return r},
  get pending(){return coroutines.filter(c=>!c.done).length+invokes.length}};
}
/** A new script is a Unity MonoBehaviour (same shape as in Unity; the class name is the file name). @param {string} [name] */
export const warScriptTemplateFor=(name='NewBehaviourScript')=>{const cls=String(name).replace(/\.wls$/i,'').replace(/[^A-Za-z0-9_]/g,'').replace(/^(?=\d)/,'_')||'NewBehaviourScript';return 'using UnityEngine;\nusing System.Collections;\n\npublic class '+cls+' : MonoBehaviour\n{\n    // Start est appelé une fois, avant la première image.\n    void Start()\n    {\n    }\n\n    // Update est appelé à chaque image.\n    void Update()\n    {\n    }\n}\n'};
export const warScriptTemplate=warScriptTemplateFor();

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
  // Character Controller: the preview has no physics; it reports a controller standing on the ground.
  'warai.action':'','warai.role':'','warai.squadId':'','warai.suppression':0,'warai.suppressed':false,'warai.targetId':0,'warai.shotsFired':0,'warai.lineOfSightClear':false,'warai.formation':'none','warai.firingLaneBlocked':false,'warai.patrolIndex':0,'warai.rescueTargetId':0,'warai.rescuing':false,'warai.shotsHit':0,
  'controller.isGrounded':true,'controller.velocity':{x:0,y:0,z:0},'controller.velocity.x':0,'controller.velocity.y':0,'controller.velocity.z':0,'controller.collisionFlags':4
 })[name];
 const api={
  read(name){syncFrom();const value=positionFor(name);if(value===undefined)throw Error('Propriété indisponible en aperçu : '+name);return structuredClone(value);},
  write(name,value){try{return previewWrite(name,value)}finally{syncTo()}},
  call(name,args){try{return previewCall(name,args)}finally{syncTo()}}
 };
 function previewWrite(name,value){
   if(name==='gameObject.activeSelf'||name==='gameObject.active'){state.active=Boolean(value);return;}
   if(name==='transform.position'){if(!isVector(value))throw Error('Vector3 attendu.');state.position={...value};return;}
   for(const [prefix,target] of [['transform.position.',state.position],['transform.rotation.',state.rotation]]){
    if(name.startsWith(prefix)){const axis=name.slice(prefix.length);if(!['x','y','z'].includes(axis))break;target[axis]=number(value);return;}
   }
   emit('write:'+name,[value]);
 }
 function previewCall(name,args){
   syncFrom();
   if(name==='Vector3'||name.startsWith('Mathf.'))return warScriptBuiltin(name,args);
   if(name==='Log'||name==='Debug.Log'){emit('Log',args.map(a=>unityText(a)??a));return null;}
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
   if(name==='gameObject.SetActive'){state.active=Boolean(args[0]);emit(name,args);return null;}
   if(name==='Get'||['Input.GetKey','Input.GetKeyDown','Input.GetAction','Input.GetActionDown','Input.GetActionUp'].includes(name))return name==='Get'?0:false;
   if(name==='Signal'||name==='Set'||name.startsWith('Animator.')||name==='SetLight'){emit('simulated:'+name,args);return null;}
   // Particle System: no game runs in the editor preview, so calls are recorded.
   // Tags (groups): the preview has no scene, so reads give a neutral value.
   if(name.startsWith('Tags.')){emit('simulated:'+name,args);return name==='Tags.Has'?false:name==='Tags.Count'?0:null;}
   if(name.startsWith('Materials.')){emit('simulated:'+name,args);return null;}
   if(name.startsWith('Particles.')){emit('simulated:'+name,args);return null;}
   // WarAI: no Play in the preview, reads give a neutral value.
   if(name.startsWith('WarAI.')){emit('simulated:'+name,args);return ({'WarAI.GetAction':'','WarAI.GetRole':'','WarAI.GetSquadId':'','WarAI.GetTargetId':0,'WarAI.GetSuppression':0,'WarAI.IsSuppressed':false,'WarAI.HasLineOfSight':false,'WarAI.GetShotsFired':0,'WarAI.Suppress':0,'WarAI.GetFormation':'none','WarAI.IsFiringLaneBlocked':false,'WarAI.GetPatrolIndex':0,'WarAI.GetRescueTargetId':0,'WarAI.IsRescuing':false,'WarAI.GetShotsHit':0})[name]??null;}
   if(['Scene.Load','Scene.Unload','Scene.Restart'].includes(name)){emit('simulated:'+name,args);return null;}
   if(['UI.SetText','UI.SetInteractable'].includes(name)){emit('simulated:'+name,args);return null;}
   if(['Audio.Play','Audio.Stop','Audio.SetVolume','Audio.SetSpatial'].includes(name)){emit('simulated:'+name,args);return null;}
   if(name==='Interaction.Find'||name==='Interaction.Distance'){emit('simulated:'+name,args);return name==='Interaction.Find'?0:-1;}
   // WS.22: persistent variables and JSON really run in the preview (in memory); game slots are simulated.
   if(['Save.Game','Save.Load','Save.Exists','Save.DeleteSlot','Save.AutoSave','Save.SlotCount','Save.SlotName','Save.SlotDate','Save.SlotAge'].includes(name)){emit('simulated:'+name,args);return ({'Save.Exists':false,'Save.SlotCount':0,'Save.SlotName':'','Save.SlotDate':'','Save.SlotAge':-1})[name]??null;}
   // WS.23: objects are simulated; Instantiate gives new ids from 1000, Find finds nothing.
   if(PREFAB_SCRIPT_CALLS.includes(name)){emit('simulated:'+name,args);if(name==='Instantiate')return ++previewIds;return ({'Find':0,'FindWithTag':0,'CountWithTag':0,'GameObject.Exists':false,'GameObject.Name':'','GameObject.Position':{x:0,y:0,z:0},'GameObject.Parent':0})[name]??null;}
   if(SOCKET2D_SCRIPT_CALLS.includes(name)){emit('simulated:'+name,args);return ({'Socket.Exists':false,'Socket.Position':{x:0,y:0,z:0},'Socket.X':0,'Socket.Y':0,'Socket.Rotation':0,'Socket.Names':[],'Socket.AttachedTo':0})[name]??null;}
   if(PHYSICS3D_SCRIPT_CALLS.includes(name)){emit('simulated:'+name,args);return ({'controller.Move':4,'controller.SimpleMove':true,'WheelCollider.IsGrounded':true,'WheelCollider.RPM':0})[name]??null;}
   if(EVENT_SCRIPT_CALLS.includes(name)){if(['Events.Emit','Events.SendTo','SendMessage'].includes(name))emit('simulated:'+name,args);return callEventsScript(previewSelf,{},previewComponent,name,args,previewBus);}
   if(name.startsWith('Save.')||name.startsWith('JSON.')){const result=callSaveScript(previewSaveContext,name,args);if(name.startsWith('Save.Set')||name.startsWith('Save.Delete'))emit('simulated:'+name,args);return result;}
   if(name.startsWith('Rigidbody.')){emit('simulated:'+name,args);return name==='Rigidbody.IsGrounded'?false:name==='Rigidbody.GetMass'?1:name.startsWith('Rigidbody.GetVelocity')?0:null;}
   throw Error('API WarScript non simulée : '+name);
 }
 // Unity API in the preview: one object alone at the origin (3D, Unity axes), no physics; Debug.Log is recorded.
 const previewEntity={id:1,name:'PreviewObject',x:0,y:0,w:0,h:0,depth3d:0,elevation3d:0,rotation:0,rotationX3d:0,rotationZ3d:0};
 api.unity=createUnityApi({entity:previewEntity,ctx:{entities:[previewEntity],mode:'3d',keys:new Set(),pressedKeys:new Set(),log:(/** @type {string} */message)=>emit('Log',[message])},component:{unityAxes:true},clock:{get delta(){return deltaTime},get elapsed(){return state.time}},scripts:null});
 const syncTo=()=>toEntity(),syncFrom=()=>fromEntity();
 const toEntity=()=>{previewEntity.x=state.position.x*64;previewEntity.elevation3d=state.position.y;previewEntity.y=state.position.z*64;previewEntity.rotationX3d=state.rotation.x;previewEntity.rotation=state.rotation.y;previewEntity.rotationZ3d=state.rotation.z};
 const fromEntity=()=>{state.position={x:previewEntity.x/64,y:previewEntity.elevation3d,z:previewEntity.y/64};state.rotation={x:previewEntity.rotationX3d,y:previewEntity.rotation,z:previewEntity.rotationZ3d};state.active=previewEntity.enabled!==false&&state.active};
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
   instance.tick(deltaTime);
   deliver();
   if(Object.hasOwn(compiled.methods,'LateUpdate'))instance.run('LateUpdate');
  }
  state.time=frames*deltaTime;fromEntity();
  return {ok:true,diagnostics:[],logs,fields:snapshotWarScriptFields(instance.fields),state,frames,overflow,simulated:true};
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
