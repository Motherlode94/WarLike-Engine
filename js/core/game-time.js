// @ts-check
/**
 * Unity's Time settings shared by the Play loop and the scripts (Time.timeScale, Time.frameCount,
 * Application.targetFrameRate). The Play loop multiplies each frame's delta by `scale`.
 */
export const gameTime={scale:1,frame:0,targetFrameRate:-1,unscaledDelta:0,unscaledTime:0};
/** @param {number} dt real seconds since the last frame @returns {number} the scaled delta */
export function advanceGameTime(dt){
 const real=Number.isFinite(dt)?Math.max(0,dt):0;gameTime.unscaledDelta=real;gameTime.unscaledTime+=real;gameTime.frame++;
 const scale=Number.isFinite(gameTime.scale)?Math.min(100,Math.max(0,gameTime.scale)):1;
 return real*scale;
}
export function resetGameTime(){gameTime.scale=1;gameTime.frame=0;gameTime.targetFrameRate=-1;gameTime.unscaledDelta=0;gameTime.unscaledTime=0}
