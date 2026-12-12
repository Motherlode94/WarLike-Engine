// @ts-check
// What the running game lends to scripts, so that script-api-unity.js does not import the play session (no import
// cycle). The editor and the exported player register `quit`; everything else is read by the code that owns it.
// Neutral defaults: a project that never touches these keeps the behaviour it always had.
export const scriptHost={
 /** The built-in pause menu answers Escape (Unity has none: a game that handles Escape itself turns it off). */
 builtInPause:true,
 /** Ends Play (editor) or returns to the game menu (exported player). Registered by play-session.js. @type {(()=>void)|null} */
 quit:null,
 /** Analog sticks after the dead zone, per pad index: [leftX, leftY, rightX, rightY] in -1..1 (browser axes, Y down).
  *  Written by pollGamepadInput; empty without a connected pad. @type {Record<number,number[]>} */
 gamepadAxes:{}
};
/** Back to the defaults at each Play and each Stop: a setting made by one run never leaks into the next. */
export const resetScriptHost=()=>{scriptHost.builtInPause=true;scriptHost.gamepadAxes={}};
