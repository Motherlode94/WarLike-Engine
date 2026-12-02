// @ts-check
// The 2D collision backend used by moveBody2d while Play runs on Rapier 2D (scripts' Move, moving
// platforms). Without one, moveBody2d uses the built-in WarLike sweep.
/** @type {{owner:any,owns:(o:any)=>boolean,move:(o:any,dx:number,dy:number,options:any)=>any}|null} */
let backend=null;
export const collisionBackend2d=()=>backend;
/** @param {{owner:any,owns:(o:any)=>boolean,move:(o:any,dx:number,dy:number,options:any)=>any}} next */
export function installCollisionBackend2d(next){backend=next}
/** @param {any} owner */
export function releaseCollisionBackend2d(owner){if(backend?.owner===owner)backend=null}
