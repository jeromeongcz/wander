import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {start} from '../app/server/index.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {designTargets,stickDesignPrompt,stickDesignSchema,compileStickDesigns} from '../app/server/creative/stick-design.mjs';
import {cleanDesigns,designKey,unapprovedDesigns} from '../app/shared/stick/designs.mjs';

const identity=id=>({id,fields:{}});
const draft={characters:[{name:'Mira',description:'A tall gardener',identity:identity('mira')}],environments:[{name:'Grove',description:'Old trees',identity:identity('grove')}],props:[{id:'lamp',name:'Lamp',description:'Brass'}],scenes:[]};
const box=color=>({type:'rect',color,points:[-1,0,1,2],width:.1,glow:false});
const person=(id,color='#aa8866')=>({id,type:'human',head:[box(color)],torso:[box('#335577')]});
const answer={characters:[person('mira')],models:[{id:'lamp',name:'Lamp',category:'object',shapes:[box('#c9a227'),{type:'star'}],parts:[],seats:[]},{id:'place-grove',name:'Grove',category:'object',shapes:[box('#2f6b3a')],parts:[],seats:[]},{id:'stranger',name:'x',shapes:[box('#000000')]}]};

test('every character, prop and place is a design target, and the request names them',()=>{
  const targets=designTargets(draft);
  assert.deepEqual([targets.characters.map(x=>x.id),targets.models.map(x=>x.id)],[['mira'],['lamp','place-grove']]);
  const prompt=stickDesignPrompt(draft,{ids:['mira'],instruction:'Red scarf'});
  assert.match(prompt,/A tall gardener/);assert.match(prompt,/Red scarf/);assert.doesNotMatch(prompt,/Brass/);
  assert.deepEqual(stickDesignSchema(['mira']).properties.characters.items.properties.id.enum,['mira']);
});
test('invalid shapes and uninvited designs are dropped, the valid ones kept',()=>{
  const next=compileStickDesigns(answer,draft,['mira','lamp','place-grove']);
  assert.deepEqual(next.stickDesigns.models.map(m=>m.id),['lamp','place-grove']);
  assert.equal(next.stickDesigns.models[0].shapes.length,1);
  assert.throws(()=>compileStickDesigns({characters:[],models:[]},draft,['mira']),/no usable/i);
});
test('regenerating one leaves the others, and their approval, unchanged; the changed one needs approval again',()=>{
  const first=compileStickDesigns(answer,draft,['mira','lamp','place-grove']);
  for(const d of [...first.stickDesigns.characters,...first.stickDesigns.models])first.stickDesigns.approved[d.id]=designKey(d);
  const shots=[{stage:{actors:[{id:'mira'}],objects:[],props:[{model:'lamp'}],place:'place-grove'}}];
  assert.deepEqual(unapprovedDesigns(first.stickDesigns,shots),[]);
  const next=compileStickDesigns({characters:[person('mira','#112233')],models:[]},first,['mira']);
  assert.deepEqual(next.stickDesigns.models,first.stickDesigns.models);
  assert.deepEqual(unapprovedDesigns(next.stickDesigns,shots),['mira']);
  assert.deepEqual(cleanDesigns(next.stickDesigns),next.stickDesigns,'survives save and reload');
});
test('a character with no design does not block a shot',()=>{
  assert.deepEqual(unapprovedDesigns(undefined,[{stage:{actors:[{id:'mira'}]}}]),[]);
});

test('references are designed through the server, saved, approved by hand, and gate the scene plan',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'stick-design-'));
  const routes={default:{provider:'Codex',model:'fixture',reasoning:'default'},overrides:{}};
  const adapter={catalog:async()=>[{id:'fixture',label:'Offline fixture',reasoning:['default']}],generate:async(_route,prompt,schema)=>{
    const reply=result=>({result,actualModel:'fixture',usage:{input:1,output:1,reasoning:null}});
    if(schema.properties.scenes)return reply({title:'Grove',logline:'Mira walks.',storyArc:'She walks on.',script:[],characters:[{name:'Mira',description:'Green coat'}],environments:[{name:'Forest',description:'Cedars'}],props:[],
      scenes:[{title:'Walk',seconds:8,beat:'Mira walks.',narration:'',dialogue:[],characters:['Mira'],environment:'Forest',sourceIds:[]}]});
    if(schema.properties.characters){
      const ids=schema.properties.characters.items.properties.id.enum;
      return reply({characters:[person(ids[0])],models:[]});
    }
    const brief=JSON.parse(prompt.slice(prompt.lastIndexOf('\n')+1));
    return reply({objective:'Walk',emotion:'Calm',style:[],movements:[],shots:[{title:'Walk',seconds:8,fields:[],characterIds:brief.characters.map(c=>c.id),objectIds:[],camera:'Static',narrationWords:0,dialogueLines:0,
      stage:{environment:'forest',effect:'none',camera:'static',actors:[{id:brief.characters[0].id,x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[],objects:[],comic:[],crowd:null}}]});
  }};
  const server=await start({port:0,dir,creativeAdapters:{Codex:adapter}});
  t.after(async()=>{await server.close();await rm(dir,{recursive:true,force:true})});
  const api=`http://127.0.0.1:${server.port}/api`;
  const call=async(path,body)=>{const r=await fetch(api+path,body===undefined?undefined:{method:'POST',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify(body)});return {status:r.status,body:await r.json()}};
  const state=async()=>(await call('/state')).body;
  const created=await call('/projects',{title:'Grove',kind:'Original short story',format:'16:9',premise:'Mira walks.',config:{...configDefault,duration:8,sceneCount:1,details:{research:'disabled',fields:{'Production plan format':'Sequences'}}}});
  const id=created.body.id,doc=async()=>(await state()).creative[id];
  assert.equal((await call('/ai/routes',routes)).status,200);
  const run=async body=>{
    const started=await call(`/projects/${id}/creative/generate`,{version:(await doc()).version,...body});
    assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
    for(let i=0;i<400;i++){const job=(await state()).jobs.find(x=>x.id===started.body.id);if(['failed','completed'].includes(job?.state)){assert.equal(job.state,'completed',JSON.stringify(job).slice(0,400));return}await new Promise(r=>setTimeout(r,25))}
    assert.fail('job timed out');
  };
  await run({stage:'script'});
  assert.equal((await call(`/projects/${id}/creative/approve-script`,{version:(await doc()).version,confirmSources:true})).status,200);
  const filled=(await doc()).draft;
  filled.characters[0].identity.fields={Age:'Adult',Hair:'Black',Clothing:'Coat','Physical appearance':'Tall'};
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft:filled})).status,200);
  const who=(await doc()).draft.characters[0].identity.id;
  await run({stage:'stick-design',designIds:[who]});
  assert.equal((await doc()).draft.stickDesigns.characters[0].id,who);
  const sceneId=(await doc()).staging.scenes[0].id;
  await run({stage:'scene-shots',sceneId});
  const approve=async()=>call(`/projects/${id}/creative/approve-scene`,{version:(await doc()).version,sceneId});
  // Scene plans no longer wait for reference approval: that happens in Scene Production, before a shot is approved.
  {const r=await approve();assert.equal(r.status,200,JSON.stringify(r.body));}
  const draft=(await doc()).draft;
  draft.stickDesigns.approved[who]=designKey(draft.stickDesigns.characters[0]);
  const saved=await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft});
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,300));
  {const r=await approve();assert.equal(r.status,200,JSON.stringify(r.body));}
  // A walking, raining shot plays the chosen library sounds; with none chosen it adds no track.
  const walking=structuredClone((await doc()).draft),shot=walking.scenes[0].production.shots[0];
  shot.stage.effect='rain';shot.stage.actions=[{subject:who,kind:'walk',start:1,duration:2,targetX:2}];
  assert.equal((await call(`/projects/${id}/creative/draft`,{version:(await doc()).version,draft:walking})).status,200);
  {const r=await approve();assert.equal(r.status,200,JSON.stringify(r.body));}
  const ok=await call(`/projects/${id}/creative/approve`,{version:(await doc()).version,continue:true,confirmSources:true});assert.equal(ok.status,200,JSON.stringify(ok.body));
  const sheet=async()=>{const r=await call(`/projects/${id}/sequences`);assert.equal(r.status,200,JSON.stringify(r.body).slice(0,300));return r.body};
  const silent=await sheet();
  assert.deepEqual(Object.keys(silent.stickSounds.choices).sort(),['footstep','rain']);
  const wav=Buffer.alloc(44+16000);wav.write('RIFF',0);wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(16000,40);
  const up=await fetch(api+'/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/wav','x-file-name':'step.wav'},body:wav});
  assert.equal(up.status,201,await up.clone().text());
  const sound=(await sheet()).stickSounds.library[0].id;
  for(const kind of ['footstep','rain'])assert.equal((await call(`/projects/${id}/sequences/stick-sounds`,{kind,assetId:sound,gain:.5})).status,200);
  assert.equal((await call(`/projects/${id}/sequences/stick-sounds`,{kind:'rain',assetId:'nope',gain:1})).status,404);
  assert.deepEqual((await sheet()).stickSounds.choices.rain,{assetId:sound,gain:.5,seconds:1});
  const played=await call(`/projects/${id}/sequences/preview`,{sceneId});
  assert.equal(played.status,200,JSON.stringify(played.body).slice(0,300));
  assert.ok(played.body.shots[0].audio.filter(t=>t.src===sound).length>1,JSON.stringify(played.body.shots[0].audio));
  assert.equal((await call(`/projects/${id}/sequences/stick-sounds`,{kind:'rain',assetId:null})).status,200);
  assert.equal((await call(`/projects/${id}/creative/unlock`,{version:(await doc()).version})).status,200);
  const kept=await call('/stick-library',{projectId:id,designId:who});
  assert.equal(kept.status,201,JSON.stringify(kept.body));
  assert.equal((await call('/stick-library')).body[0].name,'Mira');
  const [named]=(await call('/stick-library?names')).body,whole=await call('/stick-library/'+named.id);assert.deepEqual([named.name,named.design,whole.body.id,!!whole.body.design],['Mira',undefined,kept.body.id,true]);
  assert.equal((await call('/stick-library',{projectId:id,designId:'nobody'})).status,404);
  const used=await call(`/stick-library/${kept.body.id}/use`,{projectId:id,targetId:who,version:(await doc()).version});
  assert.equal(used.status,200,JSON.stringify(used.body).slice(0,200));
  assert.equal((await doc()).draft.stickDesigns.approved[who],undefined,'the added copy needs approval');
  const gone=await fetch(api+'/stick-library/'+kept.body.id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(gone.status,200);
});

test('an answer that arrives as JSON text, as Codex sends it, is read like any other',()=>{
  const next=compileStickDesigns(JSON.stringify(answer),draft,['mira','lamp','place-grove']);
  assert.deepEqual([next.stickDesigns.characters.length,next.stickDesigns.models.length],[1,2]);
});

test('the request carries the Creative Studio plan: art direction, the story, and what happens in each place',()=>{
  const planned={...draft,title:'Two Eggs',logline:'A mother and daughter share the last egg.',artDirection:{fields:{'Color palette':'Warm cream and teal','Environment design rules':'Detailed Filipino interiors','Contrast':''}},
    scenes:[{title:'Dawn',beat:'Lina packs rice before sunrise.',environment:'Grove'},{title:'Elsewhere',beat:'A bus ride.',environment:'Road'}]};
  const prompt=stickDesignPrompt(planned,{ids:['mira','place-grove']});
  for(const text of ['Warm cream and teal','Detailed Filipino interiors','share the last egg','Lina packs rice before sunrise'])assert.ok(prompt.includes(text),text);
  assert.ok(!prompt.includes('A bus ride')&&!prompt.includes('Contrast'),'only what applies, and no empty fields');
});
