// WarLike Originals · Kit 2 vehicles rebuilt with the vehicle kit, in place: same identifier, same file path,
// same orientation (+Z forward), same origin (on the ground, where the old model had it) and the same footprint
// (length and width of the old model, to the centimetre). What changes is the model itself: independent parts on
// their own pivots, clips, sockets, camouflage paint. The old procedural recipe stays in assets/procedural/warlike/.
import {Vehicle,writeVehicleGlb,V} from './kit.mjs';
import {ARMOR} from './armor.mjs';
import {LAND} from './land.mjs';
const of=(list,id)=>{const s=list.find(x=>x.id===id);if(!s)throw Error('Recette absente : '+id);return s};
const paint=(a,b=a,c=a)=>({Paint1:{color:a,roughness:.8},Paint2:{color:b,roughness:.8},Paint3:{color:c,roughness:.8}});
// Kit 2 id → the recipe it is rebuilt from, and the paint that keeps the old model's colours.
export const KIT2_UPGRADES={
 'tank':{base:of(ARMOR,'medium-tank'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'apc':{base:of(ARMOR,'apc-wheeled'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'armored-car':{base:of(ARMOR,'recon-armor'),materials:paint('#5b6337','#424a2a','#6a7242')},
 'scout-jeep':{base:of(LAND,'military-jeep'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'patrol-4x4':{base:of(LAND,'light-tactical-vehicle'),materials:paint('#a39468','#8c7d56','#c2a878'),noAerials:true},
 'military-truck':{base:of(LAND,'transport-truck'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'fuel-tanker':{base:of(LAND,'tanker-truck'),materials:paint('#5b6337','#424a2a','#6a7242'),noAerials:true},
 'motorbike':{base:of(LAND,'military-motorbike'),materials:paint('#6f7780','#c23b2a','#4c535b')},
 'quad-bike':{base:of(LAND,'military-quad'),materials:paint('#5e6b3c','#5b6337','#c23b2a')},
 'ambulance':{base:of(LAND,'military-ambulance'),materials:{...paint('#e8e6df'),Insignia:{color:'#e8e6df',roughness:.7}},noAerials:true},
};
/**
 * Builds the replacement of one Kit 2 vehicle and fits it into the old model's bounds: `bounds` is {min, size} of
 * the old model in metres. Length and width match exactly; height follows the length scale so wheels stay round.
 */
export function buildKit2Vehicle(id,name,bounds){const up=KIT2_UPGRADES[id];if(!up)return null;
 const spec={...up.base,id:'kit2-'+id,name,materials:{...(up.base.materials||{}),...up.materials},noAerials:!!up.noAerials},v=new Vehicle(spec,{detail:1}),clips=spec.build(v)||[];
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];for(const g of v.m.groups.values())if(g.indices.length)for(const p of g.positions)for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],p[a]);hi[a]=Math.max(hi[a],p[a])}
 const s=bounds.size[2]/(hi[2]-lo[2]),sx=bounds.size[0]/(hi[0]-lo[0]),cx=(lo[0]+hi[0])/2,ox=bounds.min[0]+bounds.size[0]/2;
 const fit=p=>[+((p[0]-cx)*sx+ox).toFixed(5),+((p[1]-lo[1])*s+bounds.min[1]).toFixed(5),+((p[2]-lo[2])*s+bounds.min[2]).toFixed(5)];
 for(const g of v.m.groups.values()){g.positions=g.positions.map(fit);g.normals=g.normals.map(n=>V.norm([n[0]/sx,n[1]/s,n[2]/s]))}
 for(const n of v.nodes.values())n.pivot=fit(n.pivot);
 const scaled=clips.map(c=>({...c,tracks:c.tracks.map(t=>t.translation?{...t,translation:t.translation.map(([time,o])=>[time,[o[0]*sx,o[1]*s,o[2]*s]])}:t)}));
 const nodes=[...v.nodes.values()],meshNodes=new Set([...v.m.groups.values()].filter(g=>g.indices.length).map(g=>g.garment));
 const info={schema:'warlike.vehicle.v1',id:'warlike-kit2-'+id,name,rebuiltFrom:up.base.id,replaces:'assets/procedural/warlike/'+id+'.json',fictional:true,units:'metres',facing:'+Z',
  parts:nodes.filter(n=>meshNodes.has(n.name)).map(n=>n.name),sockets:nodes.filter(n=>n.name.startsWith('Socket_')).map(n=>n.name),clips:scaled.map(c=>c.name),scale:[+sx.toFixed(4),+s.toFixed(4),+s.toFixed(4)],license:'CC0-1.0',author:'WarLike Originals'};
 return {...writeVehicleGlb({name,vehicle:v,clips:scaled,extras:{warlikeVehicle:info}}),info}}
