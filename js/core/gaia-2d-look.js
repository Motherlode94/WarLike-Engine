// Gaia 2D look: painted tiles, edges, animated water, vegetation sprites and parallax
// mountains, drawn with Canvas 2D. Used only by tilemaps that carry `look2d`; every other
// tilemap keeps its flat colours. Only import: the isometric heights (no imports of their own).
import {isoHasHeights2d,isoLevelHeight2d,isoCell2d,isoTopCorners2d,MAX_ISO_LEVEL} from './iso-heights-2d.js';
//   view 'side' (platformer): grass and snow caps on top of the ground, blades hanging over the
//                             edge, water with a moving surface line, parallax mountains behind.
//   view 'top'  (RPG, strategy): soft speckled ground, cliffs that cast a shadow on the cell
//                             south of them, foam where water meets land, trees seen from above.
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const LOOK_2D_SCHEMA='warlike.tilemap.look.v1';
export function look2d(raw){
 if(!raw||typeof raw!=='object'||raw.enabled===false)return null;
 return {schema:LOOK_2D_SCHEMA,enabled:true,view:raw.view==='top'||raw.view==='iso'?raw.view:'side',seed:Math.round(clamp(Number(raw.seed)||1,1,999999)),parallax:raw.parallax!==false};
}
export function hash2d(a,b,seed=1){let h=(Math.imul(a|0,374761393)+Math.imul(b|0,668265263)+Math.imul(seed|0,1274126177))|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296}
const rgb=(c,k=1)=>'rgb('+c.map(v=>Math.round(clamp(v*k,0,1)*255)).join(',')+')';
const rgba=(c,a)=>'rgba('+c.map(v=>Math.round(clamp(v,0,1)*255)).join(',')+','+a+')';
// Colours of the painted tiles (0..1).
export const PALETTE_2D=Object.freeze({
 grass:[.36,.64,.27],grassDark:[.25,.50,.20],grassLight:[.52,.78,.33],
 earth:[.55,.38,.24],earthDark:[.42,.28,.17],stone:[.52,.55,.58],stoneDark:[.38,.40,.44],
 rock:[.50,.45,.40],rockDark:[.36,.32,.29],sand:[.87,.78,.55],snow:[.93,.96,.99],ice:[.70,.86,.95],
 water:[.22,.50,.72],deepWater:[.14,.33,.55],wall:[.42,.46,.54],foam:[.92,.98,1]
});
const canvasOf=(w,h)=>{if(typeof document!=='undefined'){const c=document.createElement('canvas');c.width=w;c.height=h;return c}if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(w,h);return null};
const textures=new Map();
// Body texture of a tile kind: 4 variants per kind and size, built once.
export function tileTexture2d(kind,size,variant,view){
 const key=kind+'|'+size+'|'+variant+'|'+view;if(textures.has(key))return textures.get(key);
 const c=canvasOf(size,size);if(!c)return null;const g=c.getContext('2d'),P=PALETTE_2D,r=(i)=>hash2d(variant*131+i,size,kind.length*7+(view==='top'?3:0));
 const speckle=(base,dark,light,count,dot)=>{g.fillStyle=rgb(base);g.fillRect(0,0,size,size);for(let i=0;i<count;i++){g.fillStyle=rgb(r(i*3)<.5?dark:light);const s=Math.max(1,size*dot*(.5+r(i*3+2)));g.fillRect(Math.floor(r(i*3+1)*size),Math.floor(r(i*3+2)*size*.999),s,s)}};
 switch(kind){
  case 'grass':
   if(view==='side'){speckle(P.earth,P.earthDark,[.62,.44,.28],size/3,.08);g.fillStyle=rgb(P.grass);g.fillRect(0,0,size,size*.32);for(let x=0;x<size;x+=Math.max(2,size/10)){const d=size*(.28+r(x)*.14);g.fillRect(x,0,Math.max(2,size/10)+1,d)}g.fillStyle=rgb(P.grassLight);g.fillRect(0,0,size,Math.max(1,size*.06))}
   else{speckle(P.grass,P.grassDark,P.grassLight,size*.9,.06);g.strokeStyle=rgb(P.grassDark);g.lineWidth=Math.max(1,size/32);for(let i=0;i<size/5;i++){const x=r(i+90)*size,y=r(i+190)*size;g.beginPath();g.moveTo(x,y);g.lineTo(x+size*.04,y-size*.1);g.stroke()}}
   break;
  case 'earth':speckle(P.earth,P.earthDark,[.64,.46,.30],size/2.5,.07);break;
  case 'stone':case 'rock':{
   const base=kind==='stone'?P.stone:P.rock,dark=kind==='stone'?P.stoneDark:P.rockDark;
   speckle(base,dark,base.map(v=>Math.min(1,v*1.15)),size/3,.07);
   // Irregular darker pockets and lighter faces instead of straight lines (no grid look).
   for(let i=0;i<3;i++){g.fillStyle=rgba(dark,.35);g.beginPath();g.ellipse(r(i+40)*size,r(i+50)*size,size*(.08+r(i+60)*.12),size*(.05+r(i+70)*.07),r(i+80)*3,0,Math.PI*2);g.fill()}
   for(let i=0;i<2;i++){g.fillStyle='rgba(255,255,255,.08)';g.beginPath();g.ellipse(r(i+90)*size,r(i+95)*size,size*.14,size*.07,0,0,Math.PI*2);g.fill()}
   if(kind==='rock'&&view==='side'){g.fillStyle=rgba(dark,.5);for(let k=0;k<4;k++)g.fillRect(r(k+100)*size*.6,size*(.15+k*.22),size*(.25+r(k+110)*.3),Math.max(1,size*.04))}
   break}
  case 'sand':speckle(P.sand,[.78,.68,.45],[.95,.88,.66],size,.05);break;
  case 'snow':speckle(P.snow,[.82,.88,.95],[1,1,1],size/3,.06);break;
  case 'ice':g.fillStyle=rgb(P.ice);g.fillRect(0,0,size,size);g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=Math.max(1,size/18);for(let k=0;k<2;k++){g.beginPath();g.moveTo(size*(.1+r(k)*.5),size);g.lineTo(size*(.5+r(k+5)*.5),0);g.stroke()}break;
  case 'water':case 'deepWater':{const base=kind==='water'?P.water:P.deepWater;g.fillStyle=rgb(base);g.fillRect(0,0,size,size);g.fillStyle=rgba([1,1,1],.06);for(let i=0;i<3;i++)g.fillRect(r(i)*size,r(i+9)*size,size*.3,Math.max(1,size*.04));break}
  case 'wall':{g.fillStyle=rgb(P.wall);g.fillRect(0,0,size,size);g.strokeStyle=rgba([.2,.22,.28],.6);g.lineWidth=Math.max(1,size/20);const h=size/2;g.beginPath();g.moveTo(0,h);g.lineTo(size,h);g.moveTo(size/2,0);g.lineTo(size/2,h);g.moveTo(size/4,h);g.lineTo(size/4,size);g.moveTo(size*.75,h);g.lineTo(size*.75,size);g.stroke();break}
  default:return null;
 }
 textures.set(key,c);if(textures.size>600)textures.delete(textures.keys().next().value);
 return c;
}
const WATER=new Set(['water','deepWater']);
// ---- Grid geometry: rectangle (historical) or isometric (Unity Grid « Isometric », cells 2:1) ------------
// Isometric: a cell is a diamond 2 × size wide and size tall. The tilemap's x/y is the top-left corner of
// its bounding box; cell (0,0) has its top corner at x + rows × size. Columns go down-right, rows down-left.
export const isIsometric2d=map=>map?.layout==='isometric';
export function cellCenter2d(map,ox,oy,c,r){
 const size=Math.max(8,Math.min(128,Math.round(Number(map?.tileSize)||32)));
 if(!isIsometric2d(map))return {x:ox+(c+.5)*size,y:oy+(r+.5)*size};
 return {x:ox+(map.rows||0)*size+(c-r)*size,y:oy+(c+r+1)*size/2};
}
export function cellAtPoint2d(map,ox,oy,x,y){
 const size=Math.max(8,Math.min(128,Math.round(Number(map?.tileSize)||32)));
 if(!isIsometric2d(map))return {col:Math.floor((x-ox)/size),row:Math.floor((y-oy)/size)};
 const a=(x-ox-(map.rows||0)*size)/size,b=(y-oy)/(size/2);
 return {col:Math.floor((a+b)/2),row:Math.floor((b-a)/2)};
}
// Size of the drawn map in world units.
export function mapBounds2d(map){
 const size=Math.max(8,Math.min(128,Math.round(Number(map?.tileSize)||32))),c=map?.columns||0,r=map?.rows||0;
 return isIsometric2d(map)?{w:(c+r)*size,h:(c+r)*size/2}:{w:c*size,h:r*size};
}

export const isWater2d=kind=>WATER.has(kind);
// Draws the cells of one layer. `cells` sparse {"col,row": kind}; solid(kind) says what is ground.
export function drawNatureCells2d(ctx,{cells,x,y,size,columns,rows,look,view,time=0,solid}){
 const left=Math.max(0,Math.floor((view.left-x)/size)-1),right=Math.min(columns-1,Math.ceil((view.right-x)/size)+1);
 const top=Math.max(0,Math.floor((view.top-y)/size)-1),bottom=Math.min(rows-1,Math.ceil((view.bottom-y)/size)+1);
 const at=(c,r)=>cells[c+','+r];
 const visible=(right-left+1)*(bottom-top+1);
 // Sparse maps far larger than the view: walk the cells instead of the view rectangle.
 const list=[];
 if(visible<=Object.keys(cells).length*1.5){for(let r=top;r<=bottom;r++)for(let c=left;c<=right;c++){const k=at(c,r);if(k)list.push([c,r,k])}}
 else for(const [key,k] of Object.entries(cells)){const m=/^(\d+),(\d+)$/.exec(key);if(!m)continue;const c=+m[1],r=+m[2];if(c>=left&&c<=right&&r>=top&&r<=bottom)list.push([c,r,k])}
 const side=look.view==='side',overlays=[];
 for(const [c,r,kind] of list){
  const px=x+c*size,py=y+r*size,tex=tileTexture2d(kind,size,Math.floor(hash2d(c,r,look.seed)*4),look.view);
  if(!tex)continue;
  if(isWater2d(kind)){
   ctx.save();ctx.globalAlpha=side?.82:.95;ctx.drawImage(tex,px,py,size+.6,size+.6);ctx.restore();
   const above=at(c,r-1);
   if(side&&!isWater2d(above)&&!(above&&solid(above))){
    // Surface: a light moving line with small waves.
    ctx.fillStyle=rgba(PALETTE_2D.foam,.75);const wave=Math.sin(time*2.4+c*.9)*size*.04;ctx.fillRect(px,py+size*.06+wave,size,Math.max(1,size*.07));
    ctx.fillStyle=rgba([1,1,1],.18);ctx.fillRect(px,py+size*.16+wave,size,Math.max(1,size*.12));
   }else if(!side){
    // Shore foam on every side touching land, moving in and out.
    const pulse=.55+.25*Math.sin(time*1.8+(c+r)*.7),w=Math.max(1,size*.1);ctx.fillStyle=rgba(PALETTE_2D.foam,pulse);
    const land=k=>k&&!isWater2d(k);
    if(land(at(c,r-1)))ctx.fillRect(px,py,size,w);if(land(at(c,r+1)))ctx.fillRect(px,py+size-w,size,w);
    if(land(at(c-1,r)))ctx.fillRect(px,py,w,size);if(land(at(c+1,r)))ctx.fillRect(px+size-w,py,w,size);
    ctx.fillStyle=rgba([1,1,1],.08+.06*Math.sin(time*1.3+c*1.7+r));ctx.fillRect(px+size*.2,py+size*((Math.sin(time*.8+c)+1)*.35),size*.35,Math.max(1,size*.05));
   }
   continue;
  }
  // A hair larger than the cell: no seams between tiles at fractional zoom.
  ctx.drawImage(tex,px,py,size+.6,size+.6);
  if(side){
   const above=at(c,r-1),open=!above||isWater2d(above)||!solid(above);
   if(open&&solid(kind)){
    // Light on the top edge; grass and snow hang a little over it.
    ctx.fillStyle='rgba(255,255,255,.16)';ctx.fillRect(px,py,size,Math.max(1,size*.06));
    if(kind==='grass')overlays.push(['blades',px,py,c]);
    if(kind==='snow')overlays.push(['snowcap',px,py,c]);
   }
   if(solid(kind)){
    // Edges facing air are darker: the ground reads as a solid mass.
    const shade=k=>!k||!solid(k);ctx.fillStyle='rgba(0,0,0,.16)';
    if(shade(at(c-1,r)))ctx.fillRect(px,py,Math.max(1,size*.08),size);if(shade(at(c+1,r)))ctx.fillRect(px+size-Math.max(1,size*.08),py,Math.max(1,size*.08),size);
    if(shade(at(c,r+1)))ctx.fillRect(px,py+size-Math.max(1,size*.1),size,Math.max(1,size*.1));
    // Depth: deeper ground is a little darker.
    let depth=0;for(let k=1;k<=6&&solid(at(c,r-k)||'');k++)depth++;if(depth>1){ctx.fillStyle='rgba(0,0,0,'+(depth*.035)+')';ctx.fillRect(px,py,size,size)}
   }
  }else{
   // Top view: cliffs (rock) cast a shadow on the cell south of them; the cliff face shows its height.
   const south=at(c,r+1);
   if(kind==='rock'&&south!=='rock'){overlays.push(['cliff',px,py+size]);ctx.fillStyle='rgba(255,255,255,.12)';ctx.fillRect(px,py,size,Math.max(1,size*.12))}
   const shade=(k)=>k&&k!==kind;
   if(kind==='sand'||kind==='grass'){ctx.fillStyle='rgba(0,0,0,.05)';if(shade(at(c,r-1)))ctx.fillRect(px,py,size,Math.max(1,size*.05))}
  }
 }
 for(const [type,px,py,c] of overlays){
  if(type==='blades'){ctx.fillStyle=rgb(PALETTE_2D.grass);for(let i=0;i<5;i++){const bx=px+size*(i+hash2d(c,i,look.seed)*.6)/5,h=size*(.08+hash2d(c,i+9,look.seed)*.12);ctx.beginPath();ctx.moveTo(bx,py+1);ctx.lineTo(bx+size*.05,py-h);ctx.lineTo(bx+size*.1,py+1);ctx.fill()}}
  else if(type==='snowcap'){ctx.fillStyle=rgb(PALETTE_2D.snow);ctx.beginPath();ctx.moveTo(px,py+size*.05);for(let i=0;i<=4;i++)ctx.lineTo(px+size*i/4,py-size*(.04+hash2d(c,i,look.seed)*.08));ctx.lineTo(px+size,py+size*.05);ctx.fill()}
  else if(type==='cliff'){const g=ctx.createLinearGradient(0,py,0,py+size*.55);g.addColorStop(0,'rgba(20,14,10,.55)');g.addColorStop(1,'rgba(20,14,10,0)');ctx.fillStyle=g;ctx.fillRect(px,py,size,size*.55)}
 }
}

// ---- Vegetation sprites (procedural, cached) --------------------------------------------------------
const sprites=new Map();
export const SPRITE_KINDS_2D=Object.freeze(['tree','pine','bush','flowers','grass','rock']);
// Sprite of a vegetation kind, drawn for a tile of `size` px. Side view: standing on its base (bottom
// centre); top view: seen from above, centred. Returns {canvas, w, h, ox, oy} (anchor offsets).
export function vegetationSprite2d(kind,size,variant,view){
 const key=kind+'|'+size+'|'+variant+'|'+view;if(sprites.has(key))return sprites.get(key);
 const r=i=>hash2d(variant*17+i,size,kind.length*31+(view==='top'?5:0));
 const dims={tree:[2.4,3.4],pine:[1.7,3.6],bush:[1.3,.9],flowers:[1,.6],grass:[1,.55],rock:[1.1,.8]}[kind];if(!dims)return null;
 const top=view==='top',w=Math.round(size*(top?Math.max(dims[0],1)*.8:dims[0])),h=Math.round(size*(top?Math.max(dims[0],1)*.8:dims[1])),c=canvasOf(w,h);if(!c)return null;
 const g=c.getContext('2d'),blob=(x,y,rad,col)=>{g.fillStyle=col;g.beginPath();g.arc(x,y,rad,0,Math.PI*2);g.fill()};
 const leaf=[[.16,.40,.12],[.27,.56,.18],[.42,.71,.25]];
 if(top){
  const cx=w/2,cy=h/2,R=Math.min(w,h)/2;
  if(kind==='tree'||kind==='bush'){blob(cx+R*.12,cy+R*.15,R*.92,'rgba(0,0,0,.25)');for(let i=0;i<7;i++){const a=r(i)*Math.PI*2,d=R*.42*r(i+9);blob(cx+Math.cos(a)*d,cy+Math.sin(a)*d,R*(.42+r(i+20)*.18),rgb(leaf[1]))}blob(cx-R*.15,cy-R*.18,R*.38,rgb(leaf[2]));blob(cx+R*.2,cy+R*.25,R*.3,rgb(leaf[0]))}
  else if(kind==='pine'){blob(cx+R*.1,cy+R*.15,R*.8,'rgba(0,0,0,.25)');for(let ring=0;ring<3;ring++){const rad=R*(.8-ring*.22);g.fillStyle=rgb([.10+ring*.05,.30+ring*.07,.15+ring*.03]);g.beginPath();for(let i=0;i<16;i++){const a=i/16*Math.PI*2,d=i%2?rad*.7:rad;g.lineTo(cx+Math.cos(a)*d,cy+Math.sin(a)*d)}g.fill()}}
  else if(kind==='rock'){blob(cx+R*.1,cy+R*.12,R*.6,'rgba(0,0,0,.22)');blob(cx,cy,R*.55,rgb([.55,.54,.51]));blob(cx-R*.15,cy-R*.15,R*.3,rgb([.68,.67,.63]))}
  else if(kind==='flowers'){for(let i=0;i<7;i++){const col=[[1,.92,.3],[.95,.45,.55],[1,1,1],[.65,.55,.95]][Math.floor(r(i)*4)];blob(r(i+5)*w,r(i+15)*h,Math.max(1,size*.06),rgb(col))}}
  else if(kind==='grass'){g.strokeStyle=rgb(leaf[0]);g.lineWidth=Math.max(1,size/24);for(let i=0;i<8;i++){const x=r(i)*w,y=r(i+8)*h;g.beginPath();g.moveTo(x,y);g.lineTo(x+size*.06,y-size*.14);g.stroke()}}
 }else{
  const cx=w/2;
  if(kind==='tree'){g.fillStyle=rgb([.38,.24,.14]);g.fillRect(cx-size*.13,h*.45,size*.26,h*.55);g.fillStyle=rgb([.30,.19,.11]);g.fillRect(cx-size*.13,h*.45,size*.08,h*.55);
   for(let i=0;i<8;i++){const a=r(i)*Math.PI*2,d=w*.2*r(i+9);blob(cx+Math.cos(a)*d,h*.34+Math.sin(a)*d*.7,w*(.18+r(i+20)*.08),rgb(leaf[i%2?0:1]))}blob(cx-w*.1,h*.24,w*.17,rgb(leaf[2]));blob(cx+w*.12,h*.3,w*.12,rgb(leaf[2]))}
  else if(kind==='pine'){g.fillStyle=rgb([.36,.23,.14]);g.fillRect(cx-size*.1,h*.8,size*.2,h*.2);for(let k=0;k<4;k++){const y0=h*(.82-k*.2),y1=y0-h*.32,half=w*(.5-k*.09);g.fillStyle=rgb([.10+k*.04,.30+k*.06,.16+k*.03]);g.beginPath();g.moveTo(cx-half,y0);g.lineTo(cx,y1);g.lineTo(cx+half,y0);g.fill()}}
  else if(kind==='bush'){for(let i=0;i<5;i++)blob(w*(.25+i*.125),h*(.62-Math.sin(i/4*Math.PI)*.22),h*.36,rgb(leaf[i%2]));blob(w*.4,h*.4,h*.2,rgb(leaf[2]))}
  else if(kind==='flowers'){g.strokeStyle=rgb(leaf[0]);g.lineWidth=Math.max(1,size/28);for(let i=0;i<5;i++){const x=w*(.12+i*.19),top=h*(.2+r(i)*.35);g.beginPath();g.moveTo(x,h);g.lineTo(x,top);g.stroke();blob(x,top,Math.max(1.5,size*.06),rgb([[1,.92,.3],[.95,.45,.55],[1,1,1],[.65,.55,.95]][Math.floor(r(i+3)*4)]))}}
  else if(kind==='grass'){g.fillStyle=rgb(leaf[1]);for(let i=0;i<7;i++){const x=w*(i+.5)/7,hh=h*(.5+r(i)*.5);g.beginPath();g.moveTo(x-size*.04,h);g.lineTo(x+size*.03*(r(i+4)-.5),h-hh);g.lineTo(x+size*.04,h);g.fill()}}
  else if(kind==='rock'){g.fillStyle=rgb([.50,.49,.47]);g.beginPath();g.moveTo(0,h);g.lineTo(w*.12,h*.35);g.lineTo(w*.45,h*.08);g.lineTo(w*.82,h*.25);g.lineTo(w,h);g.fill();g.fillStyle=rgb([.64,.63,.60]);g.beginPath();g.moveTo(w*.18,h*.4);g.lineTo(w*.45,h*.12);g.lineTo(w*.6,h*.3);g.lineTo(w*.3,h*.55);g.fill()}
 }
 const out={canvas:c,w,h,ox:top?w/2:w/2,oy:top?h/2:h};sprites.set(key,out);if(sprites.size>300)sprites.delete(sprites.keys().next().value);
 return out;
}
// Draws vegetation instances ({x,y,kind,variant,scale,sway}) of a tilemap, side view swaying with time.
// lift (ISO.09): plant => scene units it is raised by (isometric heights), or null.
export function drawVegetation2d(ctx,instances,{size,look,time=0,view,props=null,lift=null}){
 for(const p of instances){
  if(p.x<view.left-size*3||p.x>view.right+size*3||p.y<view.top-size*4-(lift?size*8:0)||p.y>view.bottom+size*3+(lift?size*8:0))continue;
  const s=vegetationSprite2d(p.kind,size,p.variant,look.view);if(!s)continue;
  const up=lift?lift(p)||0:0;
  if(props){props.push({y:p.y+(up>0?size/2+.01:0),x:p.x,plant:p.kind,draw:g=>drawVegetation2d(g,[up?{...p,y:p.y-up}:p],{size,look,time,view:{...view,top:-Infinity,bottom:Infinity}})});continue}
  ctx.save();ctx.translate(p.x,p.y-up);
  if(look.view==='side'&&p.sway){ctx.transform(1,0,Math.sin(time*1.6+p.x*.05)*.05*p.sway,1,0,0)}
  ctx.scale(p.scale,p.scale);ctx.drawImage(s.canvas,-s.ox,-s.oy);ctx.restore();
 }
}

// ---- Parallax mountains (side view) ---------------------------------------------------------------------
// Three silhouettes behind the scene, in screen space; the farther, the slower they follow the camera.
export function drawParallax2d(ctx,{camera,w,h,seed=1,horizon}){
 // horizon: screen y of the ground line; the ranges rise above it, the farthest the highest and palest.
 const layers=[{speed:.12,base:-.04,amp:.34,freq:.0018,color:[.66,.74,.84]},{speed:.25,base:.02,amp:.22,freq:.003,color:[.50,.63,.66]},{speed:.42,base:.08,amp:.13,freq:.005,color:[.36,.52,.42]}];
 const zoom=camera.zoom||1,ground=Number.isFinite(horizon)?horizon:h*.62;
 for(const [i,l] of layers.entries()){
  const offset=-camera.x*l.speed/zoom;
  ctx.fillStyle=rgb(l.color);ctx.beginPath();ctx.moveTo(0,h);
  for(let sx=0;sx<=w+8;sx+=8){
   const wx=(sx-offset)*l.freq,n=Math.sin(wx+seed*1.3+i)*.5+Math.sin(wx*2.3+seed*.7)*.25+Math.abs(Math.sin(wx*.47+seed+i*2))*.6;
   ctx.lineTo(sx,ground+l.base*h-Math.max(0,n)*h*l.amp);
  }
  ctx.lineTo(w,h);ctx.closePath();ctx.fill();
 }
}
// Side view: open cells under the ground line (caves) show a dark rock wall instead of the sky.
const tops=new WeakMap();
export function drawCaveBackdrop2d(ctx,{map,cells,x,y,size,view,solid}){
 let entry=tops.get(map);const signature=(map.revision||0)+'|'+map.columns+'|'+map.rows;
 if(!entry||entry.signature!==signature){
  const top=new Int32Array(map.columns).fill(map.rows);
  for(const [key,kind] of Object.entries(cells)){const m=/^(\d+),(\d+)$/.exec(key);if(!m||!solid(kind))continue;const c=+m[1],r=+m[2];if(c<map.columns&&r<top[c])top[c]=r}
  entry={signature,top};tops.set(map,entry);
 }
 const left=Math.max(0,Math.floor((view.left-x)/size)),right=Math.min(map.columns-1,Math.ceil((view.right-x)/size)),bottom=Math.min(map.rows-1,Math.ceil((view.bottom-y)/size));
 ctx.fillStyle='rgb(46,36,30)';
 for(let c=left;c<=right;c++){
  const from=Math.max(entry.top[c]+1,Math.floor((view.top-y)/size));
  for(let r=from;r<=bottom;r++)if(!cells[c+','+r])ctx.fillRect(x+c*size,y+r*size,size+.5,size+.5);
 }
}

// ---- Isometric drawing -----------------------------------------------------------------------------------
const isoTiles=new Map();
const RAISED=new Set(['rock','wall']);
// Diamond version of a tile texture (2 × size by size), built once.
function isoTile2d(kind,size,variant){
 const key=kind+'|'+size+'|'+variant;if(isoTiles.has(key))return isoTiles.get(key);
 const tex=tileTexture2d(kind,size,variant,'top'),c=tex&&canvasOf(size*2,size);if(!c)return null;
 const g=c.getContext('2d');g.beginPath();g.moveTo(size,0);g.lineTo(size*2,size/2);g.lineTo(size,size);g.lineTo(0,size/2);g.closePath();g.clip();
 g.drawImage(tex,0,0,size*2,size);
 isoTiles.set(key,c);if(isoTiles.size>400)isoTiles.delete(isoTiles.keys().next().value);return c;
}
const order=new WeakMap();
// Cells of a layer from back to front (column + row, then column).
function isoOrder(cells,map){
 let entry=order.get(cells);const signature=(map.revision||0)+'|'+Object.keys(cells).length;
 if(!entry||entry.signature!==signature){
  const list=[];for(const [key,kind] of Object.entries(cells)){const m=/^(\d+),(\d+)$/.exec(key);if(m)list.push([+m[1],+m[2],kind])}
  list.sort((p,q)=>p[0]+p[1]-q[0]-q[1]||p[0]-q[0]);entry={signature,list};order.set(cells,entry);
 }
 return entry.list;
}
const diamond=(ctx,x,y,size)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+size,y+size/2);ctx.lineTo(x,y+size);ctx.lineTo(x-size,y+size/2);ctx.closePath()};
// Draws one layer in isometric: flat diamonds, raised blocks for rock and walls, animated water.
// `flat`: the historical colours (no look); `look`: the painted tiles.
export function drawIsoCells2d(ctx,{cells,map,x,y,size,look=null,flat=null,view,time=0,atlas=null,props=null,layer=0}){
 const rows=map.rows||0,at=(c,r)=>cells[c+','+r],block=size*.5,heights=isoHasHeights2d(map);
 const maxLift=heights?(MAX_ISO_LEVEL+1)*isoLevelHeight2d(map):0;
 // ISO.10: map option — its blocks in front of the player (or a selected object) are drawn see-through.
 const fade=map.occlusionFade===true?Math.min(1,Math.max(.05,Number(map.occlusionAlpha)||.3)):0;
 // One cell drawn at its ground place; `blockProps`: a raised kind goes to props (sorted with the objects).
 const paint=(g,c,r,kind,tx,ty,blockProps)=>{
  if(atlas){const drawn=atlas(kind,tx-size,ty,size*2,size);if(drawn)return}
  const raised=look&&RAISED.has(kind);
  if(flat){const color=flat(kind);if(!color)return;g.fillStyle=color;diamond(g,tx,ty,size);g.fill();return}
  const tile=isoTile2d(kind,size,Math.floor(hash2d(c,r,look.seed)*4));if(!tile)return;
  if(raised){
   // Block: two side faces under the raised top. With `props`, it is sorted with the objects (depth = its bottom corner).
   const base=kind==='wall'?PALETTE_2D.wall:PALETTE_2D.rock,drawBlock=h=>{
    h.fillStyle=rgb(base,.62);h.beginPath();h.moveTo(tx-size,ty+size/2-block);h.lineTo(tx,ty+size-block);h.lineTo(tx,ty+size);h.lineTo(tx-size,ty+size/2);h.fill();
    h.fillStyle=rgb(base,.78);h.beginPath();h.moveTo(tx+size,ty+size/2-block);h.lineTo(tx,ty+size-block);h.lineTo(tx,ty+size);h.lineTo(tx+size,ty+size/2);h.fill();
    h.drawImage(tile,tx-size,ty-block,size*2,size);
   };
   if(blockProps){g.drawImage(tile,tx-size,ty,size*2,size);blockProps.push({y:ty+size,x:tx,cell:[c,r],block:true,draw:drawBlock,box:{left:tx-size,right:tx+size,top:ty-block,bottom:ty+size},fade})}else drawBlock(g);
   return;
  }
  if(isWater2d(kind)){
   g.save();g.globalAlpha=.95;g.drawImage(tile,tx-size,ty,size*2,size);g.restore();
   const land=k=>k&&!isWater2d(k),pulse=.5+.25*Math.sin(time*1.8+(c+r)*.7);g.strokeStyle=rgba(PALETTE_2D.foam,pulse);g.lineWidth=Math.max(1,size*.08);g.beginPath();
   if(land(at(c,r-1))){g.moveTo(tx,ty);g.lineTo(tx+size,ty+size/2)}
   if(land(at(c-1,r))){g.moveTo(tx,ty);g.lineTo(tx-size,ty+size/2)}
   if(land(at(c+1,r))){g.moveTo(tx+size,ty+size/2);g.lineTo(tx,ty+size)}
   if(land(at(c,r+1))){g.moveTo(tx-size,ty+size/2);g.lineTo(tx,ty+size)}
   g.stroke();return;
  }
  g.drawImage(tile,tx-size,ty,size*2+.5,size+.5);
 };
 // ISO.09: a raised cell (level > 0 or a stair) is a column: two side faces down to the ground and its
 // top moved up (a stair's top is slanted: an affine map of the diamond onto its parallelogram).
 const sideColor=kind=>{const p=look?(PALETTE_2D[kind]||PALETTE_2D.earth):null;return p?[rgb(p,.55),rgb(p,.72)]:null};
 const column=(g,c,r,kind,tx,ty,k)=>{
  if(layer===0){
   const faces=[[k.W,k.S,[tx,ty+size],[tx-size,ty+size/2]],[k.S,k.E,[tx+size,ty+size/2],[tx,ty+size]]],colors=sideColor(kind);
   faces.forEach((f,i)=>{g.beginPath();g.moveTo(...f[0]);g.lineTo(...f[1]);g.lineTo(...f[2]);g.lineTo(...f[3]);g.closePath();
    g.fillStyle=colors?colors[i]:flat?.(kind)||'#7a6a58';g.fill();
    if(!colors){g.fillStyle=i?'rgba(0,0,0,.22)':'rgba(0,0,0,.38)';g.fill()}
    g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=1;g.stroke()});
  }
  // Diamond basis from W: e1 = N − W, e2 = S − W; the same on the lifted corners.
  const W=[tx-size,ty+size/2],e1=[size,-size/2],e2=[size,size/2],f1=[k.N[0]-k.W[0],k.N[1]-k.W[1]],f2=[k.S[0]-k.W[0],k.S[1]-k.W[1]];
  const det=e1[0]*e2[1]-e1[1]*e2[0],inv=[[e2[1]/det,-e2[0]/det],[-e1[1]/det,e1[0]/det]];
  const m=[f1[0]*inv[0][0]+f2[0]*inv[1][0],f1[1]*inv[0][0]+f2[1]*inv[1][0],f1[0]*inv[0][1]+f2[0]*inv[1][1],f1[1]*inv[0][1]+f2[1]*inv[1][1]];
  g.save();g.transform(m[0],m[1],m[2],m[3],k.W[0]-(m[0]*W[0]+m[2]*W[1]),k.W[1]-(m[1]*W[0]+m[3]*W[1]));paint(g,c,r,kind,tx,ty,null);g.restore();
  if(k.cell.stair&&layer===0){
   // Steps: four lines across the ramp, parallel to its rising edge.
   // Corners clockwise from the rising edge X–Y: the side edges run Z→Y and T→X (low to high).
   const order=['N','E','S','W'],i={NE:0,SE:1,SW:2,NW:3}[k.cell.stair],[X,Y,Z,T]=[0,1,2,3].map(j=>order[(i+j)%4]);
   const a0=k[Z],a1=k[Y],b0=k[T],b1=k[X];
   g.save();g.strokeStyle='rgba(30,24,18,.45)';g.lineWidth=Math.max(1,size*.04);g.beginPath();
   for(let i=1;i<5;i++){const t=i/5;g.moveTo(a0[0]+(a1[0]-a0[0])*t,a0[1]+(a1[1]-a0[1])*t);g.lineTo(b0[0]+(b1[0]-b0[0])*t,b0[1]+(b1[1]-b0[1])*t)}
   g.stroke();g.restore();
  }
 };
 for(const [c,r,kind] of isoOrder(cells,map)){
  if(c>=map.columns||r>=map.rows)continue;
  const tx=x+rows*size+(c-r)*size,ty=y+(c+r)*size/2;
  if(tx<view.left-size*2||tx>view.right+size*2||ty<view.top-size*2||ty-maxLift>view.bottom+size)continue;
  const info=heights?isoCell2d(map,c,r):null;
  if(info&&(info.height>0||info.stair)){
   const k=isoTopCorners2d(map,x,y,c,r),draw=g=>column(g,c,r,kind,tx,ty,k);
   if(props)props.push({y:ty+size+layer*1e-3,x:tx,cell:[c,r],block:true,draw,box:{left:tx-size,right:tx+size,top:Math.min(k.N[1],k.E[1],k.W[1])-(look&&RAISED.has(kind)?block:0),bottom:ty+size},fade});else draw(ctx);
   continue;
  }
  paint(ctx,c,r,kind,tx,ty,props);
 }
}
// Editor grid of an isometric tilemap: the diamond lines of every row and column.
export function drawIsoGrid2d(ctx,{map,x,y,size}){
 const C=map.columns||0,R=map.rows||0,ox=x+R*size;
 ctx.save();ctx.strokeStyle='rgba(140,205,226,.27)';ctx.lineWidth=1;ctx.beginPath();
 for(let c=0;c<=C;c++){ctx.moveTo(ox+c*size,y+c*size/2);ctx.lineTo(ox+(c-R)*size,y+(c+R)*size/2)}
 for(let r=0;r<=R;r++){ctx.moveTo(ox-r*size,y+r*size/2);ctx.lineTo(ox+(C-r)*size,y+(C+r)*size/2)}
 ctx.stroke();ctx.restore();
}
