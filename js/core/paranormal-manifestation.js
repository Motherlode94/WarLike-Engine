export function stepManifestation(state,dt,config={}){
 if(config.enabled===false||!Number.isFinite(dt)||dt<=0)return {state,event:null};
 const interval=Number.isFinite(config.interval)?Math.max(.1,config.interval):10;
 const elapsed=(Number.isFinite(state?.elapsed)?Math.max(0,state.elapsed):0)+Math.min(dt,.1);
 const index=Number.isSafeInteger(state?.index)&&state.index>=0?state.index:0;
 const kinds=['knock','whisper','flicker','apparition'];
 if(elapsed<interval)return {state:{elapsed,index},event:null};
 return {state:{elapsed:elapsed-interval,index:(index+1)%kinds.length},event:kinds[index%kinds.length]};
}
