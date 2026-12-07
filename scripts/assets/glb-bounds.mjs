import {readFileSync} from 'node:fs';
// Bounds of a GLB scene in its own units: POSITION accessor min/max through node TRS (no skins).
export function glbBounds(file){
 const buf=readFileSync(file);if(buf.readUInt32LE(0)!==0x46546C67)throw Error('not glb');
 const len=buf.readUInt32LE(12),json=JSON.parse(buf.slice(20,20+len).toString('utf8'));
 const mul=(a,b)=>{const r=new Array(16).fill(0);for(let i=0;i<4;i++)for(let j=0;j<4;j++)for(let k=0;k<4;k++)r[j*4+i]+=a[k*4+i]*b[j*4+k];return r};
 const trs=n=>{if(n.matrix)return n.matrix;const [x,y,z,w]=n.rotation||[0,0,0,1],[sx,sy,sz]=n.scale||[1,1,1],[tx,ty,tz]=n.translation||[0,0,0];
  return [(1-2*(y*y+z*z))*sx,(2*(x*y+z*w))*sx,(2*(x*z-y*w))*sx,0,(2*(x*y-z*w))*sy,(1-2*(x*x+z*z))*sy,(2*(y*z+x*w))*sy,0,(2*(x*z+y*w))*sz,(2*(y*z-x*w))*sz,(1-2*(x*x+y*y))*sz,0,tx,ty,tz,1]};
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 const visit=(i,parent)=>{const n=json.nodes[i],m=mul(parent,trs(n));
  if(n.mesh!==undefined)for(const p of json.meshes[n.mesh].primitives){const a=json.accessors[p.attributes.POSITION];if(!a?.min)continue;
   for(const cx of [a.min[0],a.max[0]])for(const cy of [a.min[1],a.max[1]])for(const cz of [a.min[2],a.max[2]]){const v=[0,1,2].map(r=>m[r]*cx+m[4+r]*cy+m[8+r]*cz+m[12+r]);v.forEach((c,k)=>{min[k]=Math.min(min[k],c);max[k]=Math.max(max[k],c)})}}
  for(const c of n.children||[])visit(c,m)};
 const scene=json.scenes?.[json.scene||0];for(const r of scene?.nodes||[])visit(r,[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 return max.map((v,i)=>+(v-min[i]).toFixed(3));
}
if(process.argv[1]?.endsWith("glb-bounds.mjs")&&process.argv[2])for(const f of process.argv.slice(2))console.log(f.split('/').slice(-2).join('/'),glbBounds(f).join(' x '));
