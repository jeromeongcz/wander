import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {copyFile,mkdir,mkdtemp,readFile,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';
import {sourceVideoScene} from '../app/server/sequence/source-video.mjs';
import {shotSourceAt} from '../app/shared/shot-source.ts';
import {renderNative} from '../app/server/export/native.mjs';

// Phase 6: a clip longer than its interval is used from a chosen start for exactly the required length. The start is recorded at
// approval, carried by the activation into export and preview. Local fixtures only; no AI, no ComfyUI.

const root=new URL('..',import.meta.url).pathname;
const python=join(root,'scripts/hybrid-media-feasibility/decode.py');
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;

async function clip(dir,name,seconds){
  const path=join(dir,name);
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
  return readFile(path);
}
const upload=(f,base,target,coverage,bytes)=>fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage='+coverage,
  {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'clip.mp4'},body:bytes});
const post=(f,path,body)=>fetch(f.url()+'/api'+path,{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},body:JSON.stringify(body??{})});

test('the shot source rule and the export scene start the clip at its chosen second',()=>{
  const shot={id:'s',sceneId:'c',seconds:3,layers:[],effects:[],audio:[],cues:[]};
  const trimmed=sourceVideoScene(shot,{candidateId:'v',mime:'video/mp4',trimStartSeconds:2},()=>({}));
  assert.equal(trimmed.mediaStart,2,'the export reads the clip from its chosen second');
  const whole=sourceVideoScene(shot,{candidateId:'v',mime:'video/mp4'},()=>({}));
  assert.equal(whole.mediaStart,0,'a clip of the exact length starts at its first frame');
  assert.deepEqual(shotSourceAt({seconds:3,sourceVideo:{candidateId:'v',trimStartSeconds:2}},0.5),{kind:'clip',candidateId:'v',sourceSeconds:2.5});
  assert.deepEqual(shotSourceAt({seconds:3,sourceVideo:{candidateId:'v'}},0.5),{kind:'clip',candidateId:'v',sourceSeconds:0.5});
  // The final instant stays on the last picture of the trimmed interval.
  assert.equal(shotSourceAt({seconds:3,sourceVideo:{candidateId:'v',trimStartSeconds:2}},9).sourceSeconds<2+3,true);
});

test('a clip longer than its interval is approved only from a start that leaves the required length; the start is then activated',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-clip-trim-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7,3],duration:10,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const shotId=report.assets.find(a=>a.fingerprint===opening).uses[0].shotId;
  const long=await (await upload(f,base,'opening:'+opening,'shot',await clip(dir,'long.mp4',9))).json();
  assert.equal(long.coverage.fit,'long');
  const refused=await post(f,base+'/media-candidates/'+long.id+'/approve');
  assert.equal(refused.status,409,'a long clip needs a chosen start');
  assert.match((await refused.json()).error,/Choose where it starts/);
  const tooLate=await post(f,base+'/media-candidates/'+long.id+'/approve',{startSeconds:3});
  assert.equal(tooLate.status,409,'a start that leaves less than the required seven seconds is refused');
  const approved=await post(f,base+'/media-candidates/'+long.id+'/approve',{startSeconds:2});
  assert.equal(approved.status,200,await approved.clone().text());
  const receipt=(await approved.json()).receipt;
  assert.equal(receipt.trimStartSeconds,2);
  assert.equal(receipt.requiredSeconds,7);
  const activated=await post(f,base+'/shots/'+shotId+'/source-video',{candidateId:long.id});
  assert.equal(activated.status,200,await activated.clone().text());
  const current=(await f.get(base+'/shots/'+shotId+'/source-video')).body;
  assert.equal(current.active,true);
  assert.equal(current.trimStartSeconds,2,'the activated clip keeps its chosen start');
  assert.equal((await post(f,base+'/shots/'+shotId+'/source-video/remove')).status,200);
});

test('a trimmed clip exports from its chosen second, frame for frame',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-clip-trim-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  // A 24 fps clip of five seconds whose frames carry their own index (the same encoding as the shot export check).
  const source=join(dir,'coded.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=5','-filter_complex',
    "[0:v]geq=r='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,r(X\\,Y))':g='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,g(X\\,Y))':b='if(lt(Y\\,48)*lt(X\\,384)\\,0\\,b(X\\,Y))'[v]",
    '-map','[v]','-c:v','libx264','-pix_fmt','yuv420p','-an',source]);
  await copyFile(source,join(media,'coded-asset'));
  const shot={id:'shot-3',sceneId:'scene-3',seconds:3,layers:[],effects:[],audio:[],cues:[]};
  // The clip starts two seconds in: output frame k must show source frame k + 48.
  const scene=sourceVideoScene(shot,{candidateId:'coded-asset',mime:'video/mp4',trimStartSeconds:2},()=>({}));
  const snapshot={format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[scene]};
  const result=await renderNative(snapshot,{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  assert.equal(result.frames,72);
  const codes=JSON.parse(execFileSync('python3',[python,result.destination,'1280','720']).toString());
  assert.equal(codes.length,72);
  const wrong=codes.map((c,k)=>c===k+48?0:1).reduce((a,b)=>a+b,0);
  assert.equal(wrong,0,'every output frame shows the source frame at the chosen start plus its own time');
});
