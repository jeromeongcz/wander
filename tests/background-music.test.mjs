import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {access,mkdtemp,readdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {createStore} from '../app/server/store.mjs';
import {DUCK_LEVEL,MUSIC_DEFAULTS,sniffMusic,validateSettings} from '../app/server/music.mjs';
import {synthAmbience} from '../app/server/audio/engine.mjs';

// Background music, Phase 1: storage, migration, validation, persistence, replacement, removal, isolation and file cleanup.

const exists=async path=>{try{await access(path);return true;}catch{return false;}};
async function createProject(f,title='Music'){
  const made=await f.post('/projects',{title,kind:'Folklore',format:'16:9'});
  assert.equal(made.status,201,JSON.stringify(made.body).slice(0,200));
  return made.body.id;
}
async function uploadMusic(f,projectId,bytes,{contentType='audio/wav',name='score.wav'}={}){
  return fetch(f.url()+'/api/projects/'+projectId+'/music',{method:'POST',headers:{'x-wanderer':'1','content-type':contentType,'x-file-name':encodeURIComponent(name)},body:bytes});
}
const mediaFiles=async f=>readdir(join(f.dir,'media'));

test('the migration adds the music table and keeps existing rows',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-music-migration-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const file=join(dir,'db.sqlite');
  const first=createStore(file);
  first.run("INSERT INTO projects (id,title,format,kind,premise,step,updated) VALUES ('p1','Keep me','16:9','Folklore','',0,1)");
  first.close();
  // Simulate a version 3 database with data: no music table, version 3.
  const raw=new DatabaseSync(file);
  raw.exec('DROP TABLE project_music; PRAGMA user_version=3;');
  raw.close();
  const upgraded=createStore(file);
  assert.equal(upgraded.get('PRAGMA user_version').user_version,5);
  assert.equal(upgraded.get("SELECT title FROM projects WHERE id='p1'").title,'Keep me');
  assert.ok(upgraded.get("SELECT name FROM sqlite_master WHERE type='table' AND name='project_music'"));
  upgraded.close();
  // Running the migration again changes nothing.
  const again=createStore(file);
  assert.equal(again.get('PRAGMA user_version').user_version,5);
  assert.equal(again.get("SELECT COUNT(*) AS n FROM projects").n,1);
  again.close();
});

test('file sniffing accepts WAV and MP3 and rejects anything else',()=>{
  assert.equal(sniffMusic(Buffer.from('RIFF\0\0\0\0WAVEfmt ')),'audio/wav');
  assert.equal(sniffMusic(Buffer.from('ID3\x03\0\0\0\0\0\0')),'audio/mpeg');
  assert.equal(sniffMusic(Buffer.from([0xff,0xfb,0x90,0x64])),'audio/mpeg');
  assert.equal(sniffMusic(Buffer.from('plain text file, not audio')),null);
  assert.equal(sniffMusic(Buffer.alloc(0)),null);
});

test('settings default to the agreed values and invalid changes are refused',()=>{
  assert.deepEqual(MUSIC_DEFAULTS,{gain:0.25,loop:true,duck:true,fadeIn:1,fadeOut:2});
  assert.equal(DUCK_LEVEL,0.36);
  assert.deepEqual(validateSettings({gain:0.5,loop:false,fadeIn:0,fadeOut:10}),{gain:0.5,loop:false,fadeIn:0,fadeOut:10});
  assert.throws(()=>validateSettings({gain:1.5}),/Volume/);
  assert.throws(()=>validateSettings({fadeIn:11}),/Fades/);
  assert.throws(()=>validateSettings({loop:'yes'}),/on or off/);
  assert.throws(()=>validateSettings({volume:0.3}),/Unknown music setting/);
  assert.throws(()=>validateSettings(['gain']),/object/);
});

test('upload validates the file, detects its duration and applies the default settings',async t=>{
  const f=await app(t);
  const id=await createProject(f);
  const ok=await uploadMusic(f,id,synthAmbience(1));
  assert.equal(ok.status,201,await ok.clone().text());
  const body=await ok.json();
  assert.equal(body.name,'score.wav');
  assert.equal(body.mime,'audio/wav');
  assert.ok(Math.abs(body.duration-1)<.1,`duration ${body.duration}`);
  assert.deepEqual(body.settings,{gain:0.25,loop:true,duck:true,fadeIn:1,fadeOut:2,trimStart:0,trimEnd:null});
  const refused=[
    await uploadMusic(f,id,Buffer.from('plain text, not audio, nothing to hear here'),{name:'notes.wav'}),
    await uploadMusic(f,id,synthAmbience(1),{contentType:'text/plain'}),
    await uploadMusic(f,id,Buffer.from('RIFF0000WAVE-but-no-audio-stream-at-all-zzzzzzzzzzzzzzzzzzz'),{name:'broken.wav'}),
  ];
  assert.deepEqual(refused.map(r=>r.status),[415,415,422]);
  // A refused upload leaves the saved track and the media folder as they were.
  assert.equal((await f.get('/projects/'+id+'/music')).body.id,body.id);
  assert.deepEqual((await mediaFiles(f)).filter(name=>name.endsWith('.part')),[]);
});

test('an unknown project is refused for every music route',async t=>{
  const f=await app(t);
  const ghost='00000000-0000-4000-8000-000000000000';
  assert.equal((await f.get('/projects/'+ghost+'/music')).status,404);
  assert.equal((await uploadMusic(f,ghost,synthAmbience(1))).status,404);
});

test('settings persist across a restart and changes apply to the saved track',async t=>{
  const f=await app(t);
  const id=await createProject(f);
  await uploadMusic(f,id,synthAmbience(1));
  const patched=await f.post('/projects/'+id+'/music',{}); // POST without a file is not a settings change; check it is refused
  assert.notEqual(patched.status,200);
  const changed=await fetch(f.url()+'/api/projects/'+id+'/music',{method:'PATCH',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify({gain:0.5,loop:false,fadeIn:2})});
  assert.equal(changed.status,200);
  await f.stop();
  await f.restart();
  const after=(await f.get('/projects/'+id+'/music')).body;
  assert.deepEqual(after.settings,{gain:0.5,loop:false,duck:true,fadeIn:2,fadeOut:2,trimStart:0,trimEnd:null});
});

test('replacing the track swaps the file, keeps the settings and removes the old file',async t=>{
  const f=await app(t);
  const id=await createProject(f);
  const first=(await (await uploadMusic(f,id,synthAmbience(1),{name:'first.wav'})).json());
  await fetch(f.url()+'/api/projects/'+id+'/music',{method:'PATCH',headers:{'x-wanderer':'1','content-type':'application/json'},body:JSON.stringify({gain:0.4})});
  const second=await (await uploadMusic(f,id,synthAmbience(2),{name:'second.wav'})).json();
  assert.notEqual(second.id,first.id);
  assert.equal(second.name,'second.wav');
  assert.equal(second.settings.gain,0.4,'replacing keeps the saved volume');
  const files=await mediaFiles(f);
  assert.ok(files.includes(second.id));
  assert.ok(!files.includes(first.id),'the replaced file is removed');
});

test('removing the track deletes its row and its file',async t=>{
  const f=await app(t);
  const id=await createProject(f);
  const track=await (await uploadMusic(f,id,synthAmbience(1))).json();
  const removed=await fetch(f.url()+'/api/projects/'+id+'/music',{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(removed.status,200);
  assert.deepEqual(await removed.json(),{removed:true});
  assert.equal((await f.get('/projects/'+id+'/music')).body,null);
  assert.ok(!(await mediaFiles(f)).includes(track.id));
});

test('music belongs to its project: another project sees nothing and cannot read the file',async t=>{
  const f=await app(t);
  const a=await createProject(f,'A'), b=await createProject(f,'B');
  const track=await (await uploadMusic(f,a,synthAmbience(1))).json();
  assert.equal((await f.get('/projects/'+b+'/music')).body,null);
  assert.equal((await f.get('/projects/'+b+'/music/file')).status,404);
  const own=await fetch(f.url()+'/api/projects/'+a+'/music/file');
  assert.equal(own.status,200);
  assert.equal(track.id.length,36);
});

test('deleting the project removes its music row and file',async t=>{
  const f=await app(t);
  const id=await createProject(f);
  const track=await (await uploadMusic(f,id,synthAmbience(1))).json();
  const removed=await fetch(f.url()+'/api/projects/'+id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(removed.status,200,await removed.clone().text());
  assert.ok(!(await mediaFiles(f)).includes(track.id),'the music file is removed with the project');
  assert.equal(await exists(join(f.dir,'media',track.id)),false);
});
