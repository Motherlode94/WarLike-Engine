import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
// Example scripts by genre (examples/gameplay/GENRE-SCRIPTS.md): they must compile as shipped.
const files=['common/Health.wls','2d/shooter/TopDownShooter2D.wls','2d/shooter/Projectile2D.wls','2d/action/PatrolChase2D.wls','2d/action/SwitchDoor2D.wls','iso/IsoClickToMove.wls',
 '3d/fps/RaycastWeapon3D.wls','3d/action/EnemyChase3D.wls','3d/action/InteractableDoor3D.wls','3d/survival/ResourceNode3D.wls','3d/rpg/DialogueNPC.wls'];
for(const name of files)test('genre example compiles: '+name,()=>{
 const source=readFileSync(new URL('../examples/gameplay/'+name,import.meta.url),'utf8');
 const result=compileWarScript(source);assert.equal(result.ok,true,JSON.stringify(result.diagnostics));
 assert.match(source,/^\/\/ Optional example/m,'states that it is an optional example, not engine code');
});
test('every example is listed in GENRE-SCRIPTS.md',()=>{
 const doc=readFileSync(new URL('../examples/gameplay/GENRE-SCRIPTS.md',import.meta.url),'utf8');
 for(const name of files)assert.ok(doc.includes('`'+name+'`'),name);
});
