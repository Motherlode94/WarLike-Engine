// Stateless graph definition; each instance owns its execution cursor.
export const TreeStatus=Object.freeze({SUCCESS:'success',FAILURE:'failure',RUNNING:'running'});
export function createBehaviorTree(root,{action=()=>TreeStatus.FAILURE,condition=()=>false}={}){
 const tree=structuredClone(root),seen=new Set(),cursor=new Map();
 function validate(node,depth){if(!node||typeof node.id!=='string'||!node.id||seen.has(node.id)||depth>32||seen.size>=512)throw Error('Invalid tree node');seen.add(node.id);
 if(['sequence','selector'].includes(node.kind)){if(!Array.isArray(node.children)||!node.children.length)throw Error('Missing children');for(const c of node.children)validate(c,depth+1)}
 else if(node.kind==='invert'){validate(node.child,depth+1)}
 else if(!['action','condition'].includes(node.kind)||typeof node.key!=='string')throw Error('Invalid leaf');}
 validate(tree,0);
 function visit(node,context){
 if(node.kind==='condition')return condition(node.key,context)?TreeStatus.SUCCESS:TreeStatus.FAILURE;
 if(node.kind==='action'){const s=action(node.key,context);if(!Object.values(TreeStatus).includes(s))throw Error('Invalid tree status');return s}
 if(node.kind==='invert'){const s=visit(node.child,context);return s===TreeStatus.RUNNING?s:s===TreeStatus.SUCCESS?TreeStatus.FAILURE:TreeStatus.SUCCESS}
 const sequence=node.kind==='sequence';
 for(let i=cursor.get(node.id)||0;i<node.children.length;i++){const s=visit(node.children[i],context);if(s===TreeStatus.RUNNING){cursor.set(node.id,i);return s}if(sequence?s===TreeStatus.FAILURE:s===TreeStatus.SUCCESS){cursor.delete(node.id);return s}}
 cursor.delete(node.id);return sequence?TreeStatus.SUCCESS:TreeStatus.FAILURE;
 }
 let busy=false;
 return {tick(context){if(busy)throw Error('Reentrant tree');busy=true;try{const s=visit(tree,context);if(s!==TreeStatus.RUNNING)cursor.clear();return s}finally{busy=false}},reset(){if(busy)throw Error('Reentrant tree');cursor.clear()}};
}
