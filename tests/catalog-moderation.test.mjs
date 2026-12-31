import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogVisible,createCatalogModeration,catalogFamilies,familyRetired} from '../js/ui/catalog-moderation.js';
test('withdrawn common asset excluded everywhere; private assets and original records survive',()=>{
 const rows=[{id:'a'},{id:'b'},{id:'a',private:true}],retired=new Set(['a']);
 assert.deepEqual(catalogVisible(rows,retired,false,a=>!a.private),[rows[1],rows[2]]);
 assert.equal(catalogVisible(rows,retired,true).length,3);assert.equal(rows.length,3);
});
test('member cannot mutate; owner writes using session account; sign out revokes control',async()=>{
 let owner=false,posts=0;
 const client=createCatalogModeration(async(path,options)=>{
  if(path.endsWith('/me'))return Response.json({userId:'account',engineAccess:true});
  if(options.method==='POST'){posts++;assert.equal(options.headers['X-Warlike-Engine-Account'],'account');return Response.json({ok:true})}
  return Response.json({userId:'account',canModerate:owner,retiredIds:['a']});
 });
 await client.refresh();assert.equal(client.canModerate,false);await assert.rejects(client.change(['b'],true));assert.equal(posts,0);
 owner=true;await client.refresh();await client.change(['b'],true);assert.equal(client.retiredIds.has('b'),true);
 await client.change(['b'],false);assert.equal(client.retiredIds.has('b'),false);assert.equal(posts,2);
 client.invalidate();assert.equal(client.canModerate,false);await assert.rejects(client.change(['b'],true));
});

test('custom folder variant and canonical collection master moderate exactly the same family',()=>{
 const base={author:'WarLike',pack:'vehicles',shape:'glb'};
 const master={...base,id:'tank'},light={...base,id:'tank-damaged-light'},destroyed={...base,id:'tank-damaged'};
 const family=catalogFamilies([master,light,destroyed]);
 assert.deepEqual(family(light.id),[master.id,light.id,destroyed.id]);
 assert.deepEqual(family(master.id),family(destroyed.id));
 const partial=new Set([destroyed.id]);
 assert.equal(familyRetired(master,partial,family),true);
 assert.deepEqual(catalogVisible([master],partial,false,()=>true,family),[]);
 assert.deepEqual(catalogVisible([light],partial,false,()=>true,family),[]);
 assert.deepEqual(catalogVisible([light],partial,true,()=>true,family),[light]);
 assert.deepEqual(catalogVisible([light],partial,false,()=>false,family),[light]);
});
