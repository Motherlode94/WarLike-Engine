// CERT.07: exercise the real text importer in Chromium. This is not a Godot runtime test.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const root = new URL('../', import.meta.url);
const origin = 'http://cert.local';
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--disable-gpu']
});
try {
  const page = await browser.newPage({ serviceWorkers: 'block' });
  const errors = [];
  const resources = [];
  page.on('pageerror', e => errors.push(e.message));
  // Serve repository modules from memory without a listening socket or external requests.
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    if (url.origin === origin && path === '/') {
      return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>CERT.07</title>' });
    }
    resources.push(path);
    if (url.origin !== origin || !/^\/(js|script-editor)\/[\w./-]+\.js$/.test(path)) {
      errors.push('Unexpected request ' + path);
      return route.abort();
    }
    try {
      const body = await readFile(new URL(path.slice(1), root));
      return route.fulfill({ contentType: 'text/javascript', body });
    } catch (e) {
      errors.push(e.message);
      return route.abort();
    }
  });
  await page.goto(origin);
  const result = await page.evaluate(async () => {
    const { buildGodotImport } = await import('/js/core/godot-scene-import.js');
    const two = buildGodotImport([
      '[gd_scene format=3]', '[node name="Root" type="Node2D"]',
      'position = Vector2(100, 200)', '[node name="Child" type="Node2D" parent="."]',
      'position = Vector2(25, 50)'
    ].join('\n'), { mode: '2d', firstId: 31 });
    const scene = [
      '[gd_scene format=3]', '[ext_resource type="Script" path="res://spin.gd" id="1"]',
      '[sub_resource type="BoxMesh" id="box"]', 'size = Vector3(2, 1, 3)',
      '[node name="Root" type="Node3D"]', 'position = Vector3(1, 0, 2)',
      '[node name="Cube" type="MeshInstance3D" parent="."]', 'position = Vector3(2, 1, 3)',
      'mesh = SubResource("box")', 'script = ExtResource("1")'
    ].join('\n');
    const script = 'extends Node3D\nfunc _ready():\n    rotate_y(1)';
    const projectScripts = [];
    const three = buildGodotImport(scene, { mode: '3d', firstId: 50, projectScripts,
      files: new Map([['spin.gd', script]]) });
    let missing = '';
    try { buildGodotImport(scene, { mode: '3d', projectScripts }); }
    catch (e) { missing = e.message; }
    const child = two.entities[1], pivot = three.entities[1], mesh = three.entities[2];
    return {
      point: [child.parentId, child.x, child.y],
      pivot: [pivot.parentId, pivot.x, pivot.y, pivot.elevation3d],
      mesh: [mesh.parentId === pivot.id, mesh.assetId, mesh.w],
      scriptPreserved: pivot.warScripts[0].source === script && three.scripts[0].source === script,
      originalScripts: projectScripts.length, missing
    };
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(result.point, [31, 125, 250]);
  assert.deepEqual(result.pivot, [50, 192, 320, 1]);
  assert.deepEqual(result.mesh, [true, 'primitive-cube', 128]);
  assert.equal(result.scriptPreserved, true);
  assert.equal(result.originalScripts, 0);
  assert.match(result.missing, /Script manquant/);
  console.log(JSON.stringify({ chromium: browser.version(), scope: 'import-only',
    modules: resources.length, result }, null, 2));
} finally {
  await browser.close();
}
