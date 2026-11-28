export const fields={targetId:40,speed:128,stoppingDistance:64};
export function Start(ctx){
 ctx.AI.Set('speed',ctx.fields.speed);
 ctx.AI.Follow(ctx.fields.targetId,ctx.fields.stoppingDistance);
}
