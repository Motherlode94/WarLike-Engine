import {BIOME_COLORS,GROUND_SURFACES,groundTextureSampler} from './warlike-ground-textures.mjs';
export const GROUND_ATLAS_VIEWS=Object.freeze(['side','top','iso']);
export function buildGroundAtlas(biome,view,ppm=64){
 if(!Object.hasOwn(BIOME_COLORS,biome)||!GROUND_ATLAS_VIEWS.includes(view)||![32,64].includes(ppm))throw Error('Invalid ground atlas profile');
 const width=view==='iso'?ppm*2:ppm,height=ppm,pad=2,strideX=width+pad*2,strideY=height+pad*2;
 const atlasWidth=strideX*4,atlasHeight=strideY*8,data=new Uint8Array(atlasWidth*atlasHeight*4),frames=[];
 const bi=Object.keys(BIOME_COLORS).indexOf(biome);
 for(const [si,surface] of Object.keys(GROUND_SURFACES).entries())for(let variant=0;variant<4;variant++){
  const seed=1+bi*101+si*17+variant*100003,source=groundTextureSampler(biome,surface,seed);
  const x=variant*strideX+pad,y=si*strideY+pad;
  for(let py=-pad;py<height+pad;py++)for(let px=-pad;px<width+pad;px++){
   const cx=Math.max(0,Math.min(width-1,px)),cy=Math.max(0,Math.min(height-1,py));
   const a=(cx+.5)/width,b=(cy+.5)/height;
   const u=view==='iso'?a+b-.5:a,v=view==='iso'?b-a+.5:b;
   const inside=view!=='iso'||(u>=0&&u<=1&&v>=0&&v<=1);
   const rgb=source(Math.max(0,Math.min(1,u)),Math.max(0,Math.min(1,v)));
   data.set([...rgb,inside?255:0],((y+py)*atlasWidth+x+px)*4);
  }
  frames.push({id:'ground-'+biome+'-'+surface+'-'+view+'-'+variant,biome,surface,view,variant,seed,x,y,width,height,anchor:{x:.5,y:.5},worldSize:{x:1,y:1}});
 }
 return {schema:'warlike.ground-atlas.v1',biome,view,pixelsPerMetre:ppm,width:atlasWidth,height:atlasHeight,padding:pad,frames,data};
}
