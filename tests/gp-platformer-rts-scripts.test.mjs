import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWarScript} from '../script-editor/warscript.js';
const examples=["2d/PlatformerMission.wls","2d/PlatformerHealthCheckpoint.wls","2d/PlatformerCollectibles.wls","3d/rts/RTSWaypointCommand.wls","3d/rts/RTSObjectiveZone.wls","3d/rts/RTSUnitAnimator.wls"];
examples.push(...["3d/rts/RTSCommandPoints.wls","3d/rts/RTSReserveCard.wls","3d/rts/RTSSquadSelection.wls","3d/rts/RTSMatchObjectives.wls"]);
for(const file of examples)test('GP prototype script compiles: '+file,()=>{
 const source=readFileSync(new URL('../examples/gameplay/'+file,import.meta.url),'utf8');
 const result=compileWarScript(source);assert.equal(result.ok,true,JSON.stringify(result.diagnostics));
});
