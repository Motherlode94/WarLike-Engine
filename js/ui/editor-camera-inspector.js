import {nativeCameraFrustumSettings} from '../core/editor-camera-frustum-3d.js';
import {cameraLens3d,cameraLensLimits3d,cinematicSettings3d,cinematicRanges3d} from '../core/scene-camera-3d.js';
import {sceneCameraTargets3d} from '../core/camera-transition-3d.js';
import {state,notify} from '../core/state.js';
import {record} from '../core/history.js';
import {strategySettings3d,STRATEGY_MODES_3D} from '../core/strategy-camera.js';
// Unity-like dedicated Inspector for the actual scene Camera used in Game/Play.
// The viewport frustum is editor-only, but lens changes affect runtime WebGL.
export function renderEditorCameraInspector(parent,object){
 if(!object?.sceneCamera3d)return;
 const camera=object.sceneCamera3d,config=nativeCameraFrustumSettings(camera);
 const card=document.createElement('details');card.className='inspector-component editor-camera-inspector';card.open=true;
 card.dataset.componentTitle='Main Camera 3D';card.dataset.componentKey='sceneCamera3d';
 const title=document.createElement('summary');title.textContent='▣ Camera 3D · Scene / Game';
 const fields=document.createElement('div');fields.className='component-content editor-camera-fields';
 const hint=document.createElement('p');hint.className='editor-camera-hint';hint.textContent='Caméra de jeu active en Play et dans l’export Web. Le volume (frustum) n’est visible que dans la Scene View.';fields.append(hint);
 const commit=(key,value)=>{object.sceneCamera3d={...object.sceneCamera3d,[key]:value};record('Camera 3D : '+key);notify()};
 const field=(key,label,min,max,step,source=camera,write=commit)=>{
  const row=document.createElement('label');row.className='editor-camera-property';
  const caption=document.createElement('span');caption.textContent=label;
  const input=document.createElement('input');input.type='number';input.step=String(step);input.min=String(min);input.max=String(max);
  input.value=String(source[key]??(key==='nearClip'?config.near:key==='farClip'?config.far:key==='renderTextureWidth'?320:key==='renderTextureHeight'?180:key==='renderTextureFps'?5:0));
  input.setAttribute('aria-label','Camera · '+label);
  input.onchange=()=>{
   const value=Number(input.value);
   if(!input.value.trim()||!Number.isFinite(value)||value<min||value>max||(key==='farClip'&&value<=Number(object.sceneCamera3d.nearClip??.1))||(key==='nearClip'&&value>=Number(object.sceneCamera3d.farClip??1000))){
    input.setCustomValidity('Valeur invalide. Vérifie les limites et Near < Far.');input.reportValidity();return;
   }
   input.setCustomValidity('');write(key,value);
  };
  input.oninput=()=>input.setCustomValidity('');
  row.append(caption,input);fields.append(row);
 };
 const choice=(key,label,options,source=camera,write=commit)=>{
  const row=document.createElement('label');row.className='editor-camera-property';
  const caption=document.createElement('span');caption.textContent=label;
  const select=document.createElement('select');select.setAttribute('aria-label','Camera · '+label);
  for(const [value,text] of options){const option=document.createElement('option');option.value=value;option.textContent=text;select.append(option)}
  const value=key==='mode'&&source[key]==='follow'?'thirdPerson':String(source[key]);
  select.value=options.some(o=>o[0]===value)?value:options[0][0];
  select.onchange=()=>write(key,select.value);row.append(caption,select);fields.append(row);
 };
 const toggle=(key,label,defaultValue=true,source=camera,write=commit)=>{
  const row=document.createElement('label');row.className='editor-camera-flag';
  const box=document.createElement('input');box.type='checkbox';box.checked=source[key]===undefined?defaultValue:source[key]!==false;
  box.onchange=()=>write(key,box.checked);row.append(box,document.createTextNode(label));fields.append(row);
 };
 // Viewport Rect: X, Y, W, H normalized like Unity (origin bottom-left).
 const viewportRectEditor=()=>{
  const rect={x:0,y:0,w:1,h:1,...(camera.viewportRect&&typeof camera.viewportRect==='object'?camera.viewportRect:{})};
  const row=document.createElement('div');row.className='editor-camera-property editor-camera-rect';
  const caption=document.createElement('span');caption.textContent='Viewport Rect';row.append(caption);
  const box=document.createElement('div');box.className='editor-camera-rect-fields';
  for(const key of ['x','y','w','h']){
   const input=document.createElement('input');input.type='number';input.step='0.05';input.min='0';input.max='1';input.value=String(rect[key]);input.setAttribute('aria-label','Viewport Rect '+key.toUpperCase());input.title=key.toUpperCase();
   input.onchange=()=>{const v=Number(input.value);if(!input.value.trim()||!Number.isFinite(v)||v<0||v>1){input.setCustomValidity('Valeur entre 0 et 1.');input.reportValidity();return}input.setCustomValidity('');commit('viewportRect',{...rect,[key]:v})};
   box.append(input);
  }
  row.append(box);fields.append(row);
 };
 const section=(label,note)=>{const h=document.createElement('h4');h.className='editor-camera-section';h.textContent=label;fields.append(h);if(note){const p=document.createElement('p');p.className='editor-camera-hint';p.textContent=note;fields.append(p)}};
 // ISO.01 / ISO.08: angle, zoom and Play controls of the isometric / strategy rig (sceneCamera3d.strategy).
 const strategyEditor=()=>{
  const iso=camera.mode==='isometric',s=strategySettings3d(camera.strategy,camera.mode);
  section(iso?'Isométrique':'Stratégie (RTS)',iso?'Projection orthographique à angle fixe, comme une vue isométrique ; suit la cible si les contrôles sont coupés.':'Perspective vue de haut : déplacement, zoom à la molette, rotation Q / E, inclinaison R / F.');
  const put=(key,value)=>commit('strategy',{...(camera.strategy&&typeof camera.strategy==='object'?camera.strategy:{}),[key]:value});
  const row=(label,input)=>{const r=document.createElement('label');r.className='editor-camera-property';const c=document.createElement('span');c.textContent=label;input.setAttribute('aria-label','Camera · '+label);r.append(c,input);fields.append(r)};
  const number=(key,label,min,max,step)=>{const input=document.createElement('input');input.type='number';input.min=String(min);input.max=String(max);input.step=String(step);input.value=String(s[key]);
   input.onchange=()=>{const v=Number(input.value);if(!input.value.trim()||!Number.isFinite(v)||v<min||v>max){input.setCustomValidity('Valeur entre '+min+' et '+max+'.');input.reportValidity();return}input.setCustomValidity('');put(key,v)};row(label,input)};
  const flag=(key,label)=>{const r=document.createElement('label');r.className='editor-camera-flag';const box=document.createElement('input');box.type='checkbox';box.checked=s[key]===true;box.setAttribute('aria-label','Camera · '+label);box.onchange=()=>put(key,box.checked);r.append(box,document.createTextNode(label));fields.append(r)};
  if(iso){const select=document.createElement('select');for(const [v,t] of [['dimetric','Dimétrique 2:1 · 30°'],['isometric','Isométrique vraie · 35,26°'],['custom','Personnalisé']]){const o=document.createElement('option');o.value=v;o.textContent=t;select.append(o)}select.value=s.angle;select.onchange=()=>put('angle',select.value);row('Angle',select)}
  if(!iso||s.angle==='custom')number('pitch',iso?'Inclinaison (°)':'Inclinaison de départ (°)',5,89,1);
  number('yaw','Orientation (°)',-360,360,1);
  number('zoom',iso?'Zoom · demi-hauteur (m)':'Distance (m)',.5,5000,.5);
  flag('controls','Contrôles en Play (déplacer, zoomer, tourner)');
  if(s.controls){number('panSpeed','Vitesse de déplacement',0,20,.1);flag('edgeScroll','Défilement par les bords de l’écran');number('rotateStep','Pas de rotation Q / E (°, 0 = aucun)',0,180,5);number('zoomMin','Zoom minimum',.5,1000,.5);number('zoomMax','Zoom maximum',.5,5000,.5);
   if(!iso){flag('tilt','Inclinaison R / F');if(s.tilt){number('tiltMin','Inclinaison min (°)',5,89,1);number('tiltMax','Inclinaison max (°)',5,89,1)}}}
  else flag('follow','Suivre la cible');
  // ISO.10 (3D): what stands between the target and the camera is drawn see-through in Play.
  flag('fadeOccluders','Objets transparents devant la cible');if(s.fadeOccluders)number('fadeAlpha','Opacité des objets devant (0,05 – 1)',.05,1,.05);
 };
 const L=cameraLensLimits3d,lens=cameraLens3d(camera);
 // Unity Camera: lens and output of the image.
 section('Camera','Comme le composant Camera de Unity : objectif et sortie de l’image.');
 choice('projection','Projection',[['perspective','Perspective'],['orthographic','Orthographic']]);
 if(lens.projection==='orthographic')field('orthographicSize','Size · demi-hauteur (m)',L.orthographicSize[0],L.orthographicSize[1],.1);
 else field('fieldOfView','Field of View · vertical (°)',L.fieldOfView[0],L.fieldOfView[1],1);
 field('nearClip','Clipping Near (m)',L.nearClip[0],L.nearClip[1],.01);
 field('farClip','Clipping Far (m)',L.farClip[0],L.farClip[1],1);
 choice('clearFlags','Clear Flags',[['skybox','Skybox · ciel'],['solidColor','Solid Color'],['depthOnly','Depth Only · superposer'],['dontClear','Don’t Clear']]);
 if(camera.clearFlags==='solidColor'){
  const row=document.createElement('label');row.className='editor-camera-property';
  const caption=document.createElement('span');caption.textContent='Background';
  const input=document.createElement('input');input.type='color';input.value=/^#[0-9a-f]{6}$/i.test(camera.backgroundColor||'')?camera.backgroundColor:'#314d79';input.setAttribute('aria-label','Camera · Background');
  input.onchange=()=>commit('backgroundColor',input.value);row.append(caption,input);fields.append(row);
 }
 field('depth','Depth · ordre de dessin',-100,100,1);
 viewportRectEditor();
 toggle('independent','Caméra indépendante · rendue en plus (split-screen, overlay)',false);
 if(camera.independent===true){toggle('renderTexture','Sortie Render Texture · hors écran',false);if(camera.renderTexture===true){field('renderTextureWidth','Texture Width',64,512,1);field('renderTextureHeight','Texture Height',64,512,1);field('renderTextureFps','Texture FPS',1,10,1)}}
 toggle('enabled','Camera active');
 // Cinemachine-like controller: which camera is live and how it moves.
 section('Contrôleur virtuel','Comme une Cinemachine Camera : la priorité la plus haute pilote l’image.');
 choice('mode','Mode',[['fixed','Fixed · Transform'],['thirdPerson','Third Person · souris'],['firstPerson','First Person · souris'],['isometric','Isométrique · orthographique'],['strategy','Stratégie (RTS) · perspective'],['cinematic','Cinématique']]);
 field('priority','Priority',-100,100,1);
 const targets=sceneCameraTargets3d(state.entities,object);
 const targetRow=document.createElement('label');targetRow.className='editor-camera-property';
 const targetLabel=document.createElement('span');targetLabel.textContent='Cible suivie';
 const targetSelect=document.createElement('select');targetSelect.setAttribute('aria-label','Camera · Cible suivie');
 for(const item of targets){const option=document.createElement('option');option.value=String(item.id);option.textContent=item.id===0?item.name:item.name+' · #'+item.id+' ('+item.type+')';targetSelect.append(option)}
 const saved=Number(camera.targetId)||0;
 if(saved!==0&&!targets.some(t=>t.id===saved)){const opt=document.createElement('option');opt.value=String(saved);opt.textContent='Cible introuvable · #'+saved;opt.disabled=true;targetSelect.append(opt)}
 targetSelect.value=String(saved);
 targetSelect.onchange=()=>commit('targetId',Number(targetSelect.value));
 targetRow.append(targetLabel,targetSelect);fields.append(targetRow);
 field('transitionDuration','Blend · transition (s)',0,5,.1);
 if(['thirdPerson','follow'].includes(camera.mode)){
  field('distance','Distance (m)',.3,40,.1);field('height','Hauteur (m)',-5,12,.1);
  field('shoulderOffset','Épaule (m)',-3,3,.1);
 }
 if(camera.mode==='cinematic'){
  const s=cinematicSettings3d(camera.cinematic);
  const put=(key,value)=>commit('cinematic',{...object.sceneCamera3d.cinematic,[key]:key==='targetId'?Number(value):value});
  const number=(key,label)=>{
   const [,min,max,step]=cinematicRanges3d[key];
   field(key,label,min,max,step,s,put);
  };
  section('Cinématique',s.shot==='aim'?'Anime la position du Transform dans la Timeline. La caméra garde la cible en vue.':
   'La vue Scene montre le cadrage initial. Lance Play avec cette caméra active pour voir le mouvement.');
  choice('shot','Plan',[['follow','Suivi amorti'],['orbit','Orbite'],['duo','Deux sujets'],['aim','Visée depuis le Transform']],s,put);
  if(s.shot==='duo'){
   const choices=targets.filter(t=>t.id&&t.id!==saved).map(t=>[String(t.id),t.name+' · #'+t.id]);
   if(s.targetId&&!choices.some(([id])=>id===String(s.targetId)))choices.push([String(s.targetId),'Cible indisponible · #'+s.targetId]);
   choice('targetId','Seconde cible',[['0','Aucune'],...choices],s,put);
  }
  if(s.shot!=='aim'){
   number('distance',s.shot==='duo'?'Distance min. (m)':'Distance (m)');
   number('yaw','Azimut (°)');
   number('pitch','Inclinaison (°)');
   if(s.shot==='orbit')number('orbitSpeed','Vitesse (°/s)');
   toggle('collision','Éviter les obstacles solides en Play',true,s,put);
  }
  number('offsetY','Décalage vertical (m)');
  number('damping','Amortissement (s)');
  number('deadZone','Zone morte (m)');
  number('lookAhead','Anticipation (s)');
 }
 if(STRATEGY_MODES_3D.includes(camera.mode))strategyEditor();
 section('Scene View');
 toggle('showFrustum','Afficher le frustum dans Scene');
 toggle('showPreview','Afficher l’aperçu du cadrage dans Scene');
 if(camera.orientation!=='unity'){const p=document.createElement('p');p.className='editor-camera-hint';p.textContent='Rotation au format ancien : elle sera convertie (même cadrage) à la prochaine ouverture du projet.';fields.append(p)}
 card.append(title,fields);parent.append(card);
}
