export function readDetector(config, sources, distanceTo, dt){
 if(!config||config.enabled===false||!Number.isFinite(dt)||dt<=0)return {config,reading:0};
 const battery=Math.max(0,Math.min(100,Number.isFinite(config.battery)?config.battery:100));
 const range=Number.isFinite(config.range)?Math.max(1,config.range):250;
 if(!battery||config.active!==true)return {config,reading:0};
 let reading=0;
 for(const source of sources??[]){if(source?.enabled===false)continue;const d=distanceTo(source);if(Number.isFinite(d)&&d>=0&&d<range){const s=Number.isFinite(source.strength)?Math.max(0,Math.min(1,source.strength)):1;reading=Math.max(reading,s*(1-d/range));}}
 return {config:{...config,battery:Math.max(0,battery-Math.min(dt,.1)*Math.max(0,Number.isFinite(config.drain)?config.drain:1))},reading};
}
