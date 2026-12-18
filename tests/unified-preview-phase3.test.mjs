import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'vite';

test('static preview serves synthetic scene data and rejects external operations',async t=>{
  const vite=await createServer({configFile:false,envDir:false,envPrefix:[],appType:'custom',optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true},
    define:{__WANDERHUB_PREVIEW__:'true',__WANDERHUB_BUILD_INFO__:'{}'}});
  const oldLocation=globalThis.location;
  globalThis.location=new URL('http://localhost/');
  t.after(async()=>{if(oldLocation===undefined)delete globalThis.location;else globalThis.location=oldLocation;await vite.close();});
  const {previewFetch}=await vite.ssrLoadModule('/app/client/preview/demo-api.ts');
  const get=async path=>{const r=await previewFetch(path);return {status:r.status,body:await r.json()};};
  const state=await get('/api/state'),sheet=await get('/api/projects/demo-project-1/sequences');
  assert.equal(state.body.projects.length,2);
  assert.ok(state.body.creative['demo-project-1'].draft);
  assert.ok(sheet.body.shots.length>0&&sheet.body.assets.length>0);
  assert.ok(sheet.body.assets.every(row=>state.body.assets.some(asset=>asset.id===row.binding.asset_id)));
  assert.equal((await get('https://example.com/api/state')).status,403);
  const action=await previewFetch('/api/motion-effects/sam2/install',{method:'POST',body:'{}'});
  assert.equal(action.status,503);
  assert.equal((await get('/api/projects/demo-project-2/sequences')).body.shots.length,0);
});
