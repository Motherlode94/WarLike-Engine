export function hauntObject(config,observation={}){
 if(!config||config.enabled===false||observation.triggered!==true||!Number.isFinite(observation.distance)||observation.distance<0)return null;
 const range=Number.isFinite(config.range)?Math.max(0,config.range):120;
 if(observation.distance>range||observation.cooldown>0)return null;
 const kind=config.kind??'door';
 if(!['door','mirror','prop'].includes(kind))return null;
 const cooldown=Number.isFinite(config.cooldown)?Math.max(.1,config.cooldown):5;
 return {intent:kind==='door'?'toggleDoor':kind==='mirror'?'reflectionEvent':'moveProp',targetId:config.targetId??null,cooldown};
}
