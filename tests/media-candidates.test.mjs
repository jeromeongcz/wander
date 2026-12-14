import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {access,mkdir,mkdtemp,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Readable} from 'node:stream';
import {app} from './helpers/app-fixtures.mjs';
import {createStore} from '../app/server/store.mjs';
import {createMediaCandidates,MediaCandidateError,sniffMedia,summarizeProbe} from '../app/server/media-candidates.mjs';
import {mediaProblem,mediaWarnings,parseMediaTarget,parseRate} from '../app/shared/media-validation.ts';

// Hybrid Media Production V1, Phase 1B: shared ingest, validation, candidate lifecycle and persistence.
// Fixtures are created locally with ffmpeg. No AI generation and no ComfyUI.

const ff=(args)=>execFileSync('ffmpeg',['-v','error','-y',...args],{stdio:'pipe'});
async function fixtures(dir){
  const out=async(name,args)=>{const path=join(dir,name);ff([...args,path]);return readFile(path);};
  return {
    png:await out('a.png',['-f','lavfi','-i','color=c=teal:s=64x48','-frames:v','1']),
    jpeg:await out('a.jpg',['-f','lavfi','-i','color=c=orange:s=64x48','-frames:v','1']),
    // Committed fixture: this ffmpeg build has no WebP encoder.
    webp:await readFile(new URL('./fixtures/media/navy-64x48.webp',import.meta.url)),
    mp4:await out('clip.mp4',['-f','lavfi','-i','testsrc2=s=160x120:r=30:d=1','-f','lavfi','-i','sine=f=440:d=1','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest']),
    silentMp4:await out('silent.mp4',['-f','lavfi','-i','testsrc2=s=160x120:r=24:d=1','-c:v','libx264','-pix_fmt','yuv420p','-an']),
    webm:await out('clip.webm',['-f','lavfi','-i','testsrc2=s=160x120:r=24:d=1','-c:v','libvpx','-b:v','300k','-an']),
    vfr:await out('vfr.mp4',['-f','lavfi','-i','testsrc2=s=160x120:r=30:d=1','-vf',"select='not(eq(mod(n\\,7)\\,3))'",'-fps_mode','passthrough','-c:v','libx264','-pix_fmt','yuv420p','-an']),
    rotated:await out('rot.mp4',['-f','lavfi','-i','testsrc2=s=160x120:r=24:d=1','-c:v','libx264','-pix_fmt','yuv420p','-an','-metadata:s:v','rotate=90']),
    mpeg4:await out('old.mp4',['-f','lavfi','-i','testsrc2=s=160x120:r=24:d=1','-c:v','mpeg4','-an']),
    tiny:await out('tiny.mp4',['-f','lavfi','-i','testsrc2=s=160x120:r=24:d=0.1','-c:v','libx264','-pix_fmt','yuv420p','-an']),
    wide:await out('wide.png',['-f','lavfi','-i','color=c=red:s=400x50','-frames:v','1']),
  };
}
async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'wanderer-media-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const store=createStore(join(dir,'db.sqlite'));
  t.after(()=>store.close());
  store.run("INSERT INTO projects (id,title,format,kind,premise,step,updated) VALUES ('p1','One','16:9','Folklore','',0,1)");
  store.run("INSERT INTO projects (id,title,format,kind,premise,step,updated) VALUES ('p2','Two','16:9','Folklore','',0,1)");
  const media=join(dir,'media');
  await mkdir(media,{recursive:true});
  const files=await fixtures(dir);
  return {dir,store,media,files,service:createMediaCandidates({store,media})};
}
const target='reference:sato-ren';
const streamOf=bytes=>Readable.from([bytes]);
async function attempt(service,projectId,bytes,contentType,options={}){
  try{return {ok:await service.upload(projectId,{targetText:options.target??target,name:options.name??'upload',size:options.size??bytes.length,contentType,stream:streamOf(bytes)})};}
  catch(error){return {error};}
}

test('the file content decides the media type, not the file name',()=>{
  assert.equal(sniffMedia(Buffer.from([137,80,78,71,13,10,26,10,0])),'image/png');
  assert.equal(sniffMedia(Buffer.from([255,216,255,224,0,0,0,0,0,0,0,0])),'image/jpeg');
  assert.equal(sniffMedia(Buffer.from('RIFF0000WEBPVP8 ')),'image/webp');
  assert.equal(sniffMedia(Buffer.from('0000ftypisom0000')),'video/mp4');
  assert.equal(sniffMedia(Buffer.from([0x1a,0x45,0xdf,0xa3,0,0,0,0,0x42,0x82,0x84,...Buffer.from('webm')])),'video/webm');
  assert.equal(sniffMedia(Buffer.from('plain text, not media at all')),null);
});

test('shared rules accept supported media and explain every refusal',()=>{
  const base={mime:'image/png',bytes:1000,codec:'png',width:800,height:600,duration:null,fps:null,variableFrameRate:false,hasAudio:false,rotation:0};
  assert.equal(mediaProblem(base),null);
  assert.equal(mediaProblem({...base,mime:'image/gif'}).status,415);
  assert.equal(mediaProblem({...base,bytes:10}).status,413);
  assert.equal(mediaProblem({...base,bytes:40*1024*1024}).status,413);
  assert.equal(mediaProblem({...base,width:9000}).status,422);
  assert.equal(mediaProblem({...base,width:400,height:50}).status,422);
  assert.equal(mediaProblem({...base,width:7000,height:7000}).status,422);
  assert.equal(mediaProblem({...base,codec:'gif'}).status,415);
  const video={...base,mime:'video/mp4',codec:'h264',width:1280,height:720,duration:4,fps:24};
  assert.equal(mediaProblem(video),null);
  assert.match(mediaProblem({...video,codec:'mpeg4'}).message,/Export it as H\.264/);
  assert.equal(mediaProblem({...video,mime:'video/webm',codec:'vp9'}),null);
  assert.match(mediaProblem({...video,mime:'video/webm',codec:'h264'}).message,/VP8 or VP9/);
  assert.equal(mediaProblem({...video,duration:0.1}).status,422);
  assert.equal(mediaProblem({...video,duration:601}).status,422);
  assert.equal(mediaProblem({...video,fps:200}).status,422);
  assert.deepEqual(mediaWarnings({...video,variableFrameRate:true,hasAudio:true,rotation:90}).length,3);
  assert.deepEqual(mediaWarnings(video),[]);
  assert.deepEqual(parseMediaTarget('reference:sato-ren'),{kind:'reference',key:'sato-ren'});
  assert.equal(parseMediaTarget('film:abc'),null);
  assert.equal(parseMediaTarget('reference:a/../../b'),null);
  assert.equal(parseRate('30000/1001'),29.97002997002997);
  assert.equal(parseRate('0/0'),null);
});

test('probe summaries detect container mismatch, variable timing, rotation and audio',()=>{
  const streams=[{codec_type:'video',codec_name:'h264',width:320,height:240,avg_frame_rate:'30/1',r_frame_rate:'30/1',duration:'2.0',side_data_list:[{rotation:-90}]},{codec_type:'audio'}];
  const s=summarizeProbe({streams,format:{format_name:'mov,mp4,m4a,3gp,3g2,mj2',duration:'2.0'}},'video/mp4',100);
  assert.equal(s.containerOk,true);
  assert.equal(s.info.rotation,270);
  assert.equal(s.info.hasAudio,true);
  assert.equal(s.info.variableFrameRate,false);
  const vfr=summarizeProbe({streams:[{codec_type:'video',codec_name:'vp9',width:2,height:2,avg_frame_rate:'25/1',r_frame_rate:'30/1',duration:'1'}],format:{format_name:'matroska,webm'}},'video/mp4',100);
  assert.equal(vfr.containerOk,false);
  assert.equal(vfr.info.variableFrameRate,true);
});

test('accepted formats persist as unapproved candidates with provenance and a content hash',async t=>{
  const {service,files}=await setup(t);
  const cases=[['p1','image/png',files.png],['p1','image/jpeg',files.jpeg],['p1','image/webp',files.webp],['p1','video/mp4',files.mp4],['p1','video/mp4',files.silentMp4],['p1','video/webm',files.webm]];
  for(const [project,type,bytes] of cases){
    const result=await attempt(service,project,bytes,type,{name:'x'});
    assert.ifError(result.error);
    assert.equal(result.ok.state,'candidate');
    assert.equal(result.ok.approved,false);
    assert.equal(result.ok.sha256.length,64);
    assert.equal(result.ok.provenance.source,'manual-upload');
    assert.equal(result.ok.provenance.seed,null);
    assert.equal(result.ok.provenance.checkpoint,null);
    assert.equal(result.ok.provenance.externalProvider,null);
  }
  const video=service.list('p1',target).find(c=>c.mime==='video/mp4'&&c.hasAudio);
  assert.equal(video.codec,'h264');
  assert.equal(video.width,160);
  assert.equal(video.height,120);
  assert.ok(Math.abs(video.duration-1)<0.1);
  assert.equal(video.fps,30);
});

test('unsupported, damaged, mismatched and out-of-range media is refused with the reason',async t=>{
  const {service,files}=await setup(t);
  const expect=async(bytes,type,status,pattern,options)=>{
    const result=await attempt(service,'p1',bytes,type,options);
    assert.ok(result.error,'expected a refusal');
    assert.ok(result.error instanceof MediaCandidateError,String(result.error));
    assert.equal(result.error.status,status,result.error.message);
    assert.match(result.error.message,pattern);
  };
  await expect(files.mpeg4,'video/mp4',415,/Export it as H\.264/);
  await expect(files.tiny,'video/mp4',422,/at least 0\.2 seconds/);
  await expect(files.wide,'image/png',422,/aspect ratio/);
  await expect(files.png,'video/mp4',415,/does not match/);
  await expect(files.mp4,'video/webm',415,/does not match/);
  await expect(Buffer.from('0000ftypisom'+'x'.repeat(200)),'video/mp4',422,/could not be read/);
  await expect(files.png,'image/gif',415,/PNG, JPEG, WebP, MP4 or WebM/);
  await expect(files.png,'image/png',413,/32 MB/,{size:33*1024*1024});
  assert.deepEqual(service.list('p1',target),[]);
});

test('a refused upload leaves no file behind, and an incomplete body is refused',async t=>{
  const {service,media,files}=await setup(t);
  const bad=await attempt(service,'p1',files.mpeg4,'video/mp4');
  assert.equal(bad.error.status,415);
  const short=await attempt(service,'p1',files.png,'image/png',{size:files.png.length+50});
  assert.equal(short.error.status,400);
  assert.match(short.error.message,/incomplete/);
  assert.deepEqual(await readdir(media),[]);
});

test('approval is explicit, one approved version per target, and history is kept',async t=>{
  const {service,files}=await setup(t);
  const first=(await attempt(service,'p1',files.png,'image/png')).ok;
  const second=(await attempt(service,'p1',files.jpeg,'image/jpeg')).ok;
  assert.equal(service.list('p1',target).every(c=>!c.approved),true,'nothing is approved automatically');
  service.approve('p1',first.id);
  assert.equal(service.get('p1',first.id).approved,true);
  service.approve('p1',second.id);
  assert.equal(service.get('p1',first.id).approved,false);
  assert.equal(service.get('p1',second.id).approved,true);
  service.approve('p1',first.id);
  assert.equal(service.get('p1',first.id).approved,true,'a previous version can be restored');
  assert.equal(service.list('p1',target).length,2,'no version is deleted');
  assert.throws(()=>service.discard('p1',first.id),/Approve another version/);
  const discarded=service.discard('p1',second.id);
  assert.equal(discarded.state,'discarded');
  assert.throws(()=>service.approve('p1',second.id),/Only a candidate/);
});

test('one project cannot read or change another project’s candidates',async t=>{
  const {service,files}=await setup(t);
  const mine=(await attempt(service,'p1',files.png,'image/png')).ok;
  assert.throws(()=>service.get('p2',mine.id),{status:404});
  assert.throws(()=>service.file('p2',mine.id),{status:404});
  assert.throws(()=>service.approve('p2',mine.id),{status:404});
  assert.deepEqual(service.list('p2',target),[]);
});

test('a video preview frame is made on demand and cached; an image is shown from its original',async t=>{
  const {service,files,media}=await setup(t);
  const clip=(await attempt(service,'p1',files.mp4,'video/mp4')).ok;
  const image=(await attempt(service,'p1',files.png,'image/png')).ok;
  const frame=await service.thumbnail('p1',clip.id,{seconds:0.5});
  assert.equal(frame.mime,'image/png');
  assert.deepEqual((await readFile(frame.path)).subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
  assert.ok(await access(join(media,clip.id+'.thumb.png')).then(()=>true,()=>false));
  const imageThumb=await service.thumbnail('p1',image.id);
  assert.equal(imageThumb.path,join(media,image.id));
});

test('candidates and their files survive a restart and are removed with their project',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-media-restart-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t,{dir});
  const project=await f.post('/projects',{title:'Restart',kind:'Folklore',format:'16:9'});
  const bytes=await fixtures(dir);
  const up=await fetch(f.url()+'/api/projects/'+project.body.id+'/media-candidates?target='+encodeURIComponent(target),{method:'POST',headers:{'x-wanderer':'1','content-type':'video/mp4','x-file-name':'clip.mp4'},body:bytes.mp4});
  assert.equal(up.status,201);
  const saved=await up.json();
  assert.equal((await fetch(f.url()+'/api/projects/'+project.body.id+'/media-candidates/'+saved.id+'/approve',{method:'POST',headers:{'x-wanderer':'1'}})).status,200);
  await f.stop();
  await f.restart();
  const list=await (await fetch(f.url()+'/api/projects/'+project.body.id+'/media-candidates?target='+encodeURIComponent(target),{headers:{'x-wanderer':'1'}})).json();
  assert.equal(list.length,1);
  assert.equal(list[0].sha256,saved.sha256);
  assert.equal(list[0].approved,true);
  const served=Buffer.from(await (await fetch(f.url()+'/api/projects/'+project.body.id+'/media-candidates/'+saved.id+'/file',{headers:{'x-wanderer':'1'}})).arrayBuffer());
  assert.equal(served.length,bytes.mp4.length);
  assert.equal(Buffer.compare(served,bytes.mp4),0,'the original bytes are preserved exactly');
  const removed=await fetch(f.url()+'/api/projects/'+project.body.id,{method:'DELETE',headers:{'x-wanderer':'1'}});
  assert.equal(removed.status,200);
  assert.deepEqual(await readdir(join(dir,'media')),[]);
});
