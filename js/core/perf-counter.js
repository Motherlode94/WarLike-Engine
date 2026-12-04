// Live performance counter of the Scene and Game views.
// It only reads what the engine already measures: frames recorded by the runtime profiler
// (frame time, draw calls, triangles) and the culling statistics of the last 3D image.
// Nothing here touches project data; the on/off choice is a per-browser editor preference.
export const PERF_COUNTER_KEY='warlike.editor.perfCounter.v1';

// Averages the frames of the last `windowMs`, newest last. Draw calls and triangles are those
// of the newest complete frame; `cull` is the renderer's `view3d.lastCullStats`.
export function perfCounterStats(frames=[],{windowMs=1000,cull=null}={}){
 let span=0,count=0;
 for(let i=frames.length-1;i>=0&&span<windowMs;i--){const ms=frames[i]?.frameMs;if(!(ms>0))continue;span+=ms;count++}
 const last=frames.at(-1)??null,objects=Number.isFinite(cull?.objects)?cull.objects:null;
 return {
  fps:span>0?count*1000/span:null,
  frameMs:count?span/count:null,
  triangles:Number.isFinite(last?.triangles)?last.triangles:null,
  drawCalls:Number.isFinite(last?.drawCalls)?last.drawCalls:null,
  visible:objects==null?null:Math.max(0,objects-(cull.culled||0)),
  objects
 };
}

const number=v=>Number.isFinite(v)?Math.round(v).toLocaleString('fr-FR'):'—';
// Three short lines; « — » when the value is not measured (2D view, no image yet).
export function formatPerfCounter(stats,{idle=false}={}){
 const fps=Number.isFinite(stats.fps)?stats.fps.toFixed(stats.fps<10?1:0):'—',ms=Number.isFinite(stats.frameMs)?stats.frameMs.toFixed(1):'—';
 return [
  `${fps} FPS · ${ms} ms${idle?' · repos':''}`,
  `${number(stats.triangles)} tris · ${number(stats.drawCalls)} draw calls`,
  `${number(stats.visible)} / ${number(stats.objects)} objets visibles`
 ];
}
