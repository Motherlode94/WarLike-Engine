// Génère examples/warlike-one/warlike-one.scene.json depuis js/core/warlike-one-scene.js.
// Ce fichier s'ouvre dans l'éditeur avec « ↑ Import JSON » (projet 3D). `--check` vérifie qu'il est à jour.
import {readFileSync,writeFileSync} from 'node:fs';
import {createWarlikeOneScene} from '../js/core/warlike-one-scene.js';
import {model3dById} from '../js/assets/real-models-3d.js';
const scene=createWarlikeOneScene('3d');
// Modèles utilisés par la scène → chemin dans WarLike Asset Stores (assets/free) : le jeu WARLIKE ONE les charge sans copier le catalogue.
const models={};for(const e of scene.entities)for(const id of [e.model3dId,e.assetId]){const a=id&&model3dById(id);if(a?.url?.startsWith('./assets/free/'))models[id]=a.url.slice('./assets/free/'.length).replace(/\.glb$/,'')}
const payload={models,version:5,title:'WARLIKE ONE',genre:scene.genre,source:'js/core/warlike-one-scene.js',entities:scene.entities,camera:scene.camera,guide:scene.guide,
 lighting:{hour:21,speed:0,dayNight:false,sunEnabled:true,sunIntensity:.7,ambient:.55}};
const json=JSON.stringify(payload,null,1)+'\n',file=new URL('../examples/warlike-one/warlike-one.scene.json',import.meta.url);
if(process.argv.includes('--check')){if(readFileSync(file,'utf8')!==json)throw Error('warlike-one.scene.json est obsolète : lancer node scripts/build-warlike-one-scene.mjs');console.log('warlike-one.scene.json à jour');}
else{writeFileSync(file,json);console.log('Scène écrite :',scene.entities.length,'objets');}
