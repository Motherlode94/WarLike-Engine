// WARLIKE ONE — la scène du jeu WARLIKE ONE reconstruite en scène 3D native et éditable de WarLike Engine.
// Même disposition et mêmes objets que https://github.com/Motherlode94/WARLIKE-ONE :
//  · au sud, la plateforme d'entraînement (se déplacer, prendre l'arme, viser, se défendre, se soigner,
//    vaincre le gardien, passer la porte) ;
//  · au nord, le hub : place centrale et fontaine, six districts de l'écosystème, personnages, découvertes.
// Tous les objets sont des GameObjects ordinaires ; la logique est en Blueprint Sequences.
// Coordonnées : 64 unités = 1 m ; x/y d'une entité = coin minimal ; la position y croît vers le sud.
// Le lecteur de la révision 5daa387d contient les composants historiques du jeu.
// Il est chargé uniquement pour cette scène, jamais pour un projet envoyé par l'éditeur.
import '../runtime/one-v1.js';
const load = globalThis.__WARLIKE_IMPORT__;
const {ensureBundledModels} = await load('js/assets/real-models-3d.js');
await ensureBundledModels();
const {defaultSplineAnimate} = await load('js/core/cinematics.js');
const {defaultCharacterSelect} = await load('js/core/character-select.js');
const {prefab3d} = await load('js/assets/catalog-3d.js');
const {defaultController,defaultStats,defaultInventory,defaultAi} = await load('js/core/gameplay-components.js');

export async function oneDefinition(){
 const {freshGameProject} = await load('js/core/game-project.js');
 const {entities,camera,genre} = createWarlikeOneScene();
 const project = {...freshGameProject(), id:'warlike-one', title:'WARLIKE ONE', genre};
 const scene = {id:project.activeSceneId || 'main',name:'Scène principale'}; project.scenes=[scene]; project.activeSceneId=scene.id;
 Object.assign(scene,{entities,camera});
 project.startupSceneId = scene.id;
 return {format:'warlike.game.v1',mode:'3d',project};
}

const U=64;
const Q='quaternius-cyberpunkgamekit-',C='quaternius-ultimatedanimatedcharacter-',K='free-city-kit-commercial-';
const set=(key,value)=>({type:'setVariable',key,value});
const addVar=(key,value=1)=>({type:'addVariable',key,value});
const eq=(key,value=1)=>({type:'variable',key,operator:'==',value});
const gte=(key,value)=>({type:'variable',key,operator:'>=',value});
const say=value=>({type:'message',value});
// Journal des découvertes : chaque découverte allume sa note (clé oneD_<id>) dans le journal (touche J).
const found=id=>({type:'setVariable',key:'oneD_'+id,value:1});
export const DISCOVERIES=[
 ['tuto-crate','Caisse d’atterrissage','Quelqu’un a laissé une carte de la ville à l’intérieur.','Une caisse oubliée sur la piste d’arrivée.'],
 ['tuto-note','Note de Nalia','« Ne pas confondre guérison et certitude. » Signé N.K.','Un papier traîne près des cibles.'],
 ['tuto-board','Plan de WARLIKE ONE','Le plan complet de la ville, six districts autour de la place.','Caché près de la trousse de soin.'],
 ['frag-0','Fragment du Nexus','Un éclat du cœur de la ville.','Derrière la plus haute tour.'],
 ['frag-1','Fragment du moteur','Un rouage encore tiède.','Dans l’ombre d’ENGINE, côté mur.'],
 ['frag-2','Fragment du jardin','Un éclat couvert de mousse.','Parmi les arbres du sud.'],
 ['frag-3','Fragment martien','Un éclat couleur de rouille.','Près de l’habitat de Mars.'],
 ['frag-4','Fragment de l’entrepôt','Un éclat rangé entre deux palettes.','Derrière l’entrepôt industriel.'],
 ['crate-business','Caisse de ravitaillement','Elle contenait un badge de négociant.','Les caisses de BUSINESS ne sont pas toutes vides.'],
 ['concert-studio','Concert de SEVEN','La huitième voix a résonné dans tout le district STUDIO.','Une scène attend à côté de STUDIO.'],
 ['fountain-lore','Hologramme des sagas','La fontaine centrale cite les sagas WarLike.','La fontaine centrale raconte des histoires.'],
 ['pug','Monsieur Carlin','Il t’a salué. On ne sait pas d’où il vient.','Quelqu’un se promène sur la place.']];
const goal=(key,value,total=1)=>({type:'setObjective',key,value,total});
const done=key=>({type:'completeObjective',key});
const emit=value=>({type:'emitSignal',value});
const hide={type:'setVisibility',value:false};
const listen=(signal,instructions,once=true)=>({enabled:true,event:'signal',signal,once,instructions});
const interact=(instructions,options={})=>({enabled:true,event:'interact',key:'e',radius:150,once:false,conditions:[],instructions,...options});
const enter=(radius,instructions,options={})=>({enabled:true,event:'enter',radius,once:true,conditions:[],instructions,...options});
const onDeath=instructions=>({enabled:true,event:'death',once:true,instructions});

// Disposition reprise de WARLIKE ONE (src/world.js et src/tutorial.js), en mètres.
export const HUB={size:80,spawn:{x:0,z:12}};
export const DISTRICTS=[
 {id:'engine',name:'ENGINE',x:-24,z:-18,color:'#39bfff',site:'https://warlike-engine.pages.dev/'},
 {id:'modeliser',name:'MODELISER',x:-24,z:0,color:'#658cff',site:'https://warlike-modeliser.pages.dev/'},
 {id:'library',name:'LIBRARY',x:-24,z:18,color:'#ffb55c',site:'https://warlike-library.pages.dev/'},
 {id:'heart',name:'HEART NEXUS',x:0,z:-28,color:'#ff44da',site:'https://warlike-heart.pages.dev/'},
 {id:'studio',name:'STUDIO',x:24,z:-18,color:'#ee44bb',site:'https://warlike-studio.pages.dev/'},
 {id:'business',name:'BUSINESS',x:24,z:18,color:'#45d8ce',site:'https://warlike-business.pages.dev/'}];
export const PERSONAS=[
 ['Elias Mavoko','library','soldier-male'],['Malik','library','casual2-male'],['Kaïn','library','ninja-male-hair'],['Éline Varo','library','casual-female'],['Arodan','library','viking-male'],['Sanaa','library','casual3-female'],
 ['AERYN','studio','casual2-female'],['SEO-YUN','studio','kimono-female'],['ZAHRA','studio','suit-female'],['ISABELLA','studio','casual-female'],['NOA','studio','casual3-female'],['JASLEEN','studio','ninja-female'],['HIKARI','studio','casual2-female'],
 ['Bâtisseuse','engine','worker-female'],['Modeleur','modeliser','casual-male'],['Gardien du Nexus','heart','wizard'],['Négociant','business','suit-male']];
const TREES=[...[-30,-24,-18,-12,-6,6,12,18,24,30].map(x=>[x,33]),...[45,135,225,315].map(a=>[Math.round(Math.cos(a*Math.PI/180)*120)/10,Math.round(Math.sin(a*Math.PI/180)*120)/10]),[-8,-31],[8,-31],[-34,9],[34,0],[34,-6],[34,6]];
const FRAGMENTS=[['Fragment du Nexus',0,-36],['Fragment du moteur',-33,-24],['Fragment du jardin',27,36],['Fragment martien',-36,-27],['Fragment de l’entrepôt',36,-27]];
// Le monde : le hub occupe 0..80 m ; l'entraînement est une plateforme suspendue au sud (20 m de vide entre les deux).
const HUBX=x=>x+40,HUBZ=z=>z+40,TUTX=x=>x+40,TUTZ=z=>z+171;
const entrance=d=>({x:d.x+(d.x===0?0:-Math.sign(d.x)*6),z:d.z+(d.x===0?6:0)});

export function createWarlikeOneScene(mode='3d'){
 if(mode!=='3d')throw Error('WARLIKE ONE exige un projet 3D.');
 const entities=[];
 // Place un objet centré sur (cx, cz) en mètres, avec une taille en mètres [largeur, hauteur, profondeur].
 const put=(asset,name,cx,cz,size,props={})=>{
  const o=prefab3d(asset,entities.length+1,0,0);if(!o)throw Error('Ressource 3D manquante : '+asset);
  const [w,h,d]=size||[o.w/U,o.h/U,o.depth3d/U];
  Object.assign(o,{name,x:Math.round((cx-w/2)*U),y:Math.round((cz-d/2)*U),w:Math.round(w*U),h:Math.round(h*U),depth3d:Math.round(d*U),
   hideLabelInPlay:true,playable3d:false,...props,id:entities.length+1});
  entities.push(o);return o;
 };
 const cube=(name,cx,cz,w,h,d,color,props={})=>put('primitive-cube',name,cx,cz,[w,h,d],{color,colorCustomized:true,materialRoughness:.8,materialMetallic:0,collision3d:true,solid3d:true,...props});
 const light=(name,cx,cz,color,elev=4,intensity=1.4,range=12,group='Éclairage')=>put('primitive-sphere',name,cx,cz,[.3,.3,.3],{elevation3d:elev,color,colorCustomized:true,collision3d:false,solid3d:false,lightType:'point',lightEnabled:true,lightColor:color,lightIntensity:intensity,lightRange:range,hierarchyGroup:group});

 // ---------------- Joueur ----------------
 const player=put(C+'soldier-male','Joueur · WARLIKE ONE',TUTX(0),TUTZ(2),[.9,1.9,.5],{
  hierarchyGroup:'Joueur',tags:['player'],team:1,playable3d:true,collision3d:true,solid3d:false,rotation:180,
  cameraRig:{mode:'thirdPerson',distance:5.5,height:.7,collision:true,followSharpness:12},
  controller3d:{...defaultController(),walkSpeed:4.5,sprintSpeed:7.5},stats:defaultStats(),inventory:defaultInventory(),
  weaponSystem:{damage:34,ammo:120,magazineSize:30},
  // Les 17 personnages WarLike du hub sont jouables : choix au lancement, touche P pour rechoisir.
  characterSelect:{...defaultCharacterSelect(),title:'Choisis ton personnage',candidateTag:'warlike-one-persona'}
 });

 // ---------------- Entraînement (plateforme sud) ----------------
 const G='Entraînement';
 cube('Plateforme · entraînement',TUTX(0),TUTZ(-31),18,.25,74,'#22253d',{elevation3d:-.25,tags:['ai-walkable'],hierarchyGroup:G+' / Sol'});
 for(let z=1;z>=-65;z-=6)for(const x of [-6,0,6])put(Q+'platform-4x4','Dalle '+x+'/'+z,TUTX(x),TUTZ(z),[6,.3,6],{collision3d:false,solid3d:false,hierarchyGroup:G+' / Sol'});
 for(const side of [-1,1]){cube('Rambarde '+(side<0?'ouest':'est'),TUTX(side*9.1),TUTZ(-31),.25,1.1,74,'#8276b7',{hierarchyGroup:G+' / Sol',materialMetallic:.4});}
 cube('Rambarde sud',TUTX(0),TUTZ(5.2),18,1.1,.25,'#8276b7',{hierarchyGroup:G+' / Sol'});
 for(let z=-4;z>=-64;z-=12)for(const x of [-8.6,8.6])put(Q+'light-square','Balise '+z+(x<0?'O':'E'),TUTX(x),TUTZ(z),[.6,.6,.6],{collision3d:false,solid3d:false,hierarchyGroup:G+' / Lumières'});
 light('Lumière · arrivée',TUTX(0),TUTZ(-6),'#45d8ce',4,1.4,12,G+' / Lumières');light('Lumière · arène',TUTX(0),TUTZ(-37),'#ff8ad8',5,1.6,16,G+' / Lumières');light('Lumière · porte',TUTX(0),TUTZ(-62),'#c9b8ff',5,1.8,14,G+' / Lumières');
 // Barrières d'énergie qui s'ouvrent étape par étape
 const gates=[-12,-27,-47,-57].map((z,i)=>{const g=cube('Barrière d’énergie '+(i+1),TUTX(0),TUTZ(z),18,2.4,.3,'#8a6bff',{materialRoughness:.2,materialMetallic:.3,hierarchyGroup:G+' / Barrières',tags:['warlike-one-gate']});
  g.sequences=[listen('one:gate'+(i+1),[{type:'setCollision',value:false},hide,say('La barrière d’énergie '+(i+1)+' s’ouvre.')])];return g});
 // 1. Se déplacer jusqu'à la balise
 const beacon=put('primitive-cylinder','Balise d’arrivée',TUTX(0),TUTZ(-8),[2.8,.12,2.8],{color:'#45d8ce',colorCustomized:true,collision3d:false,solid3d:false,hierarchyGroup:G+' / 1 · Se déplacer'});
 beacon.sequence=enter(100,[set('oneMoved',1),done('one:move'),goal('one:weapon','Prends le blaster dans la caisse (E)'),emit('one:gate1'),hide,say('Bien. Approche-toi de la caisse et appuie sur E pour prendre le blaster.')]);
 // 2. Prendre l'arme
 const crate=put(Q+'lootbox','Caisse · blaster',TUTX(0),TUTZ(-16),[1.4,1,1.4],{hierarchyGroup:G+' / 2 · Arme',adventureInteractable:{label:'Prendre le blaster',radius:150}});
 const shown=put('free-blaster-kit-blaster-b','Blaster exposé',TUTX(0),TUTZ(-16),[.9,.5,.3],{elevation3d:1.2,collision3d:false,solid3d:false,hierarchyGroup:G+' / 2 · Arme'});
 shown.sequences=[listen('one:weapon',[hide])];
 crate.sequence=interact([set('oneWeapon',1),done('one:weapon'),goal('one:aim','Abats les trois cibles (clic ou F)',3),emit('one:weapon'),say('Blaster équipé. Vise les trois cibles et tire : clic gauche ou F.')],{conditions:[eq('oneMoved'),eq('oneWeapon',0)],elseInstructions:[say('Tu as déjà le blaster.')]});
 // 3. Viser et tirer : trois cibles
 for(const [i,x] of [-5,0,5].entries()){const t=put('free-blaster-kit-target-large','Cible '+(i+1),TUTX(x),TUTZ(-24.8+(x===0?-.5:0)),[1.6,2.2,.3],{
   hierarchyGroup:G+' / 3 · Cibles',team:2,collision3d:true,solid3d:false,stats:{...defaultStats(),maxHealth:30,health:30},
   ai:{...defaultAi(),enabled:false,speed:0,patrolRadius:0,detection:0,attackDamage:0},tags:['warlike-one-target']});
  t.sequence=onDeath([addVar('oneTargets'),{type:'addObjectiveProgress',key:'one:aim',value:1},hide]);}
 const targetWatch=put('primitive-cube','Contrôle · cibles',TUTX(0),TUTZ(-20),[.2,.2,.2],{visible:false,collision3d:false,solid3d:false,hierarchyGroup:G+' / Logique'});
 targetWatch.sequence={enabled:true,event:'interval',interval:.5,once:true,conditions:[gte('oneTargets',3)],instructions:[done('one:aim'),goal('one:fight','Élimine les drones et le marcheur',3),emit('one:gate2'),say('Bien visé ! L’arène est ouverte.')]};
 // 4. Se défendre : arène, abris WarLike, deux drones et un marcheur
 put('free-space-kit-craft-cargoa','Navette de largage',TUTX(5.6),TUTZ(1.8),[3.6,2,5],{rotation:-15,collision3d:true,solid3d:true,hierarchyGroup:G+' / 1 · Se déplacer',tags:['warlike-one-vehicle']});
 for(const [x,z] of [[-4.5,-35],[4.5,-38],[0,-41.5]])cube('Abri · bloc de béton',TUTX(x),TUTZ(z),2.6,.9,1,'#6d7080',{hierarchyGroup:G+' / 4 · Arène'});
 put(Q+'sign-corner-hazard','Panneau · danger',TUTX(7.6),TUTZ(-28),[1,2,.3],{rotation:-90,hierarchyGroup:G+' / 4 · Arène'});
 const arena=put('primitive-cube','Déclencheur · arène',TUTX(0),TUTZ(-30.5),[.2,.2,.2],{visible:false,collision3d:false,solid3d:false,hierarchyGroup:G+' / Logique'});
 arena.sequence=enter(140,[emit('one:fight'),say('Attention : deux drones et un marcheur !')],{conditions:[gte('oneTargets',3)]});
 const foe=(asset,name,x,z,size,hp,ai)=>{const e=put(Q+asset,name,TUTX(x),TUTZ(z),size,{hierarchyGroup:G+' / 4 · Ennemis',team:2,collision3d:true,solid3d:false,
   stats:{...defaultStats(),maxHealth:hp,health:hp},tags:['warlike-one-enemy'],ai:{...defaultAi(),enabled:false,homeX:Math.round(TUTX(x)*U),homeY:Math.round(TUTZ(z)*U),patrolRadius:90,...ai}});
  e.sequences=[listen('one:fight',[{type:'setAiEnabled',value:true}]),onDeath([addVar('oneKills'),{type:'addObjectiveProgress',key:'one:fight',value:1},hide])];return e};
 foe('enemy-flying-gun','Drone 1',-5,-44,[1.2,1.2,1.2],90,{speed:80,attackRange:320,attackDamage:7,attackCooldown:2.4,detection:900});
 foe('enemy-flying-gun','Drone 2',5,-44,[1.2,1.2,1.2],90,{speed:80,attackRange:320,attackDamage:7,attackCooldown:2.4,detection:900});
 foe('enemy-2legs','Marcheur',0,-45.5,[1.2,2,1.2],120,{speed:95,attackRange:80,attackDamage:8,attackCooldown:1.5,detection:900});
 const fightWatch=put('primitive-cube','Contrôle · arène',TUTX(0),TUTZ(-40),[.2,.2,.2],{visible:false,collision3d:false,solid3d:false,hierarchyGroup:G+' / Logique'});
 fightWatch.sequence={enabled:true,event:'interval',interval:.5,once:true,conditions:[gte('oneKills',3)],instructions:[done('one:fight'),goal('one:heal','Ramasse la trousse de soin'),emit('one:gate3'),say('Arène nettoyée. Va te soigner.')]};
 // 5. Se soigner
 const kit=put(Q+'pickup-health','Trousse de soin',TUTX(0),TUTZ(-52),[1.1,1.1,1.1],{elevation3d:.5,collision3d:false,solid3d:false,hierarchyGroup:G+' / 5 · Soin'});
 kit.sequence=enter(80,[{type:'healObject',targetRole:'player',value:100},done('one:heal'),goal('one:boss','Vaincs le gardien de la porte'),emit('one:gate4'),hide,say('Santé restaurée. La porte est gardée : prépare-toi.')],{conditions:[gte('oneKills',3)]});
 // 6. Le gardien de la porte
 const boss=foe('enemy-large-gun','Gardien de la porte',0,-64.5+1.5,[2.4,3.4,2.4],420,{speed:60,attackRange:420,attackDamage:11,attackCooldown:1.9,detection:1100,patrolRadius:260});
 boss.sequences=[listen('one:gate4',[{type:'setAiEnabled',value:true},say('Le gardien de la porte se réveille !')]),onDeath([set('oneBoss',1),done('one:boss'),goal('one:portal','Passe la porte WARLIKE ONE'),emit('one:portal'),hide,say('Le gardien est tombé. La porte WARLIKE ONE est ouverte.')])];
 const shield=cube('Barrière · porte gardée',TUTX(0),TUTZ(-63.4),17,4.5,.3,'#ff3d7a',{hierarchyGroup:G+' / 6 · Porte',materialRoughness:.2});
 shield.sequences=[listen('one:portal',[{type:'setCollision',value:false},hide])];
 // 7. La porte vers le hub
 put(Q+'door','Porte WARLIKE ONE',TUTX(0),TUTZ(-64.7),[4,5.2,.6],{collision3d:false,solid3d:false,hierarchyGroup:G+' / 6 · Porte'});
 const portal=put('primitive-cube','Portail · vers le hub',TUTX(0),TUTZ(-64.3),[3.6,4.4,.1],{elevation3d:.1,color:'#c9b8ff',colorCustomized:true,materialRoughness:.1,materialMetallic:.6,collision3d:false,solid3d:false,
  hierarchyGroup:G+' / 6 · Porte',adventureInteractable:{label:'Entrer dans WARLIKE ONE',radius:170}});
 portal.sequence=interact([done('one:portal'),{type:'setPosition',targetRole:'player',x:Math.round(HUBX(HUB.spawn.x)*U),y:Math.round(HUBZ(HUB.spawn.z)*U)},set('oneHub',1),
  goal('one:explore','Explore le hub : six districts et '+FRAGMENTS.length+' fragments cachés',FRAGMENTS.length),say('Bienvenue dans le hub WARLIKE ONE. Chaque district représente une application de l’écosystème. E près d’une porte pour la découvrir.')],
  {conditions:[eq('oneBoss')],elseInstructions:[say('La porte est scellée tant que le gardien est debout.')]});
 // Découvertes de l'entraînement
 const tutoCrate=put('prop-crate','Caisse d’atterrissage',TUTX(6.6),TUTZ(-3),[1.2,1,1.2],{hierarchyGroup:G+' / Découvertes',adventureInteractable:{label:'Ouvrir la caisse',radius:140}});
 tutoCrate.sequence=interact([addVar('oneFound'),found('tuto-crate'),say('Découverte : Caisse d’atterrissage. Quelqu’un a laissé une carte de la ville à l’intérieur.')],{once:true});
 const note=cube('Note de Nalia',TUTX(-7.4),TUTZ(-21),.5,.02,.65,'#f4ecd8',{collision3d:false,solid3d:false,hierarchyGroup:G+' / Découvertes',adventureInteractable:{label:'Lire la note',radius:130}});
 note.sequence=interact([addVar('oneFound'),found('tuto-note'),say('Note froissée : « Ne pas confondre guérison et certitude. » Signé N.K.')],{once:true});
 const board=put(Q+'collectible-board','Plan de WARLIKE ONE',TUTX(6.6),TUTZ(-54),[.8,.8,.8],{elevation3d:1,collision3d:false,solid3d:false,hierarchyGroup:G+' / Découvertes'});
 board.sequence=enter(70,[addVar('oneFound'),found('tuto-board'),hide,say('Découverte : Plan de WARLIKE ONE.')]);

 // ---------------- Hub (au nord) ----------------
 const H='Hub';
 cube('Sol · hub',HUBX(0),HUBZ(0),80,.25,80,'#1b1d33',{elevation3d:-.25,tags:['ai-walkable'],hierarchyGroup:H+' / Sol',materialRoughness:.9});
 for(const [x,z,w,d] of [[-13,2,5,48],[13,2,5,48],[0,-22,26,5],[0,26,26,5],[0,-15.5,5,13],[0,24,5,30]])cube('Route',HUBX(x),HUBZ(z),w,.02,d,'#24273f',{elevation3d:0,collision3d:false,solid3d:false,hierarchyGroup:H+' / Routes'});
 cube('Jardin sud',HUBX(0),HUBZ(34.2),78,.02,9.5,'#173430',{collision3d:false,solid3d:false,hierarchyGroup:H+' / Jardins'});
 for(const [x,z,w,d] of [[0,-39.6,79.4,.25],[0,39.6,79.4,.25],[-39.6,0,.25,79.4],[39.6,0,.25,79.4]])cube('Rambarde lumineuse',HUBX(x),HUBZ(z),w,.9,d,'#2a2450',{hierarchyGroup:H+' / Limites'});
 // Place centrale, fontaine et hologramme
 put('primitive-cylinder','Place centrale',HUBX(0),HUBZ(0),[18,.04,18],{color:'#34375a',colorCustomized:true,collision3d:false,solid3d:false,hierarchyGroup:H+' / Place'});
 const fountain=put('primitive-cylinder','Fontaine',HUBX(0),HUBZ(0),[6.4,.6,6.4],{color:'#3a3d5c',colorCustomized:true,collision3d:true,solid3d:true,hierarchyGroup:H+' / Place',adventureInteractable:{label:'Écouter l’hologramme',radius:330}});
 put('primitive-cylinder','Eau',HUBX(0),HUBZ(0),[5.9,.08,5.9],{elevation3d:.58,color:'#3fd0ff',colorCustomized:true,materialRoughness:.05,materialMetallic:.2,collision3d:false,solid3d:false,hierarchyGroup:H+' / Place'});
 put('primitive-sphere','Hologramme WARLIKE',HUBX(0),HUBZ(0),[2,2,2],{elevation3d:2.4,color:'#ff44da',colorCustomized:true,materialRoughness:.1,materialMetallic:.7,collision3d:false,solid3d:false,hierarchyGroup:H+' / Place'});
 light('Lumière · place',HUBX(0),HUBZ(0),'#c9b8ff',5,1.8,26,H+' / Éclairage');
 const LORE=['« Ne pas confondre guérison et certitude. » — EXTINCTION 2091','« Ton ombre dépasse. » — La Promesse des Ombres','À l’aube du quarante-troisième jour, le pont de Sarne tenait encore. — La Dernière Ligne'];
 fountain.sequences=LORE.map((line,i)=>interact([found('fountain-lore'),say('Hologramme : '+line),set('oneLore',(i+1)%LORE.length)],{conditions:[eq('oneLore',i)]}));
 for(const a of [22.5,67.5,112.5,157.5,202.5,247.5,292.5,337.5]){const r=a*Math.PI/180;put('prop-bench','Banc',HUBX(Math.cos(r)*7.4),HUBZ(Math.sin(r)*7.4),[2,.9,.6],{rotation:Math.round(90-a),hierarchyGroup:H+' / Place'})}
 // Districts : tour, bandeaux, porte et entrée
 for(const d of DISTRICTS){
  const g=H+' / Districts / '+d.name,h=d.id==='heart'?24:12;
  cube(d.name,HUBX(d.x),HUBZ(d.z),10,h,10,'#1c1f36',{hierarchyGroup:g,materialRoughness:.6,materialMetallic:.2,tags:['warlike-one-district']});
  for(let y=3;y<h;y+=4)cube('Bandeau néon',HUBX(d.x),HUBZ(d.z),10.12,.12,10.12,d.color,{elevation3d:y,collision3d:false,solid3d:false,hierarchyGroup:g,materialRoughness:.2});
  if(d.id==='heart'){cube('Nexus · étage',HUBX(d.x),HUBZ(d.z),7,8,7,'#1c1f36',{elevation3d:h,hierarchyGroup:g});put('primitive-cone','Nexus · flèche',HUBX(d.x),HUBZ(d.z),[5,6,5],{elevation3d:h+8,color:d.color,colorCustomized:true,collision3d:false,hierarchyGroup:g})}
  put(Q+'antenna-1','Antenne',HUBX(d.x-2),HUBZ(d.z-2.5),[.8,3,.8],{elevation3d:d.id==='heart'?32:h,collision3d:false,hierarchyGroup:g});
  put(Q+'ac-stacked','Climatiseurs',HUBX(d.x-2.5),HUBZ(d.z+2),[1.4,1.6,1.4],{elevation3d:d.id==='heart'?32:h,collision3d:false,hierarchyGroup:g});
  light('Lumière · '+d.name,HUBX(entrance(d).x),HUBZ(entrance(d).z),d.color,4,1.4,12,g);
  const e=entrance(d),pad=put('primitive-cylinder','Entrée · '+d.name,HUBX(e.x),HUBZ(e.z),[3,.1,3],{color:d.color,colorCustomized:true,collision3d:false,solid3d:false,hierarchyGroup:g,
   adventureInteractable:{label:'Entrer · '+d.name,radius:170},tags:['warlike-one-entrance']});
  // La porte propose le site du district : le joueur l'ouvre lui-même (clic ou touche O).
  pad.sequence=interact([addVar('oneVisited_'+d.id),say(d.name+' · application WarLike en ligne.'),{type:'openLink',value:d.site,label:d.name}]);
 }
 // Objets WarLike devant les districts (modèles du kit cyberpunk et du kit blaster)
 const D=id=>DISTRICTS.find(d=>d.id===id),beside=(d,side)=>{const e=entrance(d),o=d.x===0?{x:0,z:1}:{x:-Math.sign(d.x),z:0},s={x:o.z,z:-o.x};return [HUBX(e.x-o.x*.2+s.x*side),HUBZ(e.z-o.z*.2+s.z*side)]};
 put(Q+'computer-large','Console de commandement',...beside(D('engine'),-7.2),[1.6,1.6,1],{hierarchyGroup:H+' / Districts / ENGINE'});
 put(Q+'tv-1','Écran 3D',...beside(D('modeliser'),-7.2),[1.8,1.8,.4],{hierarchyGroup:H+' / Districts / MODELISER'});
 put(Q+'tv-2','Écran de scène',...beside(D('studio'),7.2),[1.8,1.8,.4],{hierarchyGroup:H+' / Districts / STUDIO'});
 for(const k of [0,1])put('prop-crate','Caisse de ravitaillement',...beside(D('business'),7.2+k),[1,1,1],{hierarchyGroup:H+' / Districts / BUSINESS'});
 // WarLike Originals : modèles propres à WarLike (pas encore dans le catalogue de l'Engine).
 // WarLike Originals : les vrais modèles du store (WarLike Modular Starter, CC0), dans le catalogue de l'Engine.
 // L'étiquette wlo:<id> est conservée pour l'ancienne version three.js du jeu.
 const original=(id,name,cx,cz,size,props={})=>put('warlike-original-'+id,name,cx,cz,size,{collision3d:true,solid3d:true,tags:['wlo:'+id,'warlike-original'],hierarchyGroup:H+' / WarLike Originals',...props});
 original('mars-habitat','Habitat martien',HUBX(-33),HUBZ(-33),[6.4,4,6.4],{rotation:-135});
 original('industrial-warehouse','Entrepôt industriel',HUBX(33),HUBZ(-33),[7.2,5,7.2],{rotation:135});
 original('radar-station','Station radar du Nexus',HUBX(D('heart').x+4.2),HUBZ(D('heart').z-4.2),[2.4,3,2.4],{elevation3d:24,collision3d:false,solid3d:false});
 for(const [x,z] of [[-43,-43],[43,-43],[-43,43],[43,43]])original('guard-tower','Tour de garde',HUBX(x),HUBZ(z),[3,9,3],{rotation:Math.round(Math.atan2(-x,-z)*180/Math.PI)});
 for(const x of [-3,0,3])original('concrete-road-block','Bloc de béton',HUBX(x),HUBZ(38.4),[1.8,.9,.8],{collision3d:false,solid3d:false});
 // Véhicules : voitures garées le long des routes, circulation sur la boucle (pilotée par le jeu), bus à l'arrêt sud.
 // Les voitures « Circulation » partent de leur position et suivent la boucle de routes (x = ±12, z = -21 → 25) dans WARLIKE ONE.
 const VG=H+' / Véhicules',car=(asset,name,x,z,rot,props={})=>put(asset,name,HUBX(x),HUBZ(z),asset.includes('bus')?[9,3.1,2.6]:[2,1.6,4.3],{rotation:rot,collision3d:true,solid3d:true,hierarchyGroup:VG,tags:['warlike-one-vehicle'],...props});
 const CARS='quaternius-cars-',parked=[['normalcar1',-14.8,-17],['taxi',-14.8,-3],['suv',-14.8,10.5],['sportscar',14.8,-15],['normalcar2',14.8,-2],['cop',14.8,10]];
 for(const [m,x,z] of parked)car(CARS+m,'Voiture garée',x,z,0);
 car('quaternius-publictransport-bus','Bus · arrêt WARLIKE ONE',-6,27.3,0,{tags:['warlike-one-vehicle','warlike-one-bus']});
 // Circulation : les voitures suivent la boucle de routes du hub (Spline Animate en boucle), partent de leur
 // place, se suivent sans se rentrer dedans et freinent devant le joueur en klaxonnant (signal one:horn).
 const loop=[[-12,-18],[-9,-21],[9,-21],[12,-18],[12,22],[9,25],[-9,25],[-12,22]].map(([x,z])=>HUBX(x)+','+HUBZ(z)).join(' ; ');
 [['sportscar2',-12,6,180],['taxi',12,-8,0],['normalcar1',4,-21,-90],['suv',-4,25,90]].forEach(([m,x,z,rot],i)=>car(CARS+m,'Circulation · '+m,x,z,rot,{collision3d:false,solid3d:false,tags:['warlike-one-vehicle','warlike-one-traffic'],
  splineAnimate:{...defaultSplineAnimate(),points:loop,speed:6+(i%3)*1.2,loopMode:'loop',alignToPath:true,smooth:true,startAtNearest:true,yieldDistance:5,yieldSignal:'one:horn'}}));
 put('primitive-cube','Contrôle · circulation',HUBX(0),HUBZ(2),[.2,.2,.2],{visible:false,collision3d:false,solid3d:false,hierarchyGroup:VG,sequence:listen('one:horn',[{type:'playSound',value:'horn'},{type:'message',value:'Tut tut ! Une voiture te laisse passer.'}],false)});
 // Lampadaires, arbres et skyline
 for(const z of [-10,6,14,24])for(const x of [-16,16])put(Q+'light-street-'+(x<0?1:2),'Lampadaire',HUBX(x),HUBZ(z),[1,4.4,1],{rotation:x<0?90:-90,hierarchyGroup:H+' / Rue'});
 for(const x of [-8,0,8])for(const z of [-25,29])put(Q+'light-street-1','Lampadaire',HUBX(x),HUBZ(z),[1,4.4,1],{hierarchyGroup:H+' / Rue'});
 TREES.forEach(([x,z],i)=>put(i%2?'nature-oak':'nature-pine','Arbre',HUBX(x),HUBZ(z),[2,3.4,2],{hierarchyGroup:H+' / Jardins'}));
 const sky=['building-skyscraper-a','building-skyscraper-b','building-skyscraper-c','building-skyscraper-d','building-skyscraper-e','low-detail-building-a','low-detail-building-c','low-detail-building-e','low-detail-building-g','low-detail-building-wide-a'];
 for(let i=0;i<24;i++){const a=i/24*Math.PI*2,R=47,tall=i%3!==2,hgt=tall?18+(i*7)%20:9+(i*5)%8;
  put(K+sky[tall?i%5:5+i%5],'Immeuble',HUBX(Math.cos(a)*R),HUBZ(Math.sin(a)*R),[7,hgt,7],{rotation:Math.round(-a*180/Math.PI-90),collision3d:false,hierarchyGroup:H+' / Skyline'})}
 // Habitants : les personnages WarLike attendent devant leur district
 const byDistrict={};for(const p of PERSONAS)(byDistrict[p[1]]??=[]).push(p);
 for(const [id,list] of Object.entries(byDistrict)){const d=D(id),slots=[2.6,-2.6,3.9,-3.9,5.2,-5.2,6.5];
  list.forEach(([name,,model],i)=>{const [x,z]=beside(d,slots[i]);put(C+model,name,x,z,[.9,1.9,.5],{hierarchyGroup:H+' / Personnages / '+d.name,collision3d:true,solid3d:false,
   rotation:d.x===0?0:(d.x<0?90:-90),tags:['warlike-one-persona'],adventureInteractable:{label:'Parler à '+name,radius:130},
   sequence:interact([say(name+' · '+d.name+' : « Bienvenue dans WARLIKE ONE. »')])})});}
 const pug=put(C+'pug','Monsieur Carlin',HUBX(-6),HUBZ(10),[.8,1.6,.5],{hierarchyGroup:H+' / Personnages',collision3d:true,solid3d:false,tags:['warlike-one-secret'],adventureInteractable:{label:'Saluer Monsieur Carlin',radius:130}});
 pug.sequence=interact([addVar('oneFound'),found('pug'),say('Monsieur Carlin te salue. On ne sait pas d’où il vient.')],{once:true});
 // Découvertes du hub
 for(const [index,[name,x,z]] of FRAGMENTS.entries()){const f=put(Q+'collectible-gear',name,HUBX(x),HUBZ(z),[.8,.8,.8],{elevation3d:1,collision3d:false,solid3d:false,hierarchyGroup:H+' / Découvertes',tags:['warlike-one-fragment']});
  f.sequence=enter(80,[addVar('oneFound'),found('frag-'+index),{type:'addObjectiveProgress',key:'one:explore',value:1},hide,say('Découverte : '+name+'.')])}
 const stage=put('primitive-cylinder','Scène · concert SEVEN',HUBX(17),HUBZ(-25.6),[3.8,.3,3.8],{color:'#2a1030',colorCustomized:true,collision3d:false,solid3d:false,hierarchyGroup:H+' / Découvertes',adventureInteractable:{label:'Lancer le concert',radius:150}});
 stage.sequence=interact([addVar('oneFound'),found('concert-studio'),say('♪ WarLike SEVEN monte sur scène : la huitième voix résonne dans tout le district STUDIO.')],{once:true});
 const supply=put('prop-crate','Caisse · BUSINESS',HUBX(18.8),HUBZ(25.2),[1.1,1.1,1.1],{hierarchyGroup:H+' / Découvertes',adventureInteractable:{label:'Ouvrir la caisse',radius:140}});
 supply.sequence=interact([addVar('oneFound'),found('crate-business'),say('Découverte : la caisse contenait un badge de négociant.')],{once:true});

 // ---------------- Lancement ----------------
 player.sequence={enabled:true,event:'start',once:true,instructions:[
  set('oneMoved',0),set('oneWeapon',0),set('oneTargets',0),set('oneKills',0),set('oneBoss',0),set('oneHub',0),set('oneFound',0),set('oneLore',0),
  goal('one:move','Avance jusqu’à la balise'),
  say('WARLIKE ONE · Entraînement. ZQSD / WASD pour avancer, souris pour regarder, Espace pour sauter, clic ou F pour tirer, E pour interagir.')]};
 player.adventure={title:'WARLIKE ONE',combatEnabled:true,items:[],notes:DISCOVERIES.map(([id,title,text,hint])=>({key:'oneD_'+id,title,text,hint})),
  demo:{id:'warlikeone',title:'WARLIKE ONE · scène 3D native',
   description:'L’entraînement de WARLIKE ONE puis le hub de l’écosystème : six districts, les personnages WarLike et des découvertes cachées.',
   features:['Scène éditable','Caméra TPS','Combat','Blueprint','IA ennemie','Hub et découvertes'],
   steps:[{goal:'one:move',targetId:beacon.id},{goal:'one:weapon',targetId:crate.id},{goal:'one:aim',targetId:targetWatch.id},{goal:'one:fight',targetId:arena.id},{goal:'one:heal',targetId:kit.id},{goal:'one:boss',targetId:boss.id},{goal:'one:portal',targetId:portal.id}]}};
 return {entities,selected:[player.id],nextId:entities.length+1,playerId:player.id,genre:'action',
  camera:{x:Math.round(TUTX(0)*U)-600,y:Math.round(TUTZ(-10)*U)-400,zoom:.5},
  guide:'WARLIKE ONE · Entraînement (balise → blaster → cibles → arène → soin → gardien → porte) puis hub aux six districts. ZQSD / souris · Espace : saut · clic ou F : tir · E : interagir.'};
}
