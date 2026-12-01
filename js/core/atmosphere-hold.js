// The first moments of the canvas of a built 2D game (exported, or played from the site).
// Measured in Firefox 149 on the 2D showcase, full screen, each start on a page loaded afresh:
//   · post-processing through the canvas path (filters and blends) from the start, after 45 images
//     without atmosphere: 12 to 14 images per second for the whole session, the scene alone slow too
//     (10 to 13 ms of script instead of 5) — twice, the same;
//   · the same canvas path only after 300 images: the scene alone at 60, the atmosphere at 29;
//   · the layers of the page from the first image: the scene alone at 60, the atmosphere at 29;
//   · sky and fog without post-processing: 60.
// With the two rules below, measured there in a game launched as a player does: the scene alone at 60, the
// whole atmosphere at 42 to 47 (10 to 14 before).
// So the canvas of a game must not see the canvas path of the post-processing while it is young; why
// is not established (the browser seems to settle, in its first seconds, on how it will draw that
// canvas). Edge and Chrome, measured on the same machine, hold 60 whatever the start.
// Two rules for a built game, none for the editor (its canvas lives long before a scene is played):
//   · its first images are drawn without the atmosphere, while its sprites load (the hold below);
//   · while its canvas is young, its post-processing goes through the layers of the page whenever it
//     can (canvasYoung2d, read by atmosphere-2d.js).
export const HOLD_MIN=45,HOLD_MAX=360;
const hold={frames:0,done:false};let least=HOLD_MIN;
// Another number of images to hold back (the in-game benchmark tries several).
export const setAtmosphereHold2d=frames=>{least=Math.max(0,Math.round(Number(frames)||0))};
// How many images were held back, and whether it is over.
export const atmosphereHold2d=()=>({...hold});
export const atmosphereHoldOpen2d=()=>!hold.done;
// Once per image of the 2D renderer while the hold is open. build: a built game (exported, or the
// player page); loading: sprite pictures asked for and not loaded yet. True: draw this image
// without the atmosphere. At least HOLD_MIN images, then as long as sprites load, HOLD_MAX at most.
export function holdAtmosphere2d(build,loading=0){
 if(hold.done)return false;
 if(!build||hold.frames>=least&&(!(loading>0)||hold.frames>=Math.max(least,HOLD_MAX))){hold.done=true;return false}
 hold.frames++;return true;
}
export const resetAtmosphereHold2d=()=>{hold.frames=0;hold.done=false;least=HOLD_MIN};
// How long the canvas of a built game counts as young: both a number of images and a time, since which of the
// two the browser goes by is not known (300 images in five seconds were enough where measured).
export const YOUNG_FRAMES=360,YOUNG_MS=6000;
const age={frames:0,since:null,old:false};
// Once per image of the 2D renderer. build: a built game; now: the time of the image, in milliseconds.
export function canvasYoung2d(build,now){
 if(age.old)return false;
 if(!build){age.old=true;return false}
 if(age.since===null)age.since=now;
 if(++age.frames>YOUNG_FRAMES&&now-age.since>=YOUNG_MS){age.old=true;return false}
 return true;
}
export const resetCanvasAge2d=()=>{age.frames=0;age.since=null;age.old=false};
