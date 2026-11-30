// Action-platformer extension (2D): what a platform game needs beyond running and jumping.
//   platformerEnemy  : walks or flies back and forth, turns at walls and at the edge of its
//                      platform, hurts on contact, dies when the hero lands on its head.
//   platformerHazard : spikes, lava, pits — damage on contact, or a life lost at once.
//   platformerAttack : on the hero, a short strike in front of it (key F by default).
//   platformerLives  : on the hero, lives: out of health = one life less and back to the
//                      last checkpoint; no life left = the game is lost as usual.
// Scene data only: enemies keep their progress on a `_platformer` field, which Stop discards;
// lives and score live in the session of the game.
// Variables for Blueprints: platformer_lives, platformer_health, platformer_score,
// platformer_enemies. A signal can be named on each enemy (death) and on the lives (life lost).
import {solidCollider2d,colliderRect2d} from './physics-2d.js';
import {damage,setHealth} from './gameplay-components.js';
import {healthOf} from './ai-perception.js';

const n=(value,fallback=0)=>Number.isFinite(Number(value))?Number(value):fallback;
const clamp=(value,min,max,fallback=min)=>Math.max(min,Math.min(max,n(value,fallback)));
const on=c=>!!c&&typeof c==='object'&&c.enabled!==false;
const safeSignal=/^[a-zA-Z][a-zA-Z0-9_.:-]{0,95}$/;

export const defaultPlatformerEnemy=()=>({enabled:true,speed:70,patrol:0,flying:false,turnAtEdges:true,contactDamage:20,stompable:true,stompBounce:400,health:1,score:100,eventName:''});
export const defaultPlatformerHazard=()=>({enabled:true,damage:25,instantKill:false});
export const defaultPlatformerAttack=()=>({enabled:true,key:'f',damage:1,range:80,cooldown:.35});
export const defaultPlatformerLives=()=>({enabled:true,lives:3,invulnerability:1.2,eventName:''});
export const platformerLabels=Object.freeze({
 platformerEnemy:{enabled:'Actif',speed:'Vitesse (unités / s)',patrol:'Patrouille de chaque côté du départ (0 = jusqu’au mur ou au bord)',flying:'Vole (ne suit pas le sol)',turnAtEdges:'Demi-tour au bord de la plateforme',contactDamage:'Dégâts au contact',stompable:'Meurt quand le héros lui saute dessus',stompBounce:'Rebond du héros après le saut dessus',health:'Coups à encaisser',score:'Points donnés',eventName:'Signal émis à sa mort'},
 platformerHazard:{enabled:'Actif',damage:'Dégâts au contact',instantKill:'Fait perdre une vie d’un coup'},
 platformerAttack:{enabled:'Actif',key:'Touche d’attaque',damage:'Coups portés',range:'Portée devant le héros (unités)',cooldown:'Délai entre deux attaques (s)'},
 platformerLives:{enabled:'Actif',lives:'Vies au départ',invulnerability:'Invulnérabilité après un coup (s)',eventName:'Signal émis à chaque vie perdue'}});

const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;
const inside=(r,x,y)=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h;
const alive=o=>o&&o.enabled!==false&&!o._sequenceDestroyed&&o.sequenceEnabled!==false;
export const isPlatformerEnemy=o=>alive(o)&&on(o.platformerEnemy);
export const platformerHeroOf=(entities,player=null)=>(player&&(player.platformerLives||player.platformerAttack||player.controller2d)?player:null)||entities.find(o=>alive(o)&&(on(o.platformerLives)||on(o.platformerAttack)))||null;

// Lives and score belong to the game in progress, not to the hero object: a checkpoint
// puts the hero back as it was, and must not give its lives back.
const fresh=()=>({score:0,facing:1,cooldown:0,hurt:0,lostLife:false,lives:null});
let session=fresh();
export function resetPlatformerAction(){session=fresh()}
export const platformerSession=()=>session;

// One step of an enemy: where it goes and when it turns. `solids` are rectangles.
export function stepPlatformerEnemy(o,dt,solids){
 const c=o.platformerEnemy,speed=clamp(c.speed,0,2000,70),r=colliderRect2d(o),state=o._platformer||(o._platformer={startX:o.x,dir:-1,hp:Math.max(1,Math.round(n(c.health,1)))});
 if(!(speed>0)||!(dt>0))return state;
 const patrol=Math.max(0,n(c.patrol)),ahead=state.dir>0?r.x+r.w+3:r.x-3;let turn=false;
 if(patrol>0&&(state.dir>0?o.x>=state.startX+patrol:o.x<=state.startX-patrol))turn=true;
 // A wall in front, at mid height.
 if(!turn&&solids.some(s=>inside(s,ahead,r.y+r.h*.5)))turn=true;
 // No ground in front: the edge of the platform.
 if(!turn&&c.flying!==true&&c.turnAtEdges!==false&&!solids.some(s=>inside(s,ahead,r.y+r.h+8)))turn=true;
 if(turn)state.dir=-state.dir;else o.x+=state.dir*speed*dt;
 o.flipX=state.dir>0;
 return state;
}
// Is the hero landing on the enemy's head? Falling, and its feet still in the upper part.
export const isStomp=(hero,vy,enemy)=>vy>40&&hero.y+hero.h-enemy.y<Math.max(14,enemy.h*.6);

export function updatePlatformerAction(dt,ctx,{globals={},emitSignal=()=>{},restoreCheckpoint=()=>{}}={}){
 const entities=ctx?.entities;if(!ctx?.playing||!Array.isArray(entities)||ctx.mode==='3d')return false;
 let any=false;for(const o of entities)if(o.platformerEnemy||o.platformerHazard||o.platformerLives||o.platformerAttack){any=true;break}
 if(!any)return false;
 const hero=platformerHeroOf(entities,ctx.player),signal=(name,id)=>{const text=String(name||'').trim();if(safeSignal.test(text))try{emitSignal(text,id)}catch{}};
 const solids=entities.filter(o=>solidCollider2d(o)&&!o.platformerEnemy).map(colliderRect2d),enemies=entities.filter(isPlatformerEnemy);
 for(const enemy of enemies)stepPlatformerEnemy(enemy,dt,solids);
 session.cooldown=Math.max(0,session.cooldown-dt);session.hurt=Math.max(0,session.hurt-dt);
 const kill=enemy=>{enemy._sequenceDestroyed=true;session.score+=Math.max(0,Math.round(n(enemy.platformerEnemy.score,100)));signal(enemy.platformerEnemy.eventName,enemy.id)};
 const hit=(enemy,amount)=>{const state=enemy._platformer;state.hp-=Math.max(1,Math.round(n(amount,1)));enemy._hit=.2;if(state.hp<=0)kill(enemy)};
 if(hero&&alive(hero)){
  const body=hero.rigidbody2d&&typeof hero.rigidbody2d==='object'?hero.rigidbody2d:null,vy=n(body?.vy),vx=n(body?.vx),rect=colliderRect2d(hero),keys=ctx.keys||new Set(),pressed=ctx.pressedKeys||new Set();
  if(keys.has('d')||keys.has('arrowright')||vx>20)session.facing=1;else if(keys.has('q')||keys.has('a')||keys.has('arrowleft')||vx<-20)session.facing=-1;
  const lives=on(hero.platformerLives)?hero.platformerLives:null;
  if(lives&&session.lives===null)session.lives=Math.max(1,Math.round(n(lives.lives,3)));
  const hurt=(amount,from)=>{if(session.hurt>0)return false;damage(hero,amount);session.hurt=clamp(lives?.invulnerability,.2,10,1.2);hero._hit=.25;if(body){body.vy=-260;body.vx=(rect.x+rect.w/2<from?-1:1)*220}return true};
  // Attack: every enemy in front, within range, at the hero's height.
  const attack=on(hero.platformerAttack)?hero.platformerAttack:null;
  if(attack&&session.cooldown===0&&pressed.has(String(attack.key||'f').toLowerCase())){
   session.cooldown=clamp(attack.cooldown,.05,5,.35);const range=clamp(attack.range,10,600,80),zone={x:session.facing>0?rect.x+rect.w*.5:rect.x+rect.w*.5-range,y:rect.y-8,w:range,h:rect.h+16};
   for(const enemy of enemies)if(!enemy._sequenceDestroyed&&overlap(zone,colliderRect2d(enemy)))hit(enemy,attack.damage);
   hero._platformerSwing=.18;
  }
  if(hero._platformerSwing>0)hero._platformerSwing=Math.max(0,hero._platformerSwing-dt);
  for(const enemy of enemies){
   if(enemy._sequenceDestroyed)continue;const c=enemy.platformerEnemy,er=colliderRect2d(enemy);if(!overlap(rect,er))continue;
   if(c.stompable!==false&&isStomp(rect,vy,er)){hit(enemy,1);if(body)body.vy=-clamp(c.stompBounce,0,2000,400)}
   else if(n(c.contactDamage,20)>0)hurt(n(c.contactDamage,20),er.x+er.w/2);
  }
  for(const o of entities){
   if(!alive(o)||!on(o.platformerHazard))continue;const hr=colliderRect2d(o);if(!overlap(rect,hr))continue;
   if(o.platformerHazard.instantKill===true){if(session.hurt===0){setHealth(hero,0);session.hurt=.3}}else hurt(n(o.platformerHazard.damage,25),hr.x+hr.w/2);
  }
  // Out of health: one life less and back to the checkpoint, while lives remain.
  session.lostLife=false;
  if(lives&&healthOf(hero)<=0&&session.lives>1){
   session.lives-=1;setHealth(hero,n(hero.stats?.maxHealth,100));session.hurt=clamp(lives.invulnerability,.2,10,1.2)+.6;session.lostLife=true;if(body){body.vx=0;body.vy=0}
   try{restoreCheckpoint()}catch{}signal(lives.eventName,hero.id);
  }else if(lives&&healthOf(hero)<=0)session.lives=0;
  globals.platformer_lives=lives?session.lives:0;globals.platformer_health=Math.round(healthOf(hero));
 }
 globals.platformer_score=session.score;globals.platformer_enemies=enemies.filter(o=>!o._sequenceDestroyed).length;
 return true;
}
// What the interface shows, or null outside an action-platformer scene.
export function platformerHud(entities,player=null){
 if(!Array.isArray(entities)||!entities.some(o=>o.platformerEnemy||o.platformerLives||o.platformerHazard))return null;
 const hero=platformerHeroOf(entities,player),lives=hero&&on(hero.platformerLives)?(session.lives!==null?session.lives:Math.max(1,Math.round(n(hero.platformerLives.lives,3)))):null;
 return {lives,health:hero?Math.round(healthOf(hero)):0,maxHealth:hero?n(hero.stats?.maxHealth,100):100,score:session.score,enemies:entities.filter(isPlatformerEnemy).length,invulnerable:session.hurt>0};
}
