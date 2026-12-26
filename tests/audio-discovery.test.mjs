import test from 'node:test';
import assert from 'node:assert/strict';
import {app,until} from './helpers/app-fixtures.mjs';
import {fakeOpenverse,listener,model} from './helpers/fake-openverse.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {facebookPost,localDraft} from '../app/shared/publish.ts';
import {readSound} from '../app/server/audio-production/discovery.mjs';

const base='/audio-production/discovery';
const done=async(f,query='')=>until(async()=>{const {body}=await f.get(base+query);return body.running?null:body;});
const useAi=async f=>{const r=await f.post('/ai/routes',{default:{provider:'Codex',model:model.id,reasoning:'default'},overrides:{}});assert.equal(r.status,200,JSON.stringify(r.body));return (await f.get(base)).body.route;};

test('only free sounds from known places are offered; an approved one is saved with its credit, and its copies keep it',async t=>{
  const web=fakeOpenverse(t),f=await app(t,{creativeAdapters:{}});
  assert.equal((await f.post(base+'/search',{text:' - "'})).status,400);assert.equal((await f.post(base+'/search',{text:'x',kind:'video'})).status,400);
  assert.equal((await f.post(base+'/search',{text:'-rooster" ',kind:'effect'})).status,202);const first=await done(f);
  assert.deepEqual([web.seen[0].q,web.seen[0].all.license,web.seen[0].all.source,web.seen[0].all.length],['rooster','by,cc0,pdm','freesound','shortest'],'signs that Openverse reads as instructions are gone');
  assert.deepEqual(first.last.sounds.map(s=>s.title),['Rooster far','Rooster near'],'another licence, an unknown place and an OGG are left out');assert.equal(first.left,8);assert.ok(!JSON.stringify(first).includes('upload.wikimedia.org'));
  // The same words again, also after a restart, cost no search.
  await f.post(base+'/search',{text:'Rooster',kind:'effect'});await done(f);await f.restart();await f.post(base+'/search',{text:'rooster',kind:'effect'});assert.equal((await done(f)).last.sounds.length,2);assert.equal(web.seen.length,1);
  const [far,near]=first.last.sounds,part=await fetch(f.url()+`/api${base}/sounds/${far.id}/listen`,{headers:{range:'bytes=0-99'}});
  assert.deepEqual([part.status,part.headers.get('content-type'),(await part.arrayBuffer()).byteLength],[206,'audio/wav',100]);assert.equal((await f.get('/audio-production/library')).body.length,0,'listening saves nothing');
  assert.equal((await f.post(`${base}/sounds/${near.id}/skip`)).body.state,'skipped');assert.equal((await f.post(`${base}/sounds/${near.id}/skip`,{undo:true})).body.state,'found');
  const both=await Promise.all([1,2].map(()=>f.post(`${base}/sounds/${far.id}/approve`,{moods:['happy']})));assert.deepEqual(both.map(r=>r.status).sort(),[200,409]);
  const [asset]=(await f.get('/audio-production/library')).body,credit='“Rooster far” by Maker 1, CC BY 4.0, https://commons.wikimedia.org/wiki/1';
  assert.deepEqual([asset.name,asset.mime,asset.credits],['Rooster far.wav','audio/wav',[{text:credit,required:true}]]);assert.deepEqual((await f.get('/music-tags')).body.map(x=>[x.assetId,x.moods,x.credit]),[[asset.id,['happy'],credit]]);
  assert.equal((await f.post(`${base}/sounds/${far.id}/approve`)).body.assetId,asset.id,'approving again saves nothing twice');assert.equal((await f.post(`${base}/sounds/${far.id}/skip`)).status,409);
  const cut=await f.post(`/audio-production/library/${asset.id}/trim`,{start:0,end:1});assert.equal(cut.status,201,JSON.stringify(cut.body));assert.equal((await f.get('/audio-production/library')).body.find(e=>e.role==='trimmed').credits[0].text,credit);
  const gone=await fetch(f.url()+'/api/audio-production/library/'+asset.id,{method:'DELETE',headers:{'x-wanderer':'1'}});assert.equal(gone.status,200);assert.equal((await f.get(base)).body.last.sounds[0].state,'found','a deleted file can be approved again');
  web.state.limited=true;await f.post(base+'/search',{text:'thunder'});const stopped=await done(f);assert.match(stopped.failed.detail,/10 searches a day.*about 2 hours/);assert.equal(stopped.left,0);
  assert.equal((await f.get(base+'/sounds/00000000-0000-4000-8000-000000000099/listen')).status,404);
});
test('the AI gives the words and the order after a yes, suggests sounds for the scenes, and the post names the makers',async t=>{
  const web=fakeOpenverse(t),asked=[],f=await app(t,{creativeAdapters:{Codex:listener(asked)}}),setup=await sequenceControlFixture(f,{fullFrame:true,distinct:true}),route=await useAi(f),ai={ai:true,confirm:true,route};
  const want={text:'malungkot na gitara para kay Lolo'};
  assert.equal((await f.post(base+'/search',{...want,...ai,confirm:false})).status,400);assert.equal((await f.post(base+'/search',{...want,...ai,route:{...route,model:'other'}})).status,409);assert.equal(asked.length,0);
  await f.post(base+'/search',{...want,...ai});const found=await done(f);
  assert.deepEqual(web.seen.map(s=>s.q),['harana guitar','sad guitar'],'it stops at the first words that find enough');assert.equal(asked.length,2);assert.ok(web.seen.every(s=>!/lolo/i.test(JSON.stringify(s.all))));
  const song=found.last.sounds[0];assert.deepEqual([song.title,song.why,song.moods,found.last.sounds.length],['Sad guitar','It is close and clear.',['sad'],13]);
  assert.equal((await f.post(base+'/projects/'+setup.id,ai)).status,202);const {ideas,failed}=await done(f,'?project='+setup.id);assert.equal(failed,null);
  assert.deepEqual(ideas.map(i=>[i.scene,i.name,i.words]),[[1,'Rooster at dawn',['rooster']]],'a scene that does not exist is left out');assert.equal((await done(f)).ideas,null);
  const facts=async()=>(await f.get('/projects/'+setup.id+'/publish/facts')).body.credits;assert.deepEqual(await facts(),[]);
  const {body:{assetId}}=await f.post(`${base}/sounds/${song.id}/approve`,{moods:song.moods});
  const set=await f.post(setup.scope+'/intro-audio',{assetId});assert.equal(set.status,200,JSON.stringify(set.body));assert.deepEqual(await facts(),[song.credit]);
  const kit={...localDraft('T','Story','Kids',[]),credits:'Voice by Ana'},text=facebookPost(kit,{soundCredits:[song.credit]});
  assert.match(text,/Sounds: “Sad guitar” by Maker 6, CC BY 4\.0/);assert.ok(text.includes('Voice by Ana'));assert.equal(facebookPost({...kit,credits:song.credit},{soundCredits:[song.credit]}).split(song.credit).length,2,'a maker already named is not named twice');
  // Deleting the video removes its suggestions; the sound stays in Assets.
  assert.equal((await fetch(f.url()+'/api/projects/'+setup.id,{method:'DELETE',headers:{'x-wanderer':'1'}})).status,200);assert.equal((await f.get('/audio-production/library')).body.filter(e=>!e.name.startsWith('Built-in: ')).length,1);
});
test('a sound is read only when this app may use it',()=>{
  const a={id:'4ec405e1-163b-4dd3-8e96-b2847535b799',title:'Rooster_2.wav',creator:'AGFX',url:'https://cdn.freesound.org/previews/43/x-hq.mp3',foreign_landing_url:'https://freesound.org/people/AGFX/sounds/43382',license:'cc0',license_version:'1.0',filetype:'mp3',duration:2981,tags:null};
  assert.deepEqual([readSound(a).title,readSound(a).ext,readSound(a).mustCredit],['Rooster_2','mp3',false]);assert.equal(readSound({...a,url:'https://prod-1.storage.jamendo.com/?trackid=1',filetype:'mp32'}).ext,'mp3');
  for(const bad of [{url:'http://cdn.freesound.org/x.mp3'},{url:'https://cdn.freesound.org.evil.com/x.mp3'},{license:'by-nc'},{license:'constructor'},{license:'by',license_version:'x'},{duration:0},{foreign_landing_url:'javascript:alert(1)'},{id:'../x'}])assert.equal(readSound({...a,...bad}),null,JSON.stringify(bad));
});
