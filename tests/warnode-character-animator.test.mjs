import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCharacterAnimatorGraph,matchModelAnimationClips} from '../js/core/animator-model-template.js';
import {inspectAnimatorGraph,animatorBlendSamples,stepAnimator,resetAnimators} from '../js/core/animator-graph.js';
const clips=[
 {name:'Idle',duration:1.5},{name:'Walk_Cycle',duration:.9},{name:'Run',duration:.62},
 {name:'Jump_Up',duration:.75},{name:'Fall',duration:.7},{name:'Attack_01',duration:.58},{name:'Death',duration:1.2}
];
test('character Animator maps real GLB clips into an executable 1D locomotion and state graph',()=>{
 const {graph,warnings,mapping}=createCharacterAnimatorGraph(clips);
 assert.deepEqual(warnings,[]);
 assert.equal(graph.entry,'motion');
 assert.equal(mapping.run.name,'Run');
 assert.equal(mapping.walk.name,'Walk_Cycle');
 assert.equal(graph.states.find(s=>s.id==='attack').clip,'Attack_01');
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
 const motion=graph.states.find(s=>s.id==='motion');
 assert.deepEqual(motion.blend.map(p=>p.clip),['Idle','Walk_Cycle','Run']);
 assert.deepEqual(animatorBlendSamples(motion,{speed:2.2}).filter(p=>p.weight>0),[{clip:'Walk_Cycle',weight:1}]);
 assert.ok(graph.transitions.some(t=>t.from==='*'&&t.to==='attack'&&t.conditions.some(c=>c.parameter==='attacking')));
 const owner={id:1,x:0,y:0,elevation3d:0,animatorGraph:graph};
 resetAnimators();
 const frame=stepAnimator(owner,.016,{mode:'3d'});
 assert.ok(frame,'Animator should advance with Play runtime');
 assert.equal(owner._animatorFrame.stateId,'motion');
});
test('GLB Animator never invents missing clips or silently claims full rig support',()=>{
 const {graph,warnings}=createCharacterAnimatorGraph([{name:'Walk',duration:1},{name:'Idle',duration:2}]);
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
 assert.ok(warnings.some(s=>s.includes('Run')));
 assert.equal(graph.states.some(s=>s.id==='attack'),false);
 assert.throws(()=>createCharacterAnimatorGraph([]),/Aucun clip GLB/);
});
test('model animation detector normalizes camelCase and underscores',()=>{
 const mapping=matchModelAnimationClips([{name:'characterIdleLoop'},{name:'fastRun_Cycle'}]);
 assert.equal(mapping.idle.name,'characterIdleLoop');
 assert.equal(mapping.run.name,'fastRun_Cycle');
});
test('WarNode launches its existing executable visual scripting Graph rather than a static clone',()=>{
 const root=new URL('../',import.meta.url),ui=readFileSync(new URL('js/ui/blueprint-workspace.js',root),'utf8'),
  menu=readFileSync(new URL('js/ui/focus-menu.js',root),'utf8'),
  runtime=readFileSync(new URL('js/core/blueprint-graph.js',root),'utf8');
 assert.ok(menu.includes("warlike:warnode-open"));
 assert.ok(ui.includes("workspaceBrand='warnode'"));
 assert.ok(ui.includes('renderBlueprintGraph(page,sequence,change'));
 assert.ok(ui.includes("warlike:animator-open"));
 assert.ok(runtime.includes('export function createGraph('));
 assert.ok(runtime.includes('export function applyGraph('));
});

test('Animator visual connection writes an executable transition to the existing graph',()=>{
 const ui=readFileSync(new URL('../js/ui/creative-studios.js',import.meta.url),'utf8');
 assert.ok(ui.includes('Connecter deux états'));
 assert.match(ui,/if\(completeConnection\(s\.id\)\)return/);
 assert.ok(ui.includes('graph.transitions.push(transition)'));
 assert.ok(ui.includes('Connecter états Animator'));
 const {graph}=createCharacterAnimatorGraph(clips);
 graph.transitions.push({from:'attack',to:'motion',conditions:[{parameter:'action',operator:'==',value:'motion'}],blend:.18});
 assert.deepEqual(inspectAnimatorGraph(graph),[]);
});

test('real catalogue packs: each state gets its plain clip, never a variant, a landing or a hit reaction',async()=>{
 const {realModels3d,ensureBundledModels}=await import('../js/assets/real-models-3d.js');await ensureBundledModels?.();
 const clipsOf=id=>{const model=realModels3d.find(m=>m.id===id);assert.ok(model,id);return model.animationClips.map(c=>({name:c.name||c,duration:1}))};
 const pick=(id,keys=['idle','walk','run','jump','fall','attack','death'])=>{const found=matchModelAnimationClips(clipsOf(id));return Object.fromEntries(keys.map(k=>[k,found[k]?.name??null]))};
 // Quaternius Universal Animation Library: Idle_Loop (not Crouch_Idle_Loop), Walk_Loop (not Walk_Formal_Loop),
 // Jump_Start (not Jump_Land), Jump_Loop as the fall, Death01, and an attack, not Hit_Chest.
 assert.deepEqual(pick('quaternius-ual1-mannequin'),{idle:'Idle_Loop',walk:'Walk_Loop',run:'Jog_Fwd_Loop',jump:'Jump_Start',fall:'Jump_Loop',attack:'Sword_Attack',death:'Death01'});
 // Kenney characters: a melee attack, not « holding-right-shoot ».
 assert.deepEqual(pick('free-platformer-kit-character-oobi'),{idle:'idle',walk:'walk',run:'sprint',jump:'jump',fall:'fall',attack:'attack-melee-right',death:'die'});
 // Quaternius characters: HitReact / RecieveHit are reactions, Jump_Idle is the airborne loop, the weapon attack wins.
 assert.deepEqual(pick('quaternius-piratekit-characters-anne',['jump','fall','attack']),{jump:'Jump',fall:'Jump_Idle',attack:'Punch'});
 assert.equal(pick('quaternius-rpgcharacters-warrior').attack,'Sword_Attack');
 assert.equal(pick('quaternius-rpgcharacters-rogue').idle,'Idle');
 assert.equal(pick('quaternius-cyberpunkgamekit-character').idle,'Idle_Neutral');
 assert.equal(pick('quaternius-ultimateanimatedanimals-fox').fall,null,'Jump_ToIdle is a landing, not a fall');
 for(const model of realModels3d.filter(m=>(m.animationClips||[]).length>3)){
  const found=matchModelAnimationClips(model.animationClips.map(c=>({name:c.name||c,duration:1})));
  if(found.attack)assert.ok(!/hit|recieve|receive|react|knockback/i.test(found.attack.name),model.id+': '+found.attack.name+' is a hit reaction');
  if(found.jump)assert.ok(!/land/i.test(found.jump.name),model.id+': '+found.jump.name+' is a landing');
 }
});

test('a scene without a player is a warning, never an error that blocks the editor export',async()=>{
 const {inspectBlueprintGame}=await import('../js/core/blueprint-validation.js');
 const issues=inspectBlueprintGame([{id:1,name:'Décor',type:'object',x:0,y:0,w:32,h:32}]);
 const player=issues.filter(i=>/personnage jouable/.test(i.message));
 assert.equal(player.length,1);assert.equal(player[0].severity,'warning');
 assert.ok(!issues.some(i=>i.severity==='error'),JSON.stringify(issues));
});
