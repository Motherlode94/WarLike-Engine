import {createCatalogModeration,catalogVisible,catalogFamilies,familyRetired} from './catalog-moderation.js';
import {requiresHubIdentity} from '../core/project-hub.js';
import {deletePrefabs,addPrefabDeleteButton} from './prefab-delete.js';
import {createAssetMultiSelect,assetItem,folderItem} from './asset-multi-select.js';
import {applyScriptDeleteMany} from '../../script-editor/core.js';
import {assetKey,parseAssetKey,assetRootFolder,systemFolders} from '../core/asset-user-folders.js';
import {placeNewAssetOnSupport3d} from '../core/viewport-3d-picking.js';
import {setThumbnailSrc} from '../assets/thumbnail-atlas.js';
import {warlikeOriginalModels3d} from '../assets/warlike-original-models.js';
import {warlikeRegistryModels3d,warlikeRegistrySprites2d} from '../assets/warlike-collection-index.js';
import {slimeQuestScripts} from '../../script-editor/slime-quest-scripts.js';
import {applyScriptSave,newId} from '../../script-editor/core.js';
import {bindPrefabDrag} from './prefab-drag-drop.js';
import {animatedSpriteObject,storedZipFiles} from '../core/animated-sprites.js';
import {bindBehaviorDrag} from './editor-behavior-drag-drop.js';
import {listProjectDocuments,projectCreateTypes,removeProjectDocument} from './project-create-browser.js';
import {kaykitModels3d} from '../assets/kaykit-game-assets.js';
import {lifeTownSprites} from '../assets/life-sprites-2d.js';
import {uniqueAssets,filterAssetRecords,paginateAssets,collectionPacks,assetStateGroups,visibleAssetRecords,warlikeFolderGroups} from '../core/asset-browser.js';
import {survivalSprites2d} from '../assets/survival-sprites-2d.js';
import {warlikeOriginalSprites2d} from '../assets/warlike-originals-2d.js';
import {warlikeCreatureSprites2d} from '../assets/warlike-creatures-2d.js';
import {warlikeCreatureModels3d,warlikeCreatureFamilies} from '../assets/warlike-creatures.js';
import {prefabsForMode,readPrefabs,instantiatePrefabHierarchy} from '../core/prefab-library.js';
import {importedModels3d} from '../assets/real-models-3d.js';
import {captureGameScene,sceneDefinition} from '../core/game-project.js';
import {quaterniusModels3d} from '../assets/quaternius-game-assets.js';
import {catalog,urlFor} from '../assets/catalog.js';
import {freeSprites2d,freeModels3d,freeUiAssets,freeAudioAssets} from '../assets/free-game-assets.js';
import {allAssets3d,prefab3d,prefab3dHierarchy,url3d,get3dAsset} from '../assets/catalog-3d.js';
import {workspace} from '../core/workspaces.js';
import {state,notify,replaceEntities} from '../core/state.js';
import {addPrefab} from '../core/scene.js';
import {record} from '../core/history.js';
import {playRecordedSound,unlockAudio} from '../core/audio.js';
import {gameProject} from '../core/game-project.js';
import {assignModelThumbnail} from './real-model-thumbnail.js';
import {assetCredits} from './asset-credits.js';
import {makeWindowResizable} from './resizable-window.js';
import {warlikeVehicleSprites2d} from '../assets/warlike-vehicles-2d.js';
import {createAssetUserFolders,userFolderPackPrefix} from './asset-user-folders.js';
const universal=()=>quaterniusModels3d.find(a=>a.id==='quaternius-ual1-mannequin');
const includedModels=[...freeModels3d,...quaterniusModels3d,...kaykitModels3d,...warlikeRegistryModels3d];
const categoryNames={Characters:'Personnages',Weapons:'Armes et munitions',Vehicles:'Véhicules',Monsters:'Monstres',Animals:'Animaux',Nature:'Nature',Buildings:'Bâtiments et modules',Food:'Nourriture',Props:'Accessoires'};
// WarLike collections already have their canonical folder; grouping them again
// here would list the same assets twice (e.g. Realistic Assets).
const groupedPacks=new Map();for(const asset of includedModels){if(asset.collection==='WarLike Originals'||asset.author==='WarLike'||asset.author==='WarLike Originals')continue;const key=asset.author+' / '+asset.pack;if(!groupedPacks.has(key))groupedPacks.set(key,[]);groupedPacks.get(key).push(asset)}
const packGroups=[...groupedPacks.values()];
const PACKS=[
 {id:'warlike-all-3d',mode:'3d',name:'WarLike',type:'3d',assets:()=>warlikeOriginalModels3d},
 {id:'warlike-kit2-3d',mode:'3d',name:'WarLike · Kit 2 · 3D',type:'3d',assets:()=>warlikeOriginalModels3d.filter(a=>a.pack==='originals-kit2')},
 ...[['nature','Nature'],['survival','Survie'],['rpg','RPG'],['adventure','Aventure'],['action','Action'],['rts','Stratégie (RTS)'],['simulation','Simulation'],['military','Militaire'],['city','Ville moderne'],['medieval','Médiéval']].map(([theme,label])=>({id:'warlike-kit2-3d-'+theme,mode:'3d',name:'WarLike · Kit 2 · 3D · '+label,type:'3d',assets:()=>warlikeOriginalModels3d.filter(a=>a.pack==='originals-kit2'&&a.theme===theme)})),
 {id:'warlike-kit2-2d',mode:'2d',name:'WarLike · Kit 2 · 2D (vue de côté)',type:'2d',assets:()=>warlikeOriginalSprites2d.filter(a=>a.view==='side')},
 {id:'warlike-kit2-iso',mode:'2d',name:'WarLike · Kit 2 · 2.5D isométrique',type:'2d',assets:()=>warlikeOriginalSprites2d.filter(a=>a.view==='iso')},
 // Creature families (slimes, goblins, skeletons…): 3D models, then the sprites rendered from them.
 ...warlikeCreatureFamilies.flatMap(f=>[{id:'warlike-'+f.id+'s-3d',mode:'3d',name:'WarLike · '+f.name+' · 3D',type:'3d',assets:()=>warlikeCreatureModels3d.filter(a=>a.pack===f.pack)},
  {id:'warlike-'+f.id+'s-2d',mode:'2d',name:'WarLike · '+f.name+' · 2D (vue de côté)',type:'2d',assets:()=>warlikeCreatureSprites2d.filter(a=>a.pack===f.pack+'-side')},
  {id:'warlike-'+f.id+'s-iso',mode:'2d',name:'WarLike · '+f.name+' · 2.5D isométrique',type:'2d',assets:()=>warlikeCreatureSprites2d.filter(a=>a.pack===f.pack+'-iso')}]),
 {id:'warlike-creature-props-3d',mode:'3d',name:'WarLike · Armes des créatures · 3D',type:'3d',assets:()=>warlikeCreatureModels3d.filter(a=>a.pack==='warlike-creatures-props')},
 {id:'warlike-tactical-pack',mode:'3d',name:'WarLike · Tactical Pack',type:'3d',assets:()=>warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack')},
 ...[['Characters','Personnages'],['Ground','Véhicules terrestres'],['Aircraft','Aéronefs'],['Mechas','Mecha']].map(([family,label])=>({id:'warlike-tactical-'+family,mode:'3d',name:'WarLike · Tactical Pack · '+label,type:'3d',assets:()=>warlikeOriginalModels3d.filter(a=>a.pack==='tactical-pack'&&a.tacticalFamily===family)})),
 {id:'warlike-registry-all-3d',mode:'3d',name:'WarLike · Toutes les collections 3D',type:'3d',assets:()=>warlikeRegistryModels3d},
 {id:'warlike-registry-all-2d',mode:'2d',name:'WarLike · Toutes les collections 2D / 2.5D',type:'2d',assets:()=>warlikeRegistrySprites2d},
 ...collectionPacks(warlikeRegistryModels3d,'3d'),
 ...collectionPacks(warlikeRegistrySprites2d,'2d'),
 {id:'project-scenes',mode:'any',name:'Projet · Scènes',type:'scene',assets:()=>gameProject.scenes.length?gameProject.scenes.map(a=>({...a,sceneId:a.id,id:'scene-file-'+a.id,filename:a.id+'.scene.json'})):[{id:'scene-file-'+gameProject.activeSceneId,sceneId:gameProject.activeSceneId,name:'Scène actuelle',filename:gameProject.activeSceneId+'.scene.json'}]},
 {id:'project-scripts',mode:'any',name:'Projet · Scripts',type:'script',assets:()=>[...(gameProject.scripts||[]).map(s=>({id:s.id,scriptId:s.id,name:s.name,filename:s.name,ownerId:state.entities.find(o=>o.scripts?.includes(s.id))?.id})),...state.entities.filter(o=>o.csharpScript&&!o.csharpScript.scriptId).map(o=>({id:'script-file-'+o.id,name:o.csharpScript.name||o.name+'.cs',filename:o.csharpScript.name||o.name+'.cs',ownerId:o.id}))]},
 {id:'project-blueprints',mode:'any',name:'Projet · Blueprints',type:'blueprint',assets:()=>state.entities.flatMap(owner=>[[-1,owner.sequence],...(owner.sequences||[]).map((sequence,index)=>[index,sequence])].filter(([,sequence])=>sequence).map(([index,sequence])=>({id:'blueprint-'+owner.id+'-'+index,name:(sequence.name||sequence.event)+' · '+owner.name,ownerId:owner.id,sequenceIndex:index})))},
 {id:'project-prefabs',mode:'any',name:'Projet · Prefabs enregistrés',type:'prefab',assets:()=>prefabsForMode(readPrefabs(),workspace.mode).map(p=>{const asset=get3dAsset(p.components?.model3dId||p.components?.assetId);return {...asset,id:p.id,name:p.name,prefabRecord:p,previewModelId:asset?.id,filename:p.name+'.prefab.json'}})},
 // Unity shows created assets in the Project window: list project documents too.
 {id:'project-documents',mode:'any',name:'Projet · Documents',type:'document',assets:()=>listProjectDocuments().map(d=>({id:'doc-'+d.id,docId:d.id,name:d.name,docType:d.type,filename:d.name.replace(/\s+/g,'-')+'.'+d.type+'.json'}))},
 {id:'project-imports',mode:'3d',name:'Projet · GLB importés',type:'3d',assets:()=>[...importedModels3d.values()].filter(a=>a.file||a.sourcePath)},
 {id:'included-all-3d',mode:'3d',name:'Tous les modèles inclus',type:'3d',assets:()=>includedModels},
 {id:'kenney-tiny-town-2d',mode:'2d',name:'Kenney · Tiny Town',type:'2d',assets:()=>lifeTownSprites},
 {id:'kenney-platformer-2d',mode:'2d',name:'Kenney · Platformer Art Deluxe',type:'2d',assets:()=>freeSprites2d.filter(a=>a.pack==='platformer-art-deluxe')},
 {id:'kenney-survival-isometric-2d',mode:'2d',name:'Kenney · Survie · Rendus isométriques',type:'2d',assets:()=>survivalSprites2d},
 {id:'kenney-dungeon-2d',mode:'2d',name:'Kenney · Tiny Dungeon',type:'2d',assets:()=>freeSprites2d.filter(a=>a.pack==='tiny-dungeon')},
 {id:'kenney-included-3d',mode:'3d',name:'Kenney · Modèles 3D inclus',type:'3d',assets:()=>freeModels3d},
 {id:'quaternius-monsters-3d',mode:'3d',name:'Quaternius · Ultimate Monsters',type:'3d',assets:()=>quaterniusModels3d.filter(a=>a.pack==='ultimate-monsters')},
 {id:'quaternius-animations-3d',mode:'3d',name:'Quaternius · Animations Standard',type:'animation',assets:()=>(universal()?.animationClips||[]).map((name,index)=>({...universal(),id:'ual1-clip-'+index,name,clipName:name}))},
 ...packGroups.map(assets=>({id:'pack-'+assets[0].author.toLowerCase()+'-'+assets[0].pack,mode:'3d',name:assets[0].author+' · '+assets[0].packName,type:'3d',assets:()=>assets})),
 {id:'kenney-ui',mode:'any',name:'Kenney · UI Pack',type:'ui',assets:()=>freeUiAssets},
 {id:'kenney-audio',mode:'any',name:'Kenney · Sons d’interface et RPG',type:'audio',assets:()=>freeAudioAssets},
 {id:'slime-quest-scripts',mode:'2d',name:'Slime Quest · WarScript',type:'script',assets:()=>slimeQuestScripts.map((script,index)=>({id:'slime-script-'+index,name:script.name,filename:script.name,exampleSource:script.source}))},
 {id:'legacy-2d',mode:'2d',name:'Prototypage · SVG historiques',type:'2d',assets:()=>catalog.filter(a=>!a.spriteUrl)},
 {id:'warlike-vehicles-side',mode:'2d',name:'WarLike · Véhicules militaires · 2D (profil)',type:'2d',assets:()=>warlikeVehicleSprites2d.filter(a=>a.view==='side')},
 {id:'warlike-vehicles-top',mode:'2d',name:'WarLike · Véhicules militaires · 2D (dessus)',type:'2d',assets:()=>warlikeVehicleSprites2d.filter(a=>a.view==='top')},
 {id:'warlike-vehicles-iso',mode:'2d',name:'WarLike · Véhicules militaires · 2.5D isométrique',type:'2d',assets:()=>warlikeVehicleSprites2d.filter(a=>a.view==='iso')},
 {id:'external-3d',mode:'3d',name:'Modèles GLB externes · réseau requis',type:'3d',assets:()=>allAssets3d().filter(a=>a.shape==='glb'&&/^https:/.test(a.url||'')&&!['Kenney inclus','Quaternius inclus','KayKit inclus'].includes(a.collection)&&!/test|reference|morph|variant|transmission|texture coordinate|specular|clear coat|normal map/i.test(a.name))},
 {id:'prototype-3d',mode:'3d',name:'Prototypage · Primitives 3D',type:'3d',assets:()=>allAssets3d().filter(a=>a.shape!=='glb')}
];
const element=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;return el};
export function initVisualAssetPacks(){
 const parent=document.querySelector('#projectContent');if(!parent||document.querySelector('#warlikeVisualPacks'))return;
 const root=element('section');root.id='warlikeVisualPacks';root.setAttribute('aria-label','Projet et bibliothèque de ressources');
 const toolbar=element('div','free-asset-toolbar'),title=element('strong','','Ressources du projet'),expand=element('button','','Agrandir'),select=element('select'),search=element('input');
 expand.type='button';expand.id='visualPackExpand';expand.setAttribute('aria-pressed','false');select.id='visualPackSelect';select.setAttribute('aria-label','Pack visuel');search.id='visualPackSearch';search.type='search';search.placeholder='Rechercher une ressource…';search.setAttribute('aria-label','Rechercher dans le pack');toolbar.append(title,expand,select,search);
 const filters=element('div','free-asset-filters'),author=element('select'),category=element('select'),animated=element('label'),animatedInput=element('input');
 author.id='visualPackAuthor';author.setAttribute('aria-label','Auteur des modèles');category.id='visualPackCategory';category.setAttribute('aria-label','Catégorie des modèles');
 for(const name of ['Tous les auteurs','Kenney','Quaternius','KayKit','WarLike']){const option=element('option','',name);option.value=name==='Tous les auteurs'?'':name;author.append(option)}
 for(const [value,name] of [['','Toutes les catégories'],...Object.entries(categoryNames)]){const option=element('option','',name);option.value=value;category.append(option)}
 animatedInput.type='checkbox';animatedInput.id='visualPackAnimated';animated.append(animatedInput,document.createTextNode('Avec animations'));filters.append(author,category,animated);
 const info=element('p');info.id='visualPackInfo';const actions=element('div','free-asset-actions'),grid=element('div','free-asset-grid');grid.id='visualPackItems';
 const pager=element('nav','free-asset-pager'),previousPage=element('button','','← Précédent'),pageLabel=element('span'),nextPage=element('button','','Suivant →');pager.setAttribute('aria-label','Pages de ressources');previousPage.type=nextPage.type='button';pageLabel.id='visualPackPage';pageLabel.setAttribute('aria-live','polite');const jump=element('select'),sizeChoice=element('select');jump.id='visualPackPageJump';jump.setAttribute('aria-label','Aller à la page');sizeChoice.setAttribute('aria-label','Ressources par page');for(const n of [24,48,96,192]){const o=element('option','',n+' par page');o.value=n;sizeChoice.append(o)}sizeChoice.value='48';jump.onchange=()=>{page=Number(jump.value);render();grid.scrollTop=0};sizeChoice.onchange=()=>{pageSize=Number(sizeChoice.value);page=1;render();grid.scrollTop=0};pager.append(previousPage,pageLabel,jump,nextPage,sizeChoice);
 const folders=element('nav','visual-pack-folders');folders.id='visualPackFolders';folders.setAttribute('aria-label','Dossiers du projet et des ressources');const results=element('div','visual-pack-results'),browser=element('div','unity-project-browser'),viewToggle=element('button','','☷ Liste');viewToggle.type='button';viewToggle.id='visualPackView';viewToggle.setAttribute('aria-pressed','false');toolbar.append(viewToggle);let listView=false;viewToggle.onclick=()=>{listView=!listView;grid.classList.toggle('free-asset-list',listView);viewToggle.textContent=listView?'▦ Grille':'☷ Liste';viewToggle.setAttribute('aria-pressed',String(listView));savePreferences()};const location=element('div','project-browser-location'),breadcrumb=element('span','project-browser-path'),resultCount=element('small');location.setAttribute('aria-live','polite');location.append(breadcrumb,resultCount);results.append(location,info,actions,grid,pager);browser.append(folders,results);root.append(toolbar,filters,browser);
 const oldContent=[...parent.children],advanced=element('details','unity-project-advanced'),advancedTitle=element('summary','','Importer des fichiers et gérer mes prefabs');advanced.id='projectAdvancedFiles';advanced.append(advancedTitle,...oldContent);parent.append(root,advanced);advanced.addEventListener('toggle',()=>{root.hidden=advanced.open;if(!advanced.open)render()});
 let browserPrefs={};try{const saved=JSON.parse(localStorage.getItem('warlike.project-browser.v1')||'{}');if(saved&&typeof saved==='object'&&!Array.isArray(saved))browserPrefs=saved}catch{}
 const folderFolds=browserPrefs.folds&&typeof browserPrefs.folds==='object'?browserPrefs.folds:{};
 // Keep the complete tree by default, as before. Compact remains opt-in and
 // the saved choice is preserved; project creation roots stay accessible in both views.
 let compact=browserPrefs.compact===true;
 const layout=element('button','');
 layout.id='visualPackFolderLayout';
 layout.style.cssText='display:block;width:calc(100% - 12px);margin:0 6px 5px;font-size:11px;min-height:24px';
 layout.type='button';
 layout.onclick=()=>{
  compact=!compact;
  savePreferences();
  render();
  folders.scrollTop=0;
  layout.focus({preventScroll:true});
 };
 const savePreferences=()=>{try{localStorage.setItem('warlike.project-browser.v1',JSON.stringify({folds:folderFolds,listView,compact}))}catch{}};
 listView=browserPrefs.listView===true;grid.classList.toggle('free-asset-list',listView);viewToggle.setAttribute('aria-pressed',String(listView));viewToggle.textContent=listView?'▦ Grille':'☷ Liste';
 const stateSelection=new Map();
 const userFolders=createAssetUserFolders({choose:id=>{if(![...select.options].some(o=>o.value===id)){const o=element('option','',id);o.value=id;select.append(o)}select.value=id;search.value='';author.value='';category.value='';animatedInput.checked=false;page=1},currentPackId:()=>select.value,rerender:()=>{render();grid.scrollTop=0}});
 const selectionBar=element('div','asset-selection-bar');selectionBar.id='assetSelectionBar';selectionBar.hidden=true;selectionBar.setAttribute('role','toolbar');selectionBar.setAttribute('aria-label','Actions sur la sélection');grid.before(selectionBar);
 const selection=createAssetMultiSelect({folders,grid,bar:selectionBar,destinations:userFolders.destinations,file:(items,target)=>{if(userFolders.fileMany(items,target))selection.clear()},remove:items=>deleteSelection(items),say:userFolders.say});
 userFolders.bindOpenFolder(grid,selection);
 function deleteSelection({assets,folders:mine}){
  const prefabs=assets.map(parseAssetKey).filter(key=>key?.packId==='project-prefabs');
  if(prefabs.length){
   if(mine.length||prefabs.length!==assets.length){userFolders.say('Sélectionnez les prefabs séparément des autres ressources.');return}
   return deletePrefabs(prefabs.map(key=>key.assetId),selection,userFolders);
  }
  if(state.playing)return;const kinds={scripts:[],documents:[],scenes:[],blueprints:[]};let kept=0;
  for(const key of assets){const parsed=parseAssetKey(key),asset=parsed&&PACKS.find(p=>p.id===parsed.packId)?.assets().find(a=>a.id===parsed.assetId);
   if(asset&&parsed.packId==='project-scripts'&&asset.scriptId)kinds.scripts.push(asset);else if(asset&&parsed.packId==='project-documents')kinds.documents.push(asset);
   else if(asset&&parsed.packId==='project-scenes'&&![gameProject.activeSceneId,gameProject.startupSceneId].includes(asset.sceneId))kinds.scenes.push(asset);else if(asset&&parsed.packId==='project-blueprints')kinds.blueprints.push(asset);else kept++}
  const lines=[[mine.length,'dossier(s) — leur contenu n’est pas supprimé'],[kinds.scripts.length,'script(s), aussi retirés des objets'],[kinds.scenes.length,'scène(s)'],[kinds.blueprints.length,'Blueprint(s)'],[kinds.documents.length,'document(s)']].filter(([n])=>n).map(([n,label])=>'• '+n+' '+label);
  if(!lines.length){userFolders.say('Rien à supprimer : les ressources de la bibliothèque et la scène ouverte sont protégés.');return}
  if(!confirm('Supprimer ?\n'+lines.join('\n')+(kept?'\n\n'+kept+' ressource(s) protégée(s) resteront.':'')))return;
  try{
   if(kinds.scripts.length){const done=applyScriptDeleteMany(gameProject,kinds.scripts.map(a=>({id:a.scriptId,revision:gameProject.scripts.find(x=>x.id===a.scriptId)?.revision})),state.entities);if(!done.ok)throw Error(done.error)}
   for(const a of kinds.documents)removeProjectDocument(a.docId);
   const scenes=new Set(kinds.scenes.map(a=>a.sceneId));if(scenes.size)gameProject.scenes=gameProject.scenes.filter(x=>!scenes.has(x.id));
   // From the last one: removing a Blueprint shifts the index of those after it.
   for(const a of kinds.blueprints.sort((x,y)=>y.sequenceIndex-x.sequenceIndex)){const owner=state.entities.find(o=>o.id===a.ownerId);if(!owner)continue;if(a.sequenceIndex===-1)delete owner.sequence;else owner.sequences?.splice(a.sequenceIndex,1)}
   if(mine.length)userFolders.deleteFolders(mine);
   if(kinds.scripts.length+kinds.scenes.length+kinds.blueprints.length){record('Supprimer '+(kinds.scripts.length+kinds.scenes.length+kinds.blueprints.length)+' ressource(s)');notify()}
   selection.clear();render();userFolders.say('Supprimé : '+lines.map(l=>l.slice(2)).join(', ')+(kept?' · '+kept+' protégée(s)':'')+'.');
  }catch(error){userFolders.say('Suppression impossible : '+error.message)}
 }
 const moderation=createCatalogModeration(),catalogOn=requiresHubIdentity();
 const sharedRecords=PACKS.filter(p=>p.type==='3d'&&!p.id.startsWith('project-')&&!['external-3d','prototype-3d'].includes(p.id)).flatMap(p=>p.assets().filter(a=>a.shape==='glb'));
 const shared3d=new Set(sharedRecords.map(a=>a.id)),familyOf=catalogFamilies(sharedRecords);
 let showRetired=false;
 const retiredToggle=element('button','','Afficher les modèles retirés');retiredToggle.type='button';retiredToggle.hidden=true;toolbar.append(retiredToggle);
 const catalogStatus=element('small');catalogStatus.hidden=!catalogOn;toolbar.append(catalogStatus);
 const shared=(asset,p)=>shared3d.has(asset.id)&&!(asset.__pack||p).id.startsWith('project-');
 const visiblePack=p=>catalogVisible(['2d','3d'].includes(p.type)?visibleAssetRecords(p.assets()):uniqueAssets(p.assets()),moderation.retiredIds,showRetired&&moderation.canModerate,a=>shared(a,p),familyOf);
 const refreshCatalog=async()=>{if(!catalogOn)return;const changed=await moderation.refresh();if(!moderation.canModerate)showRetired=false;catalogStatus.textContent=moderation.ready?'':'Catalogue non synchronisé';if(changed)render()};
 retiredToggle.onclick=()=>{if(!moderation.canModerate)return;showRetired=!showRetired;render()};
 const moderate=async(master,variants)=>{
  if(state.playing||!moderation.canModerate)return;
  const ids=familyOf(master.id),retired=!familyRetired(master,moderation.retiredIds,familyOf);
  if(!confirm((retired?'Retirer ':'Restaurer ')+master.name+' pour tous les comptes WarLike ? Les scènes existantes ne seront pas modifiées.'))return;
  try{await moderation.change(ids,retired);selection.clear();render();userFolders.say(retired?'Modèle retiré du catalogue commun.':'Modèle restauré dans le catalogue commun.')}catch(error){userFolders.say(error.message);await refreshCatalog()}
 };

 let expanded=false,mode=workspace.mode,observer=null,page=1,pageSize=48,lastProjectSignature='';
 const setExpanded=value=>{expanded=value;root.classList.toggle('warlike-asset-library-maximized',expanded);if(!expanded)for(const prop of ['left','top','right','bottom','width','height','min-width','min-height','max-width','max-height'])root.style.removeProperty(prop);expand.textContent=expanded?'Réduire':'Agrandir';expand.setAttribute('aria-pressed',String(expanded))};expand.onclick=()=>setExpanded(!expanded);root.addEventListener('keydown',event=>{if(event.key==='Escape'&&expanded){setExpanded(false);event.stopPropagation()}});
 makeWindowResizable(root,{enabled:()=>expanded,minWidth:400,minHeight:280,controls:false,storageKey:'warlike.window.bounds.asset-library',moveHandle:toolbar});
 const button=(parent,label,action)=>{const b=element('button','',label);b.type='button';b.disabled=state.playing;b.onclick=action;parent.append(b);return b};
 const add=asset=>{
  if(state.playing)return;
  if(workspace.mode==='3d'){const made=prefab3dHierarchy(asset.id,state.nextId,120+(state.nextId%8)*45,120+(state.nextId%5)*40);if(!made)return;const entity=made.entities.find(o=>o.id===made.rootId);placeNewAssetOnSupport3d(entity);state.nextId=made.nextId;state.entities.push(...made.entities);state.selected=[made.rootId];record('Ajouter '+asset.name);notify()}
  else addPrefab(asset.id);
 };
 const projectSignature=()=>JSON.stringify([gameProject.id,gameProject.activeSceneId,state.playing,(gameProject.scripts||[]).map(s=>[s.id,s.name,s.revision]),state.entities.filter(o=>o.sequence||o.sequences?.length).map(o=>[o.id,o.name,o.sequence?.name,o.sequence?.event,(o.sequences||[]).map(s=>[s.name,s.event])]),gameProject.scenes.map(s=>[s.id,s.name]),state.entities.filter(o=>o.csharpScript).map(o=>[o.id,o.name,o.csharpScript.name]),[...importedModels3d.keys()],readPrefabs().map(p=>[p.id,p.name,p.mode,p.components?.type])]);
 function render(){
  retiredToggle.hidden=!moderation.canModerate;retiredToggle.textContent=showRetired?'Masquer les modèles retirés':'Afficher les modèles retirés';retiredToggle.setAttribute('aria-pressed',String(showRetired));
  observer?.disconnect();const basePacks=PACKS.filter(p=>p.mode===workspace.mode||p.mode==='any').sort((a,b)=>Number(a.id.startsWith('project-'))-Number(b.id.startsWith('project-'))),myPacks=userFolders.userPacks(basePacks),packs=[...userFolders.sourceViews(),...myPacks],previous=select.value;
  const warlikeGroups=warlikeFolderGroups(packs),overview=packs.find(p=>p.id==='warlike-registry-all-'+workspace.mode);
  const visibleWarlikeIds=new Set([overview?.id,...warlikeGroups.flatMap(g=>g.items.flatMap(item=>[item.pack.id,...item.children.map(p=>p.id)]))]);
  const shownPacks=packs.filter(p=>!p.id.startsWith('warlike-')||visibleWarlikeIds.has(p.id));
  select.replaceChildren(...shownPacks.map(p=>{const o=element('option','',p.name+' · '+visiblePack(p).length);o.value=p.id;return o}));select.value=shownPacks.some(p=>p.id===previous)?previous:(overview?.id||shownPacks[0].id);
  const pack=packs.find(p=>p.id===select.value),modelPack=pack.type==='3d';
  filters.hidden=!modelPack;
  if(pack.userFolderId)results.dataset.prefabDropFolder=pack.userFolderId;else delete results.dataset.prefabDropFolder;
  const groups=new Map((['2d','3d'].includes(pack.type)?assetStateGroups(pack.assets()):[]).map(g=>[g.asset.id,g.variants]));
  const packAssets=visiblePack(pack),assets=filterAssetRecords(packAssets,{query:search.value,author:modelPack?author.value:'',category:modelPack?category.value:'',animated:modelPack&&animatedInput.checked,categoryNames}),result=paginateAssets(assets,{page,size:pageSize});page=result.page;
  previousPage.disabled=page===1;nextPage.disabled=page===result.pages;pageLabel.textContent='Page '+page+' / '+result.pages;pager.hidden=result.pages===1&&packAssets.length<=24;
  jump.replaceChildren(...Array.from({length:result.pages},(_,i)=>{const o=element('option','','Page '+(i+1));o.value=i+1;return o}));jump.value=String(page);
  const noun={scene:'scènes',script:'scripts',blueprint:'comportements',prefab:'prefabs enregistrés','3d':'modèles 3D','2d':'sprites',animation:'animations',ui:'images UI',audio:'sons',mixed:'ressources'}[pack.type];
  info.textContent=result.start+'–'+result.end+' affichés · '+result.total+' résultats / '+packAssets.length+' '+noun+' dans '+pack.name;
  Object.assign(info.dataset,{visible:String(result.visible),total:String(packAssets.length),filtered:String(result.total),start:String(result.start),end:String(result.end)});actions.replaceChildren();
  const folderScroll=folders.scrollTop,focusedFolder=folders.contains(document.activeElement)?document.activeElement.dataset.folderId:null;
  layout.textContent=compact?'Tous les dossiers':'Vue compacte';
  layout.title=compact?'Afficher les collections et les dossiers vides':'Garder les catégories utiles et mes dossiers';
  folders.replaceChildren(layout,userFolders.tools,userFolders.notes);
  const folderButton=(id,label,action,active=false,count=null)=>{const button=element('button','project-folder');button.type='button';button.dataset.folderId=id;button.classList.toggle('active',active);button.setAttribute('aria-current',active?'location':'false');button.title=label;button.append(element('span','project-folder-name',label));if(count!==null)button.append(element('small','project-folder-count',String(count)));button.onclick=action;return button};
  const choose=id=>{select.value=id;search.value='';author.value='';category.value='';animatedInput.checked=false;page=1;render();grid.scrollTop=0};
  const section=(id,label,open=false)=>{const group=element('details','project-folder-group'),heading=element('summary','',label);heading.dataset.folderId='group-'+id;group.open=folderFolds[id]??open;group.append(heading);group.addEventListener('toggle',()=>{if(!group.isConnected)return;folderFolds[id]=group.open;savePreferences()});return group};
  const project=compact?document.createDocumentFragment():section('project','Assets',true);
  // My folders: under the root of Assets, or under the project folder they were created in.
  const rootRow=folderButton(assetRootFolder,'Assets (racine)',()=>choose(assetRootFolder),pack.id===assetRootFolder,visiblePack(packs.find(p=>p.id===assetRootFolder)).length);userFolders.bindFolderRow(rootRow,assetRootFolder,selection);project.append(rootRow);
  const folderCounts=userFolders.counts(),userRow=({folder,depth})=>{const id=userFolderPackPrefix+folder.id,row=folderButton(id,folder.name,()=>choose(id),pack.id===id,folderCounts[folder.id]??0);row.classList.add('user-folder');row.dataset.userFolderId=folder.id;row.dataset.prefabDropFolder=folder.id;row.style.marginLeft=(depth*12)+'px';userFolders.bindFolderRow(row,folder.id,selection);selection.bindRow(row,folderItem(folder.id),()=>choose(id));return row};
  for(const [id,label] of [['project-scenes','Scènes'],['project-scripts','Scripts'],['project-blueprints','Blueprints'],['project-prefabs','Prefabs'],['project-documents','Documents'],['project-imports','Imports']]){const filePack=packs.find(p=>p.id===id);if(filePack){
   const count=visiblePack(filePack).length;
   const inside=userFolders.rows().filter(row=>row.system===id);
   // Empty project folders are creation targets, not optional library shortcuts.
   const system=folderButton(id,label,()=>choose(id),pack.id===id,count);userFolders.bindFolderRow(system,id,selection);project.append(system);
   for(const row of inside)project.append(userRow(row));
  }}
  for(const row of userFolders.rows().filter(row=>!row.system))project.append(userRow(row));
  const appendCategories=parent=>{
    const included=visiblePack(packs.find(p=>p.id==='included-all-3d'));
    for(const [value,label] of Object.entries(categoryNames)){
     const count=filterAssetRecords(included,{category:value}).length;
     const active=pack.id==='included-all-3d'&&category.value===value;
     if(compact&&!count&&!active)continue;
     parent.append(folderButton('category-'+value,label,()=>{
      select.value='included-all-3d';category.value=value;author.value='';
      search.value='';animatedInput.checked=false;page=1;render();grid.scrollTop=0;
     },active,count));
    }
  };
  if(compact){
   // Virtual shortcuts only. The full tree retains all packs and its own fold state.
   folders.append(project);
   const shortcuts=new Set();
   const shortcut=(p,label)=>{
    if(!p||shortcuts.has(p.id))return;
    const count=visiblePack(p).length;
    if(!count&&p.id!==pack.id)return;
    shortcuts.add(p.id);
    folders.append(folderButton(p.id,label,()=>choose(p.id),pack.id===p.id&&
     (p.id!=='included-all-3d'||!category.value),count));
   };
   shortcut(overview,'WarLike');
   if(workspace.mode==='3d'){
    shortcut(packs.find(p=>p.id==='included-all-3d'),'Tous les modèles');
    appendCategories(folders);
   }else{
    for(const p of packs)if(p.type==='2d'&&p.id.startsWith('kenney-'))shortcut(p,p.name.replace(/^Kenney · /,''));
   }
   for(const p of packs)if(['audio','ui','animation'].includes(p.type))shortcut(p,p.name);
   if(!pack.id.startsWith('project-')&&!pack.userFolderId)shortcut(pack,pack.name);
  }else{
  if(overview){
   const group=section('warlike','WarLike',true);
   const appendPack=(parent,p,label)=>parent.append(folderButton(p.id,label,()=>choose(p.id),pack.id===p.id,visiblePack(p).length));
   appendPack(group,overview,workspace.mode==='3d'?'Tous les assets 3D':'Tous les assets 2D / 2.5D');
   for(const family of warlikeGroups){
    const active=family.items.some(item=>item.pack.id===pack.id||item.children.some(p=>p.id===pack.id));
    const sub=section('warlike-family-'+workspace.mode+'-'+family.id,family.label,active);
    for(const item of family.items){
     if(!item.children.length){appendPack(sub,item.pack,item.label);continue;}
     const selected=item.pack.id===pack.id||item.children.some(p=>p.id===pack.id);
     const collection=section('warlike-pack-'+item.pack.id,item.label,selected);
     appendPack(collection,item.pack,'Tous les assets');
     for(const p of item.children)appendPack(collection,p,p.label||p.name.split(' · ').at(-1));
     sub.append(collection);
    }
    group.append(sub);
   }
   project.append(group);
  }
  folders.append(project);
  const library=section('library','Bibliothèque intégrée',true);
  if(workspace.mode==='2d')library.append(folderButton('slime-quest-scripts','Slime Quest · WarScript',()=>choose('slime-quest-scripts'),pack.id==='slime-quest-scripts',slimeQuestScripts.length));
  // No « Modèles 3D » section here: its « Tous les modèles » folder repeated
  // the WarLike collections above asset for asset. Category folders are
  // filters, not duplicate collections, so they stay reachable in full view
  // as well as in the compact shortcuts.
  if(workspace.mode==='3d'){const categories=section('categories','Catégories',true);appendCategories(categories);library.append(categories)}
  for(const authorName of ['Kenney','Quaternius','KayKit']){const choices=packs.filter(p=>!p.id.startsWith('project-')&&p.name.startsWith(authorName)&&!['kenney-included-3d','quaternius-monsters-3d'].includes(p.id));if(!choices.length)continue;const group=section(authorName,authorName,choices.some(p=>p.id===pack.id));for(const p of choices)group.append(folderButton(p.id,p.name.replace(authorName+' · ',''),()=>choose(p.id),pack.id===p.id,visiblePack(p).length));library.append(group)}
  const other=packs.filter(p=>['legacy-2d','external-3d','prototype-3d'].includes(p.id));
  const tools=section('other','Prototypage et sources',false);for(const p of other)tools.append(folderButton(p.id,p.name,()=>choose(p.id),pack.id===p.id,visiblePack(p).length));library.append(tools);folders.append(library);
  }
  // The breadcrumb reflects the actual selected pack and filters, never a second asset list.
  breadcrumb.textContent=pack.id===assetRootFolder?'Assets':(pack.id.startsWith('project-')||pack.userFolderId?'Assets / ':'Bibliothèque / ')+pack.name.replace('Projet · ','')+(category.value?' / '+categoryNames[category.value]:'');
  breadcrumb.title=breadcrumb.textContent;resultCount.textContent=result.total+' '+noun;
  folders.scrollTop=folderScroll;userFolders.refresh();
  if(focusedFolder){const target=[...folders.querySelectorAll('[data-folder-id]')].find(node=>node.dataset.folderId===focusedFolder);target?.focus({preventScroll:true})}
  if(pack.id==='slime-quest-scripts')button(actions,'Copier tous les scripts dans Assets',()=>{if(state.playing)return;const missing=slimeQuestScripts.filter(s=>!(gameProject.scripts||[]).some(e=>e.name===s.name));if((gameProject.scripts||[]).length+missing.length>64){info.textContent='Limite de 64 scripts par projet.';return}for(const script of missing)applyScriptSave(gameProject,{script:{id:newId(),name:script.name,source:script.source},baseRevision:0});if(missing.length){record('Importer les scripts Slime Quest');notify()}choose('project-scripts');info.textContent=missing.length+' scripts ajoutés, sans écraser les scripts existants.'});
  if(pack.type==='ui'){
   for(const [skin,label] of [['kenney-blue','Habillage bleu des menus'],['kenney-grey','Habillage gris des menus']])button(actions,label,()=>{gameProject.uiSkin=skin;record('Interface du jeu : '+skin);notify();info.textContent='Habillage appliqué aux menus de pause et de démarrage du jeu. Kenney · UI Pack · CC0-1.0'});
  }
  const fragment=document.createDocumentFragment(),inside=search.value?[]:userFolders.children(pack.id);
  // The root offers the real project directories as navigable cards too.
  const systemCards=pack.id===assetRootFolder&&!search.value?Object.entries(systemFolders).filter(([id])=>packs.some(p=>p.id===id)):[];
  if(page===1)for(const [id,label] of systemCards){
   const card=element('article','free-asset-card'),preview=element('button','free-asset-preview asset-folder-preview');preview.type='button';preview.dataset.folderCard=id;preview.title=label+' · double-clic pour ouvrir';preview.setAttribute('aria-label','Dossier '+label);preview.append(element('span','free-file-icon','🗀'),element('strong','free-asset-name',label));preview.ondblclick=()=>choose(id);preview.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();choose(id)}};userFolders.bindFolderRow(preview,id,selection);card.append(preview);fragment.append(card);
  }
  // The sub-folders of the open folder come first, as cards: a click selects one, a double-click opens it.
  if(page===1)for(const folder of inside){
   const open=()=>choose(userFolderPackPrefix+folder.id),card=element('article','free-asset-card'),preview=element('button','free-asset-preview asset-folder-preview');
   preview.type='button';preview.dataset.itemKey=folderItem(folder.id);preview.dataset.folderCard=folder.id;card.dataset.prefabDropFolder=folder.id;preview.title=folder.name+' · double-clic pour ouvrir';preview.setAttribute('aria-label','Dossier '+folder.name);
   preview.append(element('span','free-file-icon','🗀'),element('strong','free-asset-name',folder.name));
   preview.onclick=event=>selection.click(event,preview);preview.ondblclick=open;preview.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();open()}};
   userFolders.bindFolderRow(preview,folder.id,selection);selection.bindDrag(preview,folderItem(folder.id));card.append(preview);fragment.append(card);
  }
  for(const master of result.items){
   const cardPack=master.__pack||pack;
   const variants=groups.get(master.id)||[];
   const asset=variants.find(v=>v.key===stateSelection.get(master.id))?.asset||master;
   const commonModel=shared(master,cardPack),retired=commonModel&&familyRetired(master,moderation.retiredIds,familyOf);
   const card=element('article','free-asset-card'),preview=element('button','free-asset-preview');preview.type='button';preview.dataset.assetId=asset.id;preview.disabled=state.playing;preview.title='Sélectionner '+asset.name+' · double-clic pour ouvrir ou ajouter';
   if(['scene','script','blueprint','document'].includes(cardPack.type))preview.append(element('span','free-file-icon',cardPack.type==='scene'?'◫':cardPack.type==='blueprint'?'⬡':cardPack.type==='document'?'▤':'⌘'));
   else if(cardPack.type==='prefab'&&!asset.previewModelId)preview.append(element('span','free-file-icon','◇'));
   else if(cardPack.type==='audio')preview.append(element('span','free-audio-symbol','▶'));
   else{const image=element('img');image.alt=asset.name;image.loading='lazy';image.draggable=false;
    if(asset.shape==='glb'){image.dataset.glbId=asset.previewModelId||asset.id;image.alt='Chargement de '+asset.name;image.className='free-model-image'}else if(!asset.tileAtlas2d)image.src=asset.spriteUrl||(cardPack.type==='3d'?url3d(asset.id):urlFor(asset.id));
    if(asset.tileAtlas2d&&asset.thumbnailUrl)setThumbnailSrc(image,asset.thumbnailUrl);
    if(cardPack.type==='animation'){image.dataset.glbId=universal().id;image.className='free-model-image';image.alt='Mannequin Universal Animation Library'}
    if(asset.pixelArt)image.classList.add('pixel-art');preview.append(image);
   }
   // Unity: a Material asset is dragged onto a GameObject; a GameObject dropped on a saved prefab replaces it.
   if(cardPack.type==='document'&&asset.docType==='material'){preview.draggable=!state.playing;preview.title='Glisser sur un objet pour appliquer ce matériau';preview.ondragstart=event=>{const doc=listProjectDocuments().find(d=>d.id===asset.docId);if(state.playing||!doc){event.preventDefault();return}event.dataTransfer.setData('application/x-warlike-material',JSON.stringify({id:doc.id,name:doc.name,data:doc.data}));event.dataTransfer.effectAllowed='copy'}}
   if(cardPack.type==='prefab'&&asset.prefabRecord){preview.dataset.userPrefabId=asset.id;preview.dataset.userPrefabName=asset.name}
   if(cardPack.type==='prefab')bindPrefabDrag(preview,asset.id);
   else if(cardPack.type==='script'&&asset.scriptId)bindBehaviorDrag(preview,{kind:'script',id:asset.scriptId});
   else if(cardPack.type==='blueprint')bindBehaviorDrag(preview,{kind:'blueprint',ownerId:asset.ownerId,index:asset.sequenceIndex});
   else if(['2d','3d'].includes(cardPack.type)){
    preview.draggable=!state.playing;
    preview.ondragstart=event=>{if(state.playing){event.preventDefault();return}event.dataTransfer.setData('application/x-warlike-asset',asset.id);event.dataTransfer.effectAllowed='copy';document.dispatchEvent(new CustomEvent('warlike:asset-drag-start',{detail:{id:asset.id}}))};
   }
   preview.append(element('strong','free-asset-name',asset.name));
   if(modelPack)preview.append(element('small','free-asset-meta',(categoryNames[asset.category]||asset.category)+(asset.animationClips?.length?' · '+asset.animationClips.length+' animations':'')));
   if(asset.filename||asset.url)preview.append(element('small','free-asset-file',asset.filename||asset.url.split('/').pop()));
   const openAsset=async()=>{
    if(state.playing||retired)return;
    if(cardPack.type==='scene'){captureGameScene(state.entities,state.camera,{name:sceneDefinition(gameProject.activeSceneId)?.name||'Scène principale'});const scene=sceneDefinition(asset.sceneId);if(scene){gameProject.activeSceneId=scene.id;replaceEntities(structuredClone(scene.entities),'visual-asset-packs');state.camera=structuredClone(scene.camera);state.selected=[];state.nextId=Math.max(0,...state.entities.map(o=>o.id))+1;record('Ouvrir la scène '+scene.name);notify();document.dispatchEvent(new Event('warlike:project'))}return}
    if(cardPack.id==='slime-quest-scripts'){try{let script=(gameProject.scripts||[]).find(s=>s.name===asset.name);if(!script){script=applyScriptSave(gameProject,{script:{id:newId(),name:asset.name,source:asset.exampleSource},baseRevision:0}).script;record('Importer '+asset.name);notify()}document.dispatchEvent(new CustomEvent('warlike:script-open',{detail:{scriptId:script.id}}));}catch(error){info.textContent=error.message}return}
    // A file of the project opens as a file: the objects that use it are neither selected nor changed.
    if(cardPack.type==='script'&&asset.scriptId){document.dispatchEvent(new CustomEvent('warlike:script-open',{detail:{scriptId:asset.scriptId,entityId:null}}));return}
    if(cardPack.type==='script'){if(asset.ownerId)state.selected=[asset.ownerId];notify();document.dispatchEvent(new CustomEvent('warlike:script-open',{detail:{scriptId:asset.scriptId,entityId:asset.ownerId}}));return}
    if(cardPack.type==='blueprint'){document.dispatchEvent(new CustomEvent('warlike:open-blueprint-defaults',{detail:{ownerId:asset.ownerId}}));return}
    if(cardPack.type==='prefab'){const result=instantiatePrefabHierarchy(asset.prefabRecord,state.nextId,160,160);state.entities.push(...result.entities);state.nextId=result.nextId;state.selected=[result.rootId];record('Instancier '+asset.name);notify();return}
    if(cardPack.type==='animation'){let owner=state.entities.find(o=>state.selected.includes(o.id)&&o.model3dId===universal().id);if(!owner){owner=prefab3d(universal().id,state.nextId++,180,160);placeNewAssetOnSupport3d(owner);state.entities.push(owner)}Object.assign(owner,{animation3dClip:asset.clipName,animationAuto:false,animationPreview:true});state.selected=[owner.id];record('Animation Quaternius : '+asset.clipName);notify();info.textContent='Prévisualisation : '+asset.clipName+' · mannequin du cardPack Standard gratuit · Quaternius · CC0-1.0';return}
    if(cardPack.type==='audio'){unlockAudio();try{await playRecordedSound(asset.id,{cooldown:0});info.textContent='Écoute : '+asset.name+' · '+asset.packName+' · Kenney · CC0-1.0'}catch(error){info.textContent='Lecture impossible : '+error.message}return}
    if(cardPack.type==='document'){info.textContent=asset.name+' · '+(projectCreateTypes[asset.docType]?.label||asset.docType)+' · clic droit pour exporter ou supprimer.';return}
    if(cardPack.type==='ui'&&workspace.mode==='3d'){info.textContent=asset.name+' · Image UI. Les boutons ci-dessus appliquent l’habillage aux menus du jeu.';return}
    add(asset);
   };
   const deleteAsset=()=>{
    if(state.playing)return;
    if(commonModel&&moderation.canModerate)return void moderate(master,variants);
    if(cardPack.id==='project-prefabs')return deletePrefabs([asset.id],selection,userFolders);
    if(cardPack.id==='project-scripts'&&asset.scriptId){document.dispatchEvent(new CustomEvent('warlike:script-delete',{detail:{scriptId:asset.scriptId}}));return}
    if(cardPack.id==='project-scripts'&&asset.ownerId){const owner=state.entities.find(o=>o.id===asset.ownerId);if(!owner?.csharpScript||owner.csharpScript.scriptId)return;if(confirm('Supprimer le script '+asset.name+' ?')){delete owner.csharpScript;record('Supprimer '+asset.name);notify()}return}
    if(cardPack.id==='project-documents'){if(confirm('Supprimer '+asset.name+' ?'))removeProjectDocument(asset.docId);return}
    if(cardPack.id==='project-scenes'){
     if([gameProject.activeSceneId,gameProject.startupSceneId].includes(asset.sceneId)){alert('La scène active ou de démarrage ne peut pas être supprimée. Change de scène et de scène de démarrage d’abord.');return}
     if(confirm('Supprimer définitivement la scène '+asset.name+' ?')){gameProject.scenes=gameProject.scenes.filter(s=>s.id!==asset.sceneId);record('Supprimer la scène '+asset.name);notify()}return
    }
    if(cardPack.id==='project-blueprints'){
     const owner=state.entities.find(o=>o.id===asset.ownerId),sequence=asset.sequenceIndex===-1?owner?.sequence:owner?.sequences?.[asset.sequenceIndex];if(!sequence)return;
     if(confirm('Supprimer le Blueprint '+asset.name+' de cet objet ?')){if(asset.sequenceIndex===-1)delete owner.sequence;else owner.sequences.splice(asset.sequenceIndex,1);record('Supprimer '+asset.name);notify()}return
    }
   };
   const deletable=['project-prefabs','project-scripts','project-documents','project-scenes','project-blueprints'].includes(cardPack.id);
   preview.dataset.projectAssetKind=cardPack.id;preview.dataset.projectAssetDeletable=String(deletable);
   preview.addEventListener('warlike:delete-asset',deleteAsset);
   preview.dataset.itemKey=assetItem(assetKey(cardPack.id,asset.id));
   preview.onclick=event=>{if(selection.click(event,preview))return;document.dispatchEvent(new CustomEvent('warlike:inspect-asset',{detail:{id:asset.id,asset,kind:cardPack.type,packId:cardPack.id,open:openAsset}}))};
   preview.ondblclick=openAsset;preview.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();openAsset()}else if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();event.stopPropagation();if(deletable)deleteAsset()}};
   userFolders.bindCard(preview,cardPack.id,asset);selection.bindDrag(preview,preview.dataset.itemKey);
   if(retired){preview.draggable=false;preview.addEventListener('dragstart',event=>{event.preventDefault();event.stopImmediatePropagation()},{capture:true});preview.append(element('small','','Retiré du catalogue commun'));}
   card.append(preview);
   if(commonModel&&moderation.canModerate)button(card,retired?'Restaurer pour tous':'Retirer pour tous',()=>moderate(master,variants));
   if(cardPack.id==='project-prefabs')addPrefabDeleteButton(card,asset,button,deleteAsset);
   if(variants.length>1){const choice=element('select');choice.setAttribute('aria-label','État de '+master.name);choice.disabled=state.playing;for(const variant of variants){const option=element('option','',variant.label);option.value=variant.key;choice.append(option)}choice.value=variants.find(v=>v.asset===asset)?.key||'master';choice.onchange=()=>{stateSelection.set(master.id,choice.value);render()};card.append(choice)}
   if(asset.author)preview.append(element('small','free-asset-meta',asset.author+' · '+(asset.license||'Licence à vérifier')));
   if(cardPack.type==='audio')button(card,'Ajouter une Audio Source',()=>{if(state.playing)return;const object={id:state.nextId++,name:asset.name,type:'object',x:160,y:140,w:28,h:28,color:'#78aebf',collision3d:false,visible:false,audioEnabled:true,audioClip:asset.id,audioGain:.6,audioRange:18,audioInterval:3,audioLoop:false,audioSpatial:true};state.entities.push(object);state.selected=[object.id];record('Ajouter Audio Source Kenney');notify()});
   fragment.append(card);
  }
  grid.replaceChildren(fragment);if(!result.total&&!inside.length&&!systemCards.length)grid.append(element('p','free-asset-empty','Aucune ressource ne correspond aux filtres. Efface la recherche ou change de catégorie.'));lastProjectSignature=projectSignature();
  selection.refresh([...inside.map(f=>folderItem(f.id)),...assets.map(a=>assetItem(assetKey((a.__pack||pack).id,a.id)))],pack.id);
  observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);if(entry.target.isConnected)assignModelThumbnail(entry.target,entry.target.dataset.glbId)}},{root:expanded?root:null,rootMargin:'120px'});
  grid.querySelectorAll('img[data-glb-id]').forEach(image=>observer.observe(image));
 }
 const resetPage=()=>{page=1;render();root.scrollTop=0;grid.scrollTop=0};
 select.onchange=()=>{search.value='';author.value='';category.value='';animatedInput.checked=false;resetPage()};search.oninput=resetPage;author.onchange=category.onchange=animatedInput.onchange=resetPage;
 previousPage.onclick=()=>{page--;render();root.scrollTop=0;grid.scrollTop=0};nextPage.onclick=()=>{page++;render();root.scrollTop=0;grid.scrollTop=0};
 const upload=element('details','free-sprite-import'),summary=element('summary','','Importer mes sprites PNG (ou une feuille WarLike ANIMATED)'),input=element('input'),status=element('small');input.type='file';input.accept='image/png,.zip,application/zip,.json,application/json';input.multiple=true;input.setAttribute('aria-label','Importer de vrais sprites PNG ou une feuille de sprites WarLike ANIMATED (zip, ou PNG + .sprites.json)');upload.append(summary,input,status);results.append(upload);
 // Plain PNGs become sprites; a WarLike ANIMATED sheet (its zip, or its PNG with its .sprites.json) becomes a sprite
 // with its Sprite Animation 2D clips.
 const dataUrl=bytes=>{let text='';for(let i=0;i<bytes.length;i+=32768)text+=String.fromCharCode(...bytes.subarray(i,i+32768));return 'data:image/png;base64,'+btoa(text)};
 input.onchange=async()=>{if(state.playing||workspace.mode!=='2d'){status.textContent='Ouvre un projet 2D en édition.';return}
  let count=0,sheets=0;const problems=[],files=[...input.files].slice(0,24),used=new Set();
  const sheet=(json,png,label)=>{if(!png)throw Error(label+' : image '+(json?.image||'PNG')+' introuvable.');if(png.length>1024*1024)throw Error(label+' : image de plus de 1 Mo.');
   state.entities.push(animatedSpriteObject({json,dataUrl:dataUrl(png),id:state.nextId++,x:120+count*30,y:100}));count++;sheets++};
  for(const file of files){const lower=file.name.toLowerCase();try{
   if(lower.endsWith('.zip')){const entries=storedZipFiles(await file.arrayBuffer()),jsonName=[...entries.keys()].find(n=>/\.sprites\.json$/i.test(n));if(!jsonName)throw Error(file.name+' : pas de .sprites.json');
    const json=JSON.parse(new TextDecoder().decode(entries.get(jsonName)));sheet(json,entries.get(json.image)||[...entries].find(([n,b])=>b&&/\.png$/i.test(n))?.[1],file.name);used.add(file)}
   else if(lower.endsWith('.json')){const json=JSON.parse(await file.text()),png=files.find(f=>f.name===json.image)||files.find(f=>f.type==='image/png'&&!used.has(f));if(png)used.add(png);
    sheet(json,png?new Uint8Array(await png.arrayBuffer()):null,file.name);used.add(file)}}catch(e){problems.push(e.message);used.add(file)}}
  for(const file of files){if(used.has(file)||file.type!=='image/png'||file.size>1024*1024)continue;const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});state.entities.push({id:state.nextId++,name:file.name.replace(/\.png$/i,''),type:'object',x:120+count*30,y:100,w:64,h:64,color:'#96a5b8',spriteDataUrl:data});count++}
  if(count){state.selected=[state.entities.at(-1).id];record('Importer '+count+' sprite(s)');notify()}
  status.textContent=count+' sprite(s) ajouté(s) et intégré(s) au projet'+(sheets?', dont '+sheets+' feuille(s) animée(s) WarLike ANIMATED':'')+'.'+(problems.length?' '+problems.join(' · '):'');input.value=''};
 document.querySelectorAll('[data-warlike-open-pack]').forEach(b=>b.addEventListener('click',()=>{const requested=b.dataset.warlikeOpenPack;if(workspace.mode!==requested){const switcher=document.getElementById(requested==='3d'?'workspace3d':'workspace2d');if(!switcher?.disabled)switcher?.click();if(workspace.mode!==requested){document.getElementById('hubOpen')?.click();return}}document.getElementById('projectTab')?.click();document.querySelectorAll('.studio-menubar details[open]').forEach(d=>d.open=false);search.value='';render();root.scrollIntoView({block:'nearest'});search.focus()}));
 document.addEventListener('warlike:workspace',()=>{if(mode!==workspace.mode)select.value='';mode=workspace.mode;search.value='';render()});document.addEventListener('warlike:change',()=>{if(mode!==workspace.mode){select.value='';mode=workspace.mode;search.value='';render()}else if(projectSignature()!==lastProjectSignature)render()});document.addEventListener('warlike:project',render);document.addEventListener('warlike:project-documents-changed',render);document.addEventListener('warlike:prefabs',render);window.addEventListener('storage',event=>{if(event.key==='warlike.prefabs.library.v1')render()});render();
 if(catalogOn){document.addEventListener('warlike:hub-auth',()=>{moderation.invalidate();showRetired=false;render();void refreshCatalog()});window.addEventListener('focus',()=>void refreshCatalog());setInterval(()=>{if(!document.hidden)void refreshCatalog()},30000);void refreshCatalog();}
}

