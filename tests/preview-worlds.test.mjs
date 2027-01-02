import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

test('the static preview lists usable built-in worlds and their designs',async()=>{
  const bundle=await build({entryPoints:['app/client/preview/demo-api.ts'],bundle:true,platform:'node',
    format:'esm',write:false,logLevel:'silent'});
  const {previewFetch}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const prior=globalThis.location;
  globalThis.location={href:'https://preview.example/',origin:'https://preview.example'};
  try{
    const response=await previewFetch('/api/worlds');
    assert.equal(response.status,200);
    const worlds=await response.json();
    assert.deepEqual(worlds.map(w=>w.id),['built-in-isidro','built-in-barangay']);
    assert.ok(worlds.every(w=>w.builtIn&&w.world.items.length>0));
    const designs=await previewFetch('/api/worlds/'+worlds[0].id+'/designs');
    assert.equal(designs.status,200);
    assert.deepEqual(await designs.json(),{});
    const write=await previewFetch('/api/worlds',{method:'POST'});
    assert.equal(write.status,503);
  }finally{if(prior===undefined)delete globalThis.location;else globalThis.location=prior;}
});
