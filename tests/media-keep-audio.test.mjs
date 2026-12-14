import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {app} from './helpers/app-fixtures.mjs';
import {sequenceControlFixture} from './helpers/sequence-control-fixture.mjs';

// Phase 6.4: a clip's own audio can be kept instead of muted, for export. A clip with no audio track cannot keep audio that
// isn't there. A timed copy retimes kept audio along with its picture. Preview still mutes the video element (documented
// limitation); this test checks export only. No AI, no ComfyUI.

async function clipWithTone(path,seconds,hz=880){
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-f','lavfi','-i',`sine=frequency=${hz}:duration=${seconds}`,
    '-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',path]);
}
async function silentClip(path,seconds){
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i',`testsrc2=s=160x120:r=24:d=${seconds}`,'-c:v','libx264','-pix_fmt','yuv420p','-an',path]);
}

test('a clip with no audio cannot keep audio that isn’t there, and an upload with audio can keep it',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-keepaudio-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const target='opening:'+opening;
  const silent=join(dir,'silent.mp4');await silentClip(silent,7);
  const noAudioUpload=await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage=shot&keepAudio=1',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'silent.mp4'},body:await readFile(silent)});
  assert.equal(noAudioUpload.status,400,await noAudioUpload.clone().text());
  const sounding=join(dir,'sound.mp4');await clipWithTone(sounding,7);
  const withAudio=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage=shot&keepAudio=1',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'sound.mp4'},body:await readFile(sounding)})).json();
  assert.equal(withAudio.coverage.audio,'kept');
  assert.equal(withAudio.coverage.fit,'fits');
});

test('a timed copy with keepAudio retimes its audio along with its picture',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-keepaudio-derive-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const f=await app(t);
  const setup=await sequenceControlFixture(f,{prepare:false,fullFrame:true,animated:true,productionMode:'guided',shotLengths:[7],duration:7,renderingStyle:'Anime'});
  const base='/projects/'+setup.id;
  const report=(await f.get(base+'/sequences')).body;
  const opening=report.openingFrameApproval.openings[0].fingerprint;
  const target='opening:'+opening;
  const sounding=join(dir,'long-sound.mp4');await clipWithTone(sounding,9);
  const source=await (await fetch(f.url()+'/api'+base+'/media-candidates?target='+encodeURIComponent(target)+'&coverage=shot',
    {method:'POST',headers:{'Content-Type':'video/mp4','X-Wanderer':'1','X-File-Name':'long-sound.mp4'},body:await readFile(sounding)})).json();
  // Half speed over 3.5 s of source is 7 s: exactly the shot.
  const copy=await (await fetch(f.url()+'/api'+base+'/media-candidates/'+source.id+'/retime',{method:'POST',headers:{'Content-Type':'application/json','X-Wanderer':'1'},
    body:JSON.stringify({startSeconds:0,endSeconds:3.5,speed:0.5,keepAudio:true})})).json();
  assert.equal(copy.coverage.audio,'kept');
  assert.equal(copy.coverage.fit,'fits');
  const file=await (await fetch(f.url()+'/api'+base+'/media-candidates/'+copy.id+'/file',{headers:{'X-Wanderer':'1'}})).arrayBuffer();
  const copyPath=join(dir,'copy.mp4');await (await import('node:fs/promises')).writeFile(copyPath,Buffer.from(file));
  const dur=Number(execFileSync('ffprobe',['-v','error','-select_streams','a:0','-show_entries','stream=duration','-of','csv=p=0',copyPath]).toString().trim());
  assert.ok(Math.abs(dur-7)<0.3,`the retimed audio is about 7 s (was ${dur})`);
});

// Native render check: the full-shot clip's own audio plays in export when kept, and is silent when muted.
import {existsSync} from 'node:fs';
import {mkdir,copyFile} from 'node:fs/promises';
import {sourceVideoScene} from '../app/server/sequence/source-video.mjs';
import {renderNative} from '../app/server/export/native.mjs';
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;

test('a kept clip audio track plays in the export, muted when not kept',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-keepaudio-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const sounding=join(dir,'sound.mp4');await clipWithTone(sounding,3,1200);
  await copyFile(sounding,join(media,'sound-asset'));
  const shot={id:'shot-audio',sceneId:'scene-audio',seconds:3,layers:[],effects:[],audio:[],cues:[]};
  const options={resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const kept=sourceVideoScene(shot,{candidateId:'sound-asset',mime:'video/mp4',audio:'kept'},()=>({}));
  const keptResult=await renderNative({format:'16:9',options,scenes:[kept]},{dir:join(dir,'kept'),media,signal:new AbortController().signal,progress:()=>{}});
  const keptRaw=execFileSync('ffmpeg',['-v','error','-i',keptResult.destination,'-vn','-ac','1','-ar','48000','-f','s16le','-'],{maxBuffer:256*1024*1024});
  const keptSamples=new Int16Array(keptRaw.buffer,keptRaw.byteOffset,keptRaw.length/2);
  const keptLevel=keptSamples.reduce((a,b)=>a+Math.abs(b),0)/keptSamples.length;
  assert.ok(keptLevel>200,`the kept clip audio is audible in export (level ${keptLevel})`);
  const muted=sourceVideoScene(shot,{candidateId:'sound-asset',mime:'video/mp4'},()=>({}));
  const mutedResult=await renderNative({format:'16:9',options,scenes:[muted]},{dir:join(dir,'muted'),media,signal:new AbortController().signal,progress:()=>{}});
  const probe=execFileSync('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',mutedResult.destination]).toString().trim();
  assert.equal(probe,'','a muted clip has no audio stream in the export');
});
