import {componentChoices,addObjectComponent,resetObjectComponent,removeObjectComponent,webDataComponentKinds,inspectorComponentRank} from '../core/component-definitions.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {workspace} from '../core/workspaces.js';
import {portableComponentKinds,webComponentKinds} from '../core/runtime-capabilities.js';
import {componentMenuPath,componentMenuChildren,componentMenuGroupItems,componentFolderCategories} from './component-menu-tree.js';
import {inspectBlueprintGame} from '../core/blueprint-validation.js';
import {inspectRuntimeCompatibility} from '../core/runtime-capabilities.js';
import {gameProject} from '../core/game-project.js';
import {groundHint,referenceHints,createGroundUnder} from '../core/ground-hint.js';
import {cinematicHints} from '../core/cinematic-hints.js';
const countLabel=(count,word)=>count+' '+word+(count>1?'s':'');
const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
// The Add Component picker lists every component supported by the current
// project mode. Existing entities and unknown legacy component data are untouched.
const featuredKinds=new Set(['collider2d','rigidbody2d','collider3d','rigidbody3d','joint3d','cameraRig','controller2d','controller3d','animatorGraph','ai','sequence','stats','inventory','webScripts','warScripts']);
// Native entries are real components, not prefabs. Web portability is reported per kind.
const nativePrimaryKinds=new Set(['Weapon','Damageable','Health','Projectile','Rigidbody','Team','Score','Respawn','DeathmatchRules','SpawnPoint','AmmoPickup','HealthPickup','KillZone','ObjectiveZone','AutoRotate','LinearMotion','FollowActor','VehicleController','TacticalSquad','Roleplay','RacingRules','SimulationEconomy','RpgProgression','FourXEmpire']);
const nativeCategories=Object.freeze({
 Weapon:'Gameplay',Damageable:'Gameplay',Health:'Gameplay',Projectile:'Gameplay',
 Rigidbody:'Physics',Team:'Gameplay',Score:'Gameplay',Respawn:'Gameplay',DeathmatchRules:'Gameplay',
 SpawnPoint:'Gameplay',AmmoPickup:'Gameplay',HealthPickup:'Gameplay',KillZone:'Gameplay',ObjectiveZone:'Gameplay',
 AutoRotate:'Movement',LinearMotion:'Movement',FollowActor:'Navigation',
 VehicleController:'Vehicles',TacticalSquad:'Navigation',
 Roleplay:'Gameplay',RacingRules:'Gameplay',SimulationEconomy:'Gameplay',RpgProgression:'Gameplay',FourXEmpire:'Gameplay'
});
const unityCategories=Object.freeze({
 Animation:['animatorGraph','spriteAnimation2d','splineAnimate'],
 Audio:['audio','audioListener','audioReverbZone','audioLowPassFilter','audioHighPassFilter','audioEchoFilter','audioDistortionFilter','audioReverbFilter','audioChorusFilter'],
 Constraints:['positionConstraint','rotationConstraint','scaleConstraint','lookAtConstraint','aimConstraint','parentConstraint'],
 Playables:['playableDirector','timelineTrigger'],
 Effects:['particleSystem','fxEmitter','lineRenderer','trailRenderer','particleSystemForceField','lensFlare','halo'],
 Event:['sequence','adventureInteractable','eventTrigger','physicsRaycaster','eventSystem'],
 Input:['cameraRig','inputActions'],
 Movement:['controller2d','controller3d'],
 Layout:['uiCanvas','uiRect','uiElement','horizontalLayoutGroup','verticalLayoutGroup','gridLayoutGroup','layoutElement','contentSizeFitter','aspectRatioFitter','canvasGroup'],
 UI:['uiToggle','toggleGroup','uiScrollbar','uiSlider','uiDropdown','uiInputField','uiScrollRect','uiMask','rectMask2d','uiShadow','uiOutline'],
 Mesh:['textMesh'],
 Tilemap:['tilemap2d'],
 Navigation:['ai','navigationAgent','tacticalUnit','rtsResource','rtsHarvester','rtsDepot','rtsProduction','rtsHeadquarters','rtsCommander','rtsMinimap','rtsCamera','rtsBuildable','rtsBuilder','rtsConstruction','rtsTech','data-FollowActor','data-TacticalSquad','navMeshObstacle','navMeshSurface','navMeshLink','vehiclePursuit'],
 'Physics 2D':['collider2d','rigidbody2d','joint2d','effector2d','constantForce2d','edgeCollider2d','polygonCollider2d','platformEffector2d','surfaceEffector2d','pointEffector2d','buoyancyEffector2d','areaEffector2d','distanceJoint2d','springJoint2d','fixedJoint2d','hingeJoint2d','sliderJoint2d','targetJoint2d','frictionJoint2d','relativeJoint2d','wheelJoint2d'],
 Physics:['collider3d','rigidbody3d','joint3d','grab3d','constantForce','springJoint3d','characterJoint3d','configurableJoint3d','data-Rigidbody'],
 Rendering:['light','sceneCamera3d','camera2d','pixelPerfectCamera2d','environmentProbe3d','spriteRenderer2d','sortingGroup','spriteMask','lodGroup','billboard','meshShadows','volume','sky','weather'],
 Miscellaneous:['windZone'],
 Video:['videoPlayer'],
 Vehicles:['data-VehicleController','vehicleController','groundVehiclePhysics','aircraftPhysics','aircraftSystems','aircraftLandingGear'],
 Scripts:['webScripts','warScripts'],
 Gameplay:['fpsWeapon','fpsLoadout','fpsGrenades','fpsPickup','fpsWaveSpawner','platformerEnemy','platformerHazard','platformerAttack','platformerLives','battleRoyaleZone','battleRoyaleCombatant','simStock','simMachine','simMarket','animalController','characterSelect','stats','inventory','adventureInteractable','superhero','rpgProgression','horrorHideConfig','horrorFearConfig','data-Weapon','data-Damageable','data-Health','data-Projectile','data-Team','data-Score','data-Respawn','data-DeathmatchRules','data-SpawnPoint','data-AmmoPickup','data-HealthPickup','data-KillZone','data-ObjectiveZone','data-Roleplay','data-RacingRules','data-SimulationEconomy','data-RpgProgression','data-FourXEmpire']
});
const categoryById=new Map(Object.entries(unityCategories).flatMap(([group,ids])=>ids.map(id=>[id,group])));
const fallbackComponentCategory=option=>categoryById.get(option.id)||(
 option.id?.startsWith('data-')?(nativeCategories[option.id.slice(5)]||'Miscellaneous'):option.runtime==='dotnet'?'Scripts':option.category==='Personnage'?'Gameplay':option.category==='Intelligence artificielle'?'Navigation':'Miscellaneous'
);
export const unityComponentCategory=option=>componentMenuPath(option,fallbackComponentCategory(option))[0];
// Unity's categories first, in Unity's order (Physics 2D before Physics), then the WarLike categories,
// placed after them the way Unity places the categories added by a package.
export const componentCategoryOrder=Object.freeze(['Animation','Audio','Constraints','Effects','Event','Input','Layout','Mesh','Miscellaneous','Navigation','Physics 2D','Physics','Playables','Rendering','Scripts','Tilemap','UI','Video','Movement','Vehicles','Gameplay']);
// Menu names of the components that have a direct Unity equivalent. The component itself and its
// Inspector card are unchanged; the search still finds the WarLike name.
export const unityComponentNames=Object.freeze({
 collider3d:'Box Collider',collider2d:'Box Collider 2D',rigidbody3d:'Rigidbody',light:'Light',audio:'Audio Source',
 sceneCamera3d:'Camera',camera2d:'Camera',environmentProbe3d:'Reflection Probe',spriteRenderer2d:'Sprite Renderer',
 tilemap2d:'Tilemap',animatorGraph:'Animator',uiCanvas:'Canvas',uiRect:'Rect Transform',playableDirector:'Playable Director'
});
const categoryOrder=componentCategoryOrder;
export const unityComponentCategories=options=>[...new Set(options.map(unityComponentCategory))].sort((a,b)=>{
 const ai=categoryOrder.indexOf(a),bi=categoryOrder.indexOf(b);
 return (ai<0?999:ai)-(bi<0?999:bi)||a.localeCompare(b,'en');
});

export const componentBrowserCategory=option=>{
 if(option.id==='script')return 'Scripts';
 if(['collider2d','rigidbody2d','collider3d','rigidbody3d','joint3d'].includes(option.id))return 'Physique';
 if(['cameraRig','light','audio'].includes(option.id))return 'Rendu et scène';
 if(['webScripts','warScripts'].includes(option.id))return 'Scripts';
 return option.category||'Autres';
};
// Names people type out of habit from other engines. They only help the search find a real entry.
export const componentSearchAliases=Object.freeze({
 collider3d:'box collider boite collision hitbox','collider3d-sphere':'sphere collider boule','collider3d-capsule':'capsule collider',
 collider2d:'box collider 2d rectangle collision hitbox','collider2d-circle':'circle collider 2d rond','collider2d-capsule':'capsule collider 2d',
 rigidbody3d:'rigid body gravite masse',rigidbody2d:'rigid body 2d gravite masse',
 controller3d:'character controller joueur player fps tps',controller2d:'character controller joueur player plateforme',
 light:'point light spot light directional light lumiere lampe projecteur soleil sun',
 audio:'audio source son musique sound',sceneCamera3d:'camera',camera2d:'camera',cameraRig:'camera follow suivi',
 textMesh:'text texte label',uiElement:'button image text bouton',uiCanvas:'canvas hud interface',
 particleSystem:'particles particules vfx',fxEmitter:'particles particules vfx',animatorGraph:'animator state machine',
 navigationAgent:'navmesh agent pathfinding',ai:'ia enemy ennemi npc pnj',
 webScripts:'script javascript typescript js ts code',warScripts:'script warscript wls code',
 stats:'health vie sante hp',inventory:'items objets sac'
});
const normalizeComponentSearch=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('fr');
export const componentBrowserMatches=(option,query)=>{
 const terms=normalizeComponentSearch(query).trim().split(/\s+/).filter(Boolean);
 const path=componentMenuPath(option,unityComponentCategory(option));
 const index=normalizeComponentSearch([option.name,option.cardTitle||'',option.category,option.description,option.id,option.runtime,componentSearchAliases[option.id]||'',...path].join(' '));
 return terms.every(term=>index.includes(term));
};
export const orderComponentBrowserOptions=options=>[...options].sort((a,b)=>
 Number(!featuredKinds.has(a.id))-Number(!featuredKinds.has(b.id))||
 componentBrowserCategory(a).localeCompare(componentBrowserCategory(b),'fr')||
 a.name.localeCompare(b.name,'fr')
);
// Search results are ranked like Unity's picker: the component whose name
// matches best comes first, so typing a few letters then Enter adds it.
// 0 exact name · 1 name starts with the query · 2 a word of the name starts
// with it · 3 name contains it · 4 match only in category/description/ID.
export const componentSearchScore=(option,query)=>{
 const q=normalizeComponentSearch(query).trim().replace(/\s+/g,' ');if(!q)return 4;
 const name=normalizeComponentSearch(option.name);
 if(name===q)return 0;
 if(name.startsWith(q))return 1;
 if(name.split(/[^\p{L}\p{N}]+/u).some(word=>word.startsWith(q)))return 2;
 // 3 also when every typed word is in the name, in any order ("sphere collider" → "Collider 3D · Sphère").
 return name.includes(q)||q.split(' ').every(word=>name.includes(word))?3:4;
};
export const rankComponentBrowserOptions=(options,query)=>{
 const ordered=orderComponentBrowserOptions(options);
 if(!normalizeComponentSearch(query).trim())return ordered;
 return ordered.map((option,index)=>({option,index,score:componentSearchScore(option,query)}))
  .sort((a,b)=>a.score-b.score||a.index-b.index).map(entry=>entry.option);
};
// Unity lists one collider per shape. WarLike has one Collider component with a shape setting, so each
// shape gets its own entry: it adds the same real component with that shape already selected.
export function componentShapePresets(owner,mode){
 const collider=(id,key,shape,name,description)=>({id,cardKey:key,name,category:'Physique',description,runtime:'web',attached:owner[key]!=null,
  add:()=>{if(!addObjectComponent(owner,key,mode))return false;owner[key].shape=shape;return true}});
 return mode==='3d'?[
  collider('collider3d-sphere','collider3d','sphere','Sphere Collider','Collider 3D réglé sur une sphère. La forme reste modifiable dans le composant.'),
  collider('collider3d-capsule','collider3d','capsule','Capsule Collider','Collider 3D réglé sur une capsule verticale, la forme habituelle d’un personnage.')
 ]:[
  collider('collider2d-circle','collider2d','circle','Circle Collider 2D','Collider 2D réglé sur un cercle. La forme reste modifiable dans le composant.'),
  collider('collider2d-capsule','collider2d','capsule','Capsule Collider 2D','Collider 2D réglé sur une capsule.')
 ];
}
// Native kinds are stored under their code name ("DeathmatchRules"). The menu shows it in words and says
// where it runs, so it is not mistaken for the Web component of a similar name.
export const nativeComponentName=(kind,portable)=>(kind==='FourXEmpire'?'4X Empire':String(kind).replace(/([a-z0-9])([A-Z])/g,'$1 $2'))+(portable?' · natif':' · C# local');
export function openComponentBrowser(){
 const button=document.querySelector('#objectComponentBrowser>summary');
 if(button)button.click();
}
export function renderComponentBrowser(parent,owner,nativeCatalog,openScript){
 const root=make('details','inspector-add-component');root.id='objectComponentBrowser';
 const heading=make('summary','','Add Component');
 heading.setAttribute('aria-label','Ajouter un composant WarLike');
 root.append(heading);
 const options=componentChoices(workspace.mode)
  .map(d=>({...d,name:unityComponentNames[d.id]||d.name,cardTitle:d.name,runtime:d.runtime||'web',attached:d.id==='sequence'?false:['warScripts','webScripts'].includes(d.id)?(owner[d.id]?.length||0)>=8:owner[d.id]!=null,add:()=>addObjectComponent(owner,d.id,workspace.mode)}));
 if(workspace.mode==='3d')options.push({
  id:'light',name:unityComponentNames.light,cardTitle:'Lighting 3D',category:'Rendu et scène',
  description:'Éclaire la scène 3D. Lumière ponctuelle par défaut ; le type (spot, directionnelle) se choisit dans le composant.',runtime:'web',
  attached:!!owner.lightType&&owner.lightType!=='none',
  add:()=>{Object.assign(owner,{lightType:'point',lightEnabled:true,lightColor:'#ffd48b',lightIntensity:3,lightRange:13,lightAngle:45});return true}
 });
 options.push({
  id:'audio',name:'Audio Source',category:'Rendu et scène',
  description:'Son spatial et clip audio.',runtime:'web',
  attached:owner.audioEnabled!==undefined,
  add:()=>{Object.assign(owner,{audioEnabled:true,audioClip:'kenney-interface-sounds-click_001',audioGain:.6,audioRange:18,audioInterval:3});return true}
 });
 options.push(...componentShapePresets(owner,workspace.mode));
 for(const [category,kinds] of Object.entries(nativeCatalog)){
  for(const [kind,defaults] of Object.entries(kinds)){
   if(!nativePrimaryKinds.has(kind))continue;
   const portable=portableComponentKinds.has(kind)||webComponentKinds.has(kind);
   options.push({
    id:'data-'+kind,cardTitle:kind,name:nativeComponentName(kind,portable),category:nativeCategories[kind]||category,
    // In a 2D project the native Rigidbody belongs with the 2D bodies, not in a Physics category of its own.
    ...(kind==='Rigidbody'&&workspace.mode==='2d'?{menuPath:['Physics 2D','Rigidbodies']}:{}),
    description:portable
     ?'Composant de comportement Web existant ; réglages enregistrés dans l’objet. Vérifier son effet dans Play et export.'
     :'Composant natif nécessitant le pont .NET local. Non disponible en export Web.',
    runtime:portable?'web':'dotnet',
    attached:owner.csharpComponents?.some(c=>c.kind===kind),
    add:()=>{
     owner.csharpComponents??=[];
     if(owner.csharpComponents.some(c=>c.kind===kind))return false;
     owner.csharpComponents.push({kind,...structuredClone(defaults),...(portable?{runtime:'web'}:{})});
     return true;
    }
   });
  }
 }
 // Script Studio is an editor tool, never a fake attachable component.
 // It remains accessible through its dedicated Inspector/toolbar action.
 const popup=make('div','unity-component-popup');
 popup.setAttribute('role','dialog');popup.setAttribute('aria-label','Ajouter un composant');
 popup.hidden=true;
 const search=make('input','unity-component-search');search.type='search';search.placeholder='Rechercher : physique, IA, animation, script…';search.setAttribute('aria-label','Rechercher un composant');
 const list=make('div','component-browser-results'),hint=make('small','component-browser-hint');
 const trail=make('nav','component-browser-breadcrumb');trail.setAttribute('aria-label','Navigation catégories');
 let activeCategory=null,activeSubcategory=null;
 const title=make('div','unity-component-popup-title','Add Component');
 popup.append(title,search,trail,list,hint);
 // A body-level popup avoids being clipped by the narrow, scrolling Inspector.
 document.body.append(popup);
 let opened=false;
 let positionFrame=0;
 const schedulePosition=()=>{if(!opened||positionFrame)return;positionFrame=requestAnimationFrame(()=>{positionFrame=0;position()})};
 const position=()=>{
  if(!opened)return;
  if(!heading.isConnected){close();popup.remove();return}
  const anchor=heading.getBoundingClientRect(),width=Math.min(330,Math.max(240,window.innerWidth-16));
  popup.style.width=width+'px';
  popup.style.left=Math.max(8,Math.min(window.innerWidth-width-8,anchor.left+(anchor.width-width)/2))+'px';
  // Open on the side with more room and never taller than that room, so the
  // list is never cut off by the window edge.
  // The full category list needs about 440 px: below that, take the side with more room.
  const below=window.innerHeight-anchor.bottom,above=below<440&&anchor.top>below;
  popup.style.maxHeight=Math.max(180,Math.min(520,(above?anchor.top:below)-13))+'px';
  popup.style.top=above?'auto':Math.max(8,anchor.bottom+5)+'px';
  popup.style.bottom=above?Math.max(8,window.innerHeight-anchor.top+5)+'px':'auto';
 };
 const close=()=>{
  if(!opened)return;opened=false;popup.hidden=true;root.open=false;
  document.removeEventListener('pointerdown',outside,true);
  document.removeEventListener('keydown',keyboard,true);
  window.removeEventListener('resize',schedulePosition);
  document.removeEventListener('scroll',schedulePosition,true);
  window.removeEventListener('pointermove',schedulePosition);
  if(positionFrame){cancelAnimationFrame(positionFrame);positionFrame=0}
  if(heading.isConnected)heading.focus();
 };
 const outside=e=>{if(!popup.contains(e.target)&&!heading.contains(e.target))close()};
 const keyboard=e=>{
  if(e.key==='Escape'){e.preventDefault();if(activeSubcategory&&!search.value.trim()){activeSubcategory=null;render()}else if(activeCategory&&!search.value.trim()){activeCategory=null;render()}else close()}
  const buttons=[...list.querySelectorAll('button:not(:disabled)')],current=buttons.indexOf(document.activeElement);
  if(e.key==='ArrowDown'&&document.activeElement===search){e.preventDefault();buttons[0]?.focus()}
  else if(e.key==='ArrowDown'&&current>=0){e.preventDefault();buttons[Math.min(buttons.length-1,current+1)].focus()}
  else if(e.key==='ArrowUp'&&current>=0){e.preventDefault();if(current===0)search.focus();else buttons[current-1].focus()}
  // Enter in the search field adds the best match, as in Unity.
  else if(e.key==='Enter'&&document.activeElement===search&&search.value.trim()){e.preventDefault();list.querySelector('button.component-browser-option:not(:disabled)')?.click()}
 };
 const attach=option=>{
  close();
  if(option.add()){
   record('Ajouter '+option.name);notify();
   requestAnimationFrame(()=>{
    const matches=[...document.querySelectorAll('#properties>.inspector-component')].filter(el=>el.dataset.componentKey===(option.cardKey||option.id)||el.dataset.componentTitle===(option.cardTitle||option.name));
    const card=['warScripts','webScripts'].includes(option.id)?matches.at(-1):matches[0];
    if(card){card.open=true;card.scrollIntoView({block:'nearest'})}
   });
  }
 };
 const render=()=>{
  const query=search.value.trim();list.replaceChildren();list.scrollTop=0;trail.replaceChildren();
  const matched=rankComponentBrowserOptions(options.filter(o=>componentBrowserMatches(o,query)),query);
  const hasQuery=!!query;
  const back=make('button','component-browser-back',activeCategory?'‹  Composants':'Composants');
  back.type='button';back.disabled=!activeCategory||hasQuery;trail.hidden=hasQuery;
  back.onclick=()=>{if(activeSubcategory)activeSubcategory=null;else activeCategory=null;render();search.focus()};
  trail.append(back);
  if(activeCategory&&!hasQuery)trail.append(make('span','component-browser-current','› '+activeCategory+(activeSubcategory?' › '+activeSubcategory:'')));
  const pathOf=option=>componentMenuPath(option,unityComponentCategory(option));
  const renderOption=option=>{
   const button=make('button','component-browser-option');button.type='button';button.dataset.componentId=option.id;
   button.disabled=state.playing||!!option.attached;
   button.title=option.description;
   const runtimeLabel=option.runtime==='dotnet'?' · .NET local':option.runtime==='unverified'?' · Données seules, Play/export non intégrés':' · Web';
   // One line per component, as in Unity. The description shows in the footer for the row under the
   // pointer or the keyboard focus, and stays available as a tooltip.
   button.append(make('strong','',option.name));
   if(option.attached)button.append(make('span','component-browser-tag','ajouté'));
   else if(option.runtime==='dotnet')button.append(make('span','component-browser-tag','.NET local'));
   const describe=()=>{hint.textContent=option.name+' — '+option.description+runtimeLabel};
   button.onmouseenter=describe;button.onfocus=describe;button.onmouseleave=button.onblur=()=>{if(hint.dataset.rest!==undefined)hint.textContent=hint.dataset.rest};
   button.onclick=()=>attach(option);list.append(button);
  };
  if(!hasQuery&&!activeCategory){
   // Unity-style home: categories first. No demos, templates or editor actions.
   for(const category of unityComponentCategories(matched)){
    const members=matched.filter(option=>unityComponentCategory(option)===category);
    const button=make('button','component-browser-folder');
    button.type='button';button.dataset.category=category;
    button.append(make('span','component-browser-folder-name',category),make('span','component-browser-count',String(members.length)),make('span','component-browser-chevron','›'));
    button.title=countLabel(members.length,'composant');
    button.onclick=()=>{activeCategory=category;activeSubcategory=null;render()};
    list.append(button);
   }
   hint.textContent=countLabel(matched.length,'composant')+' · Ouvre une catégorie ou tape un nom.';
  }else{
   const categoryItems=activeCategory&&!hasQuery?matched.filter(option=>unityComponentCategory(option)===activeCategory):matched;
   const items=activeSubcategory&&!hasQuery?componentMenuGroupItems(matched,activeCategory,activeSubcategory,pathOf):categoryItems;
   if(hasQuery)list.append(make('h4','component-browser-category','Résultats de recherche'));
   if(activeCategory&&!hasQuery&&!activeSubcategory){
    const children=componentMenuChildren(matched,activeCategory,pathOf,{flat:!componentFolderCategories.includes(activeCategory)});
    for(const group of children.groups){
     const folder=make('button','component-browser-folder');folder.type='button';folder.dataset.subcategory=group;
     folder.append(make('span','component-browser-folder-name',group),make('span','component-browser-count',String(children.counts[group])),make('span','component-browser-chevron','›'));folder.title=countLabel(children.counts[group],'composant');
     folder.onclick=()=>{activeSubcategory=group;render()};list.append(folder)
    }
    for(const item of children.direct)renderOption(item);
   }else for(const option of items)renderOption(option);
   if(!items.length)list.append(make('p','component-browser-empty','Aucun composant trouvé pour cette recherche.'));
   hint.textContent=hasQuery
    ?countLabel(items.length,'résultat')+(items.length?' · Entrée ajoute le premier · ↑ ↓ pour parcourir':'')
    :countLabel(items.length,'composant')+' · Web = Play navigateur ; .NET local = pont C# requis. Les composants déjà présents restent intacts.';
  }
  hint.dataset.rest=hint.textContent;
 };

 heading.addEventListener('click',e=>{
  e.preventDefault();
  if(opened){close();return}
  // Unmount the previous dialog when the Inspector has been redrawn.
  document.querySelectorAll('body > .unity-component-popup').forEach(node=>{if(node!==popup)node.remove()});
  opened=true;root.open=false;activeCategory=null;activeSubcategory=null;search.value='';render();popup.hidden=false;position();
  document.addEventListener('pointerdown',outside,true);
  document.addEventListener('keydown',keyboard,true);
  window.addEventListener('resize',schedulePosition);
  document.addEventListener('scroll',schedulePosition,true);
  window.addEventListener('pointermove',schedulePosition,{passive:true});
  search.focus();
 });
 search.addEventListener('input',()=>{if(search.value.trim()){activeCategory=null;activeSubcategory=null}render()});
 parent.append(root);return root;
}
export function finishInspector(root,owner,templates,nativeCatalog,renderNative,openScript){
 renderNative(root,owner);
 const keyByTitle={'Aventure · Journal et quête':'adventure','Aventure · Interaction ciblée':'adventureInteractable','Survie · Besoins et fabrication':'survival','Survie · Ressource ou campement':'survivalNode','Survie · Cycle jour / nuit':'survivalWorld','Animator · Graphe d’états':'animatorGraph','Super-héros · Pouvoirs':'superhero','Progression RPG':'rpgProgression','Émetteur FX':'fxEmitter','Simulation · Réseau et monde':'simulationNode','Unité tactique RTS':'tacticalUnit','Collider 3D':'collider3d','Articulation 3D':'joint3d','Collider 2D':'collider2d','Box Collider 2D':'collider2d','Rigidbody 2D':'rigidbody2d','Articulation 2D':'joint2d','Zone de forces 2D':'effector2d','Contrôleur de personnage 2D':'controller2d','Stats · Santé et endurance':'stats','Inventaire':'inventory','IA · Perception et navigation':'ai','Contrôleur de personnage 3D':'controller3d','Rigidbody 3D':'rigidbody3d'};
 const cards=[...root.children].filter(el=>el.matches('.inspector-component'));
 for(const card of cards){
  const title=card.dataset.componentTitle||card.querySelector('summary')?.textContent||'';card.dataset.componentTitle=title;
  const key=keyByTitle[title];if(key)card.dataset.componentKey=key;
  const body=card.querySelector(':scope>.component-content');
  if(key&&body){
   const actions=make('div','warlike-component-actions');
   for(const [label,operation] of [['Réinitialiser',resetObjectComponent],['Supprimer',removeObjectComponent]]){const button=make('button','',label);button.type='button';button.disabled=state.playing;button.onclick=()=>{if(operation(owner,key)){record(label+' '+title);notify()}};actions.append(button)}body.append(actions);
  }
 }
 cards.sort((a,b)=>{
  const rank=card=>card.dataset.runtime==='dotnet'?80:inspectorComponentRank(card.dataset.componentTitle);
  return rank(a)-rank(b);
 });
 const header=root.querySelector('.inspector-object');if(header){
  const actions=make('div','inspector-object-actions'),blueprint=make('button','','⬡ Blueprint');blueprint.type='button';blueprint.onclick=()=>{state.selected=[owner.id];document.getElementById('openBlueprint')?.click()};const ping=make('button','','Repérer');ping.type='button';ping.title='Repérer cet objet dans Hierarchy';ping.onclick=()=>{const row=[...document.querySelectorAll('#objects [data-object-id]')].find(row=>row.dataset.objectId===String(owner.id));if(!row)return;for(const group of [row.parentElement,row.parentElement?.parentElement])if(group?.tagName==='DETAILS')group.open=true;row.scrollIntoView({block:'nearest'});row.classList.remove('inspector-ping');requestAnimationFrame(()=>row.classList.add('inspector-ping'))};actions.append(ping,blueprint);header.append(actions);
  const meta=header.querySelector('small');if(meta)meta.textContent=(workspace.mode==='3d'?'GameObject 3D':'GameObject 2D')+' · '+countLabel(cards.length,'composant');
  // Problèmes de ce GameObject, visibles avant Play : un composant incomplet (Articulation sans corps,
  // Blueprint invalide, composant non exporté…) est signalé ici au lieu d'apparaître seulement au lancement.
  if(!state.playing)setTimeout(()=>{if(!header.isConnected)return;header.querySelector('.inspector-object-issues')?.remove();
   let issues=[];try{issues=[...inspectBlueprintGame(state.entities,{requirePlayer:false}),...inspectRuntimeCompatibility(state.entities,{target:gameProject.runtimeBackend==='native'?'native':'web',backend:gameProject.runtimeBackend,project:gameProject})].filter(i=>i.entityId===owner.id)}catch{return}
   const hint=groundHint(owner,state.entities,workspace.mode);if(hint)issues.push({severity:'warning',message:hint,entityId:owner.id,fix:{label:'Ajouter un sol sous l’objet',run:async()=>{
     const ground=await createGroundUnder(owner,workspace.mode,state.nextId++);
     state.entities.push(ground);state.selected=[owner.id];record('Ajouter un sol sous '+owner.name);notify();}}});
   const names=Object.fromEntries(componentChoices(workspace.mode).map(d=>[d.id,d.name]));for(const message of [...referenceHints(owner,state.entities,names),...cinematicHints(owner,state.entities)])issues.push({severity:'warning',message,entityId:owner.id});
   if(!issues.length)return;const box=make('div','inspector-object-issues');box.setAttribute('role','status');
   for(const issue of issues.slice(0,4)){const line=make('p',issue.severity==='error'?'issue-error':'issue-warning',(issue.severity==='error'?'⚠ Play bloqué : ':'⚠ ')+issue.message);if(issue.fix){const fix=make('button','issue-fix',issue.fix.label);fix.type='button';fix.disabled=state.playing;fix.onclick=()=>issue.fix.run();line.append(' ',fix)}box.append(line)}
   header.append(box)},0);
 }
 root.append(...cards);
 for(const card of cards){const actions=card.querySelector(':scope>.warlike-component-actions,:scope>.component-content>.warlike-component-actions');if(!actions)continue;actions.classList.add('unity-component-menu');actions.hidden=true;const menu=make('button','component-menu-toggle','⋮');menu.type='button';menu.title='Actions du composant';menu.setAttribute('aria-label','Actions : '+card.dataset.componentTitle);menu.setAttribute('aria-expanded','false');menu.onclick=event=>{event.preventDefault();event.stopPropagation();actions.hidden=!actions.hidden;menu.setAttribute('aria-expanded',String(!actions.hidden));card.classList.toggle('component-menu-open',!actions.hidden)};card.querySelector(':scope>summary')?.append(menu);card.append(actions)}
 renderComponentBrowser(root,owner,nativeCatalog,openScript);
 if(templates)root.append(templates);
 const remove=root.querySelector('.delete-object');if(remove)root.append(remove);
}
