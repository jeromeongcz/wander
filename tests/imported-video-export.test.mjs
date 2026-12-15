import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {copyFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderNative} from '../app/server/export/native.mjs';
import {applyComposition} from '../app/server/sequence/composition.mjs';
import {hybridScenes,sourceVideoScene} from '../app/server/sequence/source-video.mjs';
import {windowTrack} from '../app/shared/shot-window.ts';
import {shotSourceAt} from '../app/shared/shot-source.ts';
import {validateTimeline} from '../app/shared/source-timeline.ts';

// Imported video in export: an interval clip's own audio, and timeline trims of shots that play imported video.
const shot=(extra={})=>({id:'shot-1',sceneId:'scene-1',seconds:9,fps:30,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:9},...extra});
const interval=(start,end,extra={})=>({candidateId:'clip-asset',mime:'video/mp4',startSeconds:start,endSeconds:end,trimStartSeconds:0,audio:'muted',...extra});
const fullVideo=(extra={})=>({candidateId:'clip-asset',mime:'video/mp4',trimStartSeconds:0,audio:'muted',...extra});
const trim=(q,start,end)=>applyComposition([q],[{id:q.id,start,end,hidden:[],audio:{}}])[0];
const plainScene=(q,seconds)=>({id:q.id,sceneId:q.sceneId,seconds,layers:[],asset:null,fixedLength:true,motion:{seconds:q.seconds},sound:null,
  sequence:{...q,layers:[],audio:[]}});
const assetFor=()=>({id:'clip-asset',mime:'video/mp4'});
// The part of a scene's audio that the native export keeps: a window of a shot trims its tracks to the window.
const exportedAudio=scene=>scene.sequence.audio.flatMap(t=>{const w=windowTrack(t,scene.animationOffset??0,scene.seconds);return w?[w]:[];});

test('an interval clip that starts later in the shot keeps its own audio for its whole window',()=>{
  const scenes=hybridScenes(shot(),[interval(4,7,{audio:'kept',trimStartSeconds:.5})],{plainScene,assetFor});
  assert.deepEqual(exportedAudio(scenes.find(s=>s.asset)),[{start:0,offset:.5,duration:3}]);
});

test('a shot trimmed in the timeline starts its full-shot video at the trim point, in preview and export',()=>{
  const trimmed=trim(shot({sourceVideo:fullVideo({trimStartSeconds:1})}),3,9);
  assert.equal(shotSourceAt(trimmed,0).sourceSeconds,4);
  assert.equal(sourceVideoScene(trimmed,trimmed.sourceVideo,assetFor).mediaStart,4);
});

test('a shot trimmed in the timeline moves its interval clips with it',()=>{
  const q=shot({sourceIntervals:[interval(4,7)]});
  const windows=t=>(t.sourceIntervals??[]).map(v=>[v.startSeconds,v.endSeconds,v.trimStartSeconds]);
  assert.deepEqual(windows(trim(q,3,9)),[[1,4,0]]);
  assert.deepEqual(windows(trim(q,5,9)),[[0,2,1]],'a trim inside the clip skips the clip’s first second');
  assert.deepEqual(windows(trim(q,0,5)),[[4,5,0]],'a trim of the end shortens the clip’s window');
  for(const t of [trim(q,7,9),trim(q,0,4)])assert.equal('sourceIntervals' in t,false,'a clip outside the trim is not used');
});

test('a trim between two frames still gives interval windows that the export accepts',()=>{
  for(const fps of [24,30])for(const [start,end] of [[1.01,9],[.02,8.99],[4.51,9],[0,6.99]]){
    const t=trim(shot({fps,sourceIntervals:[interval(4,9,{trimStartSeconds:1})]}),start,end);
    const segments=(t.sourceIntervals??[]).map(v=>({candidateId:v.candidateId,start:v.startSeconds,end:v.endSeconds,trimStart:v.trimStartSeconds}));
    assert.deepEqual(validateTimeline({seconds:t.seconds,fps,segments}),[],`trim ${start}-${end} at ${fps} fps`);
  }
});

// Real native renders. Skip with a clear reason when Chrome is not installed here.
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;
const skip=hasChrome?false:'Chrome is not installed for native HyperFrames';
const python=join(new URL('..',import.meta.url).pathname,'scripts/hybrid-media-feasibility/decode.py');
const ffmpeg=args=>execFileSync('ffmpeg',['-v','error','-y',...args]);

// A 24 fps clip whose frames carry their own index, with a beep 0.5 s after it starts.
async function fixture(t,seconds){
  const dir=await mkdtemp(join(tmpdir(),'wanderer-imported-video-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media);
  const clip=join(dir,'clip.mp4'),block="if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48)))\\,2)";
  ffmpeg(['-f','lavfi','-i',`testsrc2=s=640x360:r=24:d=${seconds}`,'-f','lavfi','-i',`aevalsrc=if(between(t\\,0.5\\,0.7)\\,sin(2*PI*1000*t)*0.5\\,0):s=48000:d=${seconds}`,
    '-filter_complex',`[0:v]geq=r='${block}\\,r(X\\,Y))':g='${block}\\,g(X\\,Y))':b='${block}\\,b(X\\,Y))'[v]`,
    '-map','[v]','-map','1:a','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-t',String(seconds),clip]);
  await copyFile(clip,join(media,'clip-asset'));
  return {dir,media};
}
async function render({dir,media},scenes){
  const snapshot={format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes};
  return renderNative(snapshot,{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
}
const codes=file=>JSON.parse(execFileSync('python3',[python,file,'1280','720']).toString());
// Seconds into the file of the first loud sample, or null when the file is silent or has no audio.
function beepAt(file){
  const streams=execFileSync('ffprobe',['-v','error','-select_streams','a','-show_entries','stream=index','-of','csv=p=0',file]).toString().trim();
  if(!streams)return null;
  const raw=execFileSync('ffmpeg',['-v','error','-i',file,'-vn','-ac','1','-ar','48000','-f','s16le','-']);
  const at=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2).findIndex(v=>Math.abs(v)>2000);
  return at<0?null:at/48000;
}
const range=(from,count)=>Array.from({length:count},(_,i)=>from+i);

test('native export plays an interval clip’s own audio inside its window',{skip},async t=>{
  const f=await fixture(t,2);
  const result=await render(f,hybridScenes(shot({seconds:4,fps:24}),[interval(1.5,3.5,{audio:'kept'})],{plainScene,assetFor}));
  assert.equal(result.frames,96);
  const at=beepAt(result.destination);
  assert.ok(at!==null&&Math.abs(at-2)<.05,`the clip’s beep, 0.5 s into a window that opens at 1.5 s, is heard at 2 s (heard at ${at})`);
});

test('native export of a trimmed full-shot video starts at the trim point',{skip},async t=>{
  const f=await fixture(t,3);
  const trimmed=trim(shot({seconds:3,fps:24,sourceVideo:fullVideo()}),1,3);
  const result=await render(f,[sourceVideoScene(trimmed,trimmed.sourceVideo,assetFor)]);
  assert.deepEqual(codes(result.destination),range(24,48));
});

test('native export of a trimmed shot plays its interval clip at the moved time',{skip},async t=>{
  const f=await fixture(t,1);
  const trimmed=trim(shot({seconds:4,fps:24,sourceIntervals:[interval(2,3)]}),1,4);
  const result=await render(f,hybridScenes(trimmed,trimmed.sourceIntervals,{plainScene,assetFor}));
  const frames=codes(result.destination);
  assert.equal(frames.length,72);
  assert.deepEqual(frames.slice(24,48),range(0,24),'the clip fills 1-2 s of the trimmed shot');
  assert.deepEqual([...new Set(frames.slice(0,24).concat(frames.slice(48)))],[0],'no clip frame around it: this native shot has no artwork, so it is black');
});
