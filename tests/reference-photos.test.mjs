// A photo from the internet may be looked at by the AI before it draws an object or a place. Nothing here asks a real site or a real AI.
import assert from 'node:assert/strict';
import {existsSync,readFileSync} from 'node:fs';
import test from 'node:test';
import {drawFromPhoto} from '../app/server/creative/reference-photos.mjs';
import {compileStickDesigns,fillRows,soften,stickDesignPrompt,stickDesignSchema} from '../app/server/creative/stick-design.mjs';
import {buildStage} from '../app/shared/stick/build.mjs';
import {fakePhotoSites,jpeg} from './helpers/fake-photo-sites.mjs';
import {stickAdapter,stickProject} from './helpers/stick-project.mjs';

test('photos are searched by the typed words only, kept, and shown through the app',async t=>{
  const sites=fakePhotoSites(t),f=await stickProject(t),place='place-'+(await f.doc()).draft.environments[0].identity.id,at=`/projects/${f.id}/reference-photos`;
  const first=await f.ok(at+'?target='+place);assert.deepEqual([first.words,first.photos,sites.seen.length],['Forest',[],0],'opening asks no site');
  const found=await f.ok(at,{target:place,words:'pine "forest" -x'});
  assert.deepEqual([found.words,found.photos.length,sites.seen.length],['pine forest x',12,1],'icons, drawings and other addresses are left out, and one good site is enough');
  assert.equal(sites.seen[0].words,'pine forest x filetype:bitmap');assert.equal(sites.seen[0].agent,'WanderHub');assert.doesNotMatch(sites.seen[0].all,/Mira|Grove/);
  assert.deepEqual(Object.keys(found.photos[0]).sort(),['id','licence','maker','page','title']);assert.equal(found.photos[0].maker,'Maker 1');
  assert.equal((await f.ok(at,{target:place,words:'pine forest x'})).photos.length,12);assert.equal(sites.seen.length,1,'the same words cost no search');
  const more=await f.ok(at,{target:place,words:'pine forest x',more:true});
  assert.deepEqual([...new Set(sites.seen.map(s=>s.site))],['commons','en','openverse']);assert.equal(more.photos.filter(p=>p.title==='Flickr forest').length,1);assert.ok(!more.photos.some(p=>p.title==='Elsewhere'));
  assert.equal((await f.ok(at+'?target='+place)).photos.length,more.photos.length,'what was found is there next time');
  const shown=await fetch(f.url+'/api'+at+'/'+found.photos[0].id);assert.equal(shown.headers.get('content-type'),'image/jpeg');assert.deepEqual(Buffer.from(await shown.arrayBuffer()),jpeg);
  sites.state.bytes=Buffer.from('<html>not a photo</html>');assert.equal((await fetch(f.url+'/api'+at+'/'+found.photos[1].id)).status,502);
  assert.equal((await f.call(at,{target:'place-other',words:'x'})).status,404);assert.equal((await f.call(at,{target:place,words:'"-'})).status,400);
});

test('a busy site is passed over, and only when all fail is it said',async t=>{
  const sites=fakePhotoSites(t),f=await stickProject(t),place='place-'+(await f.doc()).draft.environments[0].identity.id,at=`/projects/${f.id}/reference-photos`;
  sites.state.busy=true;sites.state.limited=true;
  assert.deepEqual((await f.ok(at,{target:place,words:'forest'})).photos.map(p=>p.title),['Forest 40','Forest 42','Forest 41'],'the best article first');
  const real=globalThis.fetch;globalThis.fetch=async(input,init)=>String(input).includes('wikipedia')?Response.json({error:{}}):real(input,init);
  const failed=await f.call(at,{target:place,words:'pine'});globalThis.fetch=real;
  assert.equal(failed.status,503);assert.match(failed.body.error,/limit for now/);
});

test('a photo is for one object or place that has it',async t=>{
  fakePhotoSites(t);const adapter=stickAdapter(),f=await stickProject(t,{server:{creativeAdapters:{Codex:adapter,'OpenRouter Free':adapter}}}),{draft,version}=await f.doc(),place='place-'+draft.environments[0].identity.id,who=draft.characters[0].identity.id;
  const {photos:[photo]}=await f.ok(`/projects/${f.id}/reference-photos`,{target:place,words:'forest'}),ask=body=>f.call(`/projects/${f.id}/creative/generate`,{version,stage:'stick-design',...body});
  assert.equal((await ask({designIds:[who],photo:photo.id})).status,400);assert.equal((await ask({designIds:[place],photo:'other'})).status,404);
  await f.ok('/ai/routes',{default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{identity:{provider:'OpenRouter Free',model:'fixture',reasoning:'default'}}});
  const blind=await ask({designIds:[place],photo:photo.id});assert.equal(blind.status,400);assert.match(blind.body.error,/cannot look at pictures/);
});

const draft={characters:[],environments:[],props:[{id:'p1',name:'Pritong manok',description:'fried chicken'}],stickDesigns:{characters:[],models:[],movements:[],effects:[],approved:{}}};
const shape=color=>({type:'rect',color,points:[0,0,1,1],width:0,glow:false}),answer=color=>({characters:[],effects:[],models:[{id:'p1',name:'x',category:'object',size:'table',ready:'Fried chicken',shapes:[shape(color)],parts:[],seats:[]}]});
test('the AI gets the photo, then its own drawing beside it once',async()=>{
  const asked=[],files=[],notes=[],design={ids:['p1'],instruction:'a drumstick',fresh:true,photo:'x'};
  const run=(draw,failed=()=>{})=>drawFromPhoto({photo:{bytes:jpeg,mime:'image/jpeg'},draw,notes,failed,update:()=>{},signal:new AbortController().signal,prompt:stickDesignPrompt(draft,design),checkPrompt:made=>stickDesignPrompt(draft,{...design,check:made}),
    compile:raw=>compileStickDesigns(raw,draft,['p1'],[],design),ask:async(prompt,images)=>{asked.push([prompt,images.map(i=>readFileSync(i.path))]);files.push(...images.map(i=>i.path));return {result:answer(asked.length===1?'#aa5511':'#cc7722'),usage:{input:10,output:5,reasoning:null}};}});
  const done=await run(async d=>{assert.equal(d.stickDesigns.models[0].shapes[0].color,'#aa5511','the photo is drawn, not the ready-made chicken');return Buffer.from('drawn');});
  assert.equal(done.result.models[0].shapes[0].color,'#cc7722');assert.deepEqual(done.usage,{input:20,output:10,reasoning:null});
  assert.deepEqual(asked.map(a=>a[1].map(String)),[[String(jpeg)],[String(jpeg),'drawn']]);
  assert.match(asked[0][0],/The attached picture is a photo/);assert.match(asked[0][0],/The person asks: a drumstick/);assert.doesNotMatch(asked[0][0],/"current"/);
  assert.match(asked[1][0],/Picture 2 is how the app shows current/);assert.match(asked[1][0],/"current"/);assert.match(asked[1][0],/The person asked: a drumstick/);
  assert.match(asked[0][0],/Write no name, brand, plate/);assert.equal(stickDesignSchema(['p1'],true).properties.models.minItems,1,'an empty answer is not a drawing');assert.equal(stickDesignSchema(['p1']).properties.models.minItems,undefined);
  assert.ok(files.every(path=>!existsSync(path)),'nothing is left on this computer');assert.deepEqual(notes,[]);
  asked.length=0;let told=null;const kept=await run(async()=>{throw new Error('no browser');},e=>{told=e;});
  assert.equal(kept.result.models[0].shapes[0].color,'#aa5511');assert.match(notes[0],/without the last comparison/);assert.equal(told.message,'no browser');
  assert.doesNotMatch(stickDesignPrompt(draft,{ids:['p1']}),/photo a? ?person|attached picture/);
});

test('a path traced from a photo is rounded, and what has sharp corners is not',()=>{
  const ring=Array.from({length:16},(_,i)=>[Math.cos(i/8*Math.PI),Math.sin(i/8*Math.PI)]).flat(),radii=soften({type:'polygon',points:ring}).points.reduce((all,v,i,p)=>i%2?all:[...all,Math.hypot(v,p[i+1])],[]);
  assert.equal(radii.length,64);assert.ok(Math.min(...radii)>.98,'no flat sides are left');
  const box={type:'polygon',points:[0,0,1,0,2,0,3,0,3,1,3,2,3,3,2,3,1,3,0,3,0,2,0,1]},corners=soften(box).points;
  assert.ok([[0,0],[3,0],[3,3],[0,3]].every(([x,y])=>corners.some((v,i)=>i%2===0&&v===x&&corners[i+1]===y)));assert.ok(Math.max(...corners)<=3&&Math.min(...corners)>=0,'a square stays a square');
  const house={type:'polygon',points:[0,0,2,0,4,0,4,3,2,5,0,3,0,1.5]};assert.ok(soften(house).points.join().includes('4,3,'));for(let i=0,p=soften(house).points;i<p.length;i+=2)assert.ok(p[i]>=0&&p[i]<=4&&p[i+1]<=5,'the walls and roof of a house stay straight');
  for(const same of [{type:'polygon',points:[0,0,2,0,1,2]},{type:'rect',points:[0,0,1,1]},{type:'ellipse',points:[0,0,1,1]}])assert.equal(soften(same),same);
});

test('a full shelf is one bottle and how many there are',()=>{
  const bottle=[{type:'rect',color:'#ff0000',points:[0,5,.2,5.5]},{type:'ellipse',color:'#ffffff',points:[.1,5.6,.05,.05]}],row={shapes:bottle,across:3,down:2,stepX:.3,stepY:1,colors:['#ff0000','#00ff00']},made=fillRows([row]);
  assert.deepEqual([made.length,made[2].points,made[2].color,made[3].points,made[3].color,made[6].points],[12,[.3,5,.5,5.5],'#00ff00',[.4,5.6,.05,.05],'#ffffff',[0,4,.2,4.5]]);
  assert.deepEqual(fillRows([{...row,stepY:-1}]),made,'a step down may be given as a negative number');
  assert.ok(fillRows([{...row,shapes:bottle.map(s=>({...s,ambient:'sway'}))}]).every(s=>s.ambient==='none'),'a label stays on its bottle');
  const put=fillRows([{...row,x:2,y:7}]);assert.deepEqual([put[0].points,put[1].points,put[11].points],[[2,6.35,2.2,6.85],[2.1,6.95,.05,.05],[2.7,5.95,.05,.05]],'its left side and top go where the row starts');
  assert.deepEqual([fillRows(undefined),fillRows([null,{shapes:'x'}])],[[],[]]);assert.ok(fillRows(Array(30).fill({...row,across:9e9,down:9e9})).length<=600);
  const given={characters:[],effects:[],models:[{...answer('#aa5511').models[0],rows:[row]}]},before=structuredClone(given);compileStickDesigns(given,draft,['p1'],[],{photo:'x'});assert.deepEqual(given,before,'the answer is left as it was given');
  const kept=compileStickDesigns(given,draft,['p1'],[],{photo:'x'});assert.equal(kept.stickDesigns.models[0].shapes.length,13);assert.equal(kept.stickDesigns.models[0].rows,undefined);
  assert.ok(stickDesignSchema(['p1'],true).properties.models.items.properties.rows);assert.equal(stickDesignSchema(['p1']).properties.models.items.properties.rows,undefined);
});

test('a place from a photo keeps its own counter, and other places still get the painted one',()=>{
  const plan={...draft,props:[],environments:[{name:'Sari-sari store',identity:{id:'e1',fields:{}}}]},rect=(color,...points)=>({type:'rect',color,points,width:0,glow:false}),shapes=[rect('#ddccaa',-20,0,20,18),rect('#888888',-20,-12,20,0),rect('#77bbdd',-3,1.5,3,1.75),rect('#223344',-2.8,.1,2.8,1.4)];
  const made=photo=>compileStickDesigns({characters:[],effects:[],models:[{id:'place-e1',name:'x',category:'object',size:'big',ready:'none',shapes,parts:[],seats:[]}]},plan,['place-e1'],[],{style:'Cinematic Cartoon',...(photo?{photo}:{})}).stickDesigns;
  const tables=designs=>JSON.stringify(buildStage({environment:'stage',place:'place-e1',effect:'none',camera:'static',actors:[],actions:[],props:[],objects:[],comic:[]},designs,'Cinematic Cartoon',1,4,[],720,1280).nodes);
  assert.equal(made('x').models[0].photo,true);assert.equal(made().models[0].photo,undefined);assert.notEqual(tables(made('x')),tables({...made('x'),models:made('x').models.map(({photo,...m})=>m)}));
});
