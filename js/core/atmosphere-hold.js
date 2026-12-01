// The first images of a built 2D game are drawn without its atmosphere (Sky, Weather, Volume),
// while its sprites load.
// Measured in Firefox 149 on the 2D showcase, full screen: when the sky and the post-processing
// are drawn from the very first image, before the sprites are there, the whole session stays at
// 13 images per second, the scene alone included; when they come in once the scene is drawn, the
// scene alone runs at 60 and the whole atmosphere at 30. Why is not established — the browser
// seems to judge a canvas on its first images. Edge and Chrome, measured on the same machine, hold
// 60 either way. The editor is not concerned: its canvas lives long before a scene is played.
// Measured afterwards in that Firefox: holding 45 images back does NOT bring the good case (10 images
// per second, the scene alone at 13 ms). Kept while the in-game benchmark looks for the start that
// does (play.html?…&bench=1&start=matrix), which may well be something else than a longer hold.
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
