import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createVideoCharacters,applyVideoCharacters} from '../app/server/sequence/video-characters.mjs';
import {configDefault} from '../app/shared/creative.ts';
import {shotSigns} from '../app/shared/video-check.ts';

test('video character choices are validated, copied, versioned and reset independently',()=>{
  const db=new DatabaseSync(':memory:');
  const store={exec:s=>db.exec(s),get:(s,...a)=>db.prepare(s).get(...a),all:(s,...a)=>db.prepare(s).all(...a),run:(s,...a)=>db.prepare(s).run(...a)};
  store.exec('CREATE TABLE projects(id TEXT PRIMARY KEY); INSERT INTO projects VALUES (\'p\'); CREATE TABLE stick_library(id TEXT,name TEXT,kind TEXT,data TEXT)');
  const draft={characters:[{name:'Ben',identity:{id:'ben',fields:{}}},{name:'Mia',identity:{id:'mia',fields:{}}}],stickDesigns:{looks:{mia:7}}};
  let invalidations=0,locked=false;
  const refs=createVideoCharacters({store,load:()=>({draft,config:{...configDefault,renderingStyle:'Cinematic Cartoon'}}),invalidate:()=>invalidations++,publish:()=>{},locked:()=>locked});
  const initial=refs.read('p');
  assert.equal(initial.selections.ben,undefined);
  assert.throws(()=>refs.save('p',{version:initial.version,target:'missing',source:'scene:mia'}));
  assert.throws(()=>refs.save('p',{version:initial.version,target:'ben',source:'library:missing'}));
  const changed=refs.save('p',{version:initial.version,target:'ben',source:'scene:mia'});
  assert.equal(changed.selections.ben.label,'Mia');
  assert.throws(()=>refs.save('p',{version:initial.version,target:'ben',source:null}));
  const shot={id:'q',seconds:4,stick:{stage:{actors:[{id:'ben'}]},designs:{characters:[],looks:{ben:1},people:{ben:{old:true}}},previous:{seconds:3,stage:{actors:[{id:'ben'}]},designs:{characters:[],looks:{ben:1}}}}};
  const [drawn]=refs.apply('p',[shot]);
  assert.equal(drawn.stick.designs.looks.ben,7);
  assert.equal(drawn.stick.previous.designs.looks.ben,7);
  assert.equal(shot.stick.designs.looks.ben,1);
  assert.deepEqual(draft.stickDesigns.looks,{mia:7});
  assert.equal(applyVideoCharacters([{...shot,sourceVideo:{id:'clip'}}],{ben:{bundle:{look:2}}})[0].stick.designs.looks.ben,1);
  assert.notEqual(shotSigns({shots:[shot],videoCharacterSignature:null}).get('q'),shotSigns({shots:[shot],videoCharacterSignature:refs.signature('p')}).get('q'));
  locked=true;assert.throws(()=>refs.save('p',{version:changed.version,target:'ben',source:null}));locked=false;
  refs.save('p',{version:changed.version,target:'ben',source:null});
  assert.equal(refs.signature('p'),null);assert.equal(invalidations,2);db.close();
});

test('video references save together and replace only their own environment and object drawings',()=>{
  const db=new DatabaseSync(':memory:');
  const store={exec:s=>db.exec(s),get:(s,...a)=>db.prepare(s).get(...a),all:(s,...a)=>db.prepare(s).all(...a),run:(s,...a)=>db.prepare(s).run(...a)};
  store.exec('CREATE TABLE projects(id TEXT PRIMARY KEY); INSERT INTO projects VALUES (\'p\'); CREATE TABLE stick_library(id TEXT,name TEXT,kind TEXT,data TEXT)');
  const draft={characters:[],environments:[{name:'Kitchen',identity:{id:'k'}},{name:'Sala',identity:{id:'s'}}],props:[{id:'cup',name:'Cup'},{id:'plate',name:'Plate'}],
    scenes:[{environment:'Kitchen',production:{shots:[{id:'q1'},{id:'q2'}]}}],stickDesigns:{looks:{'place-k':0,'place-s':1,cup:0,plate:1}}};
  const refs=createVideoCharacters({store,load:()=>({draft,config:configDefault}),invalidate:()=>{},publish:()=>{},locked:()=>false});
  const initial=refs.read('p');
  assert.throws(()=>refs.save('p',{version:initial.version,changes:[{kind:'environment',target:'place-k',source:'scene:place-s'},{kind:'object',target:'cup',source:'scene:place-s'}]}));
  assert.equal(refs.read('p').version,initial.version);
  const saved=refs.save('p',{version:initial.version,changes:[{kind:'environment',target:'place-k',source:'scene:place-s'},{kind:'object',target:'cup',source:'scene:plate'}]});
  assert.equal(saved.selections['model:place-k'].label,'Sala');assert.equal(saved.selections['model:cup'].label,'Plate');
  const shot={id:'q2',stick:{stage:{objects:[{model:'cup'}]},designs:{models:[],looks:{cup:0}},previous:{stage:{place:'place-k'},designs:{models:[],looks:{'place-k':0}}}}};
  const [changed]=refs.apply('p',[shot]);
  assert.equal(changed.stick.stage.place,'place-k');assert.equal(changed.stick.designs.looks['place-k'],1);assert.equal(changed.stick.designs.looks.cup,1);
  assert.equal(changed.stick.previous.designs.looks['place-k'],1);assert.equal(shot.stick.designs.looks.cup,0);
  const town={...shot,stick:{...shot.stick,town:{id:'town'}}};
  assert.equal(refs.apply('p',[town])[0].stick.stage.place,undefined);
  db.close();
});
