import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {cpus,platform,arch,totalmem} from 'node:os';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {app,until,job} from './helpers/app-fixtures.mjs';
import {passVideoCheck} from './helpers/pass-video-check.mjs';
import {forestPlan} from '../benchmarks/sequence-v3/plan.mjs';
import {configDefault} from '../app/server/creative/schema.mjs';
import {encodePng} from '../app/server/images/codec.mjs';
import {probe} from '../app/server/export/native.mjs';

// Local end-to-end measurement of a 60-second, six-scene, twelve-shot production. Artwork is local synthetic PNGs, so no
// image generation, provider or token use happens here. It is opt-in: QUALITY_60S=1 npm run quality:60s.
const enabled=process.env.QUALITY_60S==='1';
const fps=30;
const here=dirname(fileURLToPath(import.meta.url));
const resultsDir=join(here,'..','benchmarks','quality-60s');

// Resident memory in KB of this process and all of its descendants (render workers, Chromium, FFmpeg).
function treeRssKb(){
  const rows=execFileSync('ps',['-axo','pid=,ppid=,rss=']).toString().trim().split('\n').map(line=>line.trim().split(/\s+/).map(Number));
  const kids=new Map();
  for(const [pid,ppid,rss] of rows){if(!kids.has(ppid))kids.set(ppid,[]);kids.get(ppid).push({pid,rss});}
  let total=rows.find(row=>row[0]===process.pid)?.[2]??0;
  const stack=[process.pid];
  while(stack.length){const p=stack.pop();for(const kid of kids.get(p)??[]){total+=kid.rss;stack.push(kid.pid);}}
  return total;
}

// Gray 160x90 frames at 30 fps, hashed. Equal hashes mean the two renders have the same picture content.
function frameHash(file){
  const result=spawnSync('ffmpeg',['-v','error','-i',file,'-an','-vf','fps=30,scale=160:90,format=gray','-f','rawvideo','-pix_fmt','gray','-'],{maxBuffer:256*1024*1024});
  assert.equal(result.status,0,String(result.stderr));
  return {hash:createHash('sha256').update(result.stdout).digest('hex'),frames:result.stdout.length/(160*90)};
}

test('a 60-second six-scene production runs locally with measured time, memory and export reliability',{skip:!enabled,timeout:3*60*60*1000},async t=>{
  const f=await app(t);
  let peakKb=0,apiCalls=0;
  const sampler=setInterval(()=>{try{peakKb=Math.max(peakKb,treeRssKb());}catch{/* sampling is best effort */}},500);
  t.after(()=>clearInterval(sampler));
  const stage={};
  const timed=async(name,fn)=>{const started=Date.now();const value=await fn();stage[name]=+((Date.now()-started)/1000).toFixed(2);return value;};
  const post=async(path,body)=>{apiCalls++;return f.post(path,body);};
  const get=async path=>{apiCalls++;return f.get(path);};

  const created=await timed('create',()=>post('/projects',{title:'Quality 60s',kind:'Folklore',format:'16:9',premise:'A lone traveler follows a light through an ancient forest.'}));
  assert.equal(created.status,201,JSON.stringify(created.body).slice(0,300));
  const base='/projects/'+created.body.id;
  const scope=base+'/sequences';
  // Plan: six scenes of 10 s, two shots each (6 s and 4 s). Background and camera only, as in the other sequence fixtures.
  const draft=forestPlan({minutes:true});
  for(const scene of draft.scenes)for(const q of scene.production.shots){
    q.fields.Narration='';q.objectIds=[];
    q.sequences=[q.sequences.find(x=>x.kind==='background'),q.sequences.find(x=>x.kind==='camera')];
  }
  const cfg={...configDefault,duration:60,generation:{characterConsistency:false,environmentConsistency:false,referenceGeneration:'manual'},details:{research:'disabled',fields:{'Production plan format':'Sequences'}}};
  await timed('plan',async()=>{
    const config=await post(base+'/creative/config',{config:cfg,version:0});assert.equal(config.status,200,JSON.stringify(config.body).slice(0,300));
    const saved=await post(base+'/creative/draft',{draft,version:config.body.version});assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,300));
    const approved=await post(base+'/creative/approve',{continue:true,version:saved.body.version});assert.equal(approved.status,200,JSON.stringify(approved.body).slice(0,300));
  });

  const sheet=(await get(scope)).body;
  assert.equal(sheet.shots.length,12);
  assert.equal(sheet.shots.reduce((n,q)=>n+q.seconds,0),60);
  // Artwork: one local synthetic PNG per requirement. Nothing is generated.
  const bytes=encodePng({width:32,height:32,rgba:Buffer.alloc(32*32*4,255)});
  await timed('artwork_upload',async()=>{
    for(const requirement of sheet.assets){
      apiCalls++;
      const uploaded=await fetch(f.url()+'/api'+scope+'/import/'+requirement.fingerprint,{method:'POST',headers:{'Content-Type':'image/png','X-Wanderer':'1','X-File-Name':'forest.png'},body:bytes});
      assert.equal(uploaded.status,201,await uploaded.clone().text());
    }
  });
  const prep=await post(scope+'/prepare',{});assert.equal(prep.status,202,JSON.stringify(prep.body).slice(0,300));
  await timed('prepare',()=>until(async()=>{const j=await job(f,prep.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'Prepare 60-second artwork',1800000));
  assert.equal((await post(scope+'/approve-frames',{})).status,200);

  const review=await timed('review_preview',async()=>post(base+'/sequences/preview',{all:true,fps}));
  assert.equal(review.status,200,JSON.stringify(review.body).slice(0,300));
  const shotsApproved=await timed('approve_shots',async()=>post(base+'/sequences/approve-shots',{expectedVersions:review.body.reviewVersions,fps}));
  assert.equal(shotsApproved.status,200,JSON.stringify(shotsApproved.body).slice(0,300));
  const preview=await timed('composition_preview',async()=>post(base+'/sequences/preview',{all:true,composition:true,fps}));
  assert.equal(preview.body.seconds,60);
  const composed=await timed('approve_composition',async()=>post(base+'/compose/approve',{fps}));
  assert.equal(composed.body.compose,true);

  const runExport=label=>timed('export_'+label,async()=>{
    await passVideoCheck((path,body)=>body?f.post(path,body):f.get(path),base.split('/').at(-1));
    const started=await post(base+'/export',{sceneId:null,resolution:'720p',fps,quality:'draft',captions:'off',transition:'Cut'});
    assert.equal(started.status,202,JSON.stringify(started.body).slice(0,300));
    await until(async()=>{const j=await job(f,started.body.id);if(j&&['failed','interrupted','cancelled'].includes(j.state))assert.fail(JSON.stringify(j));return j?.state==='completed';},'Native 60-second export '+label,3600000);
    return {id:started.body.id,file:join(f.dir,'exports',started.body.id+'.mp4')};
  });
  const runA=await runExport('a'),fileA=runA.file;
  // The export cache reuses an identical completed manifest. Give run A a different fingerprint in this throwaway workspace
  // so run B renders again; run A stays in history.
  const db=new DatabaseSync(join(f.dir,'wanderer.sqlite'));
  db.prepare("UPDATE export_jobs SET fingerprint=fingerprint||'-run-a' WHERE id=?").run(runA.id);
  db.close();
  const runB=await runExport('b'),fileB=runB.file;
  assert.equal(runB.id===runA.id,false,'run b is a fresh render');
  const infoA=await probe(fileA),videoA=infoA.streams.find(s=>s.codec_type==='video');
  const infoB=await probe(fileB);
  assert.ok(Math.abs(+infoA.format.duration-60)<.05,'export a runs 60 s');
  assert.equal(+videoA.nb_frames,60*fps);
  const hashA=frameHash(fileA),hashB=frameHash(fileB);
  assert.equal(hashA.frames,hashB.frames);

  const state=await f.state();
  const failedJobs=state.jobs.filter(j=>j.project_id===base.split("/")[2]&&j.state==='failed').length;
  const result={
    measured:new Date().toISOString(),
    host:{platform:platform(),arch:arch(),cpu:cpus()[0]?.model,memoryMiB:Math.round(totalmem()/1048576)},
    production:{scenes:6,shots:12,seconds:60,artworkImages:sheet.assets.length,artworkSource:'local synthetic PNG; no generation, no provider'},
    stageSeconds:stage,
    memory:{peakProcessTreeMiB:+(peakKb/1024).toFixed(0),note:'Peak resident memory of this process plus its child processes, sampled every 500 ms.'},
    export:{resolution:'720p',fps,quality:'draft',runs:2,durationSeconds:+(+infoA.format.duration).toFixed(2),frames:+videoA.nb_frames,sameFrameContent:hashA.hash===hashB.hash,durationB:+(+infoB.format.duration).toFixed(2)},
    retries:{failedJobs,exportAttempts:2},
    manual:{uiActions:0,apiCalls,note:'Every step is scripted through the local API. No interactive correction was needed.'},
    tokens:{providerRequests:0,note:'No creative or image provider was called. Token usage is not measured because no provider ran.'},
  };
  await mkdir(resultsDir,{recursive:true});
  await writeFile(join(resultsDir,'results.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
});

