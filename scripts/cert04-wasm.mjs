import {readFile} from 'node:fs/promises';
import {initializeNative3d,nativeDiagnostics} from '../js/core/native-3d.js';
const wasmBinary=await readFile(new URL('../native/dist/warlike_pathfinding.wasm',import.meta.url));
await initializeNative3d({wasmBinary});
if(!nativeDiagnostics().capabilities.navigation) throw Error('Native pathfinding unavailable');
await import('./cert04-navigation.mjs');
const diagnostics=nativeDiagnostics();
console.error(JSON.stringify(diagnostics));
if(!diagnostics.calls.paths) throw Error('No native path query');
