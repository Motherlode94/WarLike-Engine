import test from 'node:test';import assert from 'node:assert/strict';
import {groundHint} from '../js/core/ground-hint.js';
const cube=(id,x,y,el,extra={})=>({id,type:'mesh3d',x,y,w:64,h:64,depth3d:64,elevation3d:el,collision3d:true,collider3d:{enabled:true},...extra});
test('3D : un Rigidbody sans sol est signalé, posé sur un cube il ne l’est plus',()=>{
  const body=cube(1,0,0,2,{rigidbody3d:{enabled:true}});
  assert.match(groundHint(body,[body],'3d'),/tombera dans le vide/);
  const floor=cube(2,-64,-64,0,{w:256,depth3d:256,h:32});
  assert.equal(groundHint(body,[body,floor],'3d'),null);
  assert.equal(groundHint({...body,rigidbody3d:{enabled:true,kinematic:true}},[body],'3d'),null,'cinématique : pas de chute');
  assert.equal(groundHint(body,[body,{id:3,type:'terrain3d',x:0,y:0,w:1,h:1}],'3d'),null,'un terrain sert de sol');
  const beside=cube(4,500,500,0);assert.match(groundHint(body,[body,beside],'3d'),/vide/,'un cube à côté ne porte pas');
});
test('2D : un Rigidbody dynamique a besoin d’un collider en dessous',()=>{
  const body={id:1,type:'object',x:100,y:100,w:64,h:64,rigidbody2d:{enabled:true,bodyType:'dynamic',gravity:980,gravityScale:1},collider2d:{enabled:true}};
  assert.match(groundHint(body,[body],'2d'),/hors de l’écran/);
  const ground={id:2,type:'object',x:0,y:300,w:600,h:40,collider2d:{enabled:true}};
  assert.equal(groundHint(body,[body,ground],'2d'),null);
  assert.equal(groundHint({...body,rigidbody2d:{...body.rigidbody2d,gravityScale:0}},[body],'2d'),null,'sans gravité');
});
test('références : objet supprimé, Source absente, agent sans cible',async()=>{
  const {referenceHints}=await import('../js/core/ground-hint.js');
  const a={id:1,positionConstraint:{enabled:true,sourceId:0},springJoint3d:{enabled:true,connectedId:9}};
  const h=referenceHints(a,[a]);
  assert.ok(h.some(m=>/Position Constraint : choisis l’objet Source/.test(m)));
  assert.ok(h.some(m=>/#9 n’existe plus/.test(m)));
  const b={id:2,positionConstraint:{enabled:true,sourceId:1},springJoint3d:{enabled:true,connectedId:0},navigationAgent:{enabled:true,targetId:0,waypoints:[]}};
  const h2=referenceHints(b,[a,b]);assert.equal(h2.length,1);assert.match(h2[0],/Navigation Agent/);
  assert.deepEqual(referenceHints({id:3,lookAtConstraint:{enabled:false,sourceId:0}},[]),[],'composant désactivé : rien');
});
test('Ajouter un sol : le sol créé supprime l’alerte, en 2D comme en 3D',async()=>{
  const {groundHint,groundUnder}=await import('../js/core/ground-hint.js');
  const b3={id:1,type:'mesh3d',x:300,y:300,w:64,h:64,depth3d:64,elevation3d:2,rigidbody3d:{enabled:true}};
  const g3={id:2,type:'mesh3d',collider3d:{enabled:true},...groundUnder(b3,'3d',2)};assert.equal(groundHint(b3,[b3,g3],'3d'),null);assert.equal(g3.elevation3d+g3.h/64,2);
  const b2={id:1,type:'object',x:100,y:100,w:64,h:64,rigidbody2d:{enabled:true,bodyType:'dynamic'},collider2d:{enabled:true}};
  const g2=groundUnder(b2,'2d',2);assert.equal(groundHint(b2,[b2,g2],'2d'),null);
});
