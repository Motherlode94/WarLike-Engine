// MESHY.AN.02 — builds the animated version of the 16 statue-like soldiers (nations, factions) and their catalogue lines.
//   node scripts/assets/meshy-animated/build-nation-soldiers.mjs [--catalogue]      (python3 with numpy and pillow)
// The original GLBs and catalogue entries are not modified: each soldier gets a second file, <name>_animated.glb.
import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,readdirSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'../../..'),free='assets/free/warlike',dir=free+'/realistic-assets/characters',tool=import.meta.dirname;
const {glbBounds}=await import(root+'/scripts/assets/glb-bounds.mjs'),{parseGlb}=await import(root+'/js/assets/real-models-3d.js'),{warlikeRealisticModels3d}=await import(root+'/js/assets/warlike-realistic-assets.js');
const soldiers=['nations','factions'].flatMap(k=>readdirSync(path.join(root,dir,k)).map(name=>`${dir}/${k}/${name}/${name}`));
if(!process.argv.includes('--catalogue'))for(const file of soldiers){
 const work=mkdtempSync(path.join(tmpdir(),'soldier-'));execFileSync('python3',[tool+'/rig-tpose-character.py',path.join(root,file+'.glb'),work],{stdio:'inherit'});
 execFileSync('node',[tool+'/build-animated-character.mjs',work+'/rigged.glb',work,path.join(root,free,'characters/civilian-man.glb'),path.join(root,file+'_animated.glb'),path.join(root,free,'military/fluvia-rifleman.glb')],{stdio:'ignore',cwd:root});
 execFileSync('python3',[tool+'/articulate-soldier.py',path.join(root,file+'_animated.glb')],{stdio:'inherit'});
}
/** Animator of a soldier: walks with the measured speed, bare-handed or armed; every other state is asked for by a parameter. */
const animator=duration=>{
 const state=(id,clip,x,y,extra={})=>({id,name:extra.name||clip,clip,duration:extra.duration||duration(clip),loop:true,speed:1,x,y,events:[],...extra}),is=(parameter,value)=>({parameter,operator:'==',value}),go=(from,to,conditions,blend=.18,extra={})=>({from,to,conditions,blend,...extra}),ends={hasExitTime:true,exitTime:1};
 const walk=(id,suffix,name,y)=>state(id,'Idle'+suffix,60,y,{name,parameter:'speed',blend:[{clip:'Idle'+suffix,threshold:0},{clip:'Walk'+suffix,threshold:2.2},{clip:'Run'+suffix,threshold:5.5},{clip:'Sprint'+suffix,threshold:7.5}]});
 const air=go('*','air',[is('dead',false),is('grounded',false)],.09);
 const activities=['prone','sit','carry','interact'];
 const enter=activities.flatMap(id=>['motion','armed'].map(from=>go(from,id,[
  is('grounded',true),id==='interact'?{parameter:id,operator:'trigger'}:is(id,true)
 ],id==='prone' ? .38 : .14,{interruptionSource:'next'})));
 const resume=['land',...activities].flatMap(id=>[false,true].map(armed=>{
  const once=id==='land'||id==='interact';
  return go(id,armed?'armed':'motion',[is('armed',armed),...(once?[]:[is(id,false)])],id==='prone' ? .38 : .12,
   {interruptionSource:'next',...(once?ends:{})});
 }));
 return {enabled:true,entry:'motion',states:[walk('motion','','Locomotion',60),walk('armed','_Rifle','Locomotion armée',220),state('aim','Aim',340,220,{parameter:'speed',blend:[{clip:'Aim',threshold:0},{clip:'Aim_Walk',threshold:2.2}]}),state('reload','Reload',620,380,{loop:false,duration:2.4}),state('hit','Hit',60,380,{loop:false,duration:.5}),state('shoot','Attack',620,220,{name:'Shoot',loop:false}),state('crouch','Crouch',340,60),state('crouchArmed','Crouch_Rifle',340,380),state('death','Death',620,60,{loop:false}),
   state('air','Jump_Air',60,540,{loop:false,name:'Saut'}),
   state('land','Land',340,540,{loop:false,name:'Réception'}),
   state('prone','Idle',900,700,{name:'Couché / ramper'}),
   state('sit','Sit',60,700),state('carry','Carry',340,700),state('interact','Interact',620,700,{loop:false})],
  transitions:[go('*','death',[is('dead',true)],.12),air,
   go('air','land',[is('grounded',true)],.08,{interruptionSource:'next'}),...resume,...enter,
   ...['aim','crouch','crouchArmed'].map(from=>go(from,'prone',[is('prone',true),is('grounded',true)],.32)),
   go('motion','armed',[is('armed',true)]),go('armed','motion',[is('armed',false)]),go('armed','aim',[is('aim',true)]),go('aim','armed',[is('aim',false)]),go('aim','shoot',[{parameter:'shoot',operator:'trigger'}],.06),go('armed','shoot',[{parameter:'shoot',operator:'trigger'}],.1),go('shoot','aim',[],.08,ends),go('armed','reload',[{parameter:'reload',operator:'trigger'}],.15),go('aim','reload',[{parameter:'reload',operator:'trigger'}],.15),go('reload','armed',[],.15,ends),go('armed','hit',[{parameter:'hit',operator:'trigger'}],.05),go('aim','hit',[{parameter:'hit',operator:'trigger'}],.05),go('hit','armed',[],.12,ends),
   go('motion','crouch',[is('crouch',true)]),go('crouch','motion',[is('crouch',false)]),go('armed','crouchArmed',[is('crouch',true)]),go('crouchArmed','armed',[is('crouch',false)])],
  layers:[],parameters:[...['armed','aim','prone','crouch','sit','carry'].map(name=>({name,type:'bool',default:false})),...['shoot','reload','hit','interact'].map(name=>({name,type:'trigger',default:false}))]};
};
// The name shown in the library, the Hierarchy and the squads: what the unit is, and its nation.
const NAMES={'china-pla-soldier':'Soldat · Chine','drc-soldier':'Soldat · RD Congo','france-soldier':'Soldat · France','germany-soldier':'Soldat · Allemagne','iran-soldier':'Soldat · Iran','iraq-soldier':'Soldat · Irak','israel-soldier':'Soldat · Israël','japan-jsdf-soldier':'Soldat · Japon','russia-rifleman':'Soldat · Russie','ukraine-soldier':'Soldat · Ukraine','usa-army-soldier':'Soldat · États-Unis (Army)','usa-soldier':'Soldat · États-Unis',
 'hostile-commando':'Commando · Forces hostiles','pmc-mercenary':'Mercenaire · Société militaire privée','rebel-insurgent':'Insurgé · Rébellion','vehicle-crew':'Équipage · Véhicules'};
const lines=[];let controller=null;
for(const file of soldiers){
 const named=NAMES[path.basename(file)];if(!named)throw Error('Name missing: '+file);
 const url='./'+file+'.glb',base=warlikeRealisticModels3d.find(a=>a.url===url),raw=readFileSync(path.join(root,file+'_animated.glb')),g=await parseGlb(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length)),clips=g.rig.animations.map(a=>a.name),n=glbBounds(path.join(root,file+'_animated.glb')).map((v,i,a)=>v/Math.max(...a)),id=base.id+'-animated',size=n.map(v=>v/n[1]*115.2);
 lines.push(JSON.stringify({...base,id,name:named,url:'./'+file+'_animated.glb',thumbnailUrl:`./${free}/realistic-assets/previews/${id}.png`,sourceFormat:'glb',sourceVariant:'animated',normalizedSize:n,placeSize:size,triangles:g.triangleCount,animationClips:clips,
  rig:{adaptiveMotion:true,humanoid:true,boneNaming:'mixamo-unprefixed',restPose:'t-pose',bones:g.rig.skins[0].joints.length,sockets:g.rig.nodes.filter(x=>/^Socket_/.test(x.name)).map(x=>x.name)},derivedFrom:base.id,
  nativePrefab:{id:id+'-prefab',name:named,mode:'3d',version:1,components:{type:'mesh3d',assetId:id,model3dId:id,meshShape:'glb',x:0,y:0,w:size[0],h:size[1],depth3d:size[2],elevation3d:0,rotation:0,color:'#ffffff',animationAuto:false,animationPreview:false,collision3d:false,adaptiveMotion3d:true,animatorGraph:null,animationSet:{library:'warlike-weapon-animations',set:'Rifle'}}}}).replace(',"animatorGraph":null','').replace('"derivedFrom"','"animatorController":"warlike-soldier-controller","derivedFrom"'));
 controller??={id:'warlike-soldier-controller',name:'Animator · Soldat à pied',revision:3,rootMotion:false,graph:animator(name=>+g.rig.animations.find(a=>a.name===name).duration.toFixed(4))};
 if(JSON.stringify(controller.graph)!==JSON.stringify(animator(name=>+g.rig.animations.find(a=>a.name===name).duration.toFixed(4))))throw Error('The soldiers must share one controller: '+file);
}
const catalogue=path.join(root,'js/assets/warlike-realistic-assets.js'),mark='// MESHY.AN.02 — animated versions of the nation and faction soldiers (scripts/assets/meshy-animated/build-nation-soldiers.mjs); originals untouched.';
let text=readFileSync(catalogue,'utf8');const start=text.indexOf(mark),end=text.lastIndexOf('\n];');text=(start<0?text.slice(0,end).replace(/,?\s*$/,',\n'):text.slice(0,start))+mark+'\n'+lines.join(',\n')+`
];
// One Animator for every soldier: same skeleton, same clips, same parameters.
export const warlikeRealisticAnimatorControllers=[
${JSON.stringify(controller)}
];
for(const e of warlikeRealisticModels3d)if(e.nativePrefab)e.nativePrefab.components.animatorGraph=structuredClone(warlikeRealisticAnimatorControllers.find(c=>c.id===e.animatorController).graph);
`;
writeFileSync(catalogue,text);console.log(lines.length,'soldiers');
