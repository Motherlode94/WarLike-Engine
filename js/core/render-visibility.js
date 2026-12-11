// @ts-check
/**
 * Which objects the renderers really drew, by any camera (the Scene view included, as in Unity), frame by frame:
 * what Animator.cullingMode needs. The 3D renderer marks an object once it passed frustum culling (drawn, or casting a
 * shadow into the view); the 2D renderer marks the sprites that meet the camera's view. A frame may be drawn in two
 * passes (Scene and Game view): the same timestamp is one frame.
 * Before any frame has been drawn (first frame of Play, tests, headless export), everything counts as visible.
 */
let frame=0,lastNow=NaN;
const seen=new WeakMap();
/** Called by a renderer at the start of a frame; a second pass with the same timestamp is the same frame. @param {number} now */
export function beginVisibilityFrame(now){if(now!==lastNow){lastNow=now;frame++}}
/** @param {object} o */
export function markRendered(o){if(o&&typeof o==='object')seen.set(o,frame)}
/**
 * Drawn in the last frame drawn. The animation reads it before the next frame is drawn (one frame of lag, as Unity's
 * culling); a renderer that skips frames (paused editor, hidden tab) leaves the last answer standing.
 * @param {object} o
 */
export function renderedRecently(o){if(frame===0)return true;const f=seen.get(o);return f!==undefined&&f>=frame}
export function resetRenderVisibility(){frame=0;lastNow=NaN}
