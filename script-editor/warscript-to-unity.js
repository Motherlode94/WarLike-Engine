// @ts-nocheck
// WarScript → Unity C# (UnityEngine). WarScript in the Unity style is already C#: this printer rewrites the
// checked AST as a MonoBehaviour that Unity compiles, and maps the historical WarLike API (Log, Move,
// Save.*…) to Unity where an exact equivalent exists. Anything else is a diagnostic, never a silent no-op.
import {compileWarScript} from './warscript.js';

const KEYWORDS=new Set(('abstract as base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while').split(' '));
const LIFECYCLE=new Set(['Awake','Start','Update','FixedUpdate','LateUpdate','OnEnable','OnDisable','OnDestroy','OnCollisionEnter','OnCollisionStay','OnCollisionExit','OnTriggerEnter','OnTriggerStay','OnTriggerExit','OnCollisionEnter2D','OnCollisionStay2D','OnCollisionExit2D','OnTriggerEnter2D','OnTriggerStay2D','OnTriggerExit2D']);
// Historical reads → Unity.
const READS={
 'Time.deltaTime':'Time.deltaTime','Time.fixedDeltaTime':'Time.fixedDeltaTime','Time.time':'Time.time',
 'transform.position':'transform.position','transform.position.x':'transform.position.x','transform.position.y':'transform.position.y','transform.position.z':'transform.position.z',
 'transform.rotation.x':'transform.eulerAngles.x','transform.rotation.y':'transform.eulerAngles.y','transform.rotation.z':'transform.eulerAngles.z',
 enabled:'enabled',isActiveAndEnabled:'isActiveAndEnabled','gameObject.activeSelf':'gameObject.activeSelf','gameObject.active':'gameObject.activeSelf','gameObject.name':'gameObject.name',
 'light.intensity':'GetComponent<Light>().intensity','light.enabled':'GetComponent<Light>().enabled','sprite.flipX':'GetComponent<SpriteRenderer>().flipX','sprite.flipY':'GetComponent<SpriteRenderer>().flipY',
 'sprite.enabled':'GetComponent<SpriteRenderer>().enabled','sprite.opacity':'GetComponent<SpriteRenderer>().color.a','mesh.visible':'GetComponent<Renderer>().enabled',
 'camera.fieldOfView':'GetComponent<Camera>().fieldOfView','camera.orthographicSize':'GetComponent<Camera>().orthographicSize',
 'controller.isGrounded':'GetComponent<CharacterController>().isGrounded','controller.velocity':'GetComponent<CharacterController>().velocity'
};
const WRITES={enabled:'enabled','light.intensity':'GetComponent<Light>().intensity','light.enabled':'GetComponent<Light>().enabled','sprite.flipX':'GetComponent<SpriteRenderer>().flipX','sprite.flipY':'GetComponent<SpriteRenderer>().flipY','sprite.enabled':'GetComponent<SpriteRenderer>().enabled','mesh.visible':'GetComponent<Renderer>().enabled','camera.fieldOfView':'GetComponent<Camera>().fieldOfView','camera.orthographicSize':'GetComponent<Camera>().orthographicSize'};
const str=s=>'"'+String(s).replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\n/g,'\\n').replace(/\r/g,'\\r').replace(/\t/g,'\\t')+'"';
const num=(v,float)=>{if(!Number.isFinite(v))return '0';const t=String(v);return float||!Number.isInteger(v)?(t.includes('e')?t:t)+'f':t};

/**
 * @param {string} source WarScript
 * @param {{className?:string,mode?:'2d'|'3d'}} [options] className when the script has no class; mode for the historical Rotate(angle)
 * @returns {{ok:boolean,source:string,className:string|null,diagnostics:any[],warnings:any[]}}
 */
export function convertWarScriptToUnity(source,{className='ConvertedWarScript',mode='2d'}={}){
 const ast=compileWarScript(source);
 if(!ast.ok)return {ok:false,source:'',className:null,diagnostics:ast.diagnostics,warnings:[]};
 const errors=[],warnings=[],usings=new Set(['UnityEngine']);
 const at=node=>({line:node?.token?.line||node?.line||1,column:node?.token?.column||node?.column||1});
 const fail=(node,message)=>{errors.push({severity:'error',...at(node),message});return '/* ? */'};
 const warn=(node,message)=>warnings.push({severity:'warning',...at(node),message});
 const name=ast.className||className;
 if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)||KEYWORDS.has(name))return {ok:false,source:'',className:null,diagnostics:[{severity:'error',line:1,column:1,message:'Nom de classe C# invalide : '+name}],warnings:[]};
 const fieldNames=new Set(ast.fields.map(f=>f.name)),methods=new Set(Object.keys(ast.methods));
 // ---- types ----------------------------------------------------------------------------------------------
 const type=(t,rawType)=>{const v=rawType||t;if(/\b(List|Dictionary)</.test(v))usings.add('System.Collections.Generic');if(/^(Action|Func)\b/.test(v))usings.add('System');if(v==='IEnumerator')usings.add('System.Collections');return v};
 const typeOf=(n)=>type(n.type,n.rawType);
 // ---- expressions ------------------------------------------------------------------------------------------
 const P={'??':1,'||':2,'&&':3,'|':4,'^':5,'&':6,'==':7,'!=':7,'<':8,'>':8,'<=':8,'>=':8,is:8,as:8,'<<':9,'>>':9,'+':10,'-':10,'*':11,'/':11,'%':11};
 const args=(list,scope)=>'('+list.map(a=>expr(a,scope)).join(', ')+')';
 const gen=n=>n.generic?'<'+type(n.generic)+'>':'';
 function literal(n){
  const v=n.value;if(n.isDefault)return n.defaultType?'default('+n.defaultType+')':'default';
  if(v===null)return 'null';if(typeof v==='boolean')return String(v);if(typeof v==='string')return str(v);
  if(typeof v==='number')return num(v,n.token?.float);
  if(v&&typeof v==='object'&&'x' in v)return v.x===0&&v.y===0&&v.z===0?'Vector3.zero':'new Vector3('+[v.x,v.y,v.z??0].map(x=>num(x,true)).join(', ')+')';
  return fail(n,'Littéral non convertible.');
 }
 function legacyRead(n){if(Object.hasOwn(READS,n.name)){if(n.name.startsWith('transform.rotation.'))warn(n,n.name+' devient transform.eulerAngles : angles en degrés.');return READS[n.name]}
  if(n.name==='collision.otherName'||n.name==='trigger.otherName')return fail(n,n.name+' : ajoute un paramètre au message ('+(n.name.startsWith('collision')?'Collision2D collision':'Collider2D other')+') et lis son .gameObject.name.');
  return fail(n,'Propriété WarLike sans équivalent Unity : '+n.name)}
 function legacyCall(n,scope){
  const a=n.args.map(x=>expr(x,scope)),A='('+a.join(', ')+')',N=n.name;
  if(N==='Log'||N==='Debug.Log')return 'Debug.Log'+A;
  if(N==='Vector3'||N==='Vector2')return 'new '+N+A;
  if(N.startsWith('Mathf.'))return N+A;
  if(N==='Move'||N==='transform.Translate'){warn(n,N+' : l’ancien repère WarLike (y vers le bas en 2D) diffère de celui d’Unity ; vérifie le sens du mouvement.');return 'transform.Translate'+A}
  if((N==='Rotate'||N==='transform.Rotate')&&a.length===1)warn(n,'Rotate(angle) : tourne autour de l’axe '+(mode==='3d'?'Y (3D)':'Z (2D)')+' ; l’ancien repère WarLike 2D tourne dans le sens horaire.');
  if(N==='Rotate'||N==='transform.Rotate')return a.length===1?(mode==='3d'?'transform.Rotate(0f, '+a[0]+', 0f)':'transform.Rotate(0f, 0f, '+a[0]+')'):'transform.Rotate'+A;
  if(N==='Input.GetKey'||N==='Input.GetKeyDown')return N+A;
  if(N==='gameObject.SetActive')return N+A;
  if(N==='SetVisible')return 'GetComponent<Renderer>().enabled = '+a[0];
  if(N==='SetLight')return 'GetComponent<Light>().enabled = '+a[0];
  if(N.startsWith('Animator.')){const m=N.slice(9);if(m==='SetSpeed')return 'GetComponent<Animator>().speed = '+a[0];if(m==='GetSpeed')return 'GetComponent<Animator>().speed';if(m==='IsName')return 'GetComponent<Animator>().GetCurrentAnimatorStateInfo(0).IsName'+A;if(m==='GetNormalizedTime')return 'GetComponent<Animator>().GetCurrentAnimatorStateInfo(0).normalizedTime';if(m==='IsInTransition')return 'GetComponent<Animator>().IsInTransition(0)';if(m==='StringToHash')return 'Animator.StringToHash'+A;if(m==='GetLayerCount')return 'GetComponent<Animator>().layerCount';if(m==='GetParameterCount')return 'GetComponent<Animator>().parameterCount';const cs={GetCurrentStateInfo:'GetCurrentAnimatorStateInfo',GetNextStateInfo:'GetNextAnimatorStateInfo',GetTransitionInfo:'GetAnimatorTransitionInfo',GetCurrentClipInfo:'GetCurrentAnimatorClipInfo',GetNextClipInfo:'GetNextAnimatorClipInfo',GetCurrentClipInfoCount:'GetCurrentAnimatorClipInfoCount',GetNextClipInfoCount:'GetNextAnimatorClipInfoCount'}[m];if(m==='GetParameters')return 'GetComponent<Animator>().parameters';{const prop={GetDeltaPosition:'deltaPosition',GetDeltaRotation:'deltaRotation',GetVelocity:'velocity',GetAngularVelocity:'angularVelocity',GetEnabled:'enabled',GetApplyRootMotion:'applyRootMotion',GetKeepStateOnDisable:'keepAnimatorStateOnDisable',GetUpdateMode:'updateMode'}[m];if(prop)return 'GetComponent<Animator>().'+prop;const set={SetEnabled:'enabled',SetApplyRootMotion:'applyRootMotion',SetKeepStateOnDisable:'keepAnimatorStateOnDisable'}[m];if(set)return 'GetComponent<Animator>().'+set+' = '+a[0];if(/^(Set|Get)IK(Hint)?(Position|Rotation)(Weight)?$/.test(m)){const kind=m.includes('Hint')?'AvatarIKHint':'AvatarIKGoal';const first=String(a[0]??'').replace(/"/g,'');return 'GetComponent<Animator>().'+m+'('+[kind+'.'+first,...a.slice(1)].join(', ')+')'}if(m==='SetUpdateMode')return 'GetComponent<Animator>().updateMode = AnimatorUpdateMode.'+String(a[0]).replace(/"/g,'');if(m==='SetCullingMode')return 'GetComponent<Animator>().cullingMode = AnimatorCullingMode.'+String(a[0]).replace(/"/g,'');if(m==='GetCullingMode')return 'GetComponent<Animator>().cullingMode';}if(cs)return 'GetComponent<Animator>().'+cs+(A==='()'?'(0)':A);return 'GetComponent<Animator>().'+m+A}
  if(N==='Audio.Play'||N==='Audio.Stop')return 'GetComponent<AudioSource>().'+N.slice(6)+'()';
  if(N==='Audio.SetVolume')return 'GetComponent<AudioSource>().volume = '+a[0];
  if(N==='Audio.SetSpatial')return 'GetComponent<AudioSource>().spatialBlend = '+a[0]+' ? 1f : 0f';
  if(['Particles.Play','Particles.Stop','Particles.Pause','Particles.Clear'].includes(N))return 'GetComponent<ParticleSystem>().'+N.slice(10)+'()';
  if(N==='Particles.Emit')return 'GetComponent<ParticleSystem>().Emit'+A;
  if(['Particles.IsPlaying','Particles.IsPaused','Particles.IsStopped','Particles.GetParticleCount'].includes(N))return 'GetComponent<ParticleSystem>().'+({ 'Particles.IsPlaying':'isPlaying','Particles.IsPaused':'isPaused','Particles.IsStopped':'isStopped','Particles.GetParticleCount':'particleCount'}[N]);
  if(N==='Scene.Load'){usings.add('UnityEngine.SceneManagement');warn(n,'Scene.Load : Unity charge la scène par son nom ou son index de build.');return 'SceneManager.LoadScene'+A}
  if(N==='Scene.Restart'){usings.add('UnityEngine.SceneManagement');return 'SceneManager.LoadScene(SceneManager.GetActiveScene().buildIndex)'}
  if(/^Save\.(Set|Get)(Int|Float|String)$/.test(N))return 'PlayerPrefs.'+N.slice(5)+A;
  if(N==='Save.SetBool')return 'PlayerPrefs.SetInt('+a[0]+', '+a[1]+' ? 1 : 0)';
  if(N==='Save.GetBool')return '(PlayerPrefs.GetInt('+a[0]+', '+a[1]+' ? 1 : 0) == 1)';
  if(['Save.HasKey','Save.DeleteKey','Save.DeleteAll'].includes(N))return 'PlayerPrefs.'+N.slice(5)+A;
  if(N==='controller.Move')return 'GetComponent<CharacterController>().Move(new Vector3'+A+')';
  if(N==='controller.SimpleMove')return 'GetComponent<CharacterController>().SimpleMove(new Vector3('+a[0]+', 0f, '+a[1]+'))';
  if(N==='SendMessage'&&a.length>=2)return fail(n,'SendMessage(id, …) : en Unity, récupère l’objet puis appelle obj.SendMessage("Méthode").');
  return fail(n,'API WarLike sans équivalent Unity : '+N+(N.startsWith('Events.')?' (utilise des C# events ou UnityEvent)':N.startsWith('Save.')?' (PlayerPrefs couvre les variables simples)':['Get','Set','Signal'].includes(N)?' (utilise un champ static ou un ScriptableObject)':''));
 }
 function wrap(child,parentP,right){const s=expr(child);if(child.kind==='binary'&&(P[child.op]<parentP||right&&P[child.op]===parentP)||child.kind==='ternary'||child.kind==='lambda')return '('+s+')';return s}
 function expr(n,scope){
  if(!n)return '';
  switch(n.kind){
   case 'literal':return literal(n);
   case 'read':{if(n.name.includes('.')&&!fieldNames.has(n.name.split('.')[0])&&!scope?.has?.(n.name.split('.')[0]))return legacyRead(n);return n.name}
   case 'this':return 'this';
   case 'member':case 'unityMember':return wrapPrimary(n.object)+dot(n)+n.name;
   case 'invoke':case 'unityInvoke':case 'textInvoke':return wrapPrimary(n.object)+dot(n)+n.name+gen(n)+args(n.args,scope);
   case 'linqInvoke':usings.add('System.Linq');return wrapPrimary(n.object)+dot(n)+n.name+args(n.args,scope);
   case 'tryGetValue':return wrapPrimary(n.object)+'.TryGetValue'+args(n.args,scope);
   case 'sysCall':if(n.cls==='Math')usings.add('System');return n.cls+'.'+n.method+args(n.args,scope);
   case 'sysStatic':if(n.cls==='Math')usings.add('System');return n.cls+'.'+n.name;
   case 'enumValue':return n.type+'.'+n.value.value;
   case 'exceptionMember':return wrapPrimary(n.object)+'.'+(n.name==='ToString'?'ToString()':n.name);
   case 'localCall':return n.name+args(n.args,scope);
   case 'delegateInvoke':return wrapPrimary(n.object)+dot(n)+'Invoke'+args(n.args,scope);
   case 'classStatic':return n.cls+'.'+n.name;
   case 'staticInvoke':return n.cls+'.'+n.method+args(n.args,scope);
   case 'switchExpr':return wrapPrimary(n.value)+' switch { '+n.arms.map(a=>(a.pattern?(a.pattern.op==='=='?'':a.pattern.op+' ')+expr(a.pattern.value):'_')+(a.guard?' when '+expr(a.guard):'')+' => '+expr(a.result)).join(', ')+' }';
   case 'baseInvoke':return 'base.'+n.name+args(n.args,scope);
   case 'unitySelf':case 'unityStatic':return n.name;
   case 'scriptStatic':return n.script+'.'+n.name;
   case 'unityCall':case 'vmCall':return n.name+gen(n)+args(n.args,scope);
   case 'call':{const acc=ast.methodSignatures[n.name]?.accessor;if(acc)return n.name.startsWith('get_')?acc:acc+' = '+expr(n.args[0],scope);if(methods.has(n.name))return n.name+gen(n)+args(n.args,scope);return legacyCall(n,scope)}
   case 'newNative':return 'new '+n.type+args(n.args,scope);
   case 'new':{
    if(n.collection){const t=type(n.collection,n.rawType);if(n.size)return 'new '+t.replace(/\[\]$/,'')+'['+expr(n.size)+']';return 'new '+t+(t.endsWith('[]')?'':'()')+(n.items?.length||t.endsWith('[]')?' { '+items(n.collection,n.items)+' }':'')}
    return 'new '+n.className+(n.typeArgs||'')+args(n.args,scope)}
   case 'collection':return 'new '+type(n.type)+(String(n.type).endsWith('[]')?'':'()')+' { '+items(n.type,n.items)+' }';
   case 'index':return wrapPrimary(n.object)+'['+expr(n.index)+']';
   case 'unary':return n.op+wrapUnary(n.value);
   case 'binary':{if(n.op==='is'||n.op==='as')return wrap(n.left,8)+' '+n.op+' '+n.type;return wrap(n.left,P[n.op])+' '+n.op+' '+wrap(n.right,P[n.op],true)}
   case 'ternary':return wrap(n.condition,1)+' ? '+expr(n.yes)+' : '+expr(n.no);
   case 'cast':return '('+n.type+')'+wrapUnary(n.value);
   case 'interp':return '$"'+n.parts.map(p=>typeof p==='string'?p.replace(/\\/g,'\\\\').replace(/"/g,'\\"').replace(/\{/g,'{{').replace(/\}/g,'}}').replace(/\n/g,'\\n'):(p.kind==='formatted'?'{'+(p.value.kind==='ternary'?'('+expr(p.value)+')':expr(p.value))+':'+p.format+'}':'{'+(p.kind==='ternary'?'('+expr(p)+')':expr(p))+'}')).join('')+'"';
   case 'lambda':{const ps=(n.params||[]).map(p=>p.type==='var'?p.name:type(p.type,p.rawType)+' '+p.name),head=ps.length===1&&!ps[0].includes(' ')?ps[0]:'('+ps.join(', ')+')';return head+' => '+(n.block?'{ '+n.block.map(x=>statement(x,0)).join(' ')+' }':expr(n.body))}
   case 'out':return 'out '+(n.declare?(n.type==='var'&&!n.rawType?'var':typeOf(n))+' ':'')+n.name;
   default:return fail(n,'Expression non convertible : '+n.kind);
  }
 }
 const dot=n=>n.nullSafe?'?.':'.';
 const wrapPrimary=n=>['binary','ternary','unary','cast','lambda'].includes(n.kind)?'('+expr(n)+')':n.kind==='literal'&&typeof n.value==='number'&&n.value<0?'('+expr(n)+')':expr(n);
 const wrapUnary=n=>['binary','ternary','lambda'].includes(n.kind)?'('+expr(n)+')':expr(n);
 function items(t,list){const pair=/^Dictionary</.test(t);return (list||[]).map(i=>pair&&i.kind==='collection'?'{ '+i.items.map(x=>expr(x)).join(', ')+' }':expr(i)).join(', ')}
 // ---- statements -----------------------------------------------------------------------------------------
 const pad=d=>'    '.repeat(d);
 function target(n){
  const t=n.target;if(!t||t.kind==='read'&&!t.name.includes('.'))return {text:n.name};
  if(t.kind==='read'){
   const name=t.name,first=name.split('.')[0];if(fieldNames.has(first))return {text:name};
   const axis=/^transform\.(position|rotation)\.([xyz])$/.exec(name);
   if(axis)return {axis:axis[2],prop:axis[1]==='position'?'transform.position':'transform.eulerAngles'};
   if(name==='transform.position')return {text:'transform.position'};
   if(name==='gameObject.active'||name==='gameObject.activeSelf')return {setActive:true};
   if(Object.hasOwn(WRITES,name))return {text:WRITES[name]};
   return {text:fail(n,'Propriété WarLike non modifiable en Unity : '+name)};
  }
  return {text:expr(t)};
 }
 function statement(n,d){
  const P0=pad(d);
  switch(n.kind){
   case 'declare':return P0+(n.constant?'const ':'')+(n.type==='var'&&!n.rawType?'var':typeOf(n))+' '+n.name+' = '+expr(n.value)+';'; // a C# local must be assigned before use: keep WarScript's default
   case 'assign':{
    const t=target(n),op=n.op==='++'||n.op==='--'?null:n.op,value=op?expr(n.value):null;
    // transform.position.x += 1 does not compile in Unity (a struct copy): rebuild the vector.
    if(t.axis){const v=t.prop,cur=v+'.'+t.axis,next=op==='='?value:op?cur+' '+op.slice(0,-1)+' '+wrap(n.value,11):cur+(n.op==='++'?' + 1f':' - 1f');const parts=['x','y','z'].map(k=>k===t.axis?next:v+'.'+k);return P0+v+' = new Vector3('+parts.join(', ')+');'}
    if(t.setActive)return P0+'gameObject.SetActive('+value+');';
    if(!op)return P0+t.text+n.op+';';
    return P0+t.text+' '+op+' '+value+';';
   }
   case 'expression':return P0+expr(n.value)+';';
   case 'multi':return P0+(n.list[0].type==='var'&&!n.list[0].rawType?'var':typeOf(n.list[0]))+' '+n.list.map(x=>x.name+(x.value&&!x.value.implicit?' = '+expr(x.value):'')).join(', ')+';';
   case 'throw':usings.add('System');return P0+'throw '+(n.value.kind==='newException'?'new '+n.value.type+args(n.value.args):expr(n.value))+';';
   case 'rethrow':return P0+'throw;';
   case 'try':{usings.add('System');let t=P0+'try\n'+block(n.body,d);for(const c of n.catches)t+='\n'+P0+'catch ('+c.type+(c.name?' '+c.name:'')+')'+(c.when?' when ('+expr(c.when)+')':'')+'\n'+block(c.body,d);if(n.fin)t+='\n'+P0+'finally\n'+block(n.fin,d);return t}
   case 'localFn':return P0+type(n.returnType)+' '+n.name+'('+params(n.parameters)+')\n'+block(n.body,d);
   case 'return':return P0+'return'+(n.value?' '+expr(n.value):'')+';';
   case 'break':case 'continue':return P0+n.kind+';';
   case 'yield':return P0+'yield return '+expr(n.value)+';';
   case 'yieldBreak':return P0+'yield break;';
   case 'if':{let out=P0+'if ('+expr(n.condition)+')\n'+block(n.yes,d);if(n.no?.length){if(n.no.length===1&&n.no[0].kind==='if')out+='\n'+P0+'else '+statement(n.no[0],d).trimStart();else out+='\n'+P0+'else\n'+block(n.no,d)}return out}
   case 'while':return P0+'while ('+expr(n.condition)+')\n'+block(n.body,d);
   case 'doWhile':return P0+'do\n'+block(n.body,d)+'\n'+P0+'while ('+expr(n.condition)+');';
   case 'for':{const init=n.init?statement(n.init,0).replace(/;$/,''):'',update=n.update?statement(n.update,0).replace(/;$/,''):'';return P0+'for ('+init+'; '+(n.condition?expr(n.condition):'')+'; '+update+')\n'+block(n.body,d)}
   case 'foreach':return P0+'foreach ('+(n.type==='var'&&!n.rawType?'var':typeOf(n))+' '+n.name+' in '+expr(n.source)+')\n'+block(n.body,d);
   case 'switch':{const lines=[P0+'switch ('+expr(n.value)+')',P0+'{'];
    for(const sec of n.sections){for(const l of sec.labels)lines.push(pad(d+1)+'case '+expr(l)+':');if(sec===n.fallback)lines.push(pad(d+1)+'default:');
     const body=sec.body.map(x=>statement(x,d+2));const last=sec.body.at(-1);if(!last||!['break','return','continue','yieldBreak'].includes(last.kind))body.push(pad(d+2)+'break;');lines.push(...body)}
    lines.push(P0+'}');return lines.join('\n')}
   default:return P0+fail(n,'Instruction non convertible : '+n.kind)+';';
  }
 }
 const params=list=>list.map(p=>(p.params?'params ':'')+typeOf(p)+' '+p.name+(p.default?' = '+expr(p.default):'')).join(', ');
 const block=(body,d)=>[pad(d)+'{',...body.map(x=>statement(x,d+1)),pad(d)+'}'].join('\n');
 // ---- fields, methods, classes ----------------------------------------------------------------------------
 const out=[];
 const attributes=f=>{const a=[];if(f.header)a.push('[Header('+str(f.header)+')]');if(f.space&&!f.header)a.push('[Space]');if(f.tooltip)a.push('[Tooltip('+str(f.tooltip)+')]');if(f.range)a.push('[Range('+num(f.range[0],true)+', '+num(f.range[1],true)+')]');if(typeof f.min==='number')a.push('[Min('+num(f.min,true)+')]');if(f.textArea)a.push('[TextArea]');if(f.hidden)a.push('[HideInInspector]');if(f.serialized&&!f.public&&!f.hidden)a.push('[SerializeField]');return a};
 const initial=f=>{const v=f.value;if(!v||v.implicit)return '';return ' = '+expr(v)};
 for(const f of ast.fields){
  if(f.persist)warn(f,'[Persist] '+f.name+' : Unity n’a pas d’équivalent automatique ; sauvegarde la valeur avec PlayerPrefs.');
  if(f.type==='var'&&!f.rawType)fail(f,'Le champ '+f.name+' doit avoir un type explicite en C#.');
  for(const a of attributes(f))out.push(pad(1)+a);
  const access=f.public||f.hidden?'public':'private',mods=[access,f.constant?'const':f.static?'static':'',f.readonly&&!f.constant?'readonly':''].filter(Boolean).join(' ');
  if(f.property)out.push(pad(1)+mods+' '+typeOf(f)+' '+f.name+' { get; '+(f.readonlyOutside?'private ':'')+'set; }'+initial(f).replace(/^ = (.*)$/,' = $1;'));
  else out.push(pad(1)+mods+' '+typeOf(f)+' '+f.name+initial(f)+';');
 }
 if(ast.fields.length)out.push('');
 // Enums of the script.
 for(const [e,def] of Object.entries(ast.enums||{})){if(def.flags){usings.add('System');out.push(pad(1)+'[Flags]')}out.push(pad(1)+'public enum '+e+' { '+def.members.map((m,i)=>m+' = '+def.values[i]).join(', ')+' }','')}
 // Computed properties (get_X / set_X).
 const props={};for(const [m,sig] of Object.entries(ast.methodSignatures))if(sig.accessor)(props[sig.accessor]??={type:sig.returnType,static:sig.static})[m.startsWith('get_')?'get':'set']=m;
 for(const [p,info] of Object.entries(props)){const t=ast.methodSignatures[info.get].returnType;out.push(pad(1)+'public '+type(t)+' '+p,pad(1)+'{');if(info.get)out.push(pad(2)+'get',block(ast.methods[info.get],2));if(info.set)out.push(pad(2)+'set',block(ast.methods[info.set],2));out.push(pad(1)+'}','')}
 for(const [m,body] of Object.entries(ast.methods)){
  const sig=ast.methodSignatures[m];if(sig.accessor)continue;const returnType=sig.explicit?type(sig.returnType,sig.rawReturn):'void';
  const paramText=params(sig.parameters);
  const head=(LIFECYCLE.has(m)?'':'public ')+(sig.static?'static ':'')+returnType+' '+m+(sig.typeParams?'<'+sig.typeParams.join(', ')+'>':'')+'('+paramText+')'+(sig.where?' '+sig.where:'');
  out.push(pad(1)+head,block(body,1),'');
 }
 const classes=Object.values(ast.classes||{}).map(cls=>{
  const lines=[];
  if(cls.isInterface){lines.push('public interface '+cls.name+(cls.base?' : '+cls.base:''),'{');for(const m of Object.values(cls.methods))lines.push(pad(1)+type(m.returnType,m.rawReturn)+' '+m.name+'('+params(m.parameters)+');');lines.push('}','');return lines.join('\n')}
  const parents=[...(cls.base?[cls.base+(cls.baseArgs||'')]:[]),...(cls.interfaces||[])];
  lines.push('public '+(cls.static?'static ':cls.abstract?'abstract ':'')+(cls.struct?'struct ':'class ')+cls.name+(cls.typeParamsText||'')+(parents.length?' : '+parents.join(', '):'')+(cls.where?' '+cls.where:''),'{');
  for(const f of cls.fields){
   const p=f.property;
   if(p&&(p.getter||p.setter)){const g=p.getter&&cls.methods[p.getter],s=p.setter&&cls.methods[p.setter];
    lines.push(pad(1)+f.access+' '+typeOf(f)+' '+f.name,pad(1)+'{');if(g)lines.push(pad(2)+(p.get!==f.access?p.get+' ':'')+'get',block(g.body,2));if(s)lines.push(pad(2)+(p.set!==f.access?p.set+' ':'')+'set',block(s.body,2));lines.push(pad(1)+'}');continue}
   if(p){lines.push(pad(1)+f.access+' '+typeOf(f)+' '+f.name+' { '+(p.get!==f.access?p.get+' ':'')+'get; '+(p.set?(p.set!==f.access?p.set+' ':'')+'set; ':'')+'}'+initial(f).replace(/^ = (.*)$/,' = $1;'));continue}
   lines.push(pad(1)+f.access+(f.constant?' const':f.static?' static':'')+' '+typeOf(f)+' '+f.name+initial(f)+';');
  }
  if(cls.ctor){const c=cls.ctor;lines.push(pad(1)+c.access+' '+cls.name+'('+params(c.parameters)+')'+(c.baseArgs?' : base('+c.baseArgs.map(a=>expr(a)).join(', ')+')':''),block(c.body,1))}
  for(const m of Object.values(cls.methods)){if(m.accessor)continue;
   const head=m.access+' '+(m.static?'static ':m.abstract?'abstract ':m.override?'override ':m.virtual?'virtual ':'')+type(m.returnType,m.rawReturn)+' '+m.name+(m.typeParams?'<'+m.typeParams.join(', ')+'>':'')+'('+params(m.parameters)+')'+(m.where?' '+m.where:'');
   if(m.abstract)lines.push(pad(1)+head+';');else lines.push(pad(1)+head,block(m.body,1));
  }
  lines.push('}','');return lines.join('\n');
 });
 const text=[...[...usings].sort((a,b)=>a==='UnityEngine'?-1:b==='UnityEngine'?1:a.localeCompare(b)).map(u=>'using '+u+';'),'',
  '// Converti depuis WarScript par WarLike Engine. Relis-le avant de l’ajouter à un projet Unity.',
  'public class '+name+' : MonoBehaviour','{',...out.slice(0,out.at(-1)===''?-1:undefined),'}','',...classes].join('\n').replace(/\n{3,}/g,'\n\n');
 return {ok:errors.length===0,source:errors.length?'':text,className:name,diagnostics:errors,warnings};
}
