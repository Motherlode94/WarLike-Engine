// FPS combat HUD (CS / Valorant style): ammo counter bottom-right, reload bar,
// dynamic crosshair driven by the weapon's current spread, hitmarker (red on
// headshot) and a short killfeed top-right. Pure presentation: reads the
// player's runtime weapon state, never writes game data.
let hud;
const el=(tag,cls,parent)=>{const node=document.createElement(tag);node.className=cls;parent?.append(node);return node;};
function build(host){
 hud=el('div','warlike-fps-hud');hud.setAttribute('aria-hidden','true');
 hud.cross=el('div','fps-crosshair',hud);for(const side of ['t','b','l','r'])el('i','fps-cross-'+side,hud.cross);
 hud.hit=el('div','fps-hitmarker',hud);
 hud.ammo=el('div','fps-ammo',hud);hud.mag=el('b','',hud.ammo);hud.reserve=el('span','',hud.ammo);hud.name=el('small','',hud.ammo);
 hud.reload=el('div','fps-reload',hud);hud.reloadBar=el('i','',hud.reload);
 hud.feed=el('ol','fps-killfeed',hud);
 host.append(hud);
}
export function fpsHudModel(player,{time=0}={}){
 const w=player?._fpsWeapon;if(!w)return null;
 const d=w.def,spread=Math.max(0,Number(w.lastSpread)||d.spread?.hip||0);
 const hit=player._fpsHitmarker&&time-player._fpsHitmarker.at<.22?player._fpsHitmarker.zone:null;
 const reload=w.reloading?Math.max(0,Math.min(1,1-(w.reloadUntil-time)/Math.max(.05,w.ammo===0?d.reloadEmpty:d.reload))):null;
 const feed=(player._fpsKillfeed||[]).filter(k=>time-k.at<5).slice(0,4);
 return {ammo:w.ammo,magazine:d.magazine,reserve:w.reserve,name:d.label||d.preset,spread,ads:w.ads,hit,reload,low:w.ammo<=Math.ceil(d.magazine*.25),feed};
}
export function updateFpsHud(player,{active=false,time=performance.now()/1000}={}){
 const model=active?fpsHudModel(player,{time}):null;
 if(!model){if(hud)hud.hidden=true;return;}
 if(!hud){const host=document.getElementById('viewport');if(!host)return;build(host);}
 hud.hidden=false;
 // Gap in px: 6 at rest, grows with spread (degrees), shrinks while aiming down sights.
 const gap=Math.round(6+model.spread*9*(1-model.ads*.7));hud.cross.style.setProperty('--gap',gap+'px');hud.cross.classList.toggle('ads',model.ads>.85);
 hud.hit.className='fps-hitmarker'+(model.hit?' on'+(model.hit==='head'?' head':''):'');
 hud.mag.textContent=String(model.ammo);hud.reserve.textContent=' / '+model.reserve;hud.name.textContent=model.name;hud.ammo.classList.toggle('low',model.low);
 hud.reload.hidden=model.reload===null;if(model.reload!==null)hud.reloadBar.style.width=Math.round(model.reload*100)+'%';
 const sig=model.feed.map(k=>k.name+k.zone+k.at).join('|');
 if(hud.feed.dataset.sig!==sig){hud.feed.dataset.sig=sig;hud.feed.replaceChildren(...model.feed.map(k=>{const li=document.createElement('li');li.textContent='✕ '+k.name+(k.zone==='head'?'  ◎ tête':'');return li;}));}
}
