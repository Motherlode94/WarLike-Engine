import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultTilemap2d,cellCenter2d,tileAt,renderTilemap2d} from '../js/core/tilemap-2d.js';
import {isoFindPath2d,placeOnIso2d,isoHeightAt2d,foot2d} from '../js/core/isometric-2d.js';
import {isoCell2d,isoEdgeHeight2d,isoStepAllowed2d,isoSurfaceHeight2d,isoPickTop2d,isoTopCorners2d,editIsoHeight2d,prepareIsoHeights2d,isoHeightEdgeBoxes2d,isoHasHeights2d,isoRevealers2d,isoOccludes2d,isoLevelHeight2d} from '../js/core/iso-heights-2d.js';
import {isoCellBoxes2d} from '../js/core/isometric-2d.js';
import {moveBody2d} from '../js/core/physics-2d.js';
import {sortRenderers2d,ySortDepth2d} from '../js/core/sprite-2d-unity.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

// 8 × 8 isometric grass map. Columns 4–7 are a plateau (level 1); a stair at 3,2 rises towards SE (column + 1).
const map=({heights=true}={})=>{const t={id:1,name:'Carte',type:'tilemap',x:0,y:0,w:512,h:256,visible:true,tilemap2d:{...defaultTilemap2d(),columns:8,rows:8,layout:'isometric',cells:{}}};
 for(let c=0;c<8;c++)for(let r=0;r<8;r++)t.tilemap2d.cells[c+','+r]='grass';
 if(heights){t.tilemap2d.heights={};for(let c=4;c<8;c++)for(let r=0;r<8;r++)t.tilemap2d.heights[c+','+r]=1;t.tilemap2d.stairs={'3,2':'SE'}}
 return t};
const at=(t,c,r)=>cellCenter2d(t.tilemap2d,0,0,c,r);
const cells=(t,path)=>path.map(p=>{for(let c=0;c<8;c++)for(let r=0;r<8;r++){const q=at(t,c,r);if(Math.abs(q.x-p.x)<1e-6&&Math.abs(q.y-p.y)<1e-6)return c+','+r}return '?'});

test('ISO.09 — maps without heights are unchanged (paths, steps)', () => {
 const t=map({heights:false});
 assert.equal(isoHasHeights2d(t.tilemap2d),false);
 assert.equal(isoStepAllowed2d(t.tilemap2d,1,1,1,1),true);
 const path=isoFindPath2d(t,at(t,0,0),at(t,5,3));
 assert.equal(path.length,6);// 3 diagonal + 2 straight steps, as before
 assert.equal(isoHeightAt2d([t],at(t,5,5).x,at(t,5,5).y),0);
});

test('ISO.09 — steps: same level, a stair from its foot or its top, never its sides or a cliff', () => {
 const m=map().tilemap2d;
 assert.deepEqual(isoCell2d(m,3,2),{height:0,stair:'SE'});
 assert.equal(isoEdgeHeight2d(m,3,2,'SE'),1);assert.equal(isoEdgeHeight2d(m,3,2,'NW'),0);assert.equal(isoEdgeHeight2d(m,3,2,'NE'),null);
 assert.equal(isoStepAllowed2d(m,3,3,1,0),false,'cliff 0 → 1');
 assert.equal(isoStepAllowed2d(m,2,2,1,0),true,'foot of the stair');
 assert.equal(isoStepAllowed2d(m,3,2,1,0),true,'top of the stair onto the plateau');
 assert.equal(isoStepAllowed2d(m,4,2,-1,0),true,'down from the plateau');
 assert.equal(isoStepAllowed2d(m,3,1,0,1),false,'side of the stair');
 assert.equal(isoStepAllowed2d(m,4,4,1,1),true,'diagonal on the plateau');
 assert.equal(isoStepAllowed2d(m,3,4,1,1),false,'diagonal over the cliff');
});

test('ISO.09 — the surface rises along the stair; paths climb it', () => {
 const t=map();
 const foot=at(t,3,2),s=32;// ground centre of the stair: half way up
 assert.ok(Math.abs(isoSurfaceHeight2d(t,foot.x,foot.y)-.5)<1e-9);
 assert.ok(isoSurfaceHeight2d(t,foot.x+s*.8,foot.y+s*.4)>.85,'towards SE it is near the top');
 assert.equal(isoHeightAt2d([t],at(t,6,6).x,at(t,6,6).y),1);
 const path=isoFindPath2d(t,at(t,1,5),at(t,6,5));
 const route=cells(t,path);
 assert.ok(route.includes('2,2')&&route.includes('3,2')&&route.includes('4,2'),'through the stair: '+route.join(' '));
 for(let i=1;i<route.length;i++){const [a,b]=[route[i-1],route[i]].map(k=>k.split(',').map(Number));assert.ok(isoStepAllowed2d(t.tilemap2d,a[0],a[1],b[0]-a[0],b[1]-a[1]),route[i-1]+' → '+route[i])}
});

test('ISO.09 — picking the drawn top, placing on it, height brushes', () => {
 const t=map(),lh=isoLevelHeight2d(t.tilemap2d);assert.equal(lh,16);
 // Screen point at the middle of the raised top of 5,5: the plateau cell, not the ground cell behind it.
 const c=at(t,5,5),top=isoPickTop2d(t,c.x,c.y-lh);assert.deepEqual([top.col,top.row,top.height],[5,5,1]);
 assert.deepEqual(tileAt(t,c.x,c.y-lh),{col:5,row:5,key:'5,5'});
 // A sprite dropped there (drawn foot = ground foot − lift) stands on the plateau cell.
 const o={id:9,type:'object',x:c.x-12,y:c.y-lh-40,w:24,h:40};
 const placed=placeOnIso2d(o,[t,o]);assert.deepEqual([placed.col,placed.row,placed.height],[5,5,1]);
 assert.deepEqual([foot2d(o).x,foot2d(o).y],[c.x,c.y]);
 // Brushes: raise, lower, stairs (same direction again removes it).
 const e=map({heights:false}),before=e.tilemap2d.revision||0;
 assert.ok(editIsoHeight2d(e,2,2,'raise'));assert.ok(editIsoHeight2d(e,2,2,'raise'));assert.equal(isoCell2d(e.tilemap2d,2,2).height,2);
 assert.ok(editIsoHeight2d(e,2,2,'lower'));assert.equal(e.tilemap2d.heights['2,2'],1);
 assert.ok(editIsoHeight2d(e,2,2,'lower'));assert.equal('2,2' in e.tilemap2d.heights,false);assert.equal(editIsoHeight2d(e,2,2,'lower'),false);
 assert.ok(editIsoHeight2d(e,1,1,'stairs','NE'));assert.equal(e.tilemap2d.stairs['1,1'],'NE');assert.ok(editIsoHeight2d(e,1,1,'stairs','NE'));assert.equal('1,1' in e.tilemap2d.stairs,false);
 assert.equal(editIsoHeight2d(e,99,1,'raise'),false);assert.equal(editIsoHeight2d({...e,tilemap2d:{...e.tilemap2d,layout:undefined}},1,1,'raise'),false);
 assert.ok(e.tilemap2d.revision>before);
 for(let i=0;i<20;i++)editIsoHeight2d(e,3,3,'raise');assert.equal(isoCell2d(e.tilemap2d,3,3).height,8);
});

test('ISO.09 — objects are lifted, sorted after their block, and nothing runtime is saved', () => {
 const t=map(),c=at(t,5,5),o={id:9,type:'object',name:'Héros',x:c.x-12,y:c.y-40,w:24,h:40},g={id:10,type:'object',x:at(t,1,1).x-12,y:at(t,1,1).y-40,w:24,h:40};
 assert.ok(prepareIsoHeights2d([t,o,g]));
 assert.equal(o._isoLift2d,16);assert.equal(g._isoLift2d||0,0);
 assert.equal(JSON.stringify(o).includes('_iso'),false);
 // Its depth key passes its own block's (bottom corner of 5,5 = its centre + half a tile).
 const block=isoTopCorners2d(t.tilemap2d,0,0,5,5).ty+32;assert.ok(ySortDepth2d(o)>block);
 // The tiles: raised cells go to the props, sorted with the objects; flat cells are drawn at once.
 const props=[],calls=[];const ctx=new Proxy({},{get:(x,k)=>k in x?x[k]:(...a)=>calls.push(k),set:(x,k,v)=>{x[k]=v;return true}});
 renderTilemap2d(ctx,t,{props,view:{left:-1e4,top:-1e4,right:1e4,bottom:1e4}});
 assert.equal(props.length,4*8+1,'32 plateau cells and the stair');
 assert.ok(props.every(p=>p.box&&p.box.top<p.box.bottom));
 const flat=map({heights:false}),none=[];renderTilemap2d(ctx,flat,{props:none,view:{left:-1e4,top:-1e4,right:1e4,bottom:1e4}});assert.equal(none.length,0);
 for(const p of props)p.draw(ctx);// draws without error
 assert.deepEqual(sortRenderers2d([o,g],{ySort:true}).map(x=>x.id),[10,9]);
});

test('ISO.09 — physics: a body is stopped by the cliff and climbs by the stair', () => {
 const t=map(),start=at(t,3,4);
 const body={id:5,type:'object',x:start.x-6,y:start.y-12,w:12,h:12,collider2d:{enabled:true,shape:'box'}};
 assert.ok(isoHeightEdgeBoxes2d(t.tilemap2d,0,0).length>0,'walls along the cliff');assert.equal(isoHeightEdgeBoxes2d(map({heights:false}).tilemap2d,0,0).length,0);
 for(let i=0;i<60;i++)moveBody2d(body,4,2,[t,body]);// towards SE, into the plateau
 const f=foot2d(body);assert.equal(isoHeightAt2d([t],f.x,f.y),0,'still on the ground');
 // Up the stair: from 2,2 towards SE.
 const foot=at(t,2,2);Object.assign(body,{x:foot.x-6,y:foot.y-12});
 for(let i=0;i<40;i++)moveBody2d(body,2,1,[t,body]);
 const g=foot2d(body);assert.equal(isoHeightAt2d([t],g.x,g.y),1,'on the plateau at '+JSON.stringify(g));
});

test('ISO.10 — blocks in front of the player are see-through, not those behind', () => {
 const t=map();t.tilemap2d.occlusionFade=true;
 const c=at(t,3,5),hero={id:7,type:'player',x:c.x-12,y:c.y-40,w:24,h:40};prepareIsoHeights2d([t,hero]);
 const r=isoRevealers2d([t,hero]);assert.equal(r.length,1);
 const props=[],ctx=new Proxy({},{get:(x,k)=>k in x?x[k]:()=>{},set:(x,k,v)=>{x[k]=v;return true}});
 renderTilemap2d(ctx,t,{props,view:{left:-1e4,top:-1e4,right:1e4,bottom:1e4}});
 const front=props.find(p=>p.cell[0]===4&&p.cell[1]===5),behind=props.find(p=>p.cell[0]===4&&p.cell[1]===3);
 assert.ok(front.fade>0&&isoOccludes2d(front,r),'4,5 is in front of the hero');
 assert.equal(isoOccludes2d(behind,r),false,'4,3 is behind');
 // Off by default: no fade on maps that do not ask for it.
 const plain=map(),p2=[];renderTilemap2d(ctx,plain,{props:p2,view:{left:-1e4,top:-1e4,right:1e4,bottom:1e4}});assert.ok(p2.every(p=>!p.fade));
 // Selected objects reveal in the editor.
 assert.equal(isoRevealers2d([t,{id:8,type:'object',x:0,y:0,w:10,h:10}],{selected:[8]}).length,1);
});

test('ISO.09 — WarScript IsoGrid.HeightAt and IsoGrid.CanStep', () => {
 const t=map(),o={id:3,name:'Walker',type:'object',x:0,y:0,w:16,h:16,warScripts:[{scriptId:'w',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class W : MonoBehaviour {
    public float top; public float mid; public bool cliff; public bool foot;
    void Start() {
        top = IsoGrid.HeightAt(IsoGrid.CellToWorld(new Vector2(6, 6)));
        mid = IsoGrid.HeightAt(IsoGrid.CellToWorld(new Vector2(3, 2)));
        cliff = IsoGrid.CanStep(IsoGrid.CellToWorld(new Vector2(3, 4)), IsoGrid.CellToWorld(new Vector2(4, 4)));
        foot = IsoGrid.CanStep(IsoGrid.CellToWorld(new Vector2(2, 2)), IsoGrid.CellToWorld(new Vector2(3, 2)));
    }
}`;
 const ctx={mode:'2d',entities:[t,o],project:{id:'iso',scripts:[{id:'w',name:'W.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:()=>{}};
 const rt=new WarScriptRuntime();rt.update(.02,ctx);rt.late();
 assert.deepEqual(rt.errors,[]);
 const f=o.warScripts[0].runtime?.fields||{};
 assert.equal(f.top,1);assert.equal(f.mid,.5);assert.equal(f.cliff,false);assert.equal(f.foot,true);
});

test('review #475 — picking follows the drawn ramp of NE / NW stairs', () => {
 const t=map({heights:false});t.tilemap2d.stairs={'3,3':'NE'};
 const top=isoPickTop2d(t,248,100);assert.deepEqual(top&&[top.col,top.row],[3,3]);
 // Every point of each drawn stair top picks its stair (sampled inside the parallelogram).
 for(const dir of ['NE','SE','SW','NW']){
  const m=map({heights:false});m.tilemap2d.stairs={'3,3':dir};const k=isoTopCorners2d(m.tilemap2d,0,0,3,3);
  for(let i=1;i<10;i++)for(let j=1;j<10;j++){const a=i/10,b=j/10;// W + a(N−W) + b(S−W)
   const x=k.W[0]+a*(k.N[0]-k.W[0])+b*(k.S[0]-k.W[0]),y=k.W[1]+a*(k.N[1]-k.W[1])+b*(k.S[1]-k.W[1]);
   const p=isoPickTop2d(m,x,y);assert.deepEqual(p&&[p.col,p.row],[3,3],dir+' at '+a+','+b)}
 }
});

test('review #475 — edge walls stay fast on large raised maps and are cached', () => {
 const t={id:1,type:'tilemap',x:0,y:0,tilemap2d:{...defaultTilemap2d(),columns:64,rows:64,layout:'isometric',cells:{},heights:{}}};
 for(let c=0;c<64;c++)for(let r=0;r<64;r++){t.tilemap2d.cells[c+','+r]='grass';t.tilemap2d.heights[c+','+r]=1}
 let start=performance.now();const boxes=isoHeightEdgeBoxes2d(t.tilemap2d,0,0);const first=performance.now()-start;
 assert.equal(boxes.length,0,'one level everywhere: no wall');assert.ok(first<300,'first build '+first.toFixed(0)+' ms');
 start=performance.now();for(let i=0;i<100;i++)isoHeightEdgeBoxes2d(t.tilemap2d,0,0);assert.ok(performance.now()-start<20,'cached');
 editIsoHeight2d(t,5,5,'raise');assert.ok(isoHeightEdgeBoxes2d(t.tilemap2d,0,0).length>0,'rebuilt after an edit');
});
