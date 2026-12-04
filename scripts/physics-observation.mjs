// Test instrumentation only: observe successful Rapier steps without driving or
// changing simulation. Wall-clock time can advance while a software GPU stalls.
export async function readObservedPhysicsClock(page){
 return page.evaluate(async()=>{
  const load=p=>globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('js/'+p):import('/js/'+p);
  const {activeRapierScene3d}=await load('core/rapier-physics-3d.js'),scene=activeRapierScene3d();
  const clock=globalThis.__warlikePhysicsTestClock??={frames:0,seconds:0,world:null};
  if(scene?.world&&clock.world!==scene.world){
   const world=scene.world,step=world.step.bind(world);clock.world=world;
   world.step=(...args)=>{const dt=world.timestep,result=step(...args);clock.frames++;clock.seconds+=dt;return result};
  }
  return {frames:clock.frames,seconds:clock.seconds};
 });
}
export async function collectPhysicsRide({read,clock,wait,now=()=>Date.now(),beforeSample=async()=>{}},{seconds=4,minSamples=40,stableSamples=3,timeout=120000}={}){
 const samples=[],deadline=now()+timeout;let lastFrame=-1,stable=0,previousSeconds=0;
 const start=await clock();previousSeconds=start.seconds;
 while(now()<deadline){
  await beforeSample();const time=await clock();
  if(!Number.isFinite(time.seconds)||time.seconds<previousSeconds)throw Error('Observed physics clock reset or became invalid');
  previousSeconds=time.seconds;
  if(time.frames>lastFrame){
   const sample=await read();lastFrame=time.frames;
   if(!Number.isFinite(sample.surface)||!Number.isFinite(sample.bottom)||sample.bottom<sample.surface-.05)throw Error('Car left or penetrated the road: '+JSON.stringify(sample));
   samples.push({...sample,physicsFrame:time.frames,physicsSeconds:time.seconds-start.seconds});
   stable=Math.abs(sample.bottom-sample.surface)<.05?stable+1:0;
   if(time.seconds-start.seconds>=seconds&&samples.length>=minSamples&&stable>=stableSamples)return samples;
  }
  await wait(100);
 }
 throw Error('Physics observation timed out: '+JSON.stringify({samples:samples.length,physicsSeconds:previousSeconds,last:samples.at(-1)}));
}
