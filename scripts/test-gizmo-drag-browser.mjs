// Structural priority 1 (ARCHITECTURE.md): the gizmos and the link Transform / geometry / Collider /
// hierarchy — in a real browser, with the real mouse, in 2D and in 3D.
//
// A parent, its child and its grandchild. The parent is dragged by its gizmo handles (move on every
// axis, rotate, scale). After each drag the test checks:
//   - the handle followed the pointer (move), and only the dragged axis changed;
//   - Transform, drawn geometry (bounds) and Collider of the parent agree;
//   - the child and the grandchild followed: rigidly for move and rotate, scaled for scale;
//   - the Inspector shows the new value at once;
//   - the drag is one history step; Ctrl+Z gives back the exact scene, Ctrl+Y the edited one.
// 2D is driven with a zoomed, shifted camera; 3D with the default tilted camera, then with a turned
// parent and Local handles. At the end the edited scene is saved, reloaded and reopened.
//
// What it does not prove: snapping, multi-selection, imported GLB models, orthographic views.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import path from 'node:path';
import {chromium} from 'playwright';

const root = path.resolve(import.meta.dirname, '..'), output = path.join(root, '.validation-tools/gizmo-drag');
await mkdir(output, {recursive: true});
const mime = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.webp': 'image/webp'};
const server = createServer(async (req, res) => {
  const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://local').pathname));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  const target = path.extname(file) ? file : path.join(file, 'index.html');
  let body;
  try { body = await readFile(target); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, {'Content-Type': mime[path.extname(target)] || 'application/octet-stream'}); res.end(body);
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

const load = module => `(globalThis.__WARLIKE_IMPORT__?globalThis.__WARLIKE_IMPORT__('/js/core/${module}'):import('/js/core/${module}'))`;
const inPage = (page, body, arg) => page.evaluate(new Function('arg', `return (async()=>{${body}})()`), arg);
const scene = page => inPage(page, `const {state}=await ${load('state.js')};return structuredClone(state.entities)`);
const steps = page => page.locator('#history button').evaluateAll(b => ({count: b.length, current: b.findIndex(x => x.classList.contains('selected'))}));
const select = async (page, id) => { await inPage(page, `const {state,notify}=await ${load('state.js')};state.selected=[arg];notify()`, id); await page.waitForTimeout(350); };
const tool = async (page, id) => { await page.locator(`[data-tool="${id}"]`).first().click(); await page.waitForTimeout(200); };
const blur = page => page.evaluate(() => document.activeElement?.blur?.());
const drag = async (page, from, to) => {
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + (to.x - from.x) * i / 10, from.y + (to.y - from.y) * i / 10);
  await page.mouse.up(); await page.waitForTimeout(250);
};
const near = (actual, expected, tolerance, message) => assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} instead of ${expected} (±${tolerance})`);
const field = async (page, label) => Number(await page.locator(`#properties input[aria-label="${label}"]`).first().inputValue());

// One drag = one history step; Ctrl+Z gives back the exact scene, Ctrl+Y the edited one. Leaves the scene undone.
async function undoRedo(page, before, stepsBefore, label, id = 70) {
  const edited = await scene(page), stepsAfter = await steps(page);
  assert.notDeepEqual(edited, before, label + ': the drag changed the scene');
  assert.equal(stepsAfter.current, stepsBefore.current + 1, label + ': one history step');
  await blur(page);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  assert.deepEqual(await scene(page), before, label + ': Ctrl+Z gives back the exact scene');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200);
  assert.deepEqual(await scene(page), edited, label + ': Ctrl+Y gives back the edited scene');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200);
  // Undo may bring back the selection of that step: the next drag must act on the same object.
  await select(page, id);
}

let browser;
const report = {status: 'FAIL', checks: [], errors: []};
const pass = text => { report.checks.push(text); };
try {
  browser = await chromium.launch({headless: true, ...(process.env.WARLIKE_CHROMIUM ? {executablePath: process.env.WARLIKE_CHROMIUM} : {}),
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const open = async () => {
    const context = await browser.newContext({viewport: {width: 1440, height: 960}}), page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => d.accept());
    await page.goto('http://127.0.0.1:' + server.address().port, {waitUntil: 'load'}); await page.locator('body.reference-engine').waitFor();
    return {context, page, errors};
  };
  const reopen = async (page, id, expected, label) => {
    await inPage(page, `const {saveProject}=await ${load('project-hub.js')};if(!saveProject())throw Error('save')`);
    await page.reload({waitUntil: 'load'}); await page.locator('body.reference-engine').waitFor();
    const reopened = await inPage(page, `const [{openProject},{state}]=await Promise.all([${load('project-hub.js')},${load('state.js')}]);if(!openProject(arg))throw Error('reopen');return structuredClone(state.entities)`, id);
    assert.deepEqual(reopened, expected, label + ': saved, reloaded and reopened, the project holds the dragged scene');
    pass(label + ': save, reload and reopen give back the dragged scene exactly');
  };

  // ------------------------------------------------------------------ 2D
  {
    const {context, page, errors} = await open();
    const id = await inPage(page, `
      const [{createProject,saveProject},{state,notify},{record},{defaultRigidbody2d}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('history.js')},${load('physics-2d.js')}]);
      const id=createProject('Gizmos 2D','2d');
      state.entities.push(
       {id:70,name:'Parent',type:'object',shape:'box',x:200,y:160,w:64,h:48,color:'#c08040',rigidbody2d:{...defaultRigidbody2d(),type:'static'}},
       {id:71,name:'Enfant',type:'object',shape:'box',parentId:70,x:300,y:160,w:24,h:24,color:'#22aa44'},
       {id:72,name:'Petit-enfant',type:'object',shape:'box',parentId:71,x:340,y:200,w:12,h:12,color:'#2244dd'});
      state.nextId=90;state.selected=[70];notify();record('Gizmos 2D');if(!saveProject())throw Error('save');return id;`);
    await page.locator('#hubClose').click().catch(() => {}); await page.locator('#hubOverlay').waitFor({state: 'hidden'});
    // A zoomed and shifted camera: a handle offset in screen pixels is not a world offset.
    await inPage(page, `const {state,notify}=await ${load('state.js')};state.camera.zoom=2;state.camera.x=-150;state.camera.y=-120;state.selected=[70];notify()`);
    await page.waitForTimeout(400);
    const ZOOM = 2;
    const look = () => inPage(page, `
      const [{state},{colliderShape2d},{spriteBounds2d},{gizmoCenter}]=await Promise.all([${load('state.js')},${load('physics-2d.js')},${load('sprite-pivot-2d.js')},${load('gizmos-2d.js')}]);
      const canvas=document.getElementById('canvas'),rect=canvas.getBoundingClientRect(),toScreen=p=>({x:rect.left+(p.x*state.camera.zoom+state.camera.x)*rect.width/canvas.clientWidth,y:rect.top+(p.y*state.camera.zoom+state.camera.y)*rect.height/canvas.clientHeight});
      const of=id=>{const o=state.entities.find(e=>e.id===id),b=spriteBounds2d(o);return {x:o.x,y:o.y,w:o.w,h:o.h,rotation:o.rotation||0,cx:o.x+o.w/2,cy:o.y+o.h/2,bounds:{x:b.x,y:b.y,w:b.w,h:b.h,cx:b.x+b.w/2,cy:b.y+b.h/2}}};
      const parent=state.entities.find(e=>e.id===70),c=colliderShape2d(parent);
      return {parent:of(70),child:of(71),grandchild:of(72),collider:{x:c.x,y:c.y,w:c.w,h:c.h,cx:c.x+c.w/2,cy:c.y+c.h/2},handle:toScreen(gizmoCenter([parent]))}`);
    const start = await look();
    near(start.collider.cx, start.parent.bounds.cx, .01, '2D: at the start the Collider sits on the geometry');

    // Move: X arrow, Y arrow, free square. The pointer wanders off the axis; the object must not.
    for (const [axis, from, to, expected] of [
      ['X', {x: 40, y: 0}, {x: 100, y: 22}, {x: 60, y: 0}],
      ['Y', {x: 0, y: -40}, {x: 18, y: -110}, {x: 0, y: -70}],
      ['free', {x: 2, y: 2}, {x: 47, y: 38}, {x: 45, y: 36}],
    ]) {
      await tool(page, 'move');
      const before = await scene(page), stepsBefore = await steps(page), a = await look(), h = a.handle;
      const inspectorX = await field(page, 'Position X');
      await drag(page, {x: h.x + from.x, y: h.y + from.y}, {x: h.x + to.x, y: h.y + to.y});
      const b = await look(), world = {x: expected.x / ZOOM, y: expected.y / ZOOM}, label = '2D move ' + axis;
      near(b.handle.x - h.x, expected.x, 1, label + ': the handle followed the pointer in X'); near(b.handle.y - h.y, expected.y, 1, label + ': the handle followed the pointer in Y');
      for (const who of ['parent', 'child', 'grandchild']) {
        near(b[who].x - a[who].x, world.x, .51, `${label}: ${who} moved in X`); near(b[who].y - a[who].y, world.y, .51, `${label}: ${who} moved in Y`);
        assert.deepEqual([b[who].w, b[who].h, b[who].rotation], [a[who].w, a[who].h, a[who].rotation], `${label}: ${who} keeps its size and rotation`);
      }
      near(b.parent.bounds.cx - a.parent.bounds.cx, world.x, .51, label + ': the geometry followed'); near(b.collider.cx - a.collider.cx, world.x, .51, label + ': the Collider followed in X'); near(b.collider.cy - a.collider.cy, world.y, .51, label + ': the Collider followed in Y');
      near(await field(page, 'Position X') - inspectorX, b.parent.x - a.parent.x, .01, label + ': the Inspector shows the new position at once');
      await undoRedo(page, before, stepsBefore, label);
      pass(`${label}: handle followed the pointer (${expected.x}, ${expected.y}) px at zoom 2; parent, child and grandchild moved (${world.x}, ${world.y}); geometry, Collider and Inspector agree; one history step, Ctrl+Z / Ctrl+Y exact`);
    }

    // Rotate: a quarter turn on the ring, about the centre of the parent.
    {
      await tool(page, 'rotate');
      const before = await scene(page), stepsBefore = await steps(page), a = await look(), h = a.handle;
      await drag(page, {x: h.x + 56, y: h.y}, {x: h.x, y: h.y + 56});
      const b = await look();
      near(b.parent.rotation, 90, 1, '2D rotate: a quarter turn of the pointer is a quarter turn of the object');
      near(b.parent.cx, a.parent.cx, .01, '2D rotate: the parent turns in place'); near(b.parent.cy, a.parent.cy, .01, '2D rotate: the parent turns in place');
      near(b.parent.bounds.w, a.parent.h, .5, '2D rotate: the drawn geometry is turned (width)'); near(b.parent.bounds.h, a.parent.w, .5, '2D rotate: the drawn geometry is turned (height)');
      near(b.collider.cx, b.parent.bounds.cx, .01, '2D rotate: the Collider keeps the centre of the geometry'); near(b.collider.cy, b.parent.bounds.cy, .01, '2D rotate: the Collider keeps the centre of the geometry');
      for (const who of ['child', 'grandchild']) {
        const r0 = {x: a[who].cx - a.parent.cx, y: a[who].cy - a.parent.cy}, r1 = {x: b[who].cx - b.parent.cx, y: b[who].cy - b.parent.cy};
        // A quarter turn clockwise on screen (y down): (x, y) → (−y, x).
        near(r1.x, -r0.y, .6, `2D rotate: ${who} orbits the parent (x)`); near(r1.y, r0.x, .6, `2D rotate: ${who} orbits the parent (y)`);
        near(b[who].rotation - a[who].rotation, b.parent.rotation, 1, `2D rotate: ${who} turns with the parent`);
        assert.deepEqual([b[who].w, b[who].h], [a[who].w, a[who].h], `2D rotate: ${who} keeps its size`);
      }
      near(await field(page, 'Rotation Z'), b.parent.rotation, .01, '2D rotate: the Inspector shows the new angle at once');
      await undoRedo(page, before, stepsBefore, '2D rotate');
      pass('2D rotate: a quarter turn on the ring turned the parent 90° in place; child and grandchild orbited and turned with it; geometry turned, Collider centred on it; one history step, Ctrl+Z / Ctrl+Y exact');
    }

    // Scale: the uniform handle, pulled outwards.
    {
      await tool(page, 'scale');
      const before = await scene(page), stepsBefore = await steps(page), a = await look(), h = a.handle;
      await drag(page, {x: h.x + 58, y: h.y + 58}, {x: h.x + 87, y: h.y + 87});
      const b = await look(), fx = b.parent.w / a.parent.w, fy = b.parent.h / a.parent.h;
      assert.ok(fx > 1.2 && fy > 1.2, `2D scale: the parent grew (${fx}, ${fy})`);
      near(fx, fy, .05, '2D scale: the uniform handle scales both sides alike');
      near(b.parent.cx, a.parent.cx, .51, '2D scale: the parent grows about its centre'); near(b.parent.cy, a.parent.cy, .51, '2D scale: the parent grows about its centre');
      for (const key of ['x', 'y', 'w', 'h']) near(b.collider[key], b.parent.bounds[key], .01, '2D scale: the Collider has the size of the geometry (' + key + ')');
      for (const who of ['child', 'grandchild']) {
        near(b[who].w / a[who].w, fx, .01, `2D scale: ${who} is scaled with the parent (width)`); near(b[who].h / a[who].h, fy, .01, `2D scale: ${who} is scaled with the parent (height)`);
        near(b[who].cx - b.parent.cx, (a[who].cx - a.parent.cx) * fx, .01, `2D scale: the offset of ${who} is scaled (x)`); near(b[who].cy - b.parent.cy, (a[who].cy - a.parent.cy) * fy, .01, `2D scale: the offset of ${who} is scaled (y)`);
      }
      await undoRedo(page, before, stepsBefore, '2D scale');
      pass(`2D scale: the uniform handle scaled the parent ×${fx.toFixed(3)} / ×${fy.toFixed(3)} about its centre; child and grandchild scaled and moved away by the same factors; Collider = geometry; one history step, Ctrl+Z / Ctrl+Y exact`);
    }

    // Keep one drag, then save and reopen.
    await tool(page, 'move');
    const h = (await look()).handle; await drag(page, {x: h.x + 40, y: h.y}, {x: h.x + 80, y: h.y});
    await page.screenshot({path: path.join(output, '2d.png')});
    await reopen(page, id, await scene(page), '2D');
    assert.deepEqual(errors, [], '2D: no JavaScript error');
    await context.close();
  }

  // ------------------------------------------------------------------ 3D
  {
    const {context, page, errors} = await open();
    const id = await inPage(page, `
      const [{createProject,saveProject},{state,notify},{record},{defaultCollider3d}]=await Promise.all([${load('project-hub.js')},${load('state.js')},${load('history.js')},${load('collider-3d.js')}]);
      const id=createProject('Gizmos 3D','3d');
      state.entities.push(
       {id:70,name:'Parent',type:'object',assetId:'primitive-cube',x:0,y:0,w:64,h:64,depth3d:64,elevation3d:0,color:'#c08040',collision3d:true,collider3d:defaultCollider3d()},
       {id:71,name:'Enfant',type:'object',assetId:'primitive-cube',parentId:70,x:96,y:16,w:24,h:24,depth3d:24,elevation3d:.5,color:'#22aa44'},
       {id:72,name:'Petit-enfant',type:'object',assetId:'primitive-cube',parentId:71,x:140,y:40,w:12,h:12,depth3d:12,elevation3d:1,color:'#2244dd'});
      state.nextId=90;state.selected=[70];notify();record('Gizmos 3D');if(!saveProject())throw Error('save');return id;`);
    await page.locator('#hubClose').click().catch(() => {}); await page.locator('#hubOverlay').waitFor({state: 'hidden'});
    await select(page, 70); await page.waitForTimeout(600);
    // Everything in metres. `box` is what is drawn: the flat box of the object, then the matrix the hierarchy gave it.
    const look = () => inPage(page, `
      const [{state},{colliderGeometry3d,colliderPosition3d},{objectBounds3d},{affineCorrection3d}]=await Promise.all([${load('state.js')},${load('collider-3d.js')},${load('viewport-3d-shared.js')},${load('scene-graph-v2.js')}]);
      const ap=(m,p)=>m?[m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14]]:p;
      const of=id=>{const o=state.entities.find(e=>e.id===id),C=affineCorrection3d(o),x=o.x/64,y=o.elevation3d||0,z=o.y/64,w=o.w/64,h=o.h/64,d=o.depth3d/64,pts=[];
       for(const i of [0,1])for(const j of [0,1])for(const k of [0,1])pts.push(ap(C,[x+i*w,y+j*h,z+k*d]));
       const min=[0,1,2].map(a=>Math.min(...pts.map(p=>p[a]))),max=[0,1,2].map(a=>Math.max(...pts.map(p=>p[a])));
       return {x:o.x,y:o.y,elevation3d:o.elevation3d||0,w:o.w,h:o.h,depth3d:o.depth3d,rotation:o.rotation||0,rotationX3d:o.rotationX3d||0,rotationZ3d:o.rotationZ3d||0,
        centre:ap(C,[x+w/2,y+h/2,z+d/2]),base:min[1],size:min.map((m,a)=>max[a]-m)}};
      const parent=state.entities.find(e=>e.id===70),g=colliderGeometry3d(parent),p=colliderPosition3d(parent),b=objectBounds3d(parent);
      const svg=document.querySelector('svg.warlike-gizmo-3d'),r=svg.getBoundingClientRect();
      const lines=Object.fromEntries([...svg.querySelectorAll('line[data-gizmo-axis]')].map(n=>[n.dataset.gizmoAxis,{x1:r.left+ +n.getAttribute('x1'),y1:r.top+ +n.getAttribute('y1'),x2:r.left+ +n.getAttribute('x2'),y2:r.top+ +n.getAttribute('y2')}]));
      return {parent:of(70),child:of(71),grandchild:of(72),collider:{w:g.w,h:g.h,d:g.d,x:p.x,y:p.y,z:p.z},bounds:{w:b.w,h:b.h,d:b.d,x:b.x,y:b.y,z:b.z},lines}`);
    const colliderOnGeometry = (s, label) => { for (const key of ['x', 'y', 'z', 'w', 'h', 'd']) near(s.collider[key], s.bounds[key], 1e-6, label + ': the Collider is the geometry (' + key + ')'); };
    const AXES = {x: 0, y: 1, z: 2}, FLAT = {x: 'x', y: 'elevation3d', z: 'y'}, SIZE = {x: 'w', y: 'h', z: 'depth3d'}, ANGLE = {x: 'rotationX3d', y: 'rotation', z: 'rotationZ3d'};
    colliderOnGeometry(await look(), '3D start');

    const everyAxis = async (name, orientation, body) => {
      for (const axis of ['x', 'y', 'z']) {
        await tool(page, name);
        const before = await scene(page), stepsBefore = await steps(page), a = await look(), l = a.lines[axis];
        const mid = {x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2}, along = {x: (l.x2 - l.x1) * .6, y: (l.y2 - l.y1) * .6};
        // Rotation is pulled across the arrow, the others along it.
        const to = name === 'rotate' ? {x: mid.x - along.y, y: mid.y + along.x} : {x: mid.x + along.x, y: mid.y + along.y};
        await drag(page, mid, to);
        const b = await look(), label = `3D ${orientation} ${name} ${axis.toUpperCase()}`;
        await body({axis, a, b, label, pointer: {x: to.x - mid.x, y: to.y - mid.y}});
        colliderOnGeometry(b, label);
        await undoRedo(page, before, stepsBefore, label);
      }
    };

    const moved = async ({axis, a, b, label, pointer}) => {
      const l0 = a.lines[axis], l1 = b.lines[axis];
      near(l1.x1 - l0.x1, pointer.x, 2, label + ': the handle followed the pointer in X'); near(l1.y1 - l0.y1, pointer.y, 2, label + ': the handle followed the pointer in Y');
      const delta = [0, 1, 2].map(i => b.parent.centre[i] - a.parent.centre[i]);
      assert.ok(Math.hypot(...delta) > .3, label + ': the parent moved');
      for (const who of ['child', 'grandchild']) for (const i of [0, 1, 2]) near(b[who].centre[i] - a[who].centre[i], delta[i], 1e-6, `${label}: ${who} moved with the parent (${'xyz'[i]})`);
      for (const who of ['parent', 'child', 'grandchild']) for (const i of [0, 1, 2]) near(b[who].size[i], a[who].size[i], 1e-6, `${label}: ${who} keeps its size`);
      for (const i of [0, 1, 2]) near(b.bounds['xyz'[i]] - a.bounds['xyz'[i]], delta[i], 1e-6, label + ': the geometry moved with the Transform');
      return delta;
    };

    // World handles, default camera (tilted, turned): move, rotate, scale on X, Y and Z.
    await everyAxis('move', 'World', async context => {
      const {axis, a, b, label} = context, delta = await moved(context);
      for (const other of ['x', 'y', 'z']) if (other !== axis) near(delta[AXES[other]], 0, 1e-6, `${label}: nothing moved along ${other.toUpperCase()}`);
      for (const key of ['x', 'y', 'elevation3d']) if (key !== FLAT[axis]) assert.equal(b.parent[key], a.parent[key], `${label}: ${key} untouched`);
      // The Inspector shows the stored position of the object, in metres (64 px per metre).
      if (axis === 'x') near(await field(page, 'Position X'), b.parent.x / 64, .011, label + ': the Inspector shows the new position at once');
      pass(`${label}: the handle followed the pointer; parent, child and grandchild moved ${delta[AXES[axis]].toFixed(3)} m along ${axis.toUpperCase()} only; Collider = geometry; one history step, Ctrl+Z / Ctrl+Y exact`);
    });
    await everyAxis('rotate', 'World', async ({axis, a, b, label}) => {
      const angle = b.parent[ANGLE[axis]] - a.parent[ANGLE[axis]];
      assert.ok(Math.abs(angle) > 5, `${label}: the parent turned (${angle}°)`);
      for (const key of Object.values(ANGLE)) if (key !== ANGLE[axis]) near(b.parent[key], a.parent[key], 1e-6, `${label}: ${key} untouched`);
      for (const i of [0, 1, 2]) near(b.parent.centre[i], a.parent.centre[i], 1e-6, label + ': the parent turns in place');
      for (const who of ['child', 'grandchild']) {
        const r0 = [0, 1, 2].map(i => a[who].centre[i] - a.parent.centre[i]), r1 = [0, 1, 2].map(i => b[who].centre[i] - b.parent.centre[i]);
        near(Math.hypot(...r1), Math.hypot(...r0), 1e-6, `${label}: ${who} stays at the same distance of the parent`);
        near(r1[AXES[axis]], r0[AXES[axis]], 1e-6, `${label}: ${who} stays at the same height along the axis`);
        assert.ok(Math.hypot(...r1.map((v, i) => v - r0[i])) > .05, `${label}: ${who} orbited`);
        near(b[who][ANGLE[axis]] - a[who][ANGLE[axis]], angle, 1e-6, `${label}: ${who} turns with the parent`);
      }
      pass(`${label}: the parent turned ${angle.toFixed(2)}° in place, about ${axis.toUpperCase()} only; child and grandchild orbited at the same distance and turned with it; one history step, Ctrl+Z / Ctrl+Y exact`);
    });
    await everyAxis('scale', 'World', async ({axis, a, b, label}) => {
      const factor = b.parent[SIZE[axis]] / a.parent[SIZE[axis]], i = AXES[axis];
      assert.ok(factor > 1.2, `${label}: the parent grew (${factor})`);
      for (const key of Object.values(SIZE)) if (key !== SIZE[axis]) assert.equal(b.parent[key], a.parent[key], `${label}: ${key} untouched`);
      // Width and depth grow about the centre; height grows from the ground.
      if (axis === 'y') near(b.parent.base, a.parent.base, 1e-6, label + ': the parent keeps its base on the ground');
      else near(b.parent.centre[i], a.parent.centre[i], 1e-6, label + ': the parent grows about its centre');
      const origin = axis === 'y' ? s => s.parent.base : s => s.parent.centre[i];
      for (const who of ['child', 'grandchild']) {
        near(b[who].size[i] / a[who].size[i], factor, 1e-6, `${label}: ${who} is scaled with the parent`);
        near(b[who].centre[i] - origin(b), (a[who].centre[i] - origin(a)) * factor, 1e-6, `${label}: the offset of ${who} is scaled`);
        for (const j of [0, 1, 2]) if (j !== i) { near(b[who].size[j], a[who].size[j], 1e-6, `${label}: ${who} keeps its other sizes`); near(b[who].centre[j], a[who].centre[j], 1e-6, `${label}: ${who} does not drift sideways`); }
      }
      pass(`${label}: the parent grew ×${factor.toFixed(3)} along ${axis.toUpperCase()} only; child and grandchild are drawn scaled and moved away by the same factor; Collider = geometry; one history step, Ctrl+Z / Ctrl+Y exact`);
    });

    // A turned parent with Local handles: the arrow is the parent's own axis, and the handle still follows the pointer.
    await inPage(page, `const [{state,notify},{record}]=await Promise.all([${load('state.js')},${load('history.js')}]);state.entities.find(o=>o.id===70).rotation=35;state.selected=[70];notify();record('Parent tourné')`);
    await page.waitForTimeout(400);
    const orientation = page.locator('#gizmoHandleRotation');
    if (!/Local/.test(await orientation.textContent())) { await blur(page); await page.keyboard.press('x'); await page.waitForTimeout(250); }
    assert.match(await orientation.textContent(), /Local/, '3D: X switches the handles to Local');
    await everyAxis('move', 'Local', async context => {
      const {axis, label} = context, delta = await moved(context);
      if (axis === 'y') { near(delta[0], 0, 1e-6, label + ': up is up'); near(delta[2], 0, 1e-6, label + ': up is up'); }
      else {
        // Yaw 35°: the local X and Z arrows are the world ones turned by 35° on the ground.
        near(delta[1], 0, 1e-6, label + ': the parent stays on the ground');
        const turned = Math.atan2(Math.abs(axis === 'x' ? delta[2] : delta[0]), Math.abs(axis === 'x' ? delta[0] : delta[2])) * 180 / Math.PI;
        near(turned, 35, .5, label + ': the arrow is the axis of the turned parent');
      }
      pass(`${label} (parent turned 35°): the handle followed the pointer along the parent's own axis; child and grandchild followed; one history step, Ctrl+Z / Ctrl+Y exact`);
    });

    await tool(page, 'move');
    const l = (await look()).lines.x; await drag(page, {x: (l.x1 + l.x2) / 2, y: (l.y1 + l.y2) / 2}, {x: l.x2, y: l.y2});
    await page.screenshot({path: path.join(output, '3d.png')});
    await reopen(page, id, await scene(page), '3D');
    assert.deepEqual(errors, [], '3D: no JavaScript error');
    await context.close();
  }
  report.status = 'PASS'; console.log(JSON.stringify(report, null, 2));
} catch (e) { report.errors.push({message: e.message, stack: e.stack}); console.log(JSON.stringify(report, null, 2)); process.exitCode = 1; }
finally {
  await writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  await browser?.close(); server.closeAllConnections(); await new Promise(done => server.close(done));
}
