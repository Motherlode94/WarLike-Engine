// Shared, serializable atlas contract. Old embedded regular grids remain valid.
export function tileAtlasSource2d(atlas){
 const source=atlas?.dataUrl||atlas?.url;
 if(typeof source!=='string')return null;
 if(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(source))return source;
 if(/^\.\/assets\/[a-zA-Z0-9_./-]+\.(png|webp)$/.test(source)&&!source.split('/').includes('..'))return source;
 try{const u=new URL(source);if(u.protocol==='https:'&&!u.username&&!u.password&&/\.(png|webp)$/.test(u.pathname))return u.href}catch{}
 return null;
}
export function tileAtlasFrame2d(atlas,index,image=null){
 if(!atlas||!Number.isInteger(atlas.columns)||!Number.isInteger(atlas.rows)||atlas.columns<1||atlas.rows<1||atlas.columns*atlas.rows>4096||!Number.isInteger(index)||index<0||index>=atlas.columns*atlas.rows)return null;
 const width=image?.naturalWidth||atlas.width,height=image?.naturalHeight||atlas.height;
 if(!(width>0&&height>0))return null;
 const frame=atlas.frames?.[index]??(!atlas.frames?{x:index%atlas.columns*width/atlas.columns,y:Math.floor(index/atlas.columns)*height/atlas.rows,width:width/atlas.columns,height:height/atlas.rows}:null);
 if(!frame||![frame.x,frame.y,frame.width,frame.height].every(Number.isFinite)||frame.x<0||frame.y<0||frame.width<=0||frame.height<=0||frame.x+frame.width>width||frame.y+frame.height>height)return null;
 return frame;
}
const images=new Map();
export function tileAtlasImage2d(atlas){
 const source=tileAtlasSource2d(atlas);if(!source||typeof Image==='undefined')return null;
 if(!images.has(source)){
  if(images.size>=16)images.delete(images.keys().next().value);
  const image=new Image();image.decoding='async';image.src=source;images.set(source,image);
 }
 return images.get(source);
}
// Atlas assets create an empty painting tool; they never impose a map or collisions.
export function tileAtlasEntity2d(asset,id){
 const atlas=asset?.tileAtlas2d;if(!tileAtlasSource2d(atlas))return null;
 const size=atlas.pixelsPerMetre===64?64:32,iso=atlas.projection==='iso';
 return {id,name:asset.name,type:'tilemap',assetId:asset.id,x:0,y:0,w:20*size,h:12*size,visible:true,solid2d:false,collision3d:false,
  tilemap2d:{tileSize:size,columns:20,rows:12,cells:{},visible:true,...(Array.isArray(atlas.terrains)?{terrains:structuredClone(atlas.terrains)}:{}),...(iso?{layout:'isometric'}:{}),atlas:structuredClone(atlas)}};
}
