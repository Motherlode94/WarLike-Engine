export const spiritProfiles=Object.freeze({ghost:Object.freeze({range:240,threshold:35}),shadow:Object.freeze({range:180,threshold:55}),poltergeist:Object.freeze({range:300,threshold:45})});
export function spiritIntent(config,observation={}){
 if(!config||config.enabled===false)return 'idle';
 const p=Object.hasOwn(spiritProfiles,config.kind)?spiritProfiles[config.kind]:spiritProfiles.ghost;
 const range=Number.isFinite(config.range)?Math.max(0,config.range):p.range;
 if(!Number.isFinite(observation.distance)||observation.distance<0||observation.distance>range)return 'dormant';
 if(observation.visible&&Number.isFinite(observation.sanity)&&observation.sanity<=p.threshold)return 'hunt';
 return observation.noise>.5?'investigate':'manifest';
}
