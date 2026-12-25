// The intro of a video: when it plays, what gives way to it, and that new videos can start with it.
import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {INTRO_TRACK,masterAudioMarkup,masterAudioPlan} from '../app/server/export/master-audio.mjs';
import {selectRecords,snapshotRecords} from '../app/server/transfers/records.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {stickProject} from './helpers/stick-project.mjs';

const asset=id=>({id,mime:'audio/mpeg'}),shot=(start,seconds,speech=[],teaser)=>({start,seconds,sceneId:'a',shotId:'s'+start,...(teaser?{teaser}:{}),sequence:{audio:speech.map(([at,duration])=>({kind:'narration',start:at,duration}))}});
const music={asset:asset('song'),duration:60,settings:{gain:.5,loop:true,duck:true,fadeIn:0,fadeOut:0}};
const at=(segments,t)=>segments.find(s=>t>=s.start&&t<s.start+s.duration)?.volume??0,end=segments=>segments.at(-1).start+segments.at(-1).duration;
const plan=(timeline,videoSeconds,{intro=8,leadSeconds=0,...sound}={})=>masterAudioPlan({timeline,videoSeconds,leadSeconds,masterSound:{sceneSound:{},music:null,intro:{asset:asset('beat'),duration:intro,gain:.8},...sound}});

test('the intro plays once from the start, lower while someone speaks, and ends softly',()=>{
  const {intro}=plan([shot(0,20,[[3,2]])],20);
  assert.equal(intro[0].start,0);assert.equal(intro[0].mediaStart,0);assert.ok(Math.abs(end(intro)-8)<.1);
  assert.equal(at(intro,1),.8);assert.ok(Math.abs(at(intro,4)-.8*.36)<.01);assert.equal(at(intro,6.5),.8);assert.ok(at(intro,7.8)<.25);
  for(const s of intro)assert.ok(Math.abs(s.mediaStart-s.start)<1e-3,'one unbroken play of the file');
});
test('it starts at the title card, after a teaser, and never runs past the video',()=>{
  const {intro}=plan([shot(0,4,[[0,4]],true),shot(6.5,5)],11.5,{leadSeconds:2.5});
  assert.equal(intro[0].start,4);assert.equal(intro[0].mediaStart,0);assert.ok(Math.abs(end(intro)-11.5)<.06);
  assert.ok(Math.abs(end(plan([shot(0,5)],5).intro)-5)<.06);
});
test('background music waits for the intro; without one nothing changes',()=>{
  const timeline=[shot(0,20)],both=plan(timeline,20,{music}),alone=masterAudioPlan({timeline,videoSeconds:20,masterSound:{sceneSound:{},music}});
  assert.equal(at(both.music,3),0);assert.equal(at(both.music,6.5),0);assert.equal(at(both.music,9),.5);assert.equal(at(alone.music,0),.5);assert.deepEqual(alone.intro,[]);
  const teased=plan([shot(0,4,[],true),shot(4,16)],20,{music});assert.equal(at(teased.music,2),.5,'a teaser keeps its music');assert.equal(at(teased.music,6),0);
  const html=masterAudioMarkup({sceneCues:[],musicSegments:[],intro:both.intro.map(s=>({...s,src:'media/m-intro.mp3'}))});assert.match(html,new RegExp(`id="master-intro-0" src="media/m-intro.mp3"[^>]*data-track-index="${INTRO_TRACK}"`));
});

test('an intro is chosen, heard in the whole video only, given to new videos, and kept with its file',{timeout:90_000},async t=>{
  const f=await stickProject(t,{shots:2}),work=await mkdtemp(join(tmpdir(),'intro-'));t.after(()=>rm(work,{recursive:true,force:true}));
  const add=async(name,hz)=>{execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',`sine=f=${hz}:d=3`,'-c:a','libmp3lame',join(work,name)]);return (await fetch(f.url+'/api/audio-production/library',{method:'POST',headers:{'x-wanderer':'1','content-type':'audio/mpeg','x-file-name':name},body:readFileSync(join(work,name))})).json();};
  const beat=await add('Beat.mp3',330),other=await add('Other.mp3',440),path=`/projects/${f.id}/sequences/intro-audio`,sheet=(id=f.id)=>f.ok(`/projects/${id}/sequences`),preview=body=>f.ok(`/projects/${f.id}/sequences/preview`,{visualOnly:true,...body});
  assert.equal((await sheet()).intro,null);assert.deepEqual((await preview({all:true})).master.intro,[]);
  for(const [body,status] of [[{assetId:'nope'},404],[{assetId:beat.id,gain:2},400],[{assetId:beat.id,gain:'1'},400],[{everyVideo:true},400],[{assetId:beat.id,everyVideo:'yes'},400]])assert.equal((await f.call(path,body)).status,status,JSON.stringify(body));
  await f.ok(path,{assetId:beat.id});const saved=(await sheet()).intro;assert.deepEqual([saved.assetId,saved.gain,saved.name],[beat.id,.8,'Beat.mp3']);
  const {master,shots}=await preview({all:true});assert.equal(master.intro[0].start,0);assert.equal(master.intro[0].src,'/api/assets/'+beat.id);
  assert.deepEqual((await preview({shotId:shots[0].id})).master.intro,[],'one shot is played without it');
  const make=async()=>(await f.ok('/projects',{title:'Next',kind:'Original short story',format:'16:9',premise:'x',config:{...configDefault,duration:8,sceneCount:1,details:{research:'disabled',fields:{}}}},201)).id;
  const read=fn=>{const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'),{readOnly:true});try{return fn(db);}finally{db.close();}},introOf=id=>read(db=>db.prepare('SELECT asset_id,gain FROM project_intros WHERE project_id=?').get(id));
  assert.equal(introOf(await make()),undefined,'only when asked');
  await f.ok(path,{everyVideo:true});await f.ok(path,{gain:.5});const next=await make();assert.deepEqual({...introOf(next)},{asset_id:beat.id,gain:.5},'a new video gets it, at the level last set');
  await f.ok(path,{assetId:other.id});const now=await sheet();assert.equal(now.intro.name,'Other.mp3');assert.equal(now.usualIntro.name,'Beat.mp3','another intro here does not change the one for new videos');
  await f.ok(path,{everyVideo:false});assert.equal((await sheet()).usualIntro,null);assert.equal(introOf(next).asset_id,beat.id);
  // A file in use says so, and it goes along when the project is exported to another computer.
  const used=await fetch(f.url+'/api/audio-production/library/'+beat.id,{method:'DELETE',headers:{'x-wanderer':'1'}});assert.equal(used.status,409);
  const {data}=read(db=>selectRecords(snapshotRecords({all:(q,...a)=>db.prepare(q).all(...a),get:(q,...a)=>db.prepare(q).get(...a)}),{kind:'projects',selection:'specific',ids:[f.id]}));
  assert.equal(data.tables.project_intros.rows.length,1);assert.ok(data.tables.assets.rows.some(r=>r.id===other.id));
  await f.ok(path,{assetId:null});assert.equal((await sheet()).intro,null);
});
