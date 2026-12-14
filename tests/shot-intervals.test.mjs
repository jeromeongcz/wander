import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {hybridScenes} from '../app/server/sequence/source-video.mjs';

// Phase 8 intervals: an approved keyframe clip (or the opening interval) can own its interval of a shot. Only approved, fitting,
// current clips for that shot are used, a full-shot video and intervals do not share a shot, and intervals do not overlap.

async function clip(dir,name,seconds){
  const path=join(dir,name);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  return readFile(path);
}
const upload=(f,base,target,coverage,bytes)=>fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+(coverage?'&coverage='+coverage:''),
  {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'key.mp4'},body:bytes});
const post=(f,path,body)=>fetch(f.url()+'/api'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify(body??{})});

async function keyframeSetup(f){
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const keyframes=report.assets.filter(a=>a.fingerprint!==opening&&a.uses[0].shotId===shotId).map(a=>a.fingerprint);
  return {base,opening,shotId,keyframes};
}

test('an approved keyframe clip of the exact interval is used for its interval; other shots, overlaps and full-shot conflicts are refused',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-intervals-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);const {base,shotId,keyframes}=await keyframeSetup(f);
  const key=keyframes[0],target='keyframe:'+key;
  const probe=await (await upload(f,base,target,'keyframe',await clip(dir,'probe.mp4',2))).json();
  const required=probe.coverage.requiredSeconds;
  const exact=await (await upload(f,base,target,'keyframe',await clip(dir,'exact.mp4',Math.round(required*24)/24))).json();
  assert.equal(exact.coverage.fit,'fits');
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-intervals',{candidateId:exact.id})).status,409,'an unapproved clip is not used');
  assert.equal((await post(f,base+'/media-candidates/'+exact.id+'/approve')).status,200);
  const used=await post(f,base+'/shots/'+shotId+'/source-intervals',{candidateId:exact.id});
  assert.equal(used.status,200,await used.clone().text());
  const body=await used.json();
  assert.equal(body.intervals.length,1);
  assert.equal(body.intervals[0].fingerprint,key);
  assert.ok(body.intervals[0].endSeconds>body.intervals[0].startSeconds);
  assert.equal((await f.get(base+'/shots/'+shotId+'/source-intervals')).body.intervals.length,1);
  const duplicate=await (await upload(f,base,target,'keyframe',await clip(dir,'duplicate.mp4',Math.round(required*24)/24))).json();
  assert.equal((await post(f,base+'/media-candidates/'+duplicate.id+'/approve')).status,200);
  const overlap=await post(f,base+'/shots/'+shotId+'/source-intervals',{candidateId:duplicate.id});
  assert.equal(overlap.status,409);
  assert.match((await overlap.json()).error,/overlaps a video already in use/);
  // A full-shot video does not join intervals in the same shot.
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-video',{candidateId:exact.id})).status,409);
  assert.equal((await post(f,base+'/shots/nowhere/source-intervals',{candidateId:exact.id})).status,404);
  // Removing the interval returns the shot to native animation.
  const removed=await post(f,base+'/shots/'+shotId+'/source-intervals/remove',{candidateId:exact.id});
  assert.equal(removed.status,200,await removed.clone().text());
  assert.equal((await f.get(base+'/shots/'+shotId+'/source-intervals')).body.intervals.length,0);
});

test('a window of a shot is built from native windows around each interval clip, in order',()=>{
  const shot={id:'s',sceneId:'c',seconds:7,layers:[],effects:[],audio:[],cues:[]};
  const plainScene=(q,seconds)=>({id:q.id,seconds,layers:[],motion:{seconds:q.seconds},sound:null,sequence:{...q}});
  const scenes=hybridScenes(shot,[{candidateId:'v',mime:'video/mp4',startSeconds:2,endSeconds:4,trimStartSeconds:0.5}],{plainScene,assetFor:()=>({})});
  assert.deepEqual(scenes.map(s=>[s.seconds,s.animationOffset,s.animationSeconds]),[[2,0,7],[2,2,7],[3,4,7]]);
  assert.equal(scenes[1].mediaStart,0.5,'the clip starts at its trim');
  assert.equal(scenes[1].asset.id,'v');
  assert.equal(scenes[0].asset,undefined,'native windows have no clip');
});

test('SRT subtitles keep shot-relative timing across an interval clip window',()=>{
  const shot={id:'s',sceneId:'c',seconds:4,layers:[],effects:[],audio:[],cues:[{start:1.25,end:1.75,text:'Inside the clip'}]};
  const plainScene=(q,seconds)=>({id:q.id,sceneId:q.sceneId,seconds,layers:[],motion:{seconds:q.seconds},sound:null,sequence:{...q}});
  const scenes=hybridScenes(shot,[{candidateId:'v',mime:'video/mp4',startSeconds:1,endSeconds:2,trimStartSeconds:0}],{plainScene,assetFor:id=>({id,mime:'video/mp4'})});
  let at=0;
  const timeline=scenes.map(s=>{const row={...s,start:at};at+=s.seconds;return row;});
  assert.match(subtitleFile(timeline),/00:00:01,250 --> 00:00:01,750\nInside the clip/);
});

// Native export of a mixed shot: native animation, then an interval clip, then native animation. The clip's frames are the ones
// that show inside the interval (checked frame by frame with the frame index encoded in the clip, as in the shot export check).
import {mkdir,copyFile} from 'node:fs/promises';
import {renderNative,subtitleFile} from '../app/server/export/native.mjs';
import {existsSync} from 'node:fs';
const root=new URL('..',import.meta.url).pathname;
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;
test('a mixed shot exports its interval clip frame for frame inside the interval, and the shot’s length overall',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-intervals-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const coded=join(dir,'coded.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=5','-filter_complex',
    "[0:v]geq=r='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,r(X\\,Y))':g='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,g(X\\,Y))':b='if(lt(Y\\,48)*lt(X\\,384)\\,0\\,b(X\\,Y))'[v]",
    '-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-an',coded]);
  await copyFile(coded,join(media,'coded-asset'));
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=1280x720:r=1','-frames:v','1','-f','image2','-c:v','png',join(media,'bg')]);
  const shot={id:'mixed',sceneId:'mixed',seconds:4,layers:[],effects:[],audio:[],cues:[]};
  // The interval is the second second: its clip starts at the first second of the clip (trim 1 s), so output frame k (24–47) shows clip frame k.
  const plainScene=(q,seconds)=>({id:q.id,sceneId:q.sceneId,seconds,layers:[],asset:{id:'bg',mime:'image/png'},motion:{seconds:q.seconds,camera:'Slow push',tracks:[]},sound:null});
  const clipScenes=hybridScenes(shot,[{candidateId:'coded-asset',mime:'video/mp4',startSeconds:1,endSeconds:2,trimStartSeconds:1}],
    {plainScene,assetFor:id=>({id,mime:'video/mp4'})});
  assert.equal(clipScenes.length,3);
  const options={resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const result=await renderNative({format:'16:9',options,scenes:clipScenes},{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  assert.equal(result.frames,96);
  const codes=JSON.parse(execFileSync('python3',[join(root,'scripts/hybrid-media-feasibility/decode.py'),result.destination,'1280','720']).toString());
  assert.equal(codes.length,96);
  const wrong=[];for(let k=24;k<48;k++)if(codes[k]!==k)wrong.push(k);
  assert.deepEqual(wrong,[],'every output frame of the interval shows the clip frame at the same moment');
});
