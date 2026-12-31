// CERT.02 — isolated static geometry workload. Run from the repository root.
import {chromium} from 'playwright';
import {readFile} from 'node:fs/promises';
import {parseGlb} from '../js/assets/real-models-3d.js';
import {cpus} from 'node:os';
import assert from 'node:assert/strict';

const paths = ["assets/free/kenney/platformer-kit/tree-pine-small.glb","assets/free/kenney/retro-urban-kit/truck-green.glb"];
const meshes = await Promise.all(paths.map(async path => {
  const mesh = parseGlb(Uint8Array.from(await readFile(path)).buffer);
  assert.equal(mesh.parts.length, 1);
  return Array.from(mesh.parts[0].vertices);
}));
const hardware = process.env.WARLIKE_PERF_GPU === 'hardware';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: hardware ? [] : ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
});
try {
  const page = await browser.newPage();
  const cdp = await page.context().newCDPSession(page);
  const modules = new Map();
  for (const name of ['instancing-3d','frustum-culling-3d']) {
    modules.set('/'+name+'.js', await readFile(new URL('../js/core/'+name+'.js',import.meta.url)));
  }
  await page.route('**/*', route => {
    const path = new URL(route.request().url()).pathname;
    if(path === '/') return route.fulfill({contentType:'text/html',body:'<!doctype html><canvas width="640" height="640"></canvas>'});
    if(!modules.has(path)) return route.abort();
    return route.fulfill({contentType:'text/javascript',body:modules.get(path)});
  });
  await page.goto('http://cert.local/');
  const renderer = await page.evaluate(async meshes => {
    const {createInstanceBatches3d,instanceStride3d} = await import('/instancing-3d.js');
    const {sphereInFrustum3d,cullSphere3d} = await import('/frustum-culling-3d.js');
    const gl = document.querySelector('canvas').getContext('webgl2',{antialias:false});
    if(!gl) throw Error('WebGL2 unavailable');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const program = gl.createProgram();
    function attach(type,source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program,shader);
    }
    attach(gl.VERTEX_SHADER,`#version 300 es
      layout(location=0) in vec3 v;
      layout(location=1) in vec3 pos;
      uniform float side;
      void main(){gl_Position=vec4((pos.xy+v.xy*0.85)*2./side,v.z*0.5,1.);}`);
    attach(gl.FRAGMENT_SHADER,`#version 300 es
      precision mediump float;
      out vec4 color;
      void main(){color=vec4(0.3,0.8,0.5,1.);}`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    const buffers = meshes.map(vertices => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
      return {buffer,count:vertices.length/6};
    });
    const instanceBuffer = gl.createBuffer();
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribDivisor(1,1);
    const camera = {eye:[0,0,10],right:[1,0,0],up:[0,1,0],forward:[0,0,-1],projection:'orthographic'};
    let objects = [];
    window.setup = n => {
      const side = Math.ceil(Math.sqrt(n));
      camera.orthographicSize = side/2;
      gl.uniform1f(gl.getUniformLocation(program,'side'),side);
      objects = Array.from({length:n},(_,i) => {
        const pos = [i%side-side/2+.5,Math.floor(i/side)-side/2+.5,0];
        return {mesh:buffers[i%2],pos,sphere:cullSphere3d({x:pos[0],y:pos[1],z:0,w:1,h:1,d:1})};
      });
    };
    window.sample = () => {
      const start = performance.now();
      const batches = createInstanceBatches3d();
      for(const o of objects) if(sphereInFrustum3d(camera,1,o.sphere,640))
        batches.add(o.mesh,1,0,false,false,o.pos,[1,1,1],[0,0,0,1],[1,1,1,1],null);
      const draws = batches.list().map(b=>({...b,packed:b.data()}));
      const prep = performance.now()-start;
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      for(const b of draws) {
        gl.bindBuffer(gl.ARRAY_BUFFER,b.mesh.buffer);
        gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,instanceBuffer);
        gl.bufferData(gl.ARRAY_BUFFER,b.packed,gl.STREAM_DRAW);
        gl.vertexAttribPointer(1,3,gl.FLOAT,false,instanceStride3d*4,0);
        gl.drawArraysInstanced(gl.TRIANGLES,0,b.mesh.count,b.count);
      }
      const pixel = new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const total = performance.now()-start;
      if(gl.isContextLost() || gl.getError() || draws.length!==2 ||
        draws.reduce((n,b)=>n+b.count,0)!==objects.length) throw Error('Invalid frame');
      return {prep,total};
    };
    window.verify = () => {
      const pixels = new Uint8Array(640*640*4);
      gl.readPixels(0,0,640,640,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      if(!pixels.some((v,i)=>i%4===1 && v>0)) throw Error('Empty frame');
    };
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'unknown';
  },meshes);
  if(hardware && /swiftshader|llvmpipe|software|unknown|warp/i.test(renderer)) throw Error(renderer);
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Runtime.getHeapUsage')).usedSize;
  };
  const report = {cpu:cpus()[0]?.model,chromium:browser.version(),renderer,paths,cases:[]};
  const q = (a,p) => a.sort((x,y)=>x-y)[Math.ceil(a.length*p)-1];
  for(const n of [100,500,1000,5000,10000]) {
    await page.evaluate(()=>window.setup(0));
    const baseline = await heap();
    await page.evaluate(n=>window.setup(n),n);
    const delta = await heap()-baseline;
    const rows = await page.evaluate(()=>{
      for(let i=0;i<5;i++) window.sample();
      window.verify();
      return Array.from({length:21},()=>window.sample());
    });
    report.cases.push({n,heapDeltaBytes:delta,triangles:n*(meshes[0].length+meshes[1].length)/36,
      prepMedianMs:q(rows.map(r=>r.prep),.5),syncMedianMs:q(rows.map(r=>r.total),.5),
      syncP95Ms:q(rows.map(r=>r.total),.95)});
  }
  console.log(JSON.stringify(report,null,2));
} finally { await browser.close(); }
