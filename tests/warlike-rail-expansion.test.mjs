// WAR VEHICLES COLLECTION · VEH.10 — Extension ferroviaire.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {parseGlb,realModels3d} from '../js/assets/real-models-3d.js';
import {sampleRigPose,deformGlbParts} from '../js/core/gltf-animation.js';
import {modelMaterials} from '../js/core/model-material-colors.js';
import {warlikeRailExpansionModels3d as all,warlikeRailExpansionAnimatorControllers as controllers} from '../js/assets/warlike-rail-expansion.js';
import {warlikeRailExpansionSprites2d as sprites} from '../js/assets/warlike-rail-expansion-2d.js';
import {warlikeRailModels3d} from '../js/assets/warlike-rail.js';
import {catalog} from '../js/assets/catalog.js';
import {inspectAnimatorGraph} from '../js/core/animator-graph.js';
import {validateAnimatorControllerAsset} from '../js/core/animator-controller-assets.js';
const file=p=>new URL('../'+p.replace(/^\.\//,''),import.meta.url),load=async url=>{const b=readFileSync(file(url));return parseGlb(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};
const list=all.filter(e=>!e.variantOf),of=id=>list.find(e=>e.id==='warlike-rail-expansion-'+id),node=(g,n)=>g.rig.nodes.findIndex(x=>x.name===n);
const world=(g,clip,phase,n)=>{const c=clip?g.rig.animations.find(a=>a.name===clip):null;assert.ok(node(g,n)>=0,n);return sampleRigPose(g.rig,c,c?c.duration*phase:0,{loop:false}).world[node(g,n)]};
const moved=(g,clip,phase,n)=>{const a=world(g,null,0,n),b=world(g,clip,phase,n);return Math.max(...a.map((v,k)=>Math.abs(v-b[k])))};
const meta=JSON.parse(readFileSync(file('assets/free/warlike/rail-expansion/metadata.json'),'utf8')),old=JSON.parse(readFileSync(file('assets/free/warlike/rail/metadata.json'),'utf8'));
const GAUGE=1.435,COUPLER=.95,nodeOf=(m,n)=>m.nodes.find(x=>x.name===n);
// The equipment of each vehicle and the clip that must really move it: [clip, node, phase].
const WORK={'steam-locomotive':[['Drive','Driver_2',.25],['Drive','Rod_L',.25],['Drive','Rod_R',.25],['DoorsOpen','Door_L',1],['FireDoorOpen','FireDoor',1]],'steam-tender':[['Drive','Bogie_F_Axle1',.25]],
 'electric-locomotive':[['PantographsRaise','Pantograph_F',1],['PantographsRaise','Pantograph_B',1],['DoorsOpen','Door_L',1]],'high-speed-power-car':[['PantographRaise','Pantograph',1],['NoseHatchOpen','NoseHatch',1],['DoorsOpen','Door_R',1]],'high-speed-coach':[['DoorsOpen','Door_L1a',1],['DoorsOpen','Door_R2b',1]],
 shunter:[['Drive','Axle_2',.25],['Drive','Rod_L',.25],['DoorsOpen','Door_L',1]],railcar:[['DoorsOpen','Door_L1a',1]],'double-deck-coach':[['DoorsOpen','Door_R1b',1]],'hopper-wagon':[['HatchesOpen','Hatch_1',1],['HatchesOpen','Hatch_4',1],['GatesOpen','Gate_2',1]],
 'flat-wagon':[['StakesFold','Stakes_L',1],['StakesFold','Stakes_R',1]],'gondola-wagon':[['SideDoorsDrop','SideDoor_L',1],['SideDoorsDrop','SideDoor_R',1]],'car-carrier-wagon':[['RampsLower','Ramp_Front',1],['RampsLower','Ramp_Back',1]],
 'crane-wagon':[['CraneSlew','Crane',.25],['CraneSlew','Jib',.25],['JibRaise','Jib',1],['OutriggersDeploy','Outrigger_L1',1],['OutriggersDeploy','Outrigger_R2',1]],'inspection-trolley':[['Drive','Axle_1',.25],['BrakeApply','Brake',1]],
 'track-turnout':[['SwitchThrow','Blade_L',1],['SwitchThrow','Blade_R',1],['SwitchThrow','Stretcher',1],['SwitchThrow','Lever',1],['SwitchThrow','Target',1]]};
const LOADS={'steam-tender':['Coal'],'flat-wagon':['Load'],'gondola-wagon':['Load'],'inspection-trolley':['Cargo']};
const stock=list.filter(e=>e.id!=='warlike-rail-expansion-track-turnout');

test('VEH.10: fifteen rail vehicles with real sizes, standing on the rails, inside the rail budgets',async()=>{
 assert.deepEqual(list.map(e=>e.id.replace('warlike-rail-expansion-','')),Object.keys(WORK));assert.equal(new Set(list.map(e=>e.sha256)).size,15);assert.equal(new Set(list.map(e=>e.collider.size.map(v=>v.toFixed(2)).join('x'))).size,15,'no two vehicles share a box');
 const s=id=>of(id).collider.size;assert.ok(s('inspection-trolley')[2]<5&&s('steam-locomotive')[2]>11&&s('steam-locomotive')[2]<13&&s('double-deck-coach')[1]>4.6&&s('high-speed-coach')[2]>24&&s('crane-wagon')[1]>6&&s('track-turnout')[2]>23.9&&s('track-turnout')[2]<24.2,list.map(e=>e.id+' '+e.collider.size.join('x')).join(' | '));
 for(const e of all){assert.ok(realModels3d.includes(e),e.id);const b=readFileSync(file(e.url));assert.equal(e.bytes,b.length);assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id);assert.ok(e.thumbnailUrl,e.id)}
 // Loading gauge: nothing wider than 3.4 m (the crane's outriggers and the turnout apart) or higher than 4.95 m (the crane jib apart).
 for(const e of stock){assert.ok(e.collider.size[0]<=3.4,e.id+' width '+e.collider.size[0]);if(!e.id.endsWith('crane-wagon'))assert.ok(e.collider.size[1]<=4.95,e.id+' height '+e.collider.size[1])}
 for(const e of list){const g=await load(e.url);assert.deepEqual(g.materialWarnings,[],e.id);assert.ok(e.triangles>=1200&&e.triangles<=9000,e.id+' '+e.triangles+' triangles');assert.deepEqual(g.rig.animations.map(a=>a.name),e.animationClips);
  let low=1e9;for(const v of deformGlbParts(g,sampleRigPose(g.rig,null,0,{loop:false})))for(let i=1;i<v.length;i+=6)low=Math.min(low,v[i]*g.normalizationScale+g.normalizationCenter[1]);assert.ok(low>-.05&&low<.01,e.id+' stands on the rails; only the wheel flanges go below the rail top ('+low.toFixed(3)+')');
  const mats=modelMaterials(g).map(m=>m.name);for(const m of ['Paint1','Paint2'])assert.ok(mats.includes(m)||e.id.endsWith('track-turnout'),e.id+' '+m);
  assert.equal(Object.keys(e.materialPalettes).length,10);assert.equal(e.lods.length,2);assert.ok(all.some(w=>w.variantOf===e.id&&w.animationClips.length===0),e.id+' wreck');
  assert.equal(e.usage.traffic.url,e.lods[0].url);assert.ok(e.usage.traffic.triangles<=4000&&e.usage.traffic.triangles<e.triangles,e.id+' traffic '+e.usage.traffic.triangles);assert.ok(e.states.damagedLight.sha256&&e.states.damaged.sha256&&e.states.master.sha256===e.sha256,e.id+' three states')}
});

test('couplers: every locomotive and wagon of both collections couples with every other one',()=>{
 // The first collection's main-line stock (metro and tram have their own, lower couplers and are not expected to couple with it).
 const mainline=old.models.filter(m=>['locomotive','coach','freight-wagon'].includes(m.role));assert.ok(mainline.length>=5,'main-line stock of the first collection');
 const ends=m=>['Socket_CouplerFront','Socket_CouplerBack'].map(n=>nodeOf(m,n)),everything=[...mainline,...meta.models.filter(m=>m.role!=='turnout')];assert.equal(everything.length,mainline.length+14);
 for(const m of everything){const [f,b]=ends(m);assert.ok(f&&b,m.id+' has a coupler socket at each end');for(const c of [f,b]){assert.equal(c.pivot[0],0,m.id+' coupler on the centre line');assert.equal(c.pivot[1],COUPLER,m.id+' coupler height '+c.pivot[1]);assert.equal(c.parent,'Hull',m.id+' coupler fixed to the body')}
  // The jib of the breakdown crane overhangs its front coupler: it travels with a flat wagon in front of it, as real ones do.
  assert.ok(f.pivot[2]>0&&b.pivot[2]<0&&(f.pivot[2]>=m.bounds.max[2]-.2||m.id.endsWith('crane-wagon'))&&b.pivot[2]<=m.bounds.min[2]+.2,m.id+': couplers at, or just beyond, the ends of the vehicle ('+f.pivot[2]+' / '+m.bounds.max[2]+')')}
 // Any pair couples: same height, same axis; the pitch between two vehicles is the sum of their coupler distances.
 for(const a of everything)for(const b of everything)assert.equal(nodeOf(a,'Socket_CouplerBack').pivot[1],nodeOf(b,'Socket_CouplerFront').pivot[1],a.id+' + '+b.id);
});

test('gauge and bogies: wheels on standard gauge, bogies that can turn under the body with their wheelsets',async()=>{
 for(const e of stock){const g=await load(e.url),m=meta.models.find(x=>x.id===e.id),axles=m.nodes.filter(n=>/Axle|Driver_/.test(n.name)&&n.kind==='part');assert.ok(axles.length>=2,e.id+' wheelsets');
  for(const a of axles){assert.equal(a.pivot[0],0,e.id+' '+a.name+' on the centre line');
   // Wheel treads centred on the rails: the wheelset mesh spans the gauge plus the wheel width, symmetrically.
   const i=node(g,a.name),part=g.parts?.find?.(p=>p.node===i);void part;const json=JSON.parse(readFileSync(file(e.url)).subarray(20,20+readFileSync(file(e.url)).readUInt32LE(12)).toString()),n=json.nodes.find(x=>x.name===a.name),xs=json.meshes[n.mesh].primitives.map(p=>json.accessors[p.attributes.POSITION]);
   const lo=Math.min(...xs.map(x=>x.min[0])),hi=Math.max(...xs.map(x=>x.max[0]));assert.ok(Math.abs(lo+hi)<1e-3,e.id+' '+a.name+' symmetric');assert.ok(hi>=GAUGE/2+.06&&hi<=GAUGE/2+.13,e.id+' '+a.name+' outer wheel face at '+hi.toFixed(3)+' m for a gauge of '+GAUGE)}
  // A bogie pivots on the centre line and carries its wheelsets as children; no clip turns it: the engine does, on curves.
  for(const b of m.nodes.filter(n=>/^Bogie_[FBM]$/.test(n.name))){assert.equal(b.pivot[0],0,e.id+' '+b.name);assert.equal(b.parent,'Hull');const kids=m.nodes.filter(n=>n.parent===b.name&&/Axle/.test(n.name));assert.ok(kids.length>=2,e.id+' '+b.name+' carries its wheelsets');
   for(const k of kids)assert.ok(Math.abs((kids.reduce((s,x)=>s+x.pivot[2],0)/kids.length)-b.pivot[2])<1e-6,e.id+' '+b.name+' pivots at the middle of its wheelsets');for(const c of e.animationClips)assert.ok(moved(g,c,.3,b.name)<1e-9,e.id+' '+c+' leaves '+b.name+' to the engine')}
  for(const c of ['Drive','Reverse']){assert.ok(e.animationClips.includes(c),e.id+' '+c);const a=axles[0].name,p=world(g,null,0,a),q=world(g,c,.25,a);assert.ok(Math.hypot(p[12]-q[12],p[13]-q[13],p[14]-q[14])<1e-6&&Math.abs(p[5]-q[5])>.5,e.id+' '+a+' spins in place')}}
 // Coupling rods stay level and follow a circle: after a full turn they are back, and they never rotate.
 for(const id of ['steam-locomotive','shunter']){const g=await load(of(id).url);for(const r of ['Rod_L','Rod_R']){const a=world(g,null,0,r),h=world(g,'Drive',.5,r),f=world(g,'Drive',1,r);assert.ok(Math.max(...a.slice(0,11).map((v,k)=>Math.abs(v-h[k])))<1e-6,id+' '+r+' stays level');assert.ok(Math.hypot(a[13]-h[13],a[14]-h[14])>.3,id+' '+r+' is half a turn away');assert.ok(Math.max(...a.map((v,k)=>Math.abs(v-f[k])))<1e-4,id+' '+r+' closes its circle')}}
});

test('the turnout: gauge, blade pivots at the heels, a throw that closes one blade and opens the other',async()=>{
 const e=of('track-turnout'),m=meta.models.find(x=>x.id===e.id),t=m.turnout,g=await load(e.url);assert.deepEqual(e.turnout,t);assert.equal(t.gauge,GAUGE);assert.equal(t.hand,'right');assert.ok(t.branchAngleDegrees>5&&t.branchAngleDegrees<9&&t.branchRadius>100);
 const top=nodeOf(m,'Socket_RailTop').pivot[1],oldTop=nodeOf(old.models.find(x=>x.role==='track'),'Socket_RailTop').pivot[1];assert.equal(top,oldTop,'same rail height as the straight track of the first collection');
 for(const n of ['Socket_TrackStart','Socket_TrackEnd','Socket_TrackBranch','Socket_TrackBranch_Direction','Socket_Points','Socket_Lever'])assert.ok(nodeOf(m,n),n);assert.equal(nodeOf(m,'Socket_TrackStart').pivot[0],0);assert.equal(nodeOf(m,'Socket_TrackEnd').pivot[0],0);
 const br=nodeOf(m,'Socket_TrackBranch').pivot,dir=nodeOf(m,'Socket_TrackBranch_Direction').pivot;assert.ok(Math.abs(br[0]-t.branchEndOffset)<.002&&br[0]<-1.5,'the branch leaves to the right (-X)');assert.ok(Math.abs(Math.atan2(br[0]-dir[0],dir[2]-br[2])*180/Math.PI-t.branchAngleDegrees)<.2,'the direction socket gives the branch angle');
 // Blade pivots: at the heel, on the gauge line of their rail; the toe is at the points.
 const L=nodeOf(m,'Blade_L'),R=nodeOf(m,'Blade_R'),toe=t.pointsAt[2];assert.ok(L.pivot[2]===R.pivot[2]&&L.pivot[2]>toe+3,'heels behind the points');assert.ok(Math.abs(L.pivot[0]-R.pivot[0]-GAUGE)<.002,'heels one gauge apart');assert.ok(Math.abs(L.pivot[0]-GAUGE/2)<.1&&Math.abs(R.pivot[0]+GAUGE/2)<.1);
 // The throw: heels do not move, both toes shift the same way by the flangeway gap, the stretcher bar follows them.
 const tip=(n,ph)=>{const w=world(g,ph?'SwitchThrow':null,ph,n),d=toe-nodeOf(m,n).pivot[2];return [w[12]+w[8]*d,w[14]+w[10]*d]};for(const n of ['Blade_L','Blade_R']){const a=world(g,null,0,n),b=world(g,'SwitchThrow',1,n);assert.ok(Math.hypot(a[12]-b[12],a[13]-b[13],a[14]-b[14])<1e-6,n+' turns about its heel')}
 const dl=tip('Blade_L',1)[0]-tip('Blade_L',0)[0],dr=tip('Blade_R',1)[0]-tip('Blade_R',0)[0],st=world(g,'SwitchThrow',1,'Stretcher')[12]-world(g,null,0,'Stretcher')[12];assert.ok(Math.abs(dl-dr)<1e-3&&Math.abs(dl-.11)<.005,'toes move together by the gap: '+dl.toFixed(3)+' / '+dr.toFixed(3));assert.ok(Math.abs(st-dl)<.005,'the stretcher bar moves with the toes');
 for(const c of e.animationClips)assert.ok(moved(g,c,.5,'Hull')<1e-9);
});

test('loads are their own nodes: they can be removed or replaced without touching the wagon',async()=>{
 for(const [id,nodes] of Object.entries(LOADS)){const e=of(id),g=await load(e.url),m=meta.models.find(x=>x.id===e.id);for(const n of nodes){assert.ok(e.parts.includes(n),id+' '+n);assert.equal(nodeOf(m,n).parent,'Hull',id+' '+n+' hangs from the body, not from a moving part');for(const c of e.animationClips)assert.ok(moved(g,c,.4,n)<1e-9,id+' '+c+' does not drive '+n)}
  assert.ok(e.sockets.some(s=>/^Socket_(Cargo|Coal)/.test(s)),id+' has a socket where another load can go')}
 // Without its load the wagon is still whole: the load holds none of the wagon's own parts.
 const flat=meta.models.find(x=>x.id.endsWith('flat-wagon'));assert.ok(!flat.nodes.some(n=>n.parent==='Load'));for(let i=1;i<=5;i++)assert.ok(of('car-carrier-wagon').sockets.includes('Socket_Car_Lower_'+i)&&of('car-carrier-wagon').sockets.includes('Socket_Car_Upper_'+i));
 assert.ok(of('hopper-wagon').sockets.includes('Socket_Fill_1')&&of('hopper-wagon').sockets.includes('Socket_Discharge_3')&&of('crane-wagon').sockets.includes('Socket_Hook'));
});

test('role equipment is on nodes that its clips really move; the body never moves; the first rail collection is untouched',async()=>{
 for(const e of list){const g=await load(e.url),id=e.id.replace('warlike-rail-expansion-','');for(const [clip,part,phase] of WORK[id]){assert.ok(e.animationClips.includes(clip),e.id+' clip '+clip);assert.ok(moved(g,clip,phase,part)>.02,e.id+' '+clip+' moves '+part)}
  for(const c of e.animationClips)assert.ok(moved(g,c,.4,'Hull')<1e-9,e.id+' '+c+' does not move the vehicle: no rail gameplay is baked into the asset')}
 const first=warlikeRailModels3d.filter(e=>!e.variantOf);assert.equal(first.length,15);for(const e of warlikeRailModels3d){const b=readFileSync(file(e.url));assert.equal(e.sha256,createHash('sha256').update(b).digest('hex'),e.id+' unchanged');assert.ok(!all.some(n=>n.id===e.id||n.url===e.url),e.id+' keeps its identifier and file')}
});

test('filters, prefabs, Animator Controllers, sprites, masks and metadata for the 2D production',()=>{
 for(const c of controllers)assert.deepEqual(validateAnimatorControllerAsset(c),[],c.id);
 for(const e of all){assert.equal(e.category,e.id.includes('track-turnout')?'Props':'Vehicles',e.id);assert.deepEqual(e.genres,['simulation','openworld','city-builder']);for(const t of ['véhicule','train',e.taxonomy.role])assert.ok(e.tags.includes(t),e.id+' '+t);assert.equal(e.author,'WarLike Originals');assert.equal(e.license,'CC0-1.0');assert.equal(e.pack,'warlike-rail-expansion');assert.ok(e.taxonomy.family==='rail-expansion'&&e.taxonomy.lot==='VEH.10',e.id)}
 for(const e of list){const g=e.nativePrefab.components.animatorGraph;assert.deepEqual(inspectAnimatorGraph(g),[],e.id);assert.equal(e.nativePrefab.components.model3dId,e.id)}
 assert.equal(sprites.length,45);for(const s of sprites){assert.ok(catalog.includes(s));assert.equal(s.perspective,{side:'side',top:'top',iso:'isometric'}[s.view]);assert.ok(s.tags.includes('train')&&s.author==='WarLike Originals'&&s.pixelsPerMetre===32)}
 assert.equal(meta.schema,'warlike.master-models.v1');assert.equal(meta.models.length,15);
 for(const m of meta.models){assert.equal(m.glb.sha256,list.find(c=>c.id===m.id).sha256);assert.ok(m.lods.length===2&&m.destroyed.sha256&&m.damagedLight.sha256&&m.states.damaged.sha256&&m.genres.length&&m.usage.traffic.lod===1);
  for(const view of ['side','top','iso']){const s=m.sprites[view],png=readFileSync(file(s.mask));assert.equal(png.readUInt32BE(16),s.width,m.id+' '+view);assert.equal(png.readUInt32BE(20),s.height,m.id+' '+view)}}
});
