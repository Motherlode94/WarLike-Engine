// FPS combat HUD (CS / Valorant style): ammo counter bottom-right, reload bar,
// dynamic crosshair driven by the weapon's current spread, hitmarker (red on
// headshot) and a short killfeed top-right. Pure presentation: reads the
// player's runtime weapon state, never writes game data.
// FPS extension: weapons carried (when there are several), wave counter and a
// short message after a pickup.
import {fpsLoadoutView,fpsNoticeOf,fpsWaveView,fpsViewmodel,fpsGrenadeCount,fpsGrenadeKey} from '../../core/fps-extension.js';
import {drawFpsViewmodel} from './fps-viewmodel.js';
let hud;
const el=(tag,cls,parent)=>{const node=document.createElement(tag);node.className=cls;parent?.append(node);return node;};
function build(host){
 hud=el('div','warlike-fps-hud');hud.setAttribute('aria-hidden','true');
 hud.view=el('canvas','fps-viewmodel',hud);
 hud.cross=el('div','fps-crosshair',hud);for(const side of ['t','b','l','r'])el('i','fps-cross-'+side,hud.cross);
 hud.hit=el('div','fps-hitmarker',hud);
 hud.ammo=el('div','fps-ammo',hud);hud.mag=el('b','',hud.ammo);hud.reserve=el('span','',hud.ammo);hud.name=el('small','',hud.ammo);
 hud.reload=el('div','fps-reload',hud);hud.reloadBar=el('i','',hud.reload);
 hud.feed=el('ol','fps-killfeed',hud);
 hud.slots=el('ol','fps-slots',hud);hud.wave=el('div','fps-wave',hud);hud.notice=el('div','fps-notice',hud);hud.grenades=el('div','fps-grenades',hud);
 host.append(hud);
}
// One line for the wave counter, or '' when the game has no wave spawner.
export function fpsWaveText(view){
 if(!view)return '';
 if(view.missing)return 'Vagues · ennemi modèle à renseigner (ID de l’objet à copier)';
 if(view.cleared)return 'Vagues repoussées · '+view.kills+' éliminé'+(view.kills>1?'s':'');
 if(view.enemies>0)return 'Vague '+view.wave+' / '+view.total+' · '+view.enemies+' ennemi'+(view.enemies>1?'s':'');
 if(view.countdown>0)return (view.wave?'Vague suivante':'Première vague')+' dans '+view.countdown+' s';
 return view.wave?'Vague '+view.wave+' / '+view.total:'';
}
export function fpsHudModel(player,{time=0,globals=null}={}){
 const w=player?._fpsWeapon;if(!w)return null;
 const d=w.def,spread=Math.max(0,Number(w.lastSpread)||d.spread?.hip||0);
 // Marks stamped by another session (a saved game loaded later) are in this clock's future: ignored.
 const recent=(at,span)=>time>=at&&time-at<span;
 const hit=player._fpsHitmarker&&recent(player._fpsHitmarker.at,.22)?player._fpsHitmarker.zone:null;
 const reload=w.reloading?Math.max(0,Math.min(1,1-(w.reloadUntil-time)/Math.max(.05,w.ammo===0?d.reloadEmpty:d.reload))):null;
 const feed=(player._fpsKillfeed||[]).filter(k=>recent(k.at,5)).slice(0,4);
 const loadout=fpsLoadoutView(player,time),slots=loadout&&loadout.slots.length>1?loadout.slots:[];
 // Weapon on screen: time since the last shot gives the muzzle flash and the kick.
 const sinceShot=w.nextShot>0?time-(w.nextShot-60/Math.max(1,d.rpm)):-1;
 const viewmodel=fpsViewmodel(player)?{preset:d.preset,ads:w.ads,reload,lower:loadout?.switchProgress||0,flash:sinceShot>=0&&sinceShot<.05,kick:sinceShot>=0?Math.max(0,1-sinceShot/.12):0}:null;
 const grenades=player.fpsGrenades&&player.fpsGrenades.enabled!==false?{count:fpsGrenadeCount(player),key:fpsGrenadeKey(player).toUpperCase()}:null;
 return {ammo:w.ammo,magazine:d.magazine,reserve:w.reserve,name:d.label||d.preset,spread,ads:w.ads,hit,reload,low:w.ammo<=Math.ceil(d.magazine*.25),feed,
  slots,switching:!!loadout?.switching,notice:fpsNoticeOf(player,time)||'',wave:fpsWaveText(fpsWaveView(globals)),viewmodel,grenades};
}
// Walking makes the weapon sway: the phase advances with the distance covered.
let bob={x:0,y:0,phase:0,owner:null};
export function updateFpsHud(player,{active=false,time=performance.now()/1000,globals=null}={}){
 const model=active?fpsHudModel(player,{time,globals}):null;
 if(!model){if(hud)hud.hidden=true;return;}
 if(!hud){const host=document.getElementById('viewport');if(!host)return;build(host);}
 hud.hidden=false;
 // Gap in px: 6 at rest, grows with spread (degrees), shrinks while aiming down sights.
 const gap=Math.round(6+model.spread*9*(1-model.ads*.7));hud.cross.style.setProperty('--gap',gap+'px');hud.cross.classList.toggle('ads',model.ads>.85);
 hud.hit.className='fps-hitmarker'+(model.hit?' on'+(model.hit==='head'?' head':''):'');
 hud.mag.textContent=String(model.ammo);hud.reserve.textContent=' / '+model.reserve;hud.name.textContent=model.name;hud.ammo.classList.toggle('low',model.low);
 hud.reload.hidden=model.reload===null;if(model.reload!==null)hud.reloadBar.style.width=Math.round(model.reload*100)+'%';
 const slotSig=model.slots.map(slot=>slot.label+(slot.active?'*':'')).join('|');
 if(hud.slots.dataset.sig!==slotSig){hud.slots.dataset.sig=slotSig;hud.slots.replaceChildren(...model.slots.map(slot=>{const li=document.createElement('li');li.textContent=(slot.index+1)+' · '+slot.label;if(slot.active)li.className='active';return li}))}
 hud.slots.hidden=!model.slots.length;hud.cross.classList.toggle('switching',model.switching);
 if(hud.wave.textContent!==model.wave)hud.wave.textContent=model.wave;hud.wave.hidden=!model.wave;
 if(hud.notice.textContent!==model.notice)hud.notice.textContent=model.notice;hud.notice.hidden=!model.notice;
 const grenadeText=model.grenades?'✹ '+model.grenades.count+' · '+model.grenades.key:'';
 if(hud.grenades.textContent!==grenadeText)hud.grenades.textContent=grenadeText;hud.grenades.hidden=!grenadeText;hud.grenades.classList.toggle('empty',!!model.grenades&&model.grenades.count===0);
 if(bob.owner!==player.id){bob={x:Number(player.x)||0,y:Number(player.y)||0,phase:0,owner:player.id}}
 const moved=Math.hypot((Number(player.x)||0)-bob.x,(Number(player.y)||0)-bob.y);bob.x=Number(player.x)||0;bob.y=Number(player.y)||0;if(moved<64)bob.phase+=moved/64*3.4;
 hud.view.hidden=!model.viewmodel;if(model.viewmodel||hud.view.dataset.drawn==='1'){drawFpsViewmodel(hud.view,model.viewmodel,{bob:bob.phase,time});hud.view.dataset.drawn=model.viewmodel?'1':'0'}
 const sig=model.feed.map(k=>k.name+k.zone+k.at).join('|');
 if(hud.feed.dataset.sig!==sig){hud.feed.dataset.sig=sig;hud.feed.replaceChildren(...model.feed.map(k=>{const li=document.createElement('li');li.textContent='✕ '+k.name+(k.zone==='head'?'  ◎ tête':k.zone==='grenade'?'  ✹ grenade':'');return li;}));}
}
