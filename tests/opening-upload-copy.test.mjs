import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 3A: an opening image may be PNG, JPEG or WebP (JPEG and WebP become a PNG of the same size, original kept),
// and the opening frame's authored prompt can be copied. Offline: no ComfyUI, no AI request.

// The shared fixture plans a full-frame, animated opening shot with three visual states and an approved plan.
async function project(f){
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  return '/projects/'+setup.id;
}
async function openingKey(f,base){
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval?.openings?.[0];
  assert.ok(opening,'the plan has an opening frame');
  return opening.fingerprint;
}

test('an opening image uploaded as JPEG or WebP becomes a PNG candidate, and the original stays on record',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-opening-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const jpeg=join(dir,'opening.jpg');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=teal:s=320x180','-frames:v','1',jpeg]);
  const f=await app(t);const base=await project(f);
  const key=await openingKey(f,base);
  const route=f.url()+'/api'+base+'/sequences/import/'+key;
  const sent=await fetch(route,{method:'POST',headers:{'Content-Type':'image/jpeg','X-Wanderer':'1','X-File-Name':'opening.jpg'},body:await readFile(jpeg)});
  assert.equal(sent.status,201,await sent.clone().text());
  const report=(await f.get(base+'/sequences')).body;
  const item=report.assets.find(a=>a.fingerprint===key);
  assert.equal(item.candidates.length,1);
  const candidate=item.candidates[0];
  assert.equal(candidate.model,'local-import');
  assert.equal(candidate.meta.width,320);assert.equal(candidate.meta.height,180);
  assert.equal(candidate.mime,'image/png','the production picture is a PNG');
  assert.equal(candidate.meta.original.mime,'image/jpeg');
  assert.equal(candidate.meta.normalization.to,'image/png');
  assert.equal(candidate.meta.normalization.colorConversion,'YUV to RGB by the decoder');
  assert.equal(item.binding,null,'nothing is approved automatically');
  const state=await f.state();
  const assets=state.assets.filter(a=>a.id===candidate.id||a.name.startsWith('Original · opening.jpg'));
  const production=assets.find(a=>a.id===candidate.id);
  const original=assets.find(a=>a.name==='Original · opening.jpg');
  assert.equal(production.mime,'image/png','the production picture is a PNG');
  assert.ok(original,'the uploaded JPEG is kept as its own asset');
  assert.equal(original.mime,'image/jpeg');
  const served=Buffer.from(await (await fetch(f.url()+'/api/assets/'+original.id,{headers:{'X-Wanderer':'1'}})).arrayBuffer());
  assert.equal(Buffer.compare(served,await readFile(jpeg)),0,'the original bytes are preserved');
});

test('a WebP opening image is accepted; video and other types are refused for production frames',async t=>{
  const f=await app(t);const base=await project(f);
  const key=await openingKey(f,base);
  const webp=new URL('./fixtures/media/navy-64x48.webp',import.meta.url);
  const ok=await fetch(f.url()+'/api'+base+'/sequences/import/'+key,{method:'POST',headers:{'Content-Type':'image/webp','X-Wanderer':'1','X-File-Name':'opening.webp'},body:await readFile(webp)});
  assert.equal(ok.status,201,await ok.clone().text());
  const item=(await f.get(base+'/sequences')).body.assets.find(a=>a.fingerprint===key);
  assert.equal(item.candidates[0].meta.width,64);
  assert.equal(item.candidates[0].meta.normalization.from,'image/webp');
  const video=await fetch(f.url()+'/api'+base+'/sequences/import/'+key,{method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'clip.mp4'},body:Buffer.from('0000ftypisom00000000')});
  assert.ok(video.status>=400&&video.status<500,'video is refused for a production frame');
});

test('an opening frame’s prompt is copied with no word budget and no AI request',async t=>{
  const f=await app(t);const base=await project(f);
  const key=await openingKey(f,base);
  const a=await f.get(base+'/sequences/prompt/'+key);
  const b=await f.get(base+'/sequences/prompt/'+key);
  assert.equal(a.status,200,JSON.stringify(a.body).slice(0,200));
  assert.deepEqual(a.body,b.body,'the same text every time');
  assert.equal(a.body.profile,'external');// Phase 5: the complete external prompt of a full-frame picture
  assert.deepEqual(a.body.omitted,[]);
  assert.ok(a.body.positive.length>0);
  assert.equal((await f.get(base+'/sequences/prompt/'+'0'.repeat(32))).status,404);
});
