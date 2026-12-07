// WarLike Originals · Kit 2: original low-poly models (CC0), written as procedural recipes
// (warlike.procedural.v1, docs/procedural-models.md). Each recipe is in metres, Y up, base on the ground.
// scripts/assets/build-warlike-originals.mjs turns them into GLB files, catalog entries and editable recipes.
const R=(id,name,category,theme,parts,params=[],seed=1)=>({id,name,category,theme,recipe:{schema:'warlike.procedural.v1',name,category,seed,params,parts}});
const P=(id,label,value,min,max,step)=>({id,label,value,min,max,step});
// Palette (sRGB): earthy, readable from far, never pure black.
const C={bark:'#6b4a2b',barkDark:'#4f3720',leaf:'#4f8f3a',leafDark:'#2f6b35',leafLight:'#79b04a',pine:'#2e5f3e',rock:'#8a8d8f',rockDark:'#6d7073',wood:'#a0703f',woodDark:'#7a5230',plank:'#b98a52',
 canvas:'#c9b98a',canvasGreen:'#5e6b3c',olive:'#5b6337',oliveDark:'#424a2a',sand:'#c2a878',khaki:'#a39468',steel:'#6f7780',steelDark:'#4c535b',concrete:'#a7a59d',concreteDark:'#85837c',
 red:'#b3402f',orange:'#e07b2e',white:'#e8e6df',yellow:'#e0b832',glass:'#7fa6c2',roof:'#7b3b2e',roofGrey:'#5d6168',brick:'#a65e45',plaster:'#e3d6b8',stone:'#9a958a',stoneDark:'#77736a',
 iron:'#3f4247',fire:'#f2a03a',ember:'#d8562a',flag:'#9c2f2f',blue:'#3d6fa3',rubber:'#2c2e31',cream:'#efe3c6'};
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
