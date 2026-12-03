import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultTilemap2d,tilemapColliders2d,cellCenter2d} from '../js/core/tilemap-2d.js';
import {isoCellAt2d,placeOnIso2d,isoFindPath2d,isoDirection2d,isoDirectionVector2d,ISO_DIRECTIONS,sceneIsIsometric2d,foot2d,drawIsoSelection2d} from '../js/core/isometric-2d.js';
import {ySortActive2d} from '../js/core/scene-camera-2d.js';
import {sortRenderers2d} from '../js/core/sprite-2d-unity.js';
import {WarScriptRuntime} from '../js/core/war-script-runtime.js';

// 10 × 10 isometric grass map at (0, 0) with a wall line across row 5 except column 8.
const map=()=>{const t={id:1,name:'Carte',type:'tilemap',x:0,y:0,w:640,h:320,visible:true,tilemap2d:{...defaultTilemap2d(),columns:10,rows:10,layout:'isometric',cells:{}}};
 for(let c=0;c<10;c++)for(let r=0;r<10;r++)t.tilemap2d.cells[c+','+r]=r===5&&c!==8?'wall':'grass';return t};
const solid=k=>k==='wall';
const hero=(x,y)=>({id:2,name:'Héros',type:'object',x,y,w:24,h:40,color:'#ffffff'});

test('ISO.02 / ISO.04: an object dropped or moved on an isometric map stands on the centre of its diamond',()=>{
 const t=map(),o=hero(300,200),entities=[t,o];
 const before=foot2d(o),hit=isoCellAt2d(entities,before.x,before.y);assert(hit);
 const placed=placeOnIso2d(o,entities);assert.deepEqual([placed.col,placed.row],[hit.col,hit.row]);
 const f=foot2d(o),center=cellCenter2d(t.tilemap2d,0,0,hit.col,hit.row);assert.deepEqual([f.x,f.y],[Math.round(center.x-12)+12,Math.round(center.y-40)+40]);
 // Off the map, or no isometric map: nothing moves.
 const far=hero(-900,-900);assert.equal(placeOnIso2d(far,entities),null);assert.equal(far.x,-900);
 const flat={...map(),tilemap2d:{...map().tilemap2d,layout:undefined}};const p=hero(100,100);assert.equal(placeOnIso2d(p,[flat,p]),null);
 // The selection shows the diamond of its cell.
 const calls=[];const ctx=new Proxy({},{get:(t,k)=>k in t?t[k]:(...a)=>calls.push(k),set:(t,k,v)=>{t[k]=v;return true}});
 drawIsoSelection2d(ctx,entities,[o.id]);assert(calls.includes('stroke')&&calls.filter(k=>k==='lineTo').length===3);
});

test('ISO.05: an isometric scene sorts by depth (foot), older scenes keep their order',()=>{
 const t=map(),back={...hero(300,100),id:3},front={...hero(300,200),id:4};
 assert(sceneIsIsometric2d([t]));assert.equal(ySortActive2d([t,front,back]),true);
 assert.deepEqual(sortRenderers2d([front,back,t],{ySort:true}).map(o=>o.id),[1,3,4],'map first, then back to front');
 const camera=(mode)=>({id:9,name:'Camera',type:'object',x:0,y:0,w:32,h:32,camera2d:{enabled:true,priority:0,sortMode:mode}});
 assert.equal(ySortActive2d([t,camera('default')]),true,'default: Y-sort on an isometric map');
 assert.equal(ySortActive2d([t,camera('sceneOrder')]),false,'sceneOrder keeps the scene order');
 const flat={...map(),tilemap2d:{...map().tilemap2d,layout:undefined}};
 assert.equal(ySortActive2d([flat,camera('default')]),false,'no isometric map: unchanged');assert.equal(ySortActive2d([flat]),false);
});

test('ISO.06: 8 and 4 directions from an input axis',()=>{
 assert.equal(isoDirection2d({x:0,y:1}).name,'N');assert.equal(isoDirection2d({x:1,y:1}).name,'NE');assert.equal(isoDirection2d({x:-1,y:-1}).name,'SW');
 assert.equal(isoDirection2d({x:0,y:0}),null);
 // Four directions follow the grid axes (screen diagonals).
 assert.equal(isoDirection2d({x:0,y:1},4).name,'NE');assert.equal(isoDirection2d({x:1,y:-.2},4).name,'SE');assert.equal(isoDirection2d({x:-1,y:-.1},4).name,'SW');assert.equal(isoDirection2d({x:-.3,y:1},4).name,'NW');
 const ne=isoDirectionVector2d('NE');assert(Math.abs(ne.y/ne.x+.5)<1e-9,'NE climbs the 2:1 slope');assert(Math.abs(Math.hypot(ne.x,ne.y)-1)<1e-9);
 assert.equal(ISO_DIRECTIONS.length,8);
});

test('ISO.07: walls collide as diamonds; A* goes round them through the gap, without cutting corners',()=>{
 const t=map(),boxes=tilemapColliders2d([t]);assert.equal(boxes.length,9*4,'four slabs for each of the 9 wall diamonds');
 const from=cellCenter2d(t.tilemap2d,0,0,2,2),to=cellCenter2d(t.tilemap2d,0,0,2,8);
 const path=isoFindPath2d(t,from,to,{solid});
 assert(path.length>6);assert.deepEqual(path[0],from);assert.deepEqual(path.at(-1),to);
 const cells=path.map(p=>isoCellAt2d([t],p.x,p.y));
 assert(cells.every(c=>!(c.row===5&&c.col!==8)),'never on a wall');assert(cells.some(c=>c.row===5&&c.col===8),'through the gap');
 for(let i=1;i<cells.length;i++){const a=cells[i-1],b=cells[i];assert(Math.abs(a.col-b.col)<=1&&Math.abs(a.row-b.row)<=1)}
 assert.deepEqual(isoFindPath2d(t,from,cellCenter2d(t.tilemap2d,0,0,3,5),{solid}),[],'a wall is not a destination');
 assert.equal(isoFindPath2d(t,from,{x:-500,y:-500},{solid}),null);
});

test('ISO.12: a WarScript moves on the grid with IsoGrid (directions, cells, paths)',()=>{
 const t=map(),o={...hero(0,0),warScripts:[{scriptId:'iso',name:'iso.wls',enabled:true,values:{},unityAxes:true}]};
 const source=`using UnityEngine;
public class IsoWalker : MonoBehaviour {
    public string facing = ""; public int index; public Vector2 cell = Vector2.zero; public int steps; public bool open; public bool wall; public Vector2 back = Vector2.zero;
    void Start() {
        facing = IsoGrid.Direction(new Vector2(1, 1), 8);
        index = IsoGrid.DirectionIndex(new Vector2(0, 1), 4);
        Vector2 start = IsoGrid.CellToWorld(new Vector2(2, 2));
        cell = IsoGrid.WorldToCell(start);
        Vector2[] path = IsoGrid.FindPath(start, IsoGrid.CellToWorld(new Vector2(2, 8)));
        steps = path.Length;
        open = IsoGrid.IsWalkable(start);
        wall = IsoGrid.IsWalkable(IsoGrid.CellToWorld(new Vector2(3, 5)));
        back = IsoGrid.WorldToCell(path[path.Length - 1]);
        Vector2 move = IsoGrid.Move(new Vector2(0, 1), 8);
        transform.position = start + move * 0.5f;
    }
}`;
 const logs=[],ctx={mode:'2d',entities:[t,o],project:{id:'iso',scripts:[{id:'iso',name:'iso.wls',language:'warscript',source}]},globals:{},keys:new Set(),pressedKeys:new Set(),previousKeys:new Set(),time:{scale:1,frame:0,targetFrameRate:-1},pointer:{},log:m=>logs.push(m)};
 const runtime=new WarScriptRuntime();runtime.update(.02,ctx);runtime.late();
 assert.deepEqual(runtime.errors,[]);
 const f=o.warScripts[0].runtime?.fields||{};
 assert.equal(f.facing,'NE');assert.equal(f.index,1,'NE = 1 in N, NE, E, SE, S, SW, W, NW');assert.deepEqual([f.cell.x,f.cell.y],[2,2]);assert(f.steps>6);
 assert.equal(f.open,true);assert.equal(f.wall,false);assert.deepEqual([f.back.x,f.back.y],[2,8]);
});
