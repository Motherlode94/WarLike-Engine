// WarLike Originals · Kit 2: original low-poly models (CC0), written as procedural recipes
// (warlike.procedural.v1, docs/procedural-models.md). Each recipe is in metres, Y up, base on the ground.
// scripts/assets/build-warlike-originals.mjs turns them into GLB files, catalog entries and editable recipes.
const R=(id,name,category,theme,parts,params=[],seed=1)=>({id,name,category,theme,recipe:{schema:'warlike.procedural.v1',name,category,seed,params,parts}});
const P=(id,label,value,min,max,step)=>({id,label,value,min,max,step});
// Palette (sRGB): earthy, readable from far, never pure black.
const C={bark:'#6b4a2b',barkDark:'#4f3720',leaf:'#4f8f3a',leafDark:'#2f6b35',leafLight:'#79b04a',pine:'#2e5f3e',rock:'#8a8d8f',rockDark:'#6d7073',wood:'#a0703f',woodDark:'#7a5230',plank:'#b98a52',
 canvas:'#c9b98a',canvasGreen:'#5e6b3c',olive:'#5b6337',oliveDark:'#424a2a',sand:'#c2a878',khaki:'#a39468',steel:'#6f7780',steelDark:'#4c535b',concrete:'#a7a59d',concreteDark:'#85837c',
 red:'#b3402f',orange:'#e07b2e',white:'#e8e6df',yellow:'#e0b832',glass:'#7fa6c2',roof:'#7b3b2e',roofGrey:'#5d6168',brick:'#a65e45',plaster:'#e3d6b8',stone:'#9a958a',stoneDark:'#77736a',
 iron:'#3f4247',fire:'#f2a03a',ember:'#d8562a',flag:'#9c2f2f',blue:'#3d6fa3',rubber:'#2c2e31',cream:'#efe3c6',
 gold:'#d9a72e',goldDark:'#a87b1c',purple:'#6d4a8c',moss:'#5f7a3a',straw:'#d8bf6a',hay:'#c9a84a',leather:'#7a4b2a',cloth:'#8f3b3b',clothBlue:'#3b5a8f',bone:'#e6dcc3',crystal:'#5fc6d9',crystalDark:'#2f8ea3',lava:'#e2512a',water:'#3f7fa6',ice:'#bfe3ef',sandstone:'#cfae7a',sandstoneDark:'#a88757',mud:'#5c4632',red2:'#c23b2a',green2:'#3e8f4a',ruby:'#b3203a',slate:'#55606b'};
// ---- Shared builders for vehicles (metres, Y up, facing +Z).
// A wheel centred on x, with its hub cap; width along X.
const WHEEL=(x,y,z,r,w,tyre=C.rubber,hub=C.steel)=>[
 {type:'cylinder',radius:r,height:w,segments:14,rotate:[0,0,90],at:[x+w/2,y,z],color:tyre},
 {type:'cylinder',radius:r*.55,height:w+.03,segments:10,rotate:[0,0,90],at:[x+w/2+.015,y,z],color:hub}];
const AXLES=(zs,track,r,w,tyre,hub)=>zs.flatMap(z=>[...WHEEL(-track/2,r,z,r,w,tyre,hub),...WHEEL(track/2,r,z,r,w,tyre,hub)]);
// Re-scales a whole model on X, Y, Z (real size): positions are scaled, and each part's own scale takes
// the factors expressed in its rotated frame (exact for the axis-aligned and quarter-turn parts used here).
const SCALED=(parts,[sx,sy,sz])=>parts.map(part=>{const r=(part.rotate||[0,0,0]).map(d=>d*Math.PI/180),[cx,sxn,cy,syn,cz,szn]=[Math.cos(r[0]),Math.sin(r[0]),Math.cos(r[1]),Math.sin(r[1]),Math.cos(r[2]),Math.sin(r[2])];
 const Rz=[[cz,-szn,0],[szn,cz,0],[0,0,1]],Rx=[[1,0,0],[0,cx,-sxn],[0,sxn,cx]],Ry=[[cy,0,syn],[0,1,0],[-syn,0,cy]],mm=(A,B)=>A.map(row=>[0,1,2].map(j=>row[0]*B[0][j]+row[1]*B[1][j]+row[2]*B[2][j])),R=mm(Ry,mm(Rx,Rz));
 const d=[sx,sy,sz],local=[0,1,2].map(i=>[0,1,2].reduce((acc,k)=>acc+R[k][i]*R[k][i]*d[k],0)),own=part.scale||[1,1,1],at=part.at||[0,0,0];
 return {...part,at:at.map((v,i)=>typeof v==='number'?+(v*d[i]).toFixed(4):v),scale:own.map((v,i)=>+(v*local[i]).toFixed(4))}});
const LIGHTS=(z,y,x,c=C.cream,s=[.3,.12,.03])=>[{type:'repeat',count:2,step:[2*x,0,0],at:[-x,y,z],part:{type:'box',size:s,color:c}}];
export const warlikeOriginals=[
 // ---------------------------------------------------------------- Nature / survie
 R('pine-tree','Pine Tree','Nature','nature',[
  {type:'cylinder',radius:'trunk',radiusTop:'trunk*0.6',height:'height*0.35',segments:7,color:C.bark},
  {type:'repeat',count:'layers',step:[0,'height*0.65/layers',0],at:[0,'height*0.22',0],jitter:{rotate:25},part:{type:'cylinder',radius:'crown',radiusTop:0,height:'height*0.42',segments:8,color:C.pine,scale:[1,1,1]}}],
  [P('height','Hauteur (m)',6,2,16,.5),P('crown','Rayon des branches (m)',1.6,.5,4,.1),P('trunk','Rayon du tronc (m)',.22,.08,.6,.02),P('layers','Étages',3,2,6,1)],3),
 R('oak-tree','Oak Tree','Nature','nature',[
  {type:'cylinder',radius:'trunk',radiusTop:'trunk*0.75',height:'height*0.5',segments:8,color:C.barkDark},
  {type:'sphere',radius:'crown',segments:9,rings:6,noise:.16,squash:[1,.8,1],at:[0,'height*0.62',0],color:C.leaf},
  {type:'sphere',radius:'crown*0.7',segments:8,rings:5,noise:.18,at:['crown*0.6','height*0.5',0],color:C.leafDark},
  {type:'sphere',radius:'crown*0.65',segments:8,rings:5,noise:.18,at:['-crown*0.55','height*0.55','crown*0.3'],color:C.leafLight}],
  [P('height','Hauteur (m)',5.5,2,14,.5),P('crown','Rayon du feuillage (m)',1.9,.6,5,.1),P('trunk','Rayon du tronc (m)',.3,.1,.8,.02)],5),
 R('bush','Bush','Nature','nature',[
  {type:'sphere',radius:'size*0.55',segments:8,rings:5,noise:.2,squash:[1,.75,1],at:[0,'size*0.35',0],color:C.leafDark},
  {type:'sphere',radius:'size*0.4',segments:7,rings:5,noise:.2,squash:[1,.8,1],at:['size*0.4','size*0.3','size*0.1'],color:C.leaf},
  {type:'sphere',radius:'size*0.38',segments:7,rings:5,noise:.2,squash:[1,.8,1],at:['-size*0.35','size*0.28','-size*0.15'],color:C.leafLight}],
  [P('size','Taille (m)',1.2,.4,3,.1)],9),
 R('boulder','Boulder','Nature','nature',[
  {type:'sphere',radius:'size*0.5',segments:9,rings:6,noise:.22,squash:[1.2,.75,1],at:[0,'size*0.32',0],color:C.rock},
  {type:'sphere',radius:'size*0.28',segments:7,rings:5,noise:.25,squash:[1,.8,1],at:['size*0.55','size*0.15','size*0.2'],color:C.rockDark}],
  [P('size','Taille (m)',1.6,.3,6,.1)],11),
 R('fallen-log','Fallen Log','Nature','nature',[
  {type:'cylinder',radius:'radius',height:'length',segments:9,rotate:[0,0,90],at:['length/2','radius',0],color:C.bark},
  {type:'cylinder',radius:'radius*0.8',height:.02,segments:9,rotate:[0,0,90],at:['length/2+0.005','radius',0],color:C.plank},
  {type:'cylinder',radius:'radius*0.35',radiusTop:'radius*0.2',height:'radius*1.6',segments:6,rotate:[0,0,-35],at:['length*0.1','radius*1.6',0],color:C.barkDark}],
  [P('length','Longueur (m)',2.6,.8,6,.1),P('radius','Rayon (m)',.28,.1,.6,.02)],2),
 R('campfire','Campfire','Props','nature',[
  {type:'repeat',count:8,path:{circle:.55,radius:.55,segments:8},align:true,part:{type:'sphere',radius:.16,segments:6,rings:4,noise:.15,squash:[1,.7,1],at:[0,.08,0],color:C.rockDark}},
  {type:'repeat',count:4,path:{circle:.01,radius:.01,segments:4},align:true,part:{type:'cylinder',radius:.06,height:.8,segments:6,rotate:[0,0,70],at:[-.3,.05,0],color:C.barkDark}},
  {type:'cylinder',radius:.24,radiusTop:0,height:'flame',segments:7,at:[0,.1,0],color:C.ember},
  {type:'cylinder',radius:.14,radiusTop:0,height:'flame*0.75',segments:6,at:[.03,.12,.02],color:C.fire}],
  [P('flame','Hauteur des flammes (m)',.6,.1,1.5,.05)],4),
 R('survival-tent','Survival Tent','Buildings','nature',[
  {type:'extrude',shape:{points:[['-width/2',0],['width/2',0],[0,'height']]},path:{line:'depth',axis:'z'},at:[0,0,'-depth/2'],color:C.canvasGreen},
  {type:'extrude',shape:{points:[['-width*0.18',0],['width*0.18',0],[0,'height*0.62']]},path:{line:.02,axis:'z'},at:[0,0,'depth/2'],color:C.oliveDark},
  {type:'cylinder',radius:.03,height:'height+0.15',segments:5,at:[0,0,'depth/2+0.04'],color:C.wood}],
  [P('width','Largeur (m)',2.2,1,4,.1),P('depth','Profondeur (m)',2.6,1,5,.1),P('height','Hauteur (m)',1.5,.8,3,.1)],1),
 R('wooden-crate','Wooden Crate','Props','nature',[
  {type:'box',size:['size','size','size'],at:[0,'size/2',0],color:C.plank},
  {type:'box',size:['size*1.02','size*0.12','size*1.02'],at:[0,'size*0.08',0],color:C.woodDark},
  {type:'box',size:['size*1.02','size*0.12','size*1.02'],at:[0,'size*0.92',0],color:C.woodDark},
  {type:'box',size:['size*0.12','size*1.02','size*1.02'],at:['size*0.45','size/2',0],color:C.woodDark},
  {type:'box',size:['size*0.12','size*1.02','size*1.02'],at:['-size*0.45','size/2',0],color:C.woodDark}],
  [P('size','Côté (m)',.9,.3,2,.05)]),

 // ---------------------------------------------------------------- Survie
 R('lean-to-shelter','Lean-to Shelter','Buildings','survival',[
  {type:'repeat',count:2,step:[2.4,0,0],at:[-1.2,0,.9],part:{type:'cylinder',radius:.06,height:1.6,segments:6,color:C.bark}},
  {type:'cylinder',radius:.06,height:2.6,segments:6,rotate:[0,0,90],at:[1.3,1.6,.9],color:C.bark},
  {type:'repeat',count:9,step:[.3,0,0],at:[-1.2,0,0],part:{type:'cylinder',radius:.05,height:2.42,segments:5,rotate:[48,0,0],at:[0,0,-.9],color:C.barkDark}},
  {type:'cylinder',radius:.045,height:2.7,segments:5,rotate:[0,0,90],at:[1.35,.6,-.36],color:C.bark},{type:'cylinder',radius:.045,height:2.7,segments:5,rotate:[0,0,90],at:[1.35,1.14,.24],color:C.bark},
  {type:'repeat',count:6,step:[.45,0,0],at:[-1.12,.93,-.04],part:{type:'box',size:[.48,.1,2.5],rotate:[-41.6,0,0],color:C.leafDark}}],[],3),
 R('crafting-bench','Crafting Bench','Props','survival',[
  {type:'box',size:[1.6,.12,.8],at:[0,.85,0],color:C.plank},
  {type:'repeat',count:2,step:[1.4,0,0],at:[-.7,0,0],part:{type:'repeat',count:2,step:[0,0,.6],at:[0,.4,-.3],part:{type:'box',size:[.1,.8,.1],color:C.woodDark}}},
  {type:'box',size:[1.4,.06,.6],at:[0,.25,0],color:C.wood},
  {type:'box',size:[.3,.2,.2],at:[-.5,1,0],color:C.iron},{type:'cylinder',radius:.03,height:.4,segments:5,rotate:[0,0,80],at:[.3,.95,.1],color:C.woodDark},{type:'box',size:[.14,.08,.06],at:[.5,.95,.12],color:C.steel}]),
 R('stone-furnace','Stone Furnace','Props','survival',[
  {type:'revolve',profile:[[0,0],[.75,0],[.7,.8],[.5,1.3],[.25,1.6],[.2,2],[0,2]],segments:10,color:C.stone},
  {type:'box',size:[.5,.45,.1],at:[0,.4,.68],color:C.ember},{type:'box',size:[.4,.3,.11],at:[0,.4,.69],color:C.fire}]),
 R('water-well-bucket','Rain Collector','Props','survival',[
  {type:'cylinder',radius:.45,radiusTop:.5,height:.9,segments:10,color:C.wood},
  {type:'cylinder',radius:.4,height:.02,segments:10,at:[0,.88,0],color:C.water},
  {type:'repeat',count:2,step:[0,.5,0],at:[0,.15,0],part:{type:'cylinder',radius:.47,height:.05,segments:10,color:C.iron}},
  {type:'box',size:[1.2,.05,1.2],rotate:[15,45,0],at:[0,1.6,0],color:C.canvas},{type:'cylinder',radius:.03,height:1.6,segments:5,at:[.5,0,.5],color:C.woodDark}]),
 R('log-pile','Log Pile','Props','survival',[
  {type:'repeat',count:4,step:[.36,0,0],at:[-.54,.18,0],part:{type:'cylinder',radius:.18,height:1.8,segments:8,rotate:[90,0,0],at:[0,0,-.9],color:C.bark}},
  {type:'repeat',count:3,step:[.36,0,0],at:[-.36,.49,0],part:{type:'cylinder',radius:.18,height:1.8,segments:8,rotate:[90,0,0],at:[0,0,-.9],color:C.barkDark}},
  {type:'repeat',count:2,step:[.36,0,0],at:[-.18,.8,0],part:{type:'cylinder',radius:.18,height:1.8,segments:8,rotate:[90,0,0],at:[0,0,-.9],color:C.bark}}]),
 R('stone-pile','Stone Resource','Nature','survival',[
  {type:'sphere',radius:.5,segments:8,rings:5,noise:.25,squash:[1.1,.7,1],at:[0,.3,0],color:C.rock},
  {type:'sphere',radius:.32,segments:7,rings:5,noise:.25,at:[.55,.2,.2],color:C.rockDark},{type:'sphere',radius:.25,segments:6,rings:4,noise:.3,at:[-.45,.15,.35],color:C.stone},
  {type:'sphere',radius:.12,segments:6,rings:4,noise:.2,at:[.1,.62,.1],color:C.crystal}],[],21),
 R('berry-bush','Berry Bush','Nature','survival',[
  {type:'sphere',radius:.6,segments:8,rings:5,noise:.18,squash:[1,.8,1],at:[0,.45,0],color:C.leafDark},
  {type:'repeat',count:7,path:{circle:.55,radius:.5,segments:7},align:true,part:{type:'sphere',radius:.07,segments:5,rings:3,at:[0,.55,0],color:C.ruby}}],[],13),
 R('dead-tree','Dead Tree','Nature','survival',[
  {type:'cylinder',radius:.25,radiusTop:.12,height:3.2,segments:7,color:C.barkDark},
  {type:'cylinder',radius:.09,radiusTop:.03,height:1.4,segments:5,rotate:[0,0,-50],at:[0,2.2,0],color:C.barkDark},
  {type:'cylinder',radius:.08,radiusTop:.02,height:1.2,segments:5,rotate:[35,0,40],at:[0,2.6,0],color:C.bark},
  {type:'cylinder',radius:.07,radiusTop:.02,height:1,segments:5,rotate:[-40,0,10],at:[0,1.7,0],color:C.bark}]),
 R('mushroom-cluster','Mushroom Cluster','Nature','survival',[
  {type:'cylinder',radius:.06,height:.35,segments:6,color:C.bone},{type:'sphere',radius:.18,segments:8,rings:4,squash:[1,.5,1],at:[0,.35,0],color:C.red2},
  {type:'cylinder',radius:.04,height:.22,segments:6,at:[.25,0,.1],color:C.bone},{type:'sphere',radius:.12,segments:7,rings:4,squash:[1,.5,1],at:[.25,.22,.1],color:C.red2},
  {type:'cylinder',radius:.04,height:.18,segments:6,at:[-.2,0,.15],color:C.bone},{type:'sphere',radius:.1,segments:7,rings:4,squash:[1,.5,1],at:[-.2,.18,.15],color:C.straw}]),
 R('sleeping-bag','Bedroll','Props','survival',[
  {type:'box',size:[.8,.12,2],at:[0,.06,0],color:C.clothBlue},{type:'cylinder',radius:.16,height:.8,segments:8,rotate:[0,0,90],at:[.4,.16,-.85],color:C.cloth},{type:'box',size:[.8,.13,.5],at:[0,.07,.75],color:C.canvas}]),
 R('stump-axe','Stump with Axe','Props','survival',[
  {type:'cylinder',radius:.4,radiusTop:.36,height:.5,segments:9,color:C.bark},{type:'cylinder',radius:.35,height:.01,segments:9,at:[0,.5,0],color:C.plank},
  {type:'cylinder',radius:.03,height:.75,segments:5,rotate:[0,0,-30],at:[.05,.5,0],color:C.wood},{type:'box',size:[.04,.18,.22],rotate:[0,0,-30],at:[.38,1.05,0],color:C.steel}]),
 R('fishing-dock','Fishing Dock','Buildings','survival',[
  {type:'repeat',count:8,step:[0,0,.42],at:[0,1,-1.5],part:{type:'box',size:[1.6,.08,.38],color:C.plank}},
  {type:'repeat',count:2,step:[1.4,0,0],at:[-.7,0,0],part:{type:'repeat',count:3,step:[0,0,1.4],at:[0,0,-1.4],part:{type:'cylinder',radius:.08,height:1,segments:6,color:C.barkDark}}},
  {type:'cylinder',radius:.02,height:1.6,segments:4,rotate:[30,0,0],at:[.6,1,1.4],color:C.wood}]),
 R('palisade-wall','Palisade Wall','Buildings','survival',[
  {type:'repeat',count:'length/0.3',step:[.3,0,0],at:['-length/2+0.15',0,0],jitter:{scale:.08},part:{type:'cylinder',radius:.15,height:2.4,segments:6,color:C.bark,scale:[1,1,1]}},
  {type:'repeat',count:'length/0.3',step:[.3,0,0],at:['-length/2+0.15',2.4,0],part:{type:'cylinder',radius:.15,radiusTop:0,height:.35,segments:6,color:C.barkDark}},
  {type:'box',size:['length',.12,.08],at:[0,1.6,.17],color:C.woodDark}],[P('length','Longueur (m)',3,1,10,.1)],17),
 // ---------------------------------------------------------------- RPG
 R('treasure-chest','Treasure Chest','Props','rpg',[
  {type:'box',size:[1,.55,.6],at:[0,.275,0],color:C.wood},
  {type:'extrude',shape:{circle:.3,segments:8},path:{line:1,axis:'x'},scale:[1,.6,1],at:[-.5,.55,0],color:C.woodDark},
  {type:'repeat',count:2,step:[.7,0,0],at:[-.35,.4,0],part:{type:'box',size:[.08,.82,.64],color:C.goldDark}},
  {type:'box',size:[.16,.18,.04],at:[0,.5,.31],color:C.gold}]),
 R('tavern','Tavern','Buildings','rpg',[
  {type:'box',size:[8,3,6],at:[0,1.5,0],color:C.stone},{type:'box',size:[8.4,2.4,6.4],at:[0,4.2,0],color:C.plaster},
  {type:'repeat',count:5,step:[2,0,0],at:[-4,4.2,3.21],part:{type:'box',size:[.2,2.4,.05],color:C.woodDark}},
  {type:'extrude',shape:{points:[[-4.6,0],[4.6,0],[0,3]]},path:{line:7,axis:'z'},at:[0,5.4,-3.5],color:C.roof},
  {type:'box',size:[1.4,2.4,.1],at:[0,1.2,3.03],color:C.woodDark},{type:'repeat',count:2,step:[5,0,0],at:[-2.5,1.6,3.03],part:{type:'box',size:[1.1,.9,.06],color:C.glass}},
  {type:'cylinder',radius:.04,height:1,segments:5,rotate:[90,0,0],at:[1.4,3.4,3.2],color:C.iron},{type:'box',size:[.9,.6,.05],at:[1.4,3,4.1],color:C.wood},{type:'box',size:[.8,1.6,.8],at:[2.5,7.2,0],color:C.stoneDark}]),
 R('blacksmith-forge','Blacksmith Forge','Buildings','rpg',[
  {type:'box',size:[1.6,1,1.2],at:[0,.5,0],color:C.stone},{type:'box',size:[1.2,.1,.8],at:[0,1.02,0],color:C.ember},
  {type:'box',size:[.8,2.6,.8],at:[0,2.3,-.3],color:C.stoneDark},
  {type:'repeat',count:4,path:{circle:1,radius:1.9,segments:4},align:true,part:{type:'cylinder',radius:.08,height:3,segments:6,color:C.woodDark}},
  {type:'cylinder',radius:2.4,radiusTop:.3,height:1.1,segments:4,rotate:[0,45,0],at:[0,3,0],color:C.roofGrey}]),
 R('anvil','Anvil','Props','rpg',[
  {type:'cylinder',radius:.25,radiusTop:.2,height:.45,segments:8,color:C.barkDark},
  {type:'box',size:[.22,.2,.18],at:[0,.55,0],color:C.iron},{type:'box',size:[.6,.14,.22],at:[0,.71,0],color:C.iron},{type:'cylinder',radius:.1,radiusTop:0,height:.25,segments:6,rotate:[0,0,-90],at:[.3,.71,0],color:C.iron}]),
 R('weapon-rack','Weapon Rack','Props','rpg',[
  {type:'repeat',count:2,step:[1.4,0,0],at:[-.7,0,0],part:{type:'box',size:[.1,1.6,.3],at:[0,.8,0],color:C.woodDark}},
  {type:'box',size:[1.5,.08,.3],at:[0,.4,0],color:C.wood},{type:'box',size:[1.5,.08,.1],at:[0,1.4,-.08],color:C.wood},
  {type:'repeat',count:4,step:[.35,0,0],at:[-.52,.45,0],part:{type:'cylinder',radius:.025,height:1.25,segments:5,color:C.wood}},
  {type:'repeat',count:4,step:[.35,0,0],at:[-.52,1.7,0],part:{type:'cylinder',radius:.06,radiusTop:0,height:.22,segments:4,color:C.steel}}]),
 R('magic-crystal','Magic Crystal','Props','rpg',[
  {type:'cylinder',radius:.45,radiusTop:0,height:1.6,segments:6,at:[0,.5,0],color:C.crystal},{type:'cylinder',radius:.45,radiusTop:0,height:.5,segments:6,rotate:[180,0,0],at:[0,.5,0],color:C.crystalDark},
  {type:'cylinder',radius:.18,radiusTop:0,height:.8,segments:5,rotate:[0,0,25],at:[.4,0,.1],color:C.crystal},{type:'cylinder',radius:.15,radiusTop:0,height:.6,segments:5,rotate:[20,0,-25],at:[-.35,0,.15],color:C.crystalDark},
  {type:'cylinder',radius:.7,radiusTop:.6,height:.15,segments:8,color:C.stoneDark}]),
 R('rune-stone','Rune Stone','Props','rpg',[
  {type:'box',size:[.8,2.2,.4],rotate:[0,0,3],at:[0,1.1,0],color:C.stone},{type:'repeat',count:4,step:[0,.42,0],at:[0,.5,.205],part:{type:'box',size:[.35,.06,.02],color:C.crystal}},{type:'box',size:[.06,1.4,.02],at:[0,1.15,.205],color:C.crystal}]),
 R('bookshelf','Bookshelf','Props','rpg',[
  {type:'box',size:[1.4,2,.4],at:[0,1,0],color:C.woodDark},
  {type:'repeat',count:4,step:[0,.45,0],at:[0,.35,.05],part:{type:'repeat',count:6,step:[.2,0,0],at:[-.5,0,0],jitter:{scale:.12},part:{type:'box',size:[.14,.36,.3],color:C.cloth}}},
  {type:'repeat',count:4,step:[0,.45,0],at:[.25,.35,.06],part:{type:'box',size:[.5,.34,.3],color:C.clothBlue}}],[],5),
 R('alchemy-table','Alchemy Table','Props','rpg',[
  {type:'box',size:[1.6,.1,.8],at:[0,.85,0],color:C.wood},{type:'repeat',count:2,step:[1.4,0,0],at:[-.7,.4,0],part:{type:'box',size:[.1,.8,.7],color:C.woodDark}},
  {type:'revolve',profile:[[0,0],[.12,0],[.14,.1],[.05,.22],[.05,.32],[0,.32]],segments:8,at:[-.4,.9,0],color:C.purple},
  {type:'revolve',profile:[[0,0],[.08,0],[.09,.18],[.03,.26],[0,.26]],segments:8,at:[.1,.9,.1],color:C.green2},
  {type:'box',size:[.4,.04,.3],at:[.5,.92,0],color:C.cream},{type:'cylinder',radius:.03,height:.2,segments:5,at:[.3,.9,-.2],color:C.bone}]),
 R('throne','Throne','Props','rpg',[
  {type:'box',size:[1.6,.3,1.4],at:[0,.15,0],color:C.stoneDark},{type:'box',size:[1,.5,.9],at:[0,.55,0],color:C.cloth},
  {type:'box',size:[1.1,2.2,.15],at:[0,1.4,-.4],color:C.goldDark},{type:'cylinder',radius:.55,radiusTop:0,height:.5,segments:3,rotate:[90,0,0],at:[0,2.5,-.45],scale:[1,1,.3],color:C.gold},
  {type:'repeat',count:2,step:[1,0,0],at:[-.5,.8,0],part:{type:'box',size:[.12,.5,.9],color:C.goldDark}}]),
 R('stone-bridge','Stone Bridge','Buildings','rpg',[
  {type:'extrude',shape:{rect:[.5,'width']},path:{arc:180,radius:'span/2',segments:14},rotate:[-90,0,0],scale:[1,1,.4],color:C.stone},
  {type:'repeat',count:2,step:[0,0,'width-0.2'],at:[0,0,'-width/2+0.1'],part:{type:'extrude',shape:{rect:[.2,.5]},path:{arc:180,radius:'span/2+0.35',segments:14},rotate:[-90,0,0],scale:[1,1,.4],color:C.stoneDark}},
  {type:'repeat',count:2,step:['span+0.6',0,0],at:['-span/2-0.3',.4,0],part:{type:'box',size:[.8,.8,'width+0.2'],color:C.stoneDark}}],
  [P('span','Portée (m)',6,3,14,.5),P('width','Largeur (m)',2.4,1.2,5,.1)]),
 R('banner-pole','Banner','Props','rpg',[
  {type:'cylinder',radius:.05,height:3,segments:6,color:C.woodDark},{type:'box',size:[.9,.06,.06],at:[.4,2.9,0],color:C.woodDark},
  {type:'box',size:[.8,1.4,.03],at:[.42,2.15,0],color:C.clothBlue},{type:'cylinder',radius:.18,radiusTop:0,height:.3,segments:3,rotate:[180,0,0],at:[.42,1.45,0],scale:[1,1,.15],color:C.clothBlue},{type:'box',size:[.3,.3,.04],at:[.42,2.3,0],color:C.gold}]),
 // ---------------------------------------------------------------- Aventure
 R('temple-ruins','Temple Ruins','Buildings','adventure',[
  {type:'box',size:[8,.6,6],at:[0,.3,0],color:C.sandstoneDark},{type:'box',size:[7,.4,5],at:[0,.8,0],color:C.sandstone},
  {type:'repeat',count:4,step:[2,0,0],at:[-3,1,2],part:{type:'cylinder',radius:.35,height:3.6,segments:8,color:C.sandstone}},
  {type:'repeat',count:2,step:[2,0,0],at:[-3,1,-2],part:{type:'cylinder',radius:.35,height:3.6,segments:8,color:C.sandstone}},
  {type:'cylinder',radius:.35,height:1.4,segments:8,at:[1,1,-2],color:C.sandstone},{type:'cylinder',radius:.35,height:.9,segments:8,rotate:[0,0,85],at:[2.6,1.35,-1.6],color:C.sandstoneDark},
  {type:'box',size:[4.6,.5,.9],at:[-2,4.85,2],color:C.sandstoneDark}]),
 R('broken-pillar','Broken Pillar','Props','adventure',[
  {type:'box',size:[1,.3,1],at:[0,.15,0],color:C.sandstoneDark},{type:'cylinder',radius:.35,height:'height',segments:8,at:[0,.3,0],color:C.sandstone},
  {type:'cylinder',radius:.36,radiusTop:.2,height:.3,segments:8,rotate:[8,0,5],at:[0,'height+0.3',0],color:C.sandstone},{type:'cylinder',radius:.35,height:.7,segments:8,rotate:[0,30,90],at:[.9,.35,.3],color:C.sandstoneDark}],
  [P('height','Hauteur (m)',2,.5,5,.1)]),
 R('cave-entrance','Cave Entrance','Nature','adventure',[
  {type:'sphere',radius:3,segments:10,rings:6,noise:.15,squash:[1.2,.8,.8],at:[0,.8,-1],color:C.rockDark},
  {type:'box',size:[2,2.4,1.6],at:[0,1.2,1],color:'#1e1c1a'},
  {type:'sphere',radius:1.2,segments:8,rings:5,noise:.2,at:[-2.2,.4,1.2],color:C.rock},{type:'sphere',radius:.9,segments:7,rings:5,noise:.2,at:[2,.3,1.4],color:C.rock}],[],31),
 R('rope-bridge','Rope Bridge','Buildings','adventure',[
  {type:'repeat',count:'length/0.35',step:[0,0,.35],at:[0,0,'-length/2+0.17'],jitter:{rotate:3},part:{type:'box',size:[1.4,.06,.28],color:C.plank}},
  {type:'repeat',count:2,step:[1.5,0,0],at:[-.75,.9,0],part:{type:'extrude',shape:{circle:.025,segments:4},path:{line:'length',axis:'z'},at:[0,0,'-length/2'],color:C.straw}},
  {type:'repeat',count:2,step:[0,0,'length'],at:[0,0,'-length/2'],part:{type:'repeat',count:2,step:[1.5,0,0],at:[-.75,-.5,0],part:{type:'cylinder',radius:.1,height:1.6,segments:6,color:C.barkDark}}}],
  [P('length','Longueur (m)',8,3,20,.5)]),
 R('idol-statue','Idol Statue','Props','adventure',[
  {type:'box',size:[1.2,.6,1.2],at:[0,.3,0],color:C.stoneDark},{type:'box',size:[.8,1.2,.6],at:[0,1.2,0],color:C.moss},
  {type:'box',size:[.9,.8,.7],at:[0,2.2,0],color:C.moss},{type:'repeat',count:2,step:[.4,0,0],at:[-.2,2.3,.36],part:{type:'box',size:[.18,.12,.02],color:C.ruby}},{type:'box',size:[.5,.12,.03],at:[0,2,.36],color:C.stoneDark}]),
 R('treasure-pile','Treasure Pile','Props','adventure',[
  {type:'sphere',radius:.8,segments:9,rings:5,noise:.12,squash:[1.2,.45,1],at:[0,.05,0],color:C.gold},
  {type:'repeat',count:9,path:{circle:.9,radius:.75,segments:9},align:true,jitter:{rotate:40},part:{type:'cylinder',radius:.08,height:.02,segments:8,rotate:[70,0,0],at:[0,.12,0],color:C.goldDark}},
  {type:'sphere',radius:.12,segments:6,rings:4,at:[.2,.4,.1],color:C.ruby},{type:'sphere',radius:.1,segments:6,rings:4,at:[-.25,.35,-.1],color:C.crystal}],[],12),
 R('ancient-gate','Ancient Gate','Buildings','adventure',[
  {type:'repeat',count:2,step:[4,0,0],at:[-2,0,0],part:{type:'box',size:[1,5,1],at:[0,2.5,0],color:C.stone}},
  {type:'box',size:[5.4,1,1.2],at:[0,5.5,0],color:C.stoneDark},{type:'box',size:[3,4,.2],at:[0,2,0],color:'#3a2a1c'},
  {type:'repeat',count:3,step:[1,0,0],at:[-1,6.3,0],part:{type:'cylinder',radius:.3,radiusTop:0,height:.6,segments:4,color:C.stone}}]),
 R('quicksand-sign','Warning Sign','Props','adventure',[
  {type:'cylinder',radius:.05,height:1.4,segments:5,rotate:[0,0,6],color:C.woodDark},{type:'box',size:[.7,.5,.04],rotate:[0,0,-4],at:[.05,1.3,0],color:C.plank},{type:'box',size:[.08,.25,.05],at:[.05,1.35,0],color:C.red2},{type:'box',size:[.08,.07,.05],at:[.05,1.17,0],color:C.red2}]),
 R('skeleton-remains','Skeleton Remains','Props','adventure',[
  {type:'sphere',radius:.12,segments:7,rings:5,squash:[1,.9,1.1],at:[0,.12,.45],color:C.bone},
  {type:'box',size:[.04,.04,.5],at:[0,.04,.1],color:C.bone},{type:'repeat',count:5,step:[0,0,.08],at:[0,.04,0],part:{type:'cylinder',radius:.02,height:.3,segments:5,rotate:[0,0,90],at:[.15,0,0],color:C.bone}},
  {type:'cylinder',radius:.025,height:.6,segments:5,rotate:[90,0,25],at:[.15,.04,-.3],color:C.bone},{type:'cylinder',radius:.025,height:.6,segments:5,rotate:[90,0,-20],at:[-.15,.04,-.35],color:C.bone}]),
 R('explorer-tent','Explorer Camp','Buildings','adventure',[
  {type:'extrude',shape:{points:[[-1.4,0],[1.4,0],[0,1.9]]},path:{line:3,axis:'z'},at:[0,0,-1.5],color:C.canvas},
  {type:'box',size:[1,.6,.6],at:[2,.3,.5],color:C.leather},{type:'cylinder',radius:.25,height:.5,segments:8,at:[2.2,0,-.6],color:C.wood},
  {type:'box',size:[.6,.04,.4],at:[2,.62,.5],color:C.cream}]),
 R('waterfall-rock','Waterfall Rock','Nature','adventure',[
  {type:'sphere',radius:2,segments:9,rings:6,noise:.18,squash:[1.2,1.3,.8],at:[0,1.8,-.5],color:C.rock},
  {type:'extrude',shape:{rect:[1.0,.1]},path:[[0,3.45,.78],[0,3.0,1.06],[0,2.3,1.24],[0,1.5,1.3],[0,.8,1.22],[0,.25,1.32],[0,.06,1.7]],color:C.water},
  {type:'cylinder',radius:1.6,height:.08,segments:14,scale:[1,1,.6],at:[0,0,1.75],color:C.water},
  {type:'repeat',count:5,path:{circle:1,radius:.35,segments:5},jitter:{scale:.3},part:{type:'sphere',radius:.12,segments:6,rings:4,at:[0,.1,1.75],color:C.ice}}],[],8),
 // ---------------------------------------------------------------- Action
 R('cover-wall','Cover Wall','Props','action',[
  {type:'box',size:['length',1.1,.5],at:[0,.55,0],color:C.concrete},{type:'box',size:['length',.1,.55],at:[0,1.12,0],color:C.concreteDark},
  {type:'repeat',count:'length/1.2',step:[1.2,0,0],at:['-length/2+0.6',.3,.26],part:{type:'box',size:[.5,.04,.02],color:C.yellow}}],[P('length','Longueur (m)',3,1,8,.1)]),
 R('explosive-barrel','Explosive Barrel','Props','action',[
  {type:'cylinder',radius:.3,height:.9,segments:12,color:C.red2},{type:'repeat',count:2,step:[0,.5,0],at:[0,.2,0],part:{type:'cylinder',radius:.31,height:.04,segments:12,color:C.iron}},
  {type:'box',size:[.3,.25,.02],at:[0,.55,.3],color:C.yellow},{type:'cylinder',radius:.05,height:.04,segments:6,at:[.12,.9,0],color:C.iron}]),
 R('jump-pad','Jump Pad','Props','action',[
  {type:'cylinder',radius:1,radiusTop:.95,height:.15,segments:12,color:C.steelDark},{type:'cylinder',radius:.75,height:.04,segments:12,at:[0,.15,0],color:C.crystal},
  {type:'repeat',count:3,step:[0,0,.3],at:[0,.2,-.3],part:{type:'cylinder',radius:.18,radiusTop:0,height:.02,segments:3,rotate:[0,-90,0],scale:[1,1,1.6],color:C.yellow}}]),
 R('metal-crate','Metal Crate','Props','action',[
  {type:'box',size:['size','size','size'],at:[0,'size/2',0],color:C.steel},
  {type:'repeat',count:2,step:[0,'size*0.9',0],at:[0,'size*0.05',0],part:{type:'box',size:['size*1.03','size*0.08','size*1.03'],color:C.steelDark}},
  {type:'box',size:['size*0.5','size*0.12',.01],at:[0,'size*0.6','size/2+0.005'],color:C.yellow}],[P('size','Côté (m)',1,.4,2.5,.05)]),
 R('ladder','Ladder','Props','action',[
  {type:'repeat',count:2,step:[.5,0,0],at:[-.25,0,0],part:{type:'box',size:[.06,'height',.06],at:[0,'height/2',0],color:C.steel}},
  {type:'repeat',count:'height/0.3',step:[0,.3,0],at:[0,.2,0],part:{type:'cylinder',radius:.02,height:.5,segments:5,rotate:[0,0,90],at:[.25,0,0],color:C.steelDark}}],[P('height','Hauteur (m)',3,1,10,.1)]),
 R('moving-platform','Platform Block','Props','action',[
  {type:'box',size:['width',.4,'width'],at:[0,.2,0],color:C.steel},{type:'box',size:['width*1.02',.06,'width*1.02'],at:[0,.43,0],color:C.yellow},
  {type:'repeat',count:4,path:{circle:1,radius:'width*0.42',segments:4},align:true,part:{type:'box',size:[.12,.12,.12],at:[0,.2,0],color:C.iron}}],[P('width','Largeur (m)',3,1,8,.1)]),
 R('spike-trap','Spike Trap','Props','action',[
  {type:'box',size:[1.6,.12,1.6],at:[0,.06,0],color:C.stoneDark},
  {type:'repeat',count:4,step:[.36,0,0],at:[-.54,.12,0],part:{type:'repeat',count:4,step:[0,0,.36],at:[0,0,-.54],part:{type:'cylinder',radius:.08,radiusTop:0,height:.4,segments:4,color:C.steel}}}]),
 R('turret-base','Turret','Props','action',[
  {type:'cylinder',radius:.7,radiusTop:.6,height:.5,segments:8,color:C.steelDark},{type:'cylinder',radius:.15,height:.6,segments:6,at:[0,.5,0],color:C.iron},
  {type:'box',size:[.8,.5,.9],at:[0,1.3,0],color:C.olive},{type:'repeat',count:2,step:[.24,0,0],at:[-.12,1.35,.4],part:{type:'cylinder',radius:.06,height:1,segments:6,rotate:[90,0,0],color:C.iron}}]),
 R('health-station','Health Station','Props','action',[
  {type:'box',size:[.7,1.3,.4],at:[0,.65,0],color:C.white},{type:'box',size:[.32,.1,.02],at:[0,.95,.21],color:C.red2},{type:'box',size:[.1,.32,.02],at:[0,.95,.21],color:C.red2},
  {type:'box',size:[.5,.3,.05],at:[0,.4,.2],color:C.glass}]),
 R('checkpoint-flag','Checkpoint Flag','Props','action',[
  {type:'cylinder',radius:.4,radiusTop:.35,height:.15,segments:8,color:C.stoneDark},{type:'cylinder',radius:.04,height:2.2,segments:6,color:C.steel},
  {type:'extrude',shape:{points:[[0,0],[.8,.25],[0,.5]]},path:{line:.03,axis:'z'},at:[0,1.65,0],color:C.green2}]),
 R('scaffold-tower','Scaffolding','Buildings','action',[
  {type:'repeat',count:2,step:[2,0,0],at:[-1,0,0],part:{type:'repeat',count:2,step:[0,0,2],at:[0,0,-1],part:{type:'cylinder',radius:.05,height:'height',segments:5,color:C.steel}}},
  {type:'repeat',count:'height/2',step:[0,2,0],at:[0,2,0],part:{type:'box',size:[2.1,.08,2.1],color:C.plank}},
  {type:'repeat',count:'height/2',step:[0,2,0],at:[0,1,0],part:{type:'cylinder',radius:.03,height:2.8,segments:4,rotate:[0,0,45],at:[1,0,1],color:C.steelDark}}],[P('height','Hauteur (m)',6,2,16,2)]),
 // ---------------------------------------------------------------- RTS
 R('command-center','Command Center','Buildings','rts',[
  {type:'box',size:[8,.5,8],at:[0,.25,0],color:C.concreteDark},{type:'box',size:[6,3,6],at:[0,2,0],color:C.slate},
  {type:'cylinder',radius:2,radiusTop:1.6,height:1.5,segments:8,at:[0,3.5,0],color:C.steel},{type:'cylinder',radius:.08,height:3,segments:5,at:[1.2,5,1.2],color:C.steelDark},
  {type:'repeat',count:4,path:{circle:1,radius:3.4,segments:4},align:true,part:{type:'box',size:[1,1,1],at:[0,.75,0],color:C.blue}},{type:'box',size:[2,2,.1],at:[0,1.5,3.01],color:C.glass}]),
 R('barracks','Barracks','Buildings','rts',[
  {type:'box',size:[7,2.6,4],at:[0,1.3,0],color:C.olive},{type:'extrude',shape:{circle:2.1,segments:10},path:{line:7.2,axis:'x'},scale:[1,.45,1],at:[-3.6,2.6,0],color:C.oliveDark},
  {type:'box',size:[1.4,2,.1],at:[0,1,2.02],color:C.rubber},{type:'repeat',count:3,step:[2,0,0],at:[-2,1.7,2.02],part:{type:'box',size:[.8,.5,.06],color:C.glass}},{type:'box',size:[1.2,.6,.05],at:[0,2.3,2.03],color:C.flag}]),
 R('resource-depot','Resource Depot','Buildings','rts',[
  {type:'box',size:[5,3,4],at:[0,1.5,0],color:C.khaki},{type:'extrude',shape:{points:[[-2.8,0],[2.8,0],[0,1.4]]},path:{line:4.4,axis:'z'},at:[0,3,-2.2],color:C.roofGrey},
  {type:'box',size:[2.6,2.4,.1],at:[0,1.2,2.02],color:C.steelDark},{type:'repeat',count:3,step:[.9,0,0],at:[3,0,1],part:{type:'box',size:[.8,.8,.8],at:[0,.4,0],color:C.plank}}]),
 R('farm-field','Farm Field','Nature','rts',[
  {type:'box',size:[6,.1,6],at:[0,.05,0],color:C.mud},
  {type:'repeat',count:8,step:[.7,0,0],at:[-2.45,.1,0],part:{type:'repeat',count:8,step:[0,0,.7],at:[0,0,-2.45],jitter:{scale:.15},part:{type:'cylinder',radius:.12,radiusTop:0,height:.6,segments:4,color:C.hay}}}],[],2),
 R('gold-mine','Gold Mine','Buildings','rts',[
  {type:'sphere',radius:3,segments:9,rings:6,noise:.16,squash:[1.2,.7,1],at:[0,.6,-.5],color:C.rock},
  {type:'box',size:[2,2.4,.3],at:[0,1.2,2],color:'#1e1c1a'},{type:'repeat',count:2,step:[2.2,0,0],at:[-1.1,0,2.2],part:{type:'box',size:[.25,2.6,.25],at:[0,1.3,0],color:C.woodDark}},
  {type:'box',size:[2.5,.25,.3],at:[0,2.6,2.2],color:C.woodDark},{type:'repeat',count:4,path:{circle:1,radius:2.4,segments:4},align:true,part:{type:'sphere',radius:.25,segments:6,rings:4,noise:.2,at:[0,1.4,0],color:C.gold}}],[],22),
 R('defense-tower','Defense Tower','Buildings','rts',[
  {type:'cylinder',radius:1.4,radiusTop:1.1,height:6,segments:8,color:C.stone},{type:'cylinder',radius:1.5,height:.4,segments:8,at:[0,6,0],color:C.stoneDark},
  {type:'repeat',count:8,path:{circle:1,radius:1.4,segments:8},align:true,part:{type:'box',size:[.4,.6,.3],at:[0,6.7,0],color:C.stoneDark}},{type:'cylinder',radius:.05,height:1.6,segments:5,at:[0,6.4,0],color:C.steel},{type:'box',size:[.8,.5,.03],at:[.42,7.7,0],color:C.flag}]),
 R('wall-segment','Wall Segment','Buildings','rts',[
  {type:'box',size:['length',3,1.2],at:[0,1.5,0],color:C.stone},{type:'repeat',count:'length/1',step:[1,0,0],at:['-length/2+0.3',3.3,0],part:{type:'box',size:[.6,.6,1.2],color:C.stoneDark}}],[P('length','Longueur (m)',6,2,16,.5)]),
 R('wall-gate','Wall Gate','Buildings','rts',[
  {type:'repeat',count:2,step:[4.4,0,0],at:[-2.2,0,0],part:{type:'box',size:[1.6,4.5,1.6],at:[0,2.25,0],color:C.stone}},{type:'box',size:[6,1,1.4],at:[0,4,0],color:C.stoneDark},
  {type:'box',size:[2.8,3.4,.25],at:[0,1.7,0],color:C.woodDark},{type:'repeat',count:4,step:[.7,0,0],at:[-1.05,1.7,.13],part:{type:'box',size:[.08,3.3,.05],color:C.iron}}]),
 R('rally-flag','Rally Flag','Props','rts',[
  {type:'cylinder',radius:.03,height:2,segments:5,color:C.steel},{type:'box',size:[.7,.45,.02],at:[.36,1.75,0],color:C.blue},{type:'cylinder',radius:.25,radiusTop:.2,height:.1,segments:6,color:C.steelDark}]),
 // ---------------------------------------------------------------- Véhicules (avant vers +Z)
 R('tank','Battle Tank','Vehicles','rts',SCALED([
  ...[-1.3,1.3].flatMap(x=>[
   {type:'box',size:[.62,.1,5.2],at:[x,.8,0],color:C.rubber},{type:'box',size:[.62,.1,4.6],at:[x,.05,0],color:C.rubber},
   ...WHEEL(x,.42,2.55,.38,.62,C.rubber,C.oliveDark),...WHEEL(x,.42,-2.55,.38,.62,C.rubber,C.oliveDark),
   ...[-1.7,-.85,0,.85,1.7].flatMap(z=>WHEEL(x,.36,z,.33,.56,C.steelDark,C.olive))]),
  {type:'box',size:[2,.7,5],at:[0,.65,0],color:C.oliveDark},{type:'box',size:[3.05,.32,5.3],at:[0,1,-.1],color:C.olive},
  {type:'box',size:[3.05,.1,1],rotate:[28,0,0],at:[0,.98,2.9],color:C.olive},
  {type:'cylinder',radius:1,radiusTop:.82,height:.6,segments:8,at:[0,1.16,-.4],scale:[1,1,1.25],color:C.olive},
  {type:'box',size:[.75,.45,.35],at:[0,1.47,.78],color:C.oliveDark},
  {type:'cylinder',radius:.09,height:3,segments:8,rotate:[90,0,0],at:[0,1.5,.9],color:C.oliveDark},{type:'cylinder',radius:.14,height:.35,segments:8,rotate:[90,0,0],at:[0,1.5,3.75],color:C.iron},
  {type:'cylinder',radius:.28,height:.14,segments:8,at:[.35,1.76,-.7],color:C.oliveDark},{type:'box',size:[.06,.08,.6],at:[.35,1.98,-.5],color:C.iron},
  {type:'cylinder',radius:.015,height:1.6,segments:4,at:[-.55,1.76,-1.3],color:C.iron},
  {type:'repeat',count:2,step:[0,0,.55],at:[-1.3,1.36,-2.3],part:{type:'cylinder',radius:.18,height:.6,segments:8,rotate:[0,0,90],at:[.3,0,0],color:C.khaki}}],[1.1,1.39,1.33])),
 R('harvester-truck','Harvester','Vehicles','rts',[
  ...AXLES([-1.75,0,1.75],2.3,.55,.45,C.rubber,C.steel),
  {type:'box',size:[1.9,.35,5.4],at:[0,.75,0],color:C.steelDark},
  {type:'box',size:[2.1,1.3,1.5],at:[0,1.6,1.75],color:C.yellow},{type:'box',size:[2.2,.1,1.6],at:[0,2.3,1.75],color:C.orange},
  {type:'box',size:[1.9,.55,.05],at:[0,1.85,2.51],color:C.glass},{type:'repeat',count:2,step:[2.12,0,0],at:[-1.06,1.85,1.8],part:{type:'box',size:[.03,.5,1],color:C.glass}},
  {type:'box',size:[2.4,1.8,3.2],at:[0,1.85,-1.1],color:C.orange},
  {type:'repeat',count:3,step:[0,0,1],at:[0,1.85,-2.1],part:{type:'box',size:[2.44,.16,.22],color:C.steelDark}},
  {type:'box',size:[2.44,.3,3.24],at:[0,2.75,-1.1],color:C.yellow},
  {type:'cylinder',radius:.48,height:2.6,segments:10,rotate:[0,0,90],at:[1.3,.55,3.05],color:C.steel},
  {type:'repeat',count:6,step:[.44,0,0],at:[-1.1,.55,3.05],part:{type:'cylinder',radius:.52,height:.08,segments:10,rotate:[0,0,90],at:[.04,0,0],color:C.yellow}},
  {type:'repeat',count:2,step:[2.5,0,0],at:[-1.25,.65,2.55],part:{type:'box',size:[.12,.2,1.1],color:C.steelDark}},
  {type:'cylinder',radius:.08,height:.9,segments:6,at:[.85,2.35,1.2],color:C.iron},{type:'box',size:[.3,.16,.3],at:[-.6,3,-1.1],color:C.red2},
  ...LIGHTS(2.53,1.25,.75)]),
 R('apc','Armored Carrier','Vehicles','rts',SCALED([
  ...AXLES([-1.8,-.6,.6,1.8],2.5,.5,.42,C.rubber,C.oliveDark),
  {type:'box',size:[2.4,1.1,5],at:[0,1.25,0],color:C.olive},
  {type:'extrude',shape:{points:[[2.5,.7],[3.2,.9],[3,1.4],[2.5,1.8]]},path:{line:2.4,axis:'x'},at:[-1.2,0,0],color:C.olive},
  {type:'box',size:[2.2,.3,3.6],at:[0,1.95,-.5],color:C.oliveDark},
  {type:'cylinder',radius:.48,height:.35,segments:8,at:[0,2.1,.4],color:C.olive},{type:'cylinder',radius:.05,height:1.4,segments:6,rotate:[90,0,0],at:[0,2.3,.7],color:C.iron},
  {type:'box',size:[1.2,.9,.06],at:[0,1.25,-2.52],color:C.oliveDark},{type:'repeat',count:3,step:[0,0,1.3],at:[1.21,1.5,-1.3],part:{type:'box',size:[.03,.18,.4],color:C.glass}},
  {type:'repeat',count:3,step:[0,0,1.3],at:[-1.21,1.5,-1.3],part:{type:'box',size:[.03,.18,.4],color:C.glass}},
  {type:'box',size:[1.6,.14,.04],rotate:[-38,0,0],at:[0,1.55,2.86],color:C.glass},
  {type:'cylinder',radius:.015,height:1.4,segments:4,at:[-.9,2.1,-1.8],color:C.iron},...LIGHTS(3.12,1.0,.8,C.cream,[.22,.1,.04])],[1,1.1,1.18])),
 R('artillery-gun','Field Artillery','Vehicles','rts',[
  ...WHEEL(-1,.6,0,.6,.2,C.rubber,C.olive),...WHEEL(1,.6,0,.6,.2,C.rubber,C.olive),
  {type:'cylinder',radius:.06,height:2,segments:6,rotate:[0,0,90],at:[1,.6,0],color:C.iron},
  {type:'box',size:[1.9,1.1,.08],rotate:[-8,0,0],at:[0,1.25,.35],color:C.olive},
  {type:'box',size:[.5,.4,1.2],at:[0,1,0],color:C.oliveDark},
  {type:'cylinder',radius:.11,height:3,segments:8,rotate:[70,0,0],at:[0,1.05,.1],color:C.oliveDark},
  {type:'cylinder',radius:.15,height:.3,segments:8,rotate:[70,0,0],at:[0,2.03,2.82],color:C.iron},
  {type:'repeat',count:2,step:[.7,0,0],at:[-.35,.38,-1.2],part:{type:'box',size:[.14,.14,2.4],rotate:[-12,0,0],color:C.oliveDark}},
  {type:'repeat',count:2,step:[.7,0,0],at:[-.35,.15,-2.35],part:{type:'box',size:[.3,.3,.06],color:C.iron}}]),
 R('scout-jeep','Scout Jeep','Vehicles','action',[
  ...AXLES([-1.3,1.3],1.7,.42,.32,C.rubber,C.oliveDark),
  {type:'box',size:[1.6,.55,3.6],at:[0,.8,0],color:C.olive},{type:'box',size:[1.4,.22,1.1],at:[0,1.18,1.25],color:C.olive},
  {type:'repeat',count:2,step:[0,0,2.6],at:[0,.93,-1.3],part:{type:'box',size:[1.95,.08,.95],color:C.oliveDark}},
  {type:'box',size:[1.5,.5,.05],rotate:[-12,0,0],at:[0,1.55,.66],color:C.glass},{type:'box',size:[1.56,.06,.08],at:[0,1.8,.62],color:C.oliveDark},
  {type:'repeat',count:2,step:[.7,0,0],at:[-.35,1.2,-.1],part:{type:'box',size:[.5,.4,.45],color:C.khaki}},
  {type:'repeat',count:2,step:[1.4,0,0],at:[-.7,1.07,-.75],part:{type:'cylinder',radius:.04,height:.75,segments:5,color:C.iron}},
  {type:'cylinder',radius:.04,height:1.4,segments:5,rotate:[0,0,90],at:[.7,1.82,-.75],color:C.iron},
  {type:'cylinder',radius:.38,height:.24,segments:12,rotate:[90,0,0],at:[0,.95,-2.04],color:C.rubber},
  {type:'cylinder',radius:.06,height:.6,segments:6,at:[0,1.07,-1.2],color:C.iron},{type:'box',size:[.12,.14,.85],at:[0,1.72,-1.0],color:C.iron},
  {type:'box',size:[1.1,.3,.03],at:[0,1.0,1.81],color:C.iron},...LIGHTS(1.82,1.15,.6,C.cream,[.16,.16,.04])]),
 R('helicopter','Helicopter','Vehicles','action',SCALED([
  {type:'repeat',count:2,step:[1.6,0,0],at:[-.8,.06,-1.4],part:{type:'cylinder',radius:.05,height:3,segments:6,rotate:[90,0,0],color:C.iron}},
  // Skid struts lean in to the belly (bottom of the fuselage at y .6, about ±.4 m from the centre).
  ...[[.8,27],[-.8,-27]].flatMap(([x,a])=>[-.7,.7].map(z=>({type:'cylinder',radius:.035,height:.72,segments:5,rotate:[0,0,a],at:[x,.06,z],color:C.iron}))),
  {type:'repeat',count:2,step:[0,0,1.4],at:[0,.62,-.7],part:{type:'box',size:[.9,.06,.08],color:C.iron}},
  {type:'sphere',radius:1.2,segments:12,rings:8,squash:[.75,.68,1.35],at:[0,1.42,.2],color:C.olive},
  {type:'sphere',radius:.8,segments:10,rings:6,squash:[.85,.62,.9],at:[0,1.55,1.15],color:C.glass},
  {type:'cylinder',radius:.28,radiusTop:.12,height:4,segments:8,rotate:[-90,0,0],at:[0,1.6,-.9],color:C.olive},
  {type:'box',size:[.08,.9,.6],at:[0,2.05,-4.7],color:C.oliveDark},{type:'box',size:[1.2,.06,.35],at:[0,1.65,-4.3],color:C.oliveDark},
  {type:'box',size:[.04,1.1,.12],at:[.1,2.1,-4.75],color:C.iron},{type:'box',size:[.04,.12,1.1],at:[.1,2.1,-4.75],color:C.iron},
  {type:'box',size:[1,.45,1.6],at:[0,2.2,-.3],color:C.oliveDark},{type:'cylinder',radius:.1,height:.35,segments:6,at:[0,2.4,.1],color:C.iron},
  {type:'cylinder',radius:.2,height:.12,segments:8,at:[0,2.72,.1],color:C.steelDark},
  {type:'box',size:[9,.04,.3],rotate:[0,20,0],at:[0,2.82,.1],color:C.steelDark},{type:'box',size:[9,.04,.3],rotate:[0,110,0],at:[0,2.82,.1],color:C.steelDark},
  {type:'box',size:[.3,.3,.02],at:[.9,1.5,0],color:C.white}],[1.35,1.35,1.35])),
 R('motorbike','Motorbike','Vehicles','action',[
  ...WHEEL(0,.33,.75,.33,.14,C.rubber,C.steel),...WHEEL(0,.33,-.75,.33,.16,C.rubber,C.steel),
  {type:'box',size:[.16,.22,1.1],rotate:[-8,0,0],at:[0,.62,0],color:C.steelDark},{type:'box',size:[.3,.3,.42],at:[0,.48,-.05],color:C.iron},
  {type:'sphere',radius:.2,segments:10,rings:6,squash:[.9,.7,1.4],at:[0,.86,.25],color:C.red2},{type:'box',size:[.26,.1,.6],at:[0,.86,-.36],color:C.rubber},
  {type:'repeat',count:2,step:[.16,0,0],at:[-.08,.33,.75],part:{type:'cylinder',radius:.025,height:.75,segments:5,rotate:[-25,0,0],color:C.steel}},
  {type:'cylinder',radius:.022,height:.7,segments:5,rotate:[0,0,90],at:[.35,1.03,.44],color:C.iron},{type:'sphere',radius:.08,segments:7,rings:5,at:[0,.94,.6],color:C.cream},
  {type:'box',size:[.16,.05,.45],rotate:[15,0,0],at:[0,.72,-.8],color:C.red2},{type:'cylinder',radius:.04,height:.75,segments:6,rotate:[95,0,0],at:[.16,.35,-.45],color:C.steel}]),
 R('sports-car','Sports Car','Vehicles','action',[
  ...AXLES([-1.35,1.35],1.72,.34,.28,C.rubber,C.steel),
  {type:'box',size:[1.9,.45,4.3],at:[0,.5,0],color:C.red2},{type:'box',size:[1.86,.18,1.1],rotate:[10,0,0],at:[0,.74,1.55],color:C.red2},
  {type:'extrude',shape:{points:[[-.82,0],[.82,0],[.6,.42],[-.6,.42]]},path:{line:1.9,axis:'z'},at:[0,.72,-1.2],color:C.glass},
  {type:'box',size:[1.22,.05,1.05],at:[0,1.15,-.25],color:C.red2},
  {type:'box',size:[1.8,.05,.3],at:[0,1.05,-2.0],color:'#2a2c30'},{type:'repeat',count:2,step:[1.2,0,0],at:[-.6,.84,-2.0],part:{type:'box',size:[.06,.22,.12],color:'#2a2c30'}},
  {type:'box',size:[.3,.012,4.32],at:[0,.728,0],color:C.white},
  ...LIGHTS(2.15,.6,.6,C.cream,[.35,.08,.03]),...LIGHTS(-2.15,.6,.6,C.red,[.4,.08,.03])]),
 R('farm-tractor','Farm Tractor','Vehicles','simulation',[
  ...WHEEL(-.95,.8,-.7,.8,.45,C.rubber,C.yellow),...WHEEL(.95,.8,-.7,.8,.45,C.rubber,C.yellow),
  ...WHEEL(-.8,.45,1.4,.45,.3,C.rubber,C.yellow),...WHEEL(.8,.45,1.4,.45,.3,C.rubber,C.yellow),
  {type:'box',size:[.8,.5,3],at:[0,.75,.4],color:C.green2},{type:'box',size:[.85,.75,1.6],at:[0,1.25,1.15],color:C.green2},
  {type:'box',size:[.75,.6,.04],at:[0,1.2,1.96],color:C.iron},{type:'box',size:[1.3,.15,1.2],at:[0,1.1,-.6],color:C.green2},
  {type:'repeat',count:2,step:[1.9,0,0],at:[-.95,1.65,-.7],part:{type:'box',size:[.5,.08,1.4],color:C.green2}},
  {type:'repeat',count:2,step:[1.2,0,0],at:[-.6,1.17,0],part:{type:'repeat',count:2,step:[0,0,1.1],at:[0,0,-1.15],part:{type:'cylinder',radius:.04,height:1.3,segments:5,color:C.iron}}},
  {type:'box',size:[1.4,.08,1.3],at:[0,2.5,-.6],color:C.white},{type:'box',size:[1.16,.85,.03],at:[0,1.95,-.05],color:C.glass},
  {type:'box',size:[.5,.45,.4],at:[0,1.4,-.85],color:C.rubber},{type:'cylinder',radius:.15,height:.04,segments:8,rotate:[-50,0,0],at:[0,1.75,-.35],color:C.rubber},
  {type:'cylinder',radius:.05,height:1.1,segments:6,at:[.3,1.6,1.6],color:C.iron},{type:'box',size:[.4,.15,.4],at:[0,.6,-1.55],color:C.iron},...LIGHTS(1.97,1.4,.3,C.cream,[.12,.1,.03])]),
 R('city-bus','City Bus','Vehicles','simulation',[
  ...AXLES([-3,3.2],2.3,.5,.35,C.rubber,C.steel),
  {type:'box',size:[2.5,2.6,11],at:[0,1.75,0],color:C.white},{type:'box',size:[2.52,.9,9.4],at:[0,2.3,-.5],color:C.glass},
  {type:'box',size:[2.3,1.4,.04],at:[0,2.05,5.51],color:C.glass},{type:'box',size:[2.53,.25,11.02],at:[0,1.25,0],color:C.blue},
  {type:'box',size:[.03,1.9,1.1],at:[1.26,1.4,4.3],color:C.glass},{type:'box',size:[.03,1.9,1.1],at:[1.26,1.4,-.5],color:C.glass},
  {type:'box',size:[1.6,.3,3],at:[0,3.2,-1],color:C.steel},{type:'box',size:[1.7,.28,.03],at:[0,2.9,5.52],color:'#2a2c30'},{type:'box',size:[1.4,.16,.03],at:[0,2.9,5.53],color:C.orange},
  {type:'box',size:[2.5,.3,.12],at:[0,.6,5.5],color:C.rubber},{type:'box',size:[2.5,.3,.12],at:[0,.6,-5.5],color:C.rubber},
  ...LIGHTS(5.52,.95,.9,C.cream,[.3,.15,.03]),...LIGHTS(-5.52,.95,.9,C.red,[.3,.15,.03])]),
 R('delivery-van','Delivery Van','Vehicles','simulation',[
  ...AXLES([-1.6,1.6],1.8,.4,.28,C.rubber,C.steel),
  {type:'box',size:[1.9,1.9,5],at:[0,1.35,-.3],color:C.white},{type:'box',size:[1.85,.8,.75],at:[0,.95,2.55],color:C.white},
  {type:'box',size:[1.7,.62,.04],rotate:[-25,0,0],at:[0,1.72,2.3],color:C.glass},{type:'repeat',count:2,step:[1.92,0,0],at:[-.96,1.8,1.85],part:{type:'box',size:[.02,.5,.65],color:C.glass}},
  {type:'box',size:[1.92,.45,3],at:[0,1.45,-.9],color:C.orange},{type:'box',size:[.02,1.6,.04],at:[0,1.3,-2.81],color:C.steelDark},
  {type:'box',size:[1.9,.22,.1],at:[0,.55,2.95],color:C.rubber},...LIGHTS(2.93,.95,.7,C.cream,[.28,.12,.03]),...LIGHTS(-2.81,.9,.8,C.red,[.15,.3,.03])]),
 R('forklift','Forklift','Vehicles','simulation',[
  ...AXLES([.6],1.1,.35,.25,C.rubber,C.steel),...AXLES([-.75],1,.28,.22,C.rubber,C.steel),
  {type:'box',size:[1.1,.6,1.8],at:[0,.65,-.1],color:C.yellow},{type:'box',size:[1.1,.55,.45],at:[0,.85,-.95],color:C.iron},
  {type:'box',size:[.5,.4,.45],at:[0,1.15,-.35],color:C.rubber},
  {type:'repeat',count:2,step:[1,0,0],at:[-.5,.95,0],part:{type:'repeat',count:2,step:[0,0,1],at:[0,0,-.7],part:{type:'cylinder',radius:.035,height:1.25,segments:5,color:C.iron}}},
  {type:'box',size:[1.06,.06,1.1],at:[0,2.2,-.2],color:C.iron},
  {type:'repeat',count:2,step:[.7,0,0],at:[-.35,1.25,1.0],part:{type:'box',size:[.09,2.5,.12],color:C.steelDark}},
  {type:'repeat',count:3,step:[0,.8,0],at:[0,.6,1.0],part:{type:'box',size:[.8,.07,.08],color:C.steelDark}},
  {type:'box',size:[.8,.42,.06],at:[0,.4,1.1],color:C.steelDark},{type:'repeat',count:2,step:[.5,0,0],at:[-.25,.12,1.65],part:{type:'box',size:[.1,.05,1.05],color:C.steel}},
  {type:'box',size:[1,.12,1.1],at:[0,.2,1.65],color:C.plank},{type:'box',size:[.8,.6,.8],at:[0,.56,1.65],color:C.wood}]),
 R('quad-bike','Quad Bike','Vehicles','survival',[
  ...AXLES([-.6,.6],1.02,.3,.26,C.rubber,C.olive),
  {type:'box',size:[.7,.3,1.4],at:[0,.62,0],color:C.canvasGreen},{type:'box',size:[1.05,.05,.45],at:[0,.85,.75],color:C.iron},{type:'box',size:[1.05,.05,.55],at:[0,.85,-.72],color:C.iron},
  {type:'repeat',count:2,step:[1,0,0],at:[-.5,.67,.6],part:{type:'box',size:[.32,.06,.6],color:C.canvasGreen}},{type:'repeat',count:2,step:[1,0,0],at:[-.5,.67,-.6],part:{type:'box',size:[.32,.06,.6],color:C.canvasGreen}},
  {type:'box',size:[.32,.12,.62],at:[0,.83,-.12],color:C.rubber},{type:'cylinder',radius:.03,height:.4,segments:5,rotate:[-25,0,0],at:[0,.72,.42],color:C.iron},
  {type:'cylinder',radius:.024,height:.8,segments:5,rotate:[0,0,90],at:[.4,1.08,.32],color:C.iron},
  {type:'box',size:[.25,.35,.15],at:[.27,1.05,-.78],color:C.red2},{type:'cylinder',radius:.12,height:.55,segments:8,rotate:[0,0,90],at:[.18,.99,-.62],color:C.canvas},
  ...LIGHTS(.85,.75,.18,C.cream,[.1,.08,.03])]),
 R('rusty-pickup','Rusty Pickup','Vehicles','survival',[
  ...WHEEL(.88,.4,1.9,.4,.26,C.rubber,'#6e3b22'),...WHEEL(-.88,.34,1.9,.36,.3,C.rubber,'#6e3b22'),...AXLES([-1.4],1.76,.4,.26,C.rubber,'#6e3b22'),
  {type:'box',size:[1.7,.35,5],rotate:[0,0,-3],at:[0,.62,0],color:C.iron},
  {type:'box',size:[1.8,1,1.6],rotate:[0,0,-3],at:[0,1.32,.55],color:'#8a4b2a'},{type:'box',size:[1.8,.55,1.3],rotate:[-4,0,-4],at:[0,1.05,2],color:'#8a4b2a'},
  {type:'box',size:[1.6,.4,.04],rotate:[-15,0,-3],at:[0,1.62,1.36],color:C.glass},{type:'box',size:[.5,.3,.05],rotate:[-15,0,10],at:[.4,1.65,1.38],color:'#3c4246'},
  {type:'box',size:[1.9,.12,2.2],rotate:[0,0,-2],at:[0,.86,-1.35],color:'#6e3b22'},
  {type:'repeat',count:2,step:[1.84,0,0],at:[-.92,1.1,-1.35],part:{type:'box',size:[.06,.5,2.2],color:'#8a4b2a'}},
  {type:'box',size:[1.9,.5,.06],at:[0,1.1,-2.44],color:'#8a4b2a'},
  {type:'box',size:[.6,.3,.02],at:[.3,1.5,1.36],color:'#6e3b22'},{type:'box',size:[.5,.4,.5],at:[.3,1.15,-1.2],color:C.wood}]),
 R('rowboat','Rowboat','Vehicles','survival',[
  {type:'extrude',shape:{points:[[-.25,-.5],[.25,-.5],[.62,0],[-.62,0]]},path:{line:1.5,axis:'z'},taper:[1,.08],at:[0,.55,0],color:C.wood},
  {type:'extrude',shape:{points:[[-.25,-.5],[.25,-.5],[.62,0],[-.62,0]]},path:{line:1.3,axis:'z'},taper:[1,.45],rotate:[0,180,0],at:[0,.55,0],color:C.wood},
  {type:'extrude',shape:{points:[[-.56,-.02],[.56,-.02],[.56,.01],[-.56,.01]]},path:{line:1.35,axis:'z'},taper:[1,.12],at:[0,.555,0],color:C.woodDark},
  {type:'extrude',shape:{points:[[-.56,-.02],[.56,-.02],[.56,.01],[-.56,.01]]},path:{line:1.2,axis:'z'},taper:[1,.5],rotate:[0,180,0],at:[0,.555,0],color:C.woodDark},
  {type:'box',size:[1.0,.05,.24],at:[0,.6,.35],color:C.plank},{type:'box',size:[1.08,.05,.24],at:[0,.6,-.45],color:C.plank},
  {type:'repeat',count:2,step:[.6,0,0],at:[-.3,.66,-.1],part:{type:'cylinder',radius:.025,height:1.9,segments:5,rotate:[90,0,0],at:[0,0,-.95],color:C.wood}},
  {type:'repeat',count:2,step:[.6,0,0],at:[-.3,.66,.75],part:{type:'box',size:[.1,.02,.3],color:C.wood}}]),
 R('survival-raft','Survival Raft','Vehicles','survival',[
  {type:'repeat',count:7,step:[.36,0,0],at:[-1.08,.18,0],jitter:{scale:.05},part:{type:'cylinder',radius:.18,height:3,segments:8,rotate:[90,0,0],at:[0,0,-1.5],color:C.bark}},
  {type:'repeat',count:2,step:[0,0,2.2],at:[0,.38,-1.1],part:{type:'box',size:[2.7,.08,.14],color:C.barkDark}},
  {type:'cylinder',radius:.06,height:2.6,segments:6,at:[0,.35,.2],color:C.woodDark},{type:'cylinder',radius:.03,height:1.6,segments:5,rotate:[0,0,90],at:[.8,2.75,.2],color:C.woodDark},
  {type:'box',size:[1.5,1.6,.03],at:[0,1.95,.25],color:C.canvas},{type:'box',size:[.5,.4,.5],at:[.7,.56,-.9],color:C.wood},
  {type:'cylinder',radius:.2,height:.4,segments:8,at:[-.7,.36,-.9],color:C.clothBlue},{type:'cylinder',radius:.03,height:1.6,segments:5,rotate:[0,0,-70],at:[-1.2,.4,.9],color:C.wood}],[],9),
 // ---------------------------------------------------------------- Militaire / tactique
 R('sandbag-wall','Sandbag Wall','Props','military',[
  {type:'repeat',count:'rows',step:[0,.21,0],part:{type:'repeat',count:'length/0.56',step:[.56,0,0],at:['-length/2+0.28',.11,0],jitter:{rotate:5,scale:.05},part:{type:'sphere',radius:.34,segments:8,rings:4,squash:[1,.34,.6],color:C.sand}}},
  {type:'repeat',count:'rows-1',step:[0,.21,0],at:[0,.21,0],part:{type:'repeat',count:'length/0.56-1',step:[.56,0,0],at:['-length/2+0.56',.11,0],jitter:{rotate:5,scale:.05},part:{type:'sphere',radius:.34,segments:8,rings:4,squash:[1,.34,.6],color:C.khaki}}}],
  [P('length','Longueur (m)',2.5,.6,8,.1),P('rows','Rangées',3,1,6,1)],6),
 R('concrete-barrier','Concrete Barrier','Props','military',[
  {type:'extrude',shape:{points:[[-.3,0],[.3,0],[.12,.3],[.1,.82],[-.1,.82],[-.12,.3]]},path:{line:'length',axis:'x'},at:['-length/2',0,0],color:C.concrete},
  {type:'box',size:['length*0.98',.06,.04],at:[0,.6,.115],color:C.yellow}],
  [P('length','Longueur (m)',2,1,6,.1)]),
 R('watchtower','Watchtower','Buildings','military',[
  {type:'repeat',count:2,step:['base*1.6',0,0],at:['-base*0.8',0,0],part:{type:'repeat',count:2,step:[0,0,'base*1.6'],at:[0,0,'-base*0.8'],part:{type:'cylinder',radius:.1,height:'height+1.25',segments:6,color:C.woodDark}}},
  {type:'box',size:['base*2',.15,'base*2'],at:[0,'height',0],color:C.plank},
  {type:'box',size:['base*2',.8,.06],at:[0,'height+0.45','base'],color:C.wood},
  {type:'box',size:['base*2',.8,.06],at:[0,'height+0.45','-base'],color:C.wood},
  {type:'box',size:[.06,.8,'base*2'],at:['base','height+0.45',0],color:C.wood},
  {type:'box',size:[.06,.8,'base*1.2'],at:['-base','height+0.45','-base*0.4'],color:C.wood},
  {type:'cylinder',radius:'base*1.55',radiusTop:0,height:1,segments:4,rotate:[0,45,0],at:[0,'height+1.25',0],color:C.roofGrey},
  {type:'repeat',count:'height/0.6',step:[0,.6,0],at:['-base-0.05',.3,'base*0.5'],part:{type:'box',size:[.05,.05,.5],color:C.wood}}],
  [P('height','Hauteur de la plateforme (m)',4.5,2,10,.5),P('base','Demi-largeur (m)',1,.7,2,.1)],1),
 R('ammo-box','Ammo Box','Props','military',[
  {type:'box',size:[.7,.36,.3],at:[0,.18,0],color:C.olive},
  {type:'box',size:[.72,.05,.32],at:[0,.37,0],color:C.oliveDark},
  {type:'box',size:[.2,.04,.06],at:[0,.41,0],color:C.iron},
  {type:'box',size:[.2,.1,.01],at:[-.15,.2,.151],color:C.yellow}]),
 R('barbed-wire-fence','Barbed Wire Fence','Props','military',[
  {type:'repeat',count:'posts',step:['length/(posts-1)',0,0],at:['-length/2',0,0],part:{type:'cylinder',radius:.04,height:1.1,segments:5,color:C.woodDark}},
  {type:'repeat',count:3,step:[0,.3,0],at:['-length/2',.35,0],part:{type:'extrude',shape:{circle:.012,segments:4},path:{line:'length',axis:'x'},color:C.iron}},
  {type:'extrude',shape:{circle:.012,segments:4},path:{circle:.25,radius:.25,segments:10},rotate:[0,0,90],at:['-length/2+0.3',1.25,0],scale:[1,1,1],color:C.steelDark}],
  [P('length','Longueur (m)',3,1,8,.1),P('posts','Poteaux',3,2,8,1)]),
 R('field-bunker','Field Bunker','Buildings','military',[
  {type:'box',size:['width',1.6,'depth'],at:[0,.8,0],color:C.concreteDark},
  {type:'box',size:['width+0.3',.25,'depth+0.3'],at:[0,1.72,0],color:C.concrete},
  {type:'box',size:['width*0.6',.18,.06],at:[0,1.15,'depth/2+0.01'],color:C.rubber},
  {type:'repeat',count:'width/0.62',step:[.62,0,0],at:['-width/2+0.31',.12,'depth/2+0.3'],part:{type:'sphere',radius:.32,segments:7,rings:4,squash:[1,.36,.62],color:C.sand}}],
  [P('width','Largeur (m)',4,2.5,8,.1),P('depth','Profondeur (m)',3,2,6,.1)],8),
 R('flag-pole','Flag Pole','Props','military',[
  {type:'cylinder',radius:.05,height:'height',segments:6,color:C.steel},
  {type:'sphere',radius:.08,segments:6,rings:4,at:[0,'height',0],color:C.yellow},
  {type:'box',size:[1.2,.75,.02],at:[.62,'height-0.5',0],color:C.flag},
  {type:'cylinder',radius:.3,radiusTop:.25,height:.2,segments:8,color:C.concrete}],
  [P('height','Hauteur (m)',5,2,12,.5)]),
 R('fuel-drum','Fuel Drum','Props','military',[
  {type:'cylinder',radius:.29,height:.88,segments:12,color:C.oliveDark},
  {type:'cylinder',radius:.3,height:.04,segments:12,at:[0,.29,0],color:C.olive},
  {type:'cylinder',radius:.3,height:.04,segments:12,at:[0,.58,0],color:C.olive},
  {type:'cylinder',radius:.05,height:.03,segments:6,at:[.15,.88,0],color:C.iron}]),
 R('radio-antenna','Radio Antenna','Props','military',[
  {type:'box',size:[.5,.4,.35],at:[0,.2,0],color:C.olive},
  {type:'box',size:[.3,.12,.02],at:[0,.25,.18],color:C.rubber},
  {type:'cylinder',radius:.015,radiusTop:.006,height:'height',segments:4,at:[.18,.4,.1],color:C.steelDark}],
  [P('height','Hauteur de l’antenne (m)',2.2,.5,6,.1)]),
 // ---------------------------------------------------------------- Moderne / ville
 R('town-house','Town House','Buildings','city',[
  {type:'box',size:['width','floors*2.9','depth'],at:[0,'floors*1.45',0],color:C.plaster},
  {type:'extrude',shape:{points:[['-width/2-0.3',0],['width/2+0.3',0],[0,2.2]]},path:{line:'depth+0.4',axis:'z'},at:[0,'floors*2.9','-depth/2-0.2'],color:C.roof},
  {type:'box',size:[1.1,2.2,.08],at:[0,1.1,'depth/2+0.02'],color:C.woodDark},
  {type:'repeat',count:'floors',step:[0,2.9,0],at:[0,1.7,'depth/2+0.03'],part:{type:'repeat',count:2,step:['width*0.55',0,0],at:['-width*0.275',0,0],part:{type:'box',size:[1,1.1,.06],color:C.glass}}},
  {type:'box',size:[.6,1.4,.6],at:['width*0.3','floors*2.9+1',0],color:C.brick}],
  [P('width','Largeur (m)',7,4,14,.5),P('depth','Profondeur (m)',8,5,16,.5),P('floors','Étages',2,1,4,1)]),
 R('street-lamp','Street Lamp','Props','city',[
  {type:'cylinder',radius:.09,radiusTop:.06,height:'height',segments:8,color:C.steelDark},
  {type:'box',size:[1,.07,.07],at:[.45,'height',0],color:C.steelDark},
  {type:'box',size:[.5,.14,.28],at:[.9,'height-0.06',0],color:C.iron},
  {type:'box',size:[.42,.03,.22],at:[.9,'height-0.14',0],color:C.cream},
  {type:'cylinder',radius:.18,radiusTop:.12,height:.3,segments:8,color:C.iron}],
  [P('height','Hauteur (m)',5,2.5,9,.1)]),
 R('park-bench','Park Bench','Props','city',[
  {type:'repeat',count:4,step:[0,0,.11],at:[0,.45,-.15],part:{type:'box',size:['length',.04,.09],color:C.wood}},
  {type:'repeat',count:2,step:[0,.13,0],at:[0,.65,-.27],part:{type:'box',size:['length',.1,.03],color:C.wood}},
  {type:'repeat',count:2,step:['length-0.2',0,0],at:['-length/2+0.1',0,0],part:{type:'box',size:[.06,.9,.5],at:[0,.4,-.05],color:C.iron}}],
  [P('length','Longueur (m)',1.8,1,3.5,.1)]),
 R('trash-bin','Trash Bin','Props','city',[
  {type:'cylinder',radius:.28,radiusTop:.31,height:.9,segments:12,color:C.leafDark},
  {type:'cylinder',radius:.33,height:.08,segments:12,at:[0,.9,0],color:C.iron},
  {type:'cylinder',radius:.12,height:.02,segments:8,at:[0,.98,0],color:C.rubber}]),
 R('fire-hydrant','Fire Hydrant','Props','city',[
  {type:'revolve',profile:[[0,0],[.16,0],[.16,.06],[.12,.08],[.12,.55],[.14,.58],[.1,.68],[0,.72]],segments:12,color:C.red},
  {type:'cylinder',radius:.05,height:.28,segments:6,rotate:[0,0,90],at:[.14,.4,0],color:C.red},
  {type:'cylinder',radius:.05,height:.28,segments:6,rotate:[0,0,90],at:[.14,.4,0],scale:[-1,1,1],color:C.red}]),
 R('traffic-cone','Traffic Cone','Props','city',[
  {type:'box',size:[.42,.04,.42],at:[0,.02,0],color:C.orange},
  {type:'cylinder',radius:.17,radiusTop:.03,height:.7,segments:10,at:[0,.04,0],color:C.orange},
  {type:'cylinder',radius:.122,radiusTop:.095,height:.12,segments:10,at:[0,.3,0],color:C.white}]),
 R('bus-stop','Bus Stop','Buildings','city',[
  {type:'box',size:[3,.08,1.4],at:[0,2.5,0],color:C.steel},
  {type:'repeat',count:2,step:[2.8,0,0],at:[-1.4,0,-.6],part:{type:'cylinder',radius:.05,height:2.5,segments:6,color:C.steelDark}},
  {type:'box',size:[2.9,2.1,.04],at:[0,1.3,-.62],color:C.glass},
  {type:'box',size:[2.2,.06,.4],at:[0,.48,-.4],color:C.wood},
  {type:'box',size:[.08,2.3,.8],at:[1.46,1.25,-.2],color:C.blue}]),
 R('compact-car','Compact Car','Vehicles','city',[
  {type:'box',size:[1.7,.6,3.9],at:[0,.55,0],color:C.blue},
  {type:'extrude',shape:{points:[[-.78,0],[.78,0],[.65,.55],[-.65,.55]]},path:{line:2,axis:'z'},at:[0,.85,-1.1],color:C.blue},
  {type:'box',size:[1.42,.42,1.7],at:[0,1.13,-.12],color:C.glass},
  {type:'repeat',count:2,step:[0,0,2.5],at:[0,.33,-1.25],part:{type:'repeat',count:2,step:[1.6,0,0],at:[-.8,0,0],part:{type:'cylinder',radius:.33,height:.24,segments:12,rotate:[0,0,90],at:[.12,0,0],color:C.rubber}}},
  {type:'box',size:[1.5,.12,.05],at:[0,.62,1.96],color:C.cream},
  {type:'box',size:[1.5,.12,.05],at:[0,.62,-1.96],color:C.red}]),
 // ---------------------------------------------------------------- Véhicules militaires (tailles réelles, avant vers +Z)
 R('military-truck','Military Truck','Vehicles','military',[
  ...AXLES([-2.9,-1.6,2.9],2.25,.55,.42,C.rubber,C.oliveDark),
  {type:'box',size:[1.9,.35,7.4],at:[0,.8,-.1],color:C.iron},
  {type:'box',size:[2.3,.95,1.1],at:[0,1.45,3.15],color:C.olive},{type:'box',size:[1.9,.55,.04],at:[0,1.45,3.71],color:C.iron},
  {type:'box',size:[2.4,1.5,1.6],at:[0,1.75,1.8],color:C.olive},{type:'box',size:[2.2,.6,.04],at:[0,2.15,2.61],color:C.glass},
  {type:'repeat',count:2,step:[2.42,0,0],at:[-1.21,2.15,1.85],part:{type:'box',size:[.02,.5,.9],color:C.glass}},
  {type:'repeat',count:2,step:[0,0,5.8],at:[0,1.05,-2.9],part:{type:'box',size:[2.55,.08,1.2],color:C.oliveDark}},{type:'box',size:[2.55,.08,1.1],at:[0,1.05,2.9],color:C.oliveDark},
  {type:'box',size:[2.45,.2,4.6],at:[0,1.15,-1.45],color:C.oliveDark},
  {type:'box',size:[2.45,1.25,4.6],at:[0,1.88,-1.45],color:C.canvasGreen},
  {type:'extrude',shape:{circle:1.22,segments:12},path:{line:4.6,axis:'z'},scale:[1,.32,1],at:[0,2.5,-3.75],color:C.canvasGreen},
  {type:'repeat',count:4,step:[0,0,1.5],at:[0,1.88,-3.7],part:{type:'box',size:[2.5,1.3,.06],color:C.oliveDark}},
  {type:'cylinder',radius:.06,height:1.2,segments:6,at:[1.05,1.7,2.55],color:C.iron},
  ...LIGHTS(3.72,1.25,.85,C.cream,[.2,.16,.04])]),
 R('patrol-4x4','Patrol 4x4','Vehicles','military',[
  ...AXLES([-1.5,1.55],1.85,.44,.34,C.rubber,C.khaki),
  {type:'box',size:[2.15,.72,4.9],at:[0,.92,0],color:C.khaki},{type:'box',size:[2.0,.18,1.4],rotate:[6,0,0],at:[0,1.33,1.7],color:C.khaki},
  {type:'box',size:[2.05,.72,2.5],at:[0,1.64,-.4],color:C.khaki},{type:'box',size:[1.85,.4,.04],rotate:[-12,0,0],at:[0,1.68,.86],color:C.glass},
  {type:'repeat',count:2,step:[2.07,0,0],at:[-1.035,1.72,-.2],part:{type:'box',size:[.02,.32,1.5],color:C.glass}},
  {type:'cylinder',radius:.48,height:.22,segments:10,at:[0,2.0,-.5],color:C.sand},{type:'box',size:[.7,.35,.06],at:[0,2.38,-.1],color:C.sand},
  {type:'cylinder',radius:.035,height:.9,segments:6,rotate:[90,0,0],at:[0,2.38,-.4],color:C.iron},{type:'box',size:[.14,.16,.45],at:[0,2.36,-.5],color:C.iron},
  {type:'box',size:[1.5,.3,.05],at:[0,1.05,2.46],color:C.iron},{type:'cylinder',radius:.38,height:.24,segments:12,rotate:[90,0,0],at:[0,1.25,-2.5],color:C.rubber},
  ...LIGHTS(2.47,1.25,.75,C.cream,[.18,.12,.04])]),
 R('rocket-launcher','Rocket Launcher','Vehicles','military',[
  ...AXLES([-2.6,-1.3,2.4],2.3,.52,.4,C.rubber,C.oliveDark),
  {type:'box',size:[1.9,.35,6.8],at:[0,.78,-.1],color:C.iron},
  {type:'box',size:[2.45,1.55,1.7],at:[0,1.62,2.55],color:C.olive},{type:'box',size:[2.2,.62,.04],at:[0,1.98,3.41],color:C.glass},
  {type:'box',size:[2.4,.5,4.2],at:[0,1.2,-1.4],color:C.oliveDark},
  {type:'cylinder',radius:.5,height:.3,segments:10,at:[0,1.45,-1.2],color:C.olive},
  {type:'box',size:[2.1,1.0,3.3],rotate:[-22,0,0],at:[0,2.35,-1.2],color:C.olive},
  {type:'box',size:[1.9,.82,.05],rotate:[-22,0,0],at:[0,2.97,.33],color:C.iron},
  {type:'repeat',count:4,step:[.42,0,0],at:[-.63,2.82,.38],part:{type:'repeat',count:2,step:[0,.32,-.13],part:{type:'cylinder',radius:.12,height:.04,segments:8,rotate:[68,0,0],color:C.rubber}}},
  ...LIGHTS(3.42,1.1,.85,C.cream,[.2,.14,.04])]),
 R('fuel-tanker','Fuel Tanker','Vehicles','military',[
  ...AXLES([-2.9,-1.6,2.6],2.25,.52,.4,C.rubber,C.oliveDark),
  {type:'box',size:[1.9,.35,7.2],at:[0,.78,-.2],color:C.iron},
  {type:'box',size:[2.4,1.5,1.7],at:[0,1.62,2.75],color:C.olive},{type:'box',size:[2.2,.6,.04],at:[0,1.98,3.61],color:C.glass},
  {type:'cylinder',radius:1.0,height:5,segments:14,rotate:[90,0,0],at:[0,2.0,-3.75],color:C.olive},
  {type:'repeat',count:3,step:[0,0,1.6],at:[0,2.0,-3.0],part:{type:'cylinder',radius:1.03,height:.08,segments:14,rotate:[90,0,0],color:C.oliveDark}},
  {type:'repeat',count:2,step:[0,0,1.8],at:[0,3.0,-2.6],part:{type:'cylinder',radius:.22,height:.12,segments:8,color:C.oliveDark}},
  {type:'box',size:[.5,.06,4.6],at:[0,3.02,-1.5],color:C.iron},{type:'box',size:[2.1,.5,.4],at:[0,1.3,-4.0],color:C.oliveDark},
  {type:'box',size:[.8,.2,.25],at:[0,2.0,-3.79],color:C.red},...LIGHTS(3.62,1.1,.85,C.cream,[.2,.14,.04])]),
 R('armored-car','Armored Car','Vehicles','military',[
  ...AXLES([-1.6,1.6],2.3,.56,.42,C.rubber,C.oliveDark),
  {type:'box',size:[2.4,1.05,4.6],at:[0,1.3,-.2],color:C.olive},
  {type:'extrude',shape:{points:[[2.1,.78],[2.75,1.0],[2.55,1.6],[2.1,1.83]]},path:{line:2.4,axis:'x'},at:[-1.2,0,0],color:C.olive},
  {type:'box',size:[1.6,.08,.05],rotate:[-34,0,0],at:[0,1.7,2.33],color:C.glass},
  {type:'box',size:[1.6,.55,1.7],at:[0,2.1,-.5],color:C.oliveDark},{type:'cylinder',radius:.08,height:2.1,segments:8,rotate:[90,0,0],at:[0,2.15,.3],color:C.oliveDark},
  {type:'cylinder',radius:.012,height:1.4,segments:4,at:[-.6,2.38,-1.2],color:C.iron},
  {type:'repeat',count:2,step:[0,0,1.2],at:[1.21,1.5,-1.0],part:{type:'box',size:[.03,.5,.7],color:C.oliveDark}},
  ...LIGHTS(2.74,1.0,.75,C.cream,[.18,.12,.04])]),
 R('attack-helicopter','Attack Helicopter','Vehicles','military',[
  {type:'repeat',count:2,step:[1.6,0,0],at:[-.8,.4,1.6],part:{type:'cylinder',radius:.25,height:.18,segments:10,rotate:[0,0,90],at:[.09,0,0],color:C.rubber}},
  {type:'repeat',count:2,step:[1.6,0,0],at:[-.8,.4,1.6],part:{type:'cylinder',radius:.05,height:.8,segments:5,color:C.iron}},
  {type:'cylinder',radius:.18,height:.12,segments:8,rotate:[0,0,90],at:[.06,.2,-5.6],color:C.rubber},{type:'cylinder',radius:.04,height:1.5,segments:5,at:[0,.2,-5.6],color:C.iron},
  {type:'sphere',radius:1,segments:12,rings:8,squash:[.62,.8,3],at:[0,1.6,.6],color:C.oliveDark},
  {type:'sphere',radius:.5,segments:10,rings:6,squash:[.95,.9,1.5],at:[0,2.05,2.1],color:C.glass},{type:'sphere',radius:.5,segments:10,rings:6,squash:[.95,1,1.4],at:[0,2.25,.9],color:C.glass},
  {type:'cylinder',radius:.38,radiusTop:.16,height:7,segments:8,rotate:[-90,0,0],at:[0,1.85,-1.6],color:C.oliveDark},
  {type:'extrude',shape:{points:[[-8.3,1.8],[-8.9,1.8],[-9.0,3.3],[-8.6,3.3]]},path:{line:.12,axis:'x'},at:[-.06,0,0],color:C.olive},
  {type:'box',size:[2.4,.08,.7],at:[0,2.0,-7.9],color:C.olive},
  {type:'box',size:[3.4,.12,.9],at:[0,1.55,-.2],color:C.olive},
  {type:'repeat',count:2,step:[2.6,0,0],at:[-1.3,1.3,-.7],part:{type:'cylinder',radius:.2,height:1.3,segments:8,rotate:[90,0,0],color:C.iron}},
  {type:'cylinder',radius:.06,height:1,segments:6,rotate:[90,0,0],at:[0,.95,3.3],color:C.iron},{type:'sphere',radius:.22,segments:8,rings:5,at:[0,1.0,3.2],color:C.iron},
  {type:'box',size:[1.1,.55,2.2],at:[0,2.55,-.3],color:C.oliveDark},{type:'cylinder',radius:.12,height:.4,segments:6,at:[0,2.82,0],color:C.iron},
  {type:'cylinder',radius:.25,height:.15,segments:8,at:[0,3.2,0],color:C.steelDark},
  {type:'box',size:[14.6,.05,.42],rotate:[0,15,0],at:[0,3.3,0],color:C.steelDark},{type:'box',size:[14.6,.05,.42],rotate:[0,105,0],at:[0,3.3,0],color:C.steelDark},
  {type:'box',size:[.05,1.6,.2],at:[.2,2.6,-8.7],color:C.iron},{type:'box',size:[.05,.2,1.6],at:[.2,2.6,-8.7],color:C.iron}]),
 R('fighter-jet','Fighter Jet','Vehicles','military',[
  {type:'cylinder',radius:.15,height:.12,segments:8,rotate:[0,0,90],at:[.06,.15,4.6],color:C.rubber},{type:'cylinder',radius:.04,height:1.2,segments:5,at:[0,.15,4.6],color:C.iron},
  {type:'repeat',count:2,step:[3.0,0,0],at:[-1.5,.32,-1.5],part:{type:'cylinder',radius:.32,height:.22,segments:10,rotate:[0,0,90],at:[.11,0,0],color:C.rubber}},
  {type:'repeat',count:2,step:[3.0,0,0],at:[-1.5,.32,-1.5],part:{type:'cylinder',radius:.05,height:1.1,segments:5,color:C.iron}},
  {type:'cylinder',radius:.9,radiusTop:.85,height:9,segments:12,rotate:[90,0,0],at:[0,1.75,-5.2],color:C.slate},
  {type:'cylinder',radius:.85,radiusTop:.04,height:3.6,segments:12,rotate:[90,0,0],at:[0,1.75,3.8],color:C.slate},
  {type:'sphere',radius:.6,segments:10,rings:6,squash:[.75,.7,2.2],at:[0,2.4,2.8],color:C.glass},
  {type:'extrude',shape:{points:[[-1.5,0],[4.6,0],[5.2,5.0],[3.6,5.0]]},path:{line:.14,axis:'y'},at:[0,1.45,0],color:C.slate},
  {type:'extrude',shape:{points:[[-1.5,0],[4.6,0],[5.2,-5.0],[3.6,-5.0]]},path:{line:.14,axis:'y'},at:[0,1.45,0],color:C.slate},
  {type:'extrude',shape:{points:[[-6.4,0],[-5.5,0],[-6.6,2.6],[-7.3,2.6]]},path:{line:.12,axis:'x'},at:[-.06,2.4,0],color:C.slate},
  {type:'extrude',shape:{points:[[5.4,0],[6.6,0],[6.9,2.2],[6.3,2.2]]},path:{line:.1,axis:'y'},at:[0,1.6,0],color:C.slate},
  {type:'extrude',shape:{points:[[5.4,0],[6.6,0],[6.9,-2.2],[6.3,-2.2]]},path:{line:.1,axis:'y'},at:[0,1.6,0],color:C.slate},
  {type:'repeat',count:2,step:[1.7,0,0],at:[-.85,1.55,.4],part:{type:'box',size:[.5,.8,1.6],color:C.steelDark}},
  {type:'cylinder',radius:.7,height:.3,segments:12,rotate:[90,0,0],at:[0,1.75,-5.5],color:C.iron},{type:'box',size:[.12,.08,.3],at:[4.95,1.55,-4.3],color:C.red},{type:'box',size:[.12,.08,.3],at:[-4.95,1.55,-4.3],color:C.green2}]),
 R('patrol-boat','Patrol Boat','Vehicles','military',[
  {type:'extrude',shape:{points:[[-.7,-1.2],[.7,-1.2],[1.6,0],[-1.6,0]]},path:{line:5.5,axis:'z'},taper:[1,.05],at:[0,1.25,0],color:C.steel},
  {type:'extrude',shape:{points:[[-.7,-1.2],[.7,-1.2],[1.6,0],[-1.6,0]]},path:{line:4.3,axis:'z'},taper:[1,.8],rotate:[0,180,0],at:[0,1.25,0],color:C.steel},
  {type:'extrude',shape:{points:[[-1.6,-.04],[1.6,-.04],[1.6,.02],[-1.6,.02]]},path:{line:5.5,axis:'z'},taper:[1,.05],at:[0,1.25,0],color:C.steelDark},
  {type:'extrude',shape:{points:[[-1.6,-.04],[1.6,-.04],[1.6,.02],[-1.6,.02]]},path:{line:4.3,axis:'z'},taper:[1,.8],rotate:[0,180,0],at:[0,1.25,0],color:C.steelDark},
  {type:'box',size:[2.0,1.3,3],at:[0,1.92,-1.2],color:C.steel},{type:'box',size:[1.9,.45,.05],at:[0,2.25,.31],color:C.glass},
  {type:'box',size:[1.6,.7,1.6],at:[0,2.92,-1.5],color:C.steel},{type:'box',size:[1.5,.3,.05],at:[0,3.0,-.69],color:C.glass},
  {type:'cylinder',radius:.05,height:1.6,segments:5,at:[0,3.27,-1.8],color:C.iron},{type:'box',size:[.9,.08,.12],at:[0,4.7,-1.8],color:C.iron},
  {type:'cylinder',radius:.35,height:.4,segments:8,at:[0,1.26,2.3],color:C.steelDark},{type:'cylinder',radius:.06,height:1.2,segments:6,rotate:[90,0,0],at:[0,1.75,2.3],color:C.iron},{type:'box',size:[.6,.4,.06],at:[0,1.8,2.5],color:C.steelDark},
  ...[-1,1].flatMap(x=>[{type:'box',size:[.04,.25,3.95],rotate:[0,x*3.5,0],at:[x*1.4,1.4,-2.25],color:C.steelDark},{type:'box',size:[.04,.25,1.9],rotate:[0,x*-15.5,0],at:[x*1.3,1.4,.9],color:C.steelDark}]),{type:'box',size:[.04,.35,.55],at:[.04,4.6,-2.1],color:C.flag}]),
 // ---------------------------------------------------------------- Véhicules civils
 R('taxi','Taxi','Vehicles','city',[
  ...AXLES([-1.45,1.45],1.7,.34,.24,C.rubber,C.steel),
  {type:'box',size:[1.82,.62,4.6],at:[0,.62,0],color:C.yellow},
  {type:'extrude',shape:{points:[[-.84,0],[.84,0],[.66,.55],[-.66,.55]]},path:{line:2.3,axis:'z'},at:[0,.93,-1.35],color:C.glass},
  {type:'box',size:[1.32,.05,2.15],at:[0,1.5,-.2],color:C.yellow},{type:'box',size:[.5,.2,.22],at:[0,1.62,-.2],color:C.white},
  {type:'repeat',count:8,step:[0,0,.5],at:[.92,.72,-1.75],part:{type:'box',size:[.02,.12,.25],color:C.rubber}},
  ...LIGHTS(2.31,.72,.62,C.cream,[.3,.12,.03]),...LIGHTS(-2.31,.72,.62,C.red,[.35,.12,.03]),{type:'box',size:[1.8,.16,.08],at:[0,.38,2.3],color:C.rubber}]),
 R('police-car','Police Car','Vehicles','city',[
  ...AXLES([-1.45,1.45],1.7,.34,.24,C.rubber,C.steel),
  {type:'box',size:[1.84,.62,4.8],at:[0,.62,0],color:C.white},{type:'box',size:[1.86,.2,4.82],at:[0,.6,0],color:C.blue},
  {type:'extrude',shape:{points:[[-.85,0],[.85,0],[.67,.55],[-.67,.55]]},path:{line:2.4,axis:'z'},at:[0,.93,-1.45],color:C.glass},
  {type:'box',size:[1.34,.05,2.25],at:[0,1.5,-.25],color:C.white},
  {type:'box',size:[1.1,.1,.26],at:[0,1.58,-.1],color:C.rubber},{type:'box',size:[.5,.1,.24],at:[-.27,1.64,-.1],color:C.red2},{type:'box',size:[.5,.1,.24],at:[.27,1.64,-.1],color:C.blue},
  ...LIGHTS(2.41,.72,.62,C.cream,[.3,.12,.03]),...LIGHTS(-2.41,.72,.62,C.red,[.35,.12,.03]),{type:'box',size:[1.6,.3,.1],at:[0,.5,2.45],color:C.rubber}]),
 R('ambulance','Ambulance','Vehicles','city',[
  ...AXLES([-1.9,1.75],1.85,.4,.28,C.rubber,C.steel),
  {type:'box',size:[2.05,2.2,4.4],at:[0,1.55,-.8],color:C.white},{type:'box',size:[1.95,.9,1.2],at:[0,1.05,2.0],color:C.white},
  {type:'box',size:[1.8,.62,.04],rotate:[-28,0,0],at:[0,1.82,1.5],color:C.glass},{type:'repeat',count:2,step:[1.97,0,0],at:[-.985,1.85,1.15],part:{type:'box',size:[.02,.5,.55],color:C.glass}},
  {type:'box',size:[2.07,.25,5.6],at:[0,1.2,-.2],color:C.red2},
  {type:'repeat',count:2,step:[2.08,0,0],at:[-1.04,2.0,-1.3],part:{type:'box',size:[.02,.5,.14],color:C.red2}},{type:'repeat',count:2,step:[2.08,0,0],at:[-1.04,2.0,-1.3],part:{type:'box',size:[.022,.14,.5],color:C.red2}},
  {type:'box',size:[1.4,.12,.3],at:[0,2.71,.9],color:C.rubber},{type:'box',size:[.55,.12,.28],at:[-.35,2.78,.9],color:C.red2},{type:'box',size:[.55,.12,.28],at:[.35,2.78,.9],color:C.blue},
  {type:'box',size:[.02,1.8,.04],at:[0,1.45,-3.01],color:C.steelDark},...LIGHTS(2.61,.95,.7,C.cream,[.28,.12,.03]),...LIGHTS(-3.01,1.0,.85,C.red,[.15,.3,.03])]),
 R('fire-truck','Fire Truck','Vehicles','city',[
  ...AXLES([-3.0,-1.7,2.7],2.25,.52,.4,C.rubber,C.steel),
  {type:'box',size:[2.45,1.7,2.2],at:[0,1.6,3.0],color:C.red2},{type:'box',size:[2.25,.75,.04],at:[0,2.0,4.11],color:C.glass},
  {type:'repeat',count:2,step:[2.47,0,0],at:[-1.235,2.0,3.0],part:{type:'box',size:[.02,.55,1.5],color:C.glass}},
  {type:'box',size:[2.5,1.9,6.2],at:[0,1.75,-1.3],color:C.red2},
  {type:'repeat',count:4,step:[0,0,1.45],at:[1.26,1.6,-3.5],part:{type:'box',size:[.03,1.2,1.2],color:C.steel}},{type:'repeat',count:4,step:[0,0,1.45],at:[-1.26,1.6,-3.5],part:{type:'box',size:[.03,1.2,1.2],color:C.steel}},
  {type:'box',size:[2.52,.15,8.5],at:[0,.95,-.2],color:C.white},
  {type:'repeat',count:2,step:[.8,0,0],at:[-.4,2.85,-1.0],part:{type:'box',size:[.08,.1,7.0],color:C.steel}},{type:'repeat',count:22,step:[0,0,.32],at:[0,2.85,-4.4],part:{type:'box',size:[.8,.05,.05],color:C.steel}},
  {type:'cylinder',radius:.35,height:.3,segments:10,at:[0,2.65,-4.2],color:C.steelDark},
  {type:'box',size:[1.6,.12,.3],at:[0,2.5,3.5],color:C.rubber},{type:'box',size:[.6,.12,.28],at:[-.42,2.56,3.5],color:C.red},{type:'box',size:[.6,.12,.28],at:[.42,2.56,3.5],color:C.orange},
  ...LIGHTS(4.12,1.05,.85,C.cream,[.25,.16,.04]),{type:'box',size:[2.3,.3,.15],at:[0,.65,4.15],color:C.steel}]),
 R('suv','SUV','Vehicles','city',[
  ...AXLES([-1.45,1.5],1.75,.4,.28,C.rubber,C.steel),
  {type:'box',size:[1.92,.8,4.75],at:[0,.85,0],color:C.slate},
  {type:'extrude',shape:{points:[[-.9,0],[.9,0],[.78,.65],[-.78,.65]]},path:{line:3.3,axis:'z'},at:[0,1.25,-2.25],color:C.glass},
  {type:'box',size:[1.58,.06,3.15],at:[0,1.93,-.6],color:C.slate},{type:'repeat',count:2,step:[1.3,0,0],at:[-.65,1.98,-.6],part:{type:'box',size:[.05,.05,2.4],color:C.steelDark}},
  {type:'box',size:[1.9,.2,.12],at:[0,.6,2.4],color:C.steelDark},{type:'box',size:[1.9,.2,.12],at:[0,.6,-2.4],color:C.steelDark},
  ...LIGHTS(2.38,1.0,.65,C.cream,[.3,.12,.03]),...LIGHTS(-2.38,1.05,.7,C.red,[.2,.25,.03])]),
 R('box-truck','Box Truck','Vehicles','city',[
  ...AXLES([-2.6,-1.4,2.4],2.2,.5,.38,C.rubber,C.steel),
  {type:'box',size:[1.9,.35,7.4],at:[0,.75,-.1],color:C.iron},
  {type:'box',size:[2.35,1.75,1.9],at:[0,1.65,2.75],color:C.blue},{type:'box',size:[2.15,.75,.04],at:[0,2.05,3.71],color:C.glass},
  {type:'repeat',count:2,step:[2.37,0,0],at:[-1.185,2.05,2.8],part:{type:'box',size:[.02,.55,1.1],color:C.glass}},
  {type:'box',size:[2.5,2.6,5.4],at:[0,2.35,-1.0],color:C.white},{type:'box',size:[2.52,.6,4.6],at:[0,2.4,-1.0],color:C.orange},
  {type:'box',size:[.03,2.4,.05],at:[0,2.3,-3.71],color:C.steelDark},...LIGHTS(3.72,1.05,.85,C.cream,[.25,.14,.04]),...LIGHTS(-3.71,1.2,1.0,C.red,[.15,.3,.03])]),
 R('garbage-truck','Garbage Truck','Vehicles','city',[
  ...AXLES([-2.5,-1.2,2.5],2.25,.52,.4,C.rubber,C.steel),
  {type:'box',size:[1.9,.35,7.2],at:[0,.78,-.1],color:C.iron},
  {type:'box',size:[2.4,1.7,1.9],at:[0,1.65,2.7],color:C.white},{type:'box',size:[2.2,.72,.04],at:[0,2.05,3.66],color:C.glass},
  {type:'box',size:[2.5,2.4,4.6],at:[0,2.15,-.6],color:C.green2},
  {type:'extrude',shape:{points:[[2.9,.95],[3.9,.95],[3.9,3.0],[2.9,3.35]]},path:{line:2.5,axis:'x'},rotate:[0,180,0],at:[1.25,0,0],color:C.green2},
  {type:'box',size:[2.2,.8,.06],at:[0,1.5,-3.92],color:C.iron},{type:'repeat',count:3,step:[0,.5,0],at:[1.26,1.6,-1.5],part:{type:'box',size:[.03,.1,3.2],color:C.yellow}},
  ...LIGHTS(3.67,1.1,.85,C.cream,[.25,.14,.04]),{type:'box',size:[1.6,.12,.3],at:[0,2.56,2.7],color:C.orange}]),
 R('bicycle','Bicycle','Vehicles','city',[
  {type:'repeat',count:2,step:[0,0,1.05],at:[0,.34,-.52],part:{type:'cylinder',radius:.34,height:.04,segments:16,rotate:[0,0,90],at:[.02,0,0],color:C.rubber}},
  {type:'repeat',count:2,step:[0,0,1.05],at:[0,.34,-.52],part:{type:'cylinder',radius:.05,height:.06,segments:8,rotate:[0,0,90],at:[.03,0,0],color:C.steel}},
  {type:'cylinder',radius:.02,height:.62,segments:5,rotate:[55,0,0],at:[0,.34,-.52],color:C.blue},{type:'cylinder',radius:.02,height:.62,segments:5,rotate:[-30,0,0],at:[0,.38,-.08],color:C.blue},
  {type:'cylinder',radius:.022,height:.58,segments:5,rotate:[90,0,0],at:[0,.88,-.25],color:C.blue},{type:'cylinder',radius:.02,height:.62,segments:5,rotate:[-20,0,0],at:[0,.34,.53],color:C.steel},
  {type:'box',size:[.12,.05,.26],at:[0,.97,-.32],color:C.rubber},{type:'cylinder',radius:.018,height:.24,segments:5,at:[0,.73,-.29],color:C.steel},
  {type:'cylinder',radius:.016,height:.55,segments:5,rotate:[0,0,90],at:[.27,1.02,.33],color:C.steel},{type:'cylinder',radius:.08,height:.04,segments:8,rotate:[0,0,90],at:[.02,.36,-.08],color:C.iron}]),
 R('scooter','Scooter','Vehicles','city',[
  {type:'repeat',count:2,step:[0,0,1.3],at:[0,.24,-.65],part:{type:'cylinder',radius:.24,height:.12,segments:12,rotate:[0,0,90],at:[.06,0,0],color:C.rubber}},
  {type:'box',size:[.4,.12,.75],at:[0,.4,-.05],color:C.cream},{type:'sphere',radius:.32,segments:10,rings:6,squash:[.7,.8,1.4],at:[0,.62,-.55],color:C.red2},
  {type:'box',size:[.32,.12,.55],at:[0,.92,-.52],color:C.rubber},{type:'box',size:[.42,.75,.2],rotate:[-18,0,0],at:[0,.72,.5],color:C.red2},
  {type:'cylinder',radius:.03,height:.42,segments:6,rotate:[-18,0,0],at:[0,1.0,.58],color:C.steel},{type:'cylinder',radius:.02,height:.62,segments:5,rotate:[0,0,90],at:[.31,1.4,.7],color:C.steel},
  {type:'sphere',radius:.07,segments:7,rings:4,at:[0,1.25,.72],color:C.cream}]),
 R('excavator','Excavator','Vehicles','simulation',[
  ...[-1.05,1.05].flatMap(x=>[{type:'box',size:[.55,.1,3.8],at:[x,.75,0],color:C.rubber},{type:'box',size:[.55,.1,3.4],at:[x,.05,0],color:C.rubber},
   ...WHEEL(x,.4,1.7,.36,.55,C.rubber,C.steelDark),...WHEEL(x,.4,-1.7,.36,.55,C.rubber,C.steelDark),...[-.85,0,.85].flatMap(z=>WHEEL(x,.32,z,.27,.5,C.steelDark,C.iron))]),
  {type:'box',size:[1.6,.4,2.6],at:[0,.65,0],color:C.iron},{type:'cylinder',radius:.8,height:.25,segments:12,at:[0,.85,0],color:C.iron},
  {type:'box',size:[2.4,1.0,2.8],at:[0,1.6,-.4],color:C.yellow},{type:'box',size:[2.4,.6,.8],at:[0,1.4,-1.9],color:C.iron},
  {type:'box',size:[.95,1.25,1.1],at:[.65,2.65,.25],color:C.yellow},{type:'box',size:[.9,.95,.04],at:[.65,2.65,.82],color:C.glass},{type:'box',size:[.02,.9,.9],at:[1.13,2.65,.25],color:C.glass},
  {type:'box',size:[.35,.35,3.2],rotate:[-38,0,0],at:[-.35,3.0,1.6],color:C.yellow},
  {type:'box',size:[.3,.3,2.4],rotate:[52,0,0],at:[-.35,3.0,3.6],color:C.yellow},
  {type:'cylinder',radius:.2,height:.5,segments:10,rotate:[0,0,90],at:[-.1,3.95,2.87],color:C.iron},
  {type:'box',size:[.8,.55,.5],rotate:[-20,0,0],at:[-.35,1.86,4.38],color:C.iron},
  {type:'cylinder',radius:.06,height:1.6,segments:6,rotate:[-38,0,0],at:[-.35,2.1,1.1],color:C.steel}]),
 R('cement-mixer','Cement Mixer','Vehicles','simulation',[
  ...AXLES([-2.6,-1.3,2.4],2.25,.52,.4,C.rubber,C.steel),
  {type:'box',size:[1.9,.35,7.2],at:[0,.78,-.2],color:C.iron},
  {type:'box',size:[2.4,1.7,1.9],at:[0,1.65,2.7],color:C.white},{type:'box',size:[2.2,.72,.04],at:[0,2.05,3.66],color:C.glass},
  {type:'cylinder',radius:1.15,radiusTop:.6,height:3.8,segments:14,rotate:[-78,0,0],at:[0,2.35,1.2],color:C.orange},
  {type:'cylinder',radius:1.15,radiusTop:.55,height:1.2,segments:14,rotate:[102,0,0],at:[0,2.35,1.2],color:C.orange},
  {type:'box',size:[.6,.1,1.4],rotate:[25,0,0],at:[0,1.85,-3.6],color:C.steel},{type:'box',size:[1.8,.7,1.0],at:[0,1.3,-3.0],color:C.steelDark},
  ...LIGHTS(3.67,1.1,.85,C.cream,[.25,.14,.04])]),
 R('speedboat','Speedboat','Vehicles','city',[
  {type:'extrude',shape:{points:[[-.4,-.75],[.4,-.75],[1.05,0],[-1.05,0]]},path:{line:3.4,axis:'z'},taper:[1,.05],at:[0,.8,-.4],color:C.white},
  {type:'extrude',shape:{points:[[-.4,-.75],[.4,-.75],[1.05,0],[-1.05,0]]},path:{line:2.4,axis:'z'},taper:[1,.85],rotate:[0,180,0],at:[0,.8,-.4],color:C.white},
  {type:'extrude',shape:{points:[[-.8,-.42],[.8,-.42],[1.07,-.17],[-1.07,-.17]]},path:{line:3.4,axis:'z'},taper:[1,.05],at:[0,.8,-.4],color:C.blue},
  {type:'extrude',shape:{points:[[-.8,-.42],[.8,-.42],[1.07,-.17],[-1.07,-.17]]},path:{line:2.4,axis:'z'},taper:[1,.85],rotate:[0,180,0],at:[0,.8,-.4],color:C.blue},
  {type:'extrude',shape:{points:[[-.98,-.02],[.98,-.02],[.98,.02],[-.98,.02]]},path:{line:3.0,axis:'z'},taper:[1,.08],at:[0,.81,-.4],color:C.woodDark},
  {type:'extrude',shape:{points:[[-.98,-.02],[.98,-.02],[.98,.02],[-.98,.02]]},path:{line:2.3,axis:'z'},taper:[1,.85],rotate:[0,180,0],at:[0,.81,-.4],color:C.woodDark},
  {type:'box',size:[1.6,.45,.05],rotate:[-30,0,0],at:[0,1.0,.75],color:C.glass},
  {type:'repeat',count:2,step:[.8,0,0],at:[-.4,1.0,-.4],part:{type:'box',size:[.55,.35,.5],color:C.cream}},{type:'box',size:[1.6,.3,.55],at:[0,.98,-2.2],color:C.cream},
  {type:'box',size:[.4,.65,.45],at:[0,.95,-3.0],color:C.rubber},{type:'cylinder',radius:.06,height:.6,segments:6,at:[0,.15,-3.0],color:C.rubber}]),
 // ---------------------------------------------------------------- Médiéval / fantasy
 R('stone-wall','Stone Wall','Buildings','medieval',[
  {type:'box',size:['length','height',.8],at:[0,'height/2',0],color:C.stone},
  {type:'repeat',count:'length/0.9',step:[.9,0,0],at:['-length/2+0.25','height+0.25',0],part:{type:'box',size:[.5,.5,.8],color:C.stoneDark}},
  {type:'repeat',count:'length/1.4',step:[1.4,0,0],at:['-length/2+0.7','height*0.35',.41],part:{type:'box',size:[.6,.25,.02],color:C.stoneDark}}],
  [P('length','Longueur (m)',4,1.5,12,.1),P('height','Hauteur (m)',3,1,8,.1)]),
 R('castle-tower','Castle Tower','Buildings','medieval',[
  {type:'cylinder',radius:'radius',radiusTop:'radius*0.92',height:'height',segments:12,color:C.stone},
  {type:'cylinder',radius:'radius*1.12',height:.6,segments:12,at:[0,'height',0],color:C.stoneDark},
  {type:'repeat',count:8,path:{circle:1,radius:'radius*1.05',segments:8},align:true,part:{type:'box',size:[.5,.6,.4],at:[0,'height+0.9',0],color:C.stoneDark}},
  {type:'cylinder',radius:'radius*1.1',radiusTop:0,height:'radius*1.6',segments:12,at:[0,'height+1.2',0],color:C.roof},
  {type:'box',size:[1,2,.1],at:[0,1,'radius-0.02'],color:C.woodDark}],
  [P('height','Hauteur (m)',9,4,20,.5),P('radius','Rayon (m)',2.2,1.2,4,.1)]),
 R('stone-well','Stone Well','Props','medieval',[
  {type:'cylinder',radius:.8,height:.8,segments:12,color:C.stone},
  {type:'cylinder',radius:.62,height:.02,segments:12,at:[0,.8,0],color:'#2c4a5c'},
  {type:'repeat',count:2,step:[1.5,0,0],at:[-.75,.8,0],part:{type:'box',size:[.1,1.4,.1],at:[0,.7,0],color:C.woodDark}},
  {type:'extrude',shape:{points:[[-1.1,0],[1.1,0],[0,.6]]},path:{line:1.2,axis:'z'},at:[0,2.2,-.6],color:C.roof},
  {type:'cylinder',radius:.08,height:1.5,segments:6,rotate:[0,0,90],at:[.75,1.7,0],color:C.wood},
  {type:'cylinder',radius:.14,radiusTop:.16,height:.25,segments:8,at:[0,1.1,0],color:C.woodDark}]),
 R('wooden-cart','Wooden Cart','Vehicles','medieval',[
  {type:'box',size:[1.3,.1,2],at:[0,.75,0],color:C.plank},
  {type:'box',size:[1.3,.4,.06],at:[0,.98,.97],color:C.wood},{type:'box',size:[1.3,.4,.06],at:[0,.98,-.97],color:C.wood},
  {type:'box',size:[.06,.4,2],at:[.62,.98,0],color:C.wood},{type:'box',size:[.06,.4,2],at:[-.62,.98,0],color:C.wood},
  {type:'repeat',count:2,step:[1.5,0,0],at:[-.75,.5,-.2],part:{type:'cylinder',radius:.5,height:.08,segments:12,rotate:[0,0,90],at:[.04,0,0],color:C.woodDark}},
  {type:'repeat',count:2,step:[.7,0,0],at:[-.35,.7,1],part:{type:'box',size:[.06,.06,1.6],at:[0,0,.8],color:C.woodDark}}]),
 R('barrel','Barrel','Props','medieval',[
  {type:'revolve',profile:[[0,0],[.3,0],[.36,.25],[.38,.45],[.36,.65],[.3,.9],[0,.9]],segments:12,color:C.wood},
  {type:'cylinder',radius:.335,height:.04,segments:12,at:[0,.12,0],color:C.iron},
  {type:'cylinder',radius:.335,height:.04,segments:12,at:[0,.74,0],color:C.iron}]),
 R('market-stall','Market Stall','Buildings','medieval',[
  {type:'box',size:[2.4,.1,1.2],at:[0,.9,0],color:C.plank},
  {type:'box',size:[2.3,.8,.06],at:[0,.45,.57],color:C.wood},
  {type:'repeat',count:2,step:[2.3,0,0],at:[-1.15,0,.55],part:{type:'box',size:[.08,2.3,.08],at:[0,1.15,0],color:C.woodDark}},
  {type:'repeat',count:2,step:[2.3,0,0],at:[-1.15,0,-.55],part:{type:'box',size:[.08,2.6,.08],at:[0,1.3,0],color:C.woodDark}},
  {type:'box',size:[2.6,.05,1.5],rotate:[-12,0,0],at:[0,2.45,0],color:C.red},
  {type:'repeat',count:3,step:[.6,0,0],at:[-.6,1.05,0],part:{type:'sphere',radius:.18,segments:7,rings:4,squash:[1,.6,1],color:C.orange}}]),
 R('torch-post','Torch Post','Props','medieval',[
  {type:'cylinder',radius:.06,radiusTop:.05,height:'height',segments:6,color:C.woodDark},
  {type:'cylinder',radius:.1,radiusTop:.13,height:.2,segments:7,at:[0,'height',0],color:C.iron},
  {type:'cylinder',radius:.1,radiusTop:0,height:.35,segments:6,at:[0,'height+0.18',0],color:C.fire}],
  [P('height','Hauteur (m)',1.8,1,3,.1)]),
 R('cottage','Cottage','Buildings','medieval',[
  {type:'box',size:['width',2.6,'depth'],at:[0,1.3,0],color:C.plaster},
  {type:'repeat',count:2,step:['width-0.2',0,0],at:['-width/2+0.1',1.3,'depth/2+0.01'],part:{type:'box',size:[.15,2.6,.05],color:C.woodDark}},
  {type:'box',size:['width',.15,.05],at:[0,2.55,'depth/2+0.02'],color:C.woodDark},
  {type:'extrude',shape:{points:[['-width/2-0.4',0],['width/2+0.4',0],[0,2]]},path:{line:'depth+0.5',axis:'z'},at:[0,2.6,'-depth/2-0.25'],color:'#8c6a3c'},
  {type:'box',size:[1,1.9,.08],at:[0,.95,'depth/2+0.03'],color:C.woodDark},
  {type:'box',size:[.7,.6,.06],at:['width*0.28',1.6,'depth/2+0.03'],color:C.glass},
  {type:'box',size:[.5,1.2,.5],at:['-width*0.28',3.6,0],color:C.stoneDark}],
  [P('width','Largeur (m)',5,3,9,.5),P('depth','Profondeur (m)',4.5,3,8,.5)]),
];
