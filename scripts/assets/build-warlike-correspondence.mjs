#!/usr/bin/env node
// Correspondence between the 3D WarLike Originals (this repository) and the 2D WarLike Originals of the
// Asset Store (ids free-wlo2d-…, made by scripts/originals2d there). Nothing is renamed or removed on
// either side: this table says which 2D asset and which 3D model are the same thing, and what is missing.
// Usage: node scripts/assets/build-warlike-correspondence.mjs [--check]
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {warlikeCreatureModels3d} from '../../js/assets/warlike-creatures.js';
import {warlikeCreatureSprites2d} from '../../js/assets/warlike-creatures-2d.js';
import {warlikeMilitaryModels3d} from '../../js/assets/warlike-military.js';
const root=join(dirname(fileURLToPath(import.meta.url)),'..','..'),check=process.argv.includes('--check');
const snapshot=JSON.parse(readFileSync(join(root,'scripts/assets/warlike-originals-2d-ids.json'),'utf8')),known=new Set(snapshot.ids),has=id=>known.has(id)?id:null;
// Slimes: the 2D set has ten elements × three stages (1 bébé, 2 adulte, 3 ancien); the 3D set has one model per element.
export const ELEMENT_2D={fire:'feu',water:'eau',earth:'terre',wind:'vent',lightning:'foudre',ice:'glace',poison:'poison',light:'lumiere',dark:'ombre',nature:'nature'};
// Armies: the 2D set names the country that inspired each army; the 3D set uses the fictional army.
export const ARMY_2D={fluvia:'congo',hexa:'france',coalition:'usa',boreal:'russie',jade:'chine',steppe:'ukraine',akatsu:'japon'};
export const ROLE_2D={rifleman:'fusilier',heavy:'fusilier-lourd',officer:'officier',commander:'commandant',scout:'eclaireur',marksman:'tireur-elite',medic:'medecin',engineer:'sapeur',special:'forces-speciales',crew:'tankiste',pilot:'pilote',antitank:'antichar',antiair:'antiaerien',logistics:'logisticien'};
const ENV_2D={forest:'foret',desert:'desert',urban:'urbain',winter:'hiver'};
const rows=[],used=new Set(),pair=(row)=>{for(const id of row.sprite2d||[])used.add(id);rows.push({...row,status:row.model3d&&row.sprite2d?.length?'paired':row.model3d?'3d-only':'2d-only'})};
for(const e of warlikeCreatureModels3d.filter(e=>e.category==='Monsters')){const slime=e.taxonomy.family==='slime',el=ELEMENT_2D[e.taxonomy.element],elemental=slime&&e.taxonomy.tier==='elemental'&&el;
 const sprite2d=elemental?[2,1,3].map(stage=>has('free-wlo2d-slime-adventure-slime-'+el+'-'+stage)).filter(Boolean):[];
 pair({collection:'slime-adventure',family:e.taxonomy.family,key:e.taxonomy.family+'/'+e.id.replace('warlike-creature-',''),name:e.name,model3d:e.id,rendered2d:warlikeCreatureSprites2d.filter(s=>s.model3dId===e.id).map(s=>s.id),sprite2d,
  note:elemental?'Le modèle 3D correspond au stade 2 (adulte) ; les stades 1 (bébé) et 3 (ancien) n\'existent qu\'en 2D.':slime?'Espèce sans équivalent dans la collection 2D dessinée.':'Famille sans collection 2D dessinée à ce jour : la fiche identity.json sert de référence.'})}
for(const e of warlikeMilitaryModels3d.filter(e=>e.category==='Characters')){const country=ARMY_2D[e.taxonomy.faction],role=ROLE_2D[e.taxonomy.role],home=!e.id.endsWith('-'+e.taxonomy.variant);
 const id=country&&role?has('free-wlo2d-military-'+country+'-'+(home?role:'fusilier-'+ENV_2D[e.taxonomy.variant])):null;
 pair({collection:'military',key:'military/'+e.taxonomy.faction+'/'+e.taxonomy.role+(home?'':'/'+e.taxonomy.variant),name:e.name,model3d:e.id,sprite2d:id?[id]:[],
  note:id?'':role?'Pas de sprite 2D pour cette tenue.':'Rôle absent de la collection 2D (infanterie légère, soutien).'})}
for(const id of snapshot.ids)if(!used.has(id)&&/^free-wlo2d-(military-|slime-adventure-slime-)/.test(id))pair({collection:id.includes('military')?'military':'slime-adventure',key:'2d/'+id.replace('free-wlo2d-',''),name:id,model3d:null,sprite2d:[id],
 note:id.includes('-radio')?'Opérateur radio : pas de modèle 3D dédié (en 3D, l\'éclaireur porte la radio).':id.includes('fusilier-')?'Tenue d\'environnement sans modèle 3D : la tenue d\'origine de cette armée est celle-ci en 3D, ou la palette s\'applique par materialPalettes.':'Sprite 2D sans modèle 3D.'});
const table={schema:'warlike.originals-correspondence.v1',note:'Aucun identifiant n\'est renommé ni supprimé. « paired » : même sujet en 2D et en 3D. rendered2d : sprites rendus depuis le modèle 3D (ce dépôt). sprite2d : sprites dessinés de l\'Asset Store.',
 source2d:snapshot.source,elements:ELEMENT_2D,armies:ARMY_2D,roles:ROLE_2D,counts:Object.fromEntries(['paired','3d-only','2d-only'].map(s=>[s,rows.filter(r=>r.status===s).length])),rows};
const json=JSON.stringify(table,null,1)+'\n';
const count=(collection,status)=>rows.filter(r=>r.collection===collection&&r.status===status).length,list=(collection,status)=>rows.filter(r=>r.collection===collection&&r.status===status);
const md=`# WarLike Originals · Correspondance 2D ↔ 3D

Généré par \`scripts/assets/build-warlike-correspondence.mjs\` — ne pas modifier à la main. Table complète : \`assets/free/warlike/correspondence.json\`.

Les collections 2D dessinées (identifiants \`free-wlo2d-…\`, Asset Store) et les collections 3D (ce dépôt) gardent chacune leurs identifiants. **Rien n'est renommé ni supprimé.** Cette table dit quels identifiants désignent le même sujet, et ce qui manque d'un côté ou de l'autre.

Référence 2D : ${snapshot.source}. ${snapshot.ids.length} identifiants relevés.

| Collection | Appariés | 3D seulement | 2D seulement |
|---|---|---|---|
| Slime Adventure (slimes, gobelins, squelettes) | ${count('slime-adventure','paired')} | ${count('slime-adventure','3d-only')} | ${count('slime-adventure','2d-only')} |
| Militaire | ${count('military','paired')} | ${count('military','3d-only')} | ${count('military','2d-only')} |

## Règles de correspondance

**Slimes.** 2D : \`free-wlo2d-slime-adventure-slime-<élément>-<stade>\`, dix éléments, trois stades (1 bébé, 2 adulte, 3 ancien). 3D : \`warlike-creature-<element>-slime\`, un modèle par élément, équivalent du **stade 2**.

| Élément 3D | Élément 2D | Modèle 3D | Sprites 2D (stades 2, 1, 3) |
|---|---|---|---|
${list('slime-adventure','paired').map(r=>`| ${r.key.split('/')[1].replace('-slime','')} | ${ELEMENT_2D[r.key.split('/')[1].replace('-slime','')]} | \`${r.model3d}\` | ${r.sprite2d.map(i=>'`'+i.replace('free-wlo2d-slime-adventure-','')+'`').join(', ')} |`).join('\n')}

Les couleurs de corps des dix slimes élémentaires 3D sont celles de la collection 2D (\`ELEMENTS\` de \`scripts/originals2d/slimes.py\`).

Slimes 3D sans équivalent 2D : ${list('slime-adventure','3d-only').filter(r=>r.family==='slime').map(r=>'`'+r.model3d.replace('warlike-creature-','')+'`').join(', ')}.

Autres familles, en 3D seulement pour l'instant : ${list('slime-adventure','3d-only').filter(r=>r.family!=='slime').map(r=>'`'+r.model3d.replace('warlike-creature-','')+'`').join(', ')||'aucune'}.

**Militaire.** 2D : \`free-wlo2d-military-<pays>-<rôle>\`. 3D : \`warlike-military-<armée>-<rôle>[-<environnement>]\`.

| Armée 3D | Pays 2D | | Rôle 3D | Rôle 2D |
|---|---|---|---|---|
${Object.entries(ROLE_2D).map(([r3,r2],i)=>{const a=Object.entries(ARMY_2D)[i];return `| ${a?a[0]:''} | ${a?a[1]:''} | | ${r3} | ${r2} |`}).join('\n')}

- Tenues d'environnement : \`…-rifleman-<forest\\|desert\\|urban\\|winter>\` ↔ \`…-fusilier-<foret\\|desert\\|urbain\\|hiver>\`. En 3D, la tenue d'origine de l'armée n'a pas de suffixe.
- 3D sans 2D : infanterie légère (\`light\`) et soutien (\`support\`).
- 2D sans 3D : l'opérateur radio (\`radio\`), et pour chaque armée la tenue d'environnement qui est sa tenue d'origine en 3D.

## Écarts à traiter

- Slimes : les stades 1 et 3 n'existent qu'en 2D ; ${list('slime-adventure','3d-only').filter(r=>r.family==='slime').length} espèces n'existent qu'en 3D.
- Les sprites « rendus » (\`warlike-creature-side-…\`, \`warlike-creature-iso-…\`) sont des vues du modèle 3D ; ils ne remplacent pas les sprites dessinés et animés de la collection 2D.
- Gobelins et squelettes : aucune version 2D dessinée à ce jour. Leur référence commune est \`assets/free/warlike/creatures/identity.json\` (proportions en mètres, couleurs, équipement, clips).
`;
const outputs=[[join(root,'assets/free/warlike/correspondence.json'),json],[join(root,'docs/warlike-originals-correspondence.md'),md]],stale=[];
for(const [file,content] of outputs){if(check){if(!existsSync(file)||readFileSync(file,'utf8')!==content)stale.push(file)}else writeFileSync(file,content)}
if(stale.length){console.error('À régénérer : '+stale.join(', '));process.exit(1)}
if(!check)console.log(JSON.stringify(table.counts));
