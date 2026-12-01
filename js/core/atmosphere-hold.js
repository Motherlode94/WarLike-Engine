// The first images of a built 2D game are drawn without its atmosphere (Sky, Weather, Volume),
// while its sprites load.
// Measured in Firefox 149 on the 2D showcase, full screen: when the sky and the post-processing
// are drawn from the very first image, before the sprites are there, the whole session stays at
// 13 images per second, the scene alone included; when they come in once the scene is drawn, the
// scene alone runs at 60 and the whole atmosphere at 30. Why is not established — the browser
// seems to judge a canvas on its first images. Edge and Chrome, measured on the same machine, hold
// 60 either way. The editor is not concerned: its canvas lives long before a scene is played.
export const HOLD_MIN=45,HOLD_MAX=360;
const hold={frames:0,done:false};
// How many images were held back, and whether it is over.
export const atmosphereHold2d=()=>({...hold});
export const atmosphereHoldOpen2d=()=>!hold.done;
// Once per image of the 2D renderer while the hold is open. build: a built game (exported, or the
// player page); loading: sprite pictures asked for and not loaded yet. True: draw this image
// without the atmosphere. At least HOLD_MIN images, then as long as sprites load, HOLD_MAX at most.
export function holdAtmosphere2d(build,loading=0){
 if(hold.done)return false;
 if(!build||hold.frames>=HOLD_MIN&&(!(loading>0)||hold.frames>=HOLD_MAX)){hold.done=true;return false}
 hold.frames++;return true;
}
export const resetAtmosphereHold2d=()=>{hold.frames=0;hold.done=false};
