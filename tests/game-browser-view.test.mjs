import test from 'node:test';
import assert from 'node:assert/strict';
import {state} from '../js/core/state.js';
import {playView,resetPlayView,setPlayView} from '../js/core/play-view.js';
import {detachedGameView,detachedGameViewActive} from '../js/core/game-view-detached.js';
import {pointerState,bindPointerState,resetPointerState} from '../js/core/pointer-state.js';
import {viewportPixelSize} from '../js/core/render-quality.js';
import {createGameBrowserView} from '../js/ui/game-browser-view.js';

// DOM fixture for presentation transitions. Actual layout is checked by the browser suite.
function fixture(t){
 class Element extends EventTarget{
  children=[];
  classList=new Set();
  setAttribute(){}
  focus(){doc.activeElement=this}
  remove(){
   if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(e=>e!==this);
   this.parentNode=null;
  }
  append(e){e.remove();this.children.push(e);e.parentNode=this}
  prepend(e){e.remove();this.children.unshift(e);e.parentNode=this}
  before(e){const p=this.parentNode;p.children.splice(p.children.indexOf(this),0,e);e.parentNode=p}
  replaceWith(e){this.before(e);this.remove()}
 }
 const doc=new EventTarget();
 doc.createElement=doc.createComment=()=>Object.assign(new Element(),{ownerDocument:doc});
 doc.body=doc.createElement();
 doc.body.classList.contains=()=>false;
 const panel=doc.createElement(),viewport=doc.createElement(),anchor=doc.createElement();
 panel.append(viewport);panel.append(anchor);doc.body.append(panel);
 const oldDoc=globalThis.document;
 globalThis.document=doc;
 state.playing=false;playView.preview=false;resetPlayView();resetPointerState();
 detachedGameView.enabled=true;detachedGameView.canvas=doc.createElement();
 const view=createGameBrowserView(viewport,anchor);
 t.after(()=>{
  view.close();state.playing=false;playView.preview=false;resetPlayView();resetPointerState();
  detachedGameView.enabled=false;detachedGameView.canvas=null;
  if(oldDoc===undefined)delete globalThis.document;else globalThis.document=oldDoc;
 });
 return {view,doc,viewport,panel,anchor,Element};
}

test('preview reuses both canvases, keeps the project intact and restores the original dock on Escape',t=>{
 const {view,doc,viewport,panel,anchor}=fixture(t);
 const canvases=[doc.createElement(),doc.createElement()];
 canvases.forEach(c=>viewport.append(c));
 const snapshot=JSON.stringify(state.entities);
 view.open();view.open();
 assert.equal(state.playing,false);
 assert.equal(playView.preview,true);
 assert.equal(detachedGameViewActive(),false);
 assert.equal(viewport.parentNode.id,'gameBrowserView');
 assert.deepEqual(viewport.children,canvases);
 doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 assert.equal(view.active,false);
 assert.equal(detachedGameViewActive(),true);
 assert.equal(playView.preview,false);
 assert.deepEqual(panel.children,[viewport,anchor]);
 assert.equal(doc.activeElement,anchor);
 assert.equal(JSON.stringify(state.entities),snapshot);
});

test('native fullscreen exit restores Scene focus without stopping Play',async t=>{
 const {doc,view,Element}=fixture(t);
 Element.prototype.requestFullscreen=async function(){
  doc.fullscreenElement=this;doc.dispatchEvent(new Event('fullscreenchange'));
 };
 state.playing=true;setPlayView('scene');
 view.open(true);
 assert.equal(playView.mode,'game');
 assert.equal(doc.fullscreenElement.id,'gameBrowserView');
 doc.fullscreenElement=null;doc.dispatchEvent(new Event('fullscreenchange'));
 assert.equal(state.playing,true);
 assert.equal(playView.mode,'scene');
 assert.equal(view.active,false);
 assert.equal(detachedGameViewActive(),true);
});

test('fullscreen denied keeps the browser view usable, Stop restores the workspace',async t=>{
 const {doc,view,Element,viewport,panel}=fixture(t);
 Element.prototype.requestFullscreen=async()=>{throw new Error('denied')};
 view.open(true);await Promise.resolve();
 assert.equal(view.active,true);
 assert.match(viewport.parentNode.children.at(-1).children[0].textContent,/indisponible/);
 state.playing=true;view.sync();
 state.playing=false;view.sync();
 assert.equal(view.active,false);
 assert.equal(viewport.parentNode,panel);
 assert.equal(doc.body.children.length,1);
});

test('resizing in Play keeps the WebGL aspect and pointer coordinates aligned, including HiDPI',t=>{
 const {view,doc}=fixture(t);
 state.playing=true;view.open();
 const canvas=doc.createElement();
 canvas.getBoundingClientRect=()=>({left:0,top:0,width:canvas.clientWidth,height:canvas.clientHeight});
 bindPointerState(canvas);
 for(const [w,h,dpr] of [[1366,768,1],[390,844,3],[844,390,2],[3440,1440,1.25],[3840,2160,2]]){
  canvas.clientWidth=w;canvas.clientHeight=h;
  const buffer=viewportPixelSize(w,h,dpr);
  assert.ok(Math.abs(buffer.width/buffer.height-w/h)<.002);
  canvas.dispatchEvent(Object.assign(new Event('pointerdown'),{button:0,clientX:w*.75,clientY:h*.25}));
  assert.deepEqual([pointerState.screenWidth,pointerState.screenHeight,pointerState.screenX,pointerState.screenY],[w,h,w*.75,h*.25]);
 }
});

test('Escape releases pointer lock first and a project switch restores the viewport',t=>{
 const {view,doc,viewport,panel}=fixture(t);
 detachedGameView.enabled=false;
 view.open();
 doc.pointerLockElement=viewport;
 doc.dispatchEvent(Object.assign(new Event('keydown'),{key:'Escape'}));
 assert.equal(view.active,true);
 doc.pointerLockElement=null;
 doc.dispatchEvent(new Event('warlike:project'));
 assert.equal(view.active,false);
 assert.equal(viewport.parentNode,panel);
 assert.equal(detachedGameView.enabled,false);
});
