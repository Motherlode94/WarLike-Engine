// Presentation only: never sort or write the canonical entity array.
const groupOrder=['Joueur','Environnement','Bâtiments','Végétation','Campement','Armurerie','Véhicules','Ennemis','Audio et lumière'];
const groupRank=name=>{const rank=groupOrder.indexOf(name);return rank<0?99:rank};
export const HIERARCHY_VIRTUAL_THRESHOLD=200;
export function parseHierarchyFolds(raw){
 const folds=Object.create(null);let value;try{value=JSON.parse(raw)}catch{return folds}
 if(!value||typeof value!=='object'||Array.isArray(value))return folds;
 for(const [key,expanded] of Object.entries(value))if(typeof expanded==='boolean')folds[key]=expanded;
 return folds;
}
export function hierarchyRows(entities,{folds={},query='',matches=null}={}){
 const byId=new Map(entities.map(object=>[object.id,object])),rawChildren=new Map(),roots=[];
 for(const object of entities){
  if(object.parentId!=null&&object.parentId!==object.id&&byId.has(object.parentId)){
   if(!rawChildren.has(object.parentId))rawChildren.set(object.parentId,[]);
   rawChildren.get(object.parentId).push(object);
  }else roots.push(object);
 }
 // Build a forest iteratively. Even very deep trees and malformed legacy cycles
 // remain inspectable without recursion, repeated ancestor copies or data repair.
 const visited=new Set(),top=[],children=new Map(),parent=new Map(),order=[];
 const visit=root=>{
  const pending=[{object:root,parentId:null}];
  while(pending.length){
   const entry=pending.pop(),object=entry.object;if(visited.has(object.id))continue;
   visited.add(object.id);order.push(object);parent.set(object.id,entry.parentId);
   if(entry.parentId==null)top.push(object);
   else{if(!children.has(entry.parentId))children.set(entry.parentId,[]);children.get(entry.parentId).push(object)}
   const kids=rawChildren.get(object.id)||[];
   for(let i=kids.length-1;i>=0;i--)pending.push({object:kids[i],parentId:object.id});
  }
 };
 roots.forEach(visit);for(const object of entities)if(!visited.has(object.id))visit(object);
 query=String(query).trim().toLocaleLowerCase('fr');
 const matching=new Set(),directMatches=new Set();
 for(let i=order.length-1;i>=0;i--){
  const object=order[i],text=object.name+' '+(object.hierarchyGroup||'')+' '+(Array.isArray(object.tags)?object.tags.join(' '):'');
  const direct=!query||(matches?matches(object):text.toLocaleLowerCase('fr').includes(query));if(direct)directMatches.add(object.id);
  if(direct||matching.has(object.id)){
   matching.add(object.id);if(parent.get(object.id)!=null)matching.add(parent.get(object.id));
  }
 }
 const grouped=new Map();
 for(const object of top){if(!matching.has(object.id))continue;const name=object.hierarchyGroup||'';if(!grouped.has(name))grouped.set(name,[]);grouped.get(name).push(object)}
 const groups=[...grouped].sort(([a],[b])=>groupRank(a)-groupRank(b)||a.localeCompare(b)),rows=[],ids=[];
 for(const [name,objects] of groups){
  if(name){const expanded=!!query||(folds[name]??name!=='Végétation');rows.push({kind:'group',name,count:objects.length,expanded});if(!expanded)continue}
  const pending=objects.slice().reverse().map(object=>({object,depth:0}));
  while(pending.length){
   const {object,depth}=pending.pop();if(!matching.has(object.id))continue;
   rows.push({kind:'object',object,depth});ids.push(object.id);
   if(folds['object:'+object.id]===false&&!query)continue;
   const kids=children.get(object.id)||[];
   for(let i=kids.length-1;i>=0;i--)pending.push({object:kids[i],depth:depth+1});
  }
 }
 return {byId,children,matching,directMatches,groups,rows,ids};
}

export function hierarchyWindow(count,scrollTop,height,rowHeight,overscan=8){
 rowHeight=Math.max(1,rowHeight);height=Math.max(0,height);
 const start=Math.max(0,Math.min(count,Math.floor(Math.max(0,scrollTop)/rowHeight)-overscan));
 const end=Math.min(count,Math.max(start,Math.ceil((Math.max(0,scrollTop)+height)/rowHeight)+overscan));
 return {start,end};
}
