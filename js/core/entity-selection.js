// Pure queries over caller-provided entity bounds, in one coordinate system.
const finite=v=>typeof v==='number'&&Number.isFinite(v);
function bounds(r){if(!r||![r.x,r.y,r.w,r.h].every(finite))throw Error('Invalid rectangle');return {minX:Math.min(r.x,r.x+r.w),maxX:Math.max(r.x,r.x+r.w),minY:Math.min(r.y,r.y+r.h),maxY:Math.max(r.y,r.y+r.h)}}
export function queryEntitiesInRect(entities,rect,{getBounds=e=>e,filter=()=>true,contained=false}={}){
 const q=bounds(rect),seen=new Set(),result=[];
 for(const e of entities){if(!e||e.enabled===false||e._sequenceDestroyed||seen.has(e.id)||!filter(e))continue;const r=getBounds(e);if(!r)continue;const b=bounds(r);
 const hit=contained?b.minX>=q.minX&&b.maxX<=q.maxX&&b.minY>=q.minY&&b.maxY<=q.maxY:b.minX<=q.maxX&&b.maxX>=q.minX&&b.minY<=q.maxY&&b.maxY>=q.minY;
 if(hit){seen.add(e.id);result.push(e.id)}}
 return result;
}
export function combineEntitySelection(previous,next,operation='replace'){
 const a=new Set(previous),b=new Set(next);
 switch(operation){case 'replace':return [...b];case 'add':return [...new Set([...a,...b])];case 'remove':return [...a].filter(id=>!b.has(id));case 'toggle':return [...a].filter(id=>!b.has(id)).concat([...b].filter(id=>!a.has(id)));default:throw Error('Invalid selection operation')}
}
