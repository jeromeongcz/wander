import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {copyFile,mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderNative} from '../app/server/export/native.mjs';
import {sourceVideoScene} from '../app/server/sequence/source-video.mjs';
import {defaultSound} from '../app/shared/sound.ts';

// Phase 3C export check: a shot whose picture is an approved clip renders that clip through native HyperFrames,
// frame by frame, with its audio kept. Local fixtures only; no AI, no ComfyUI.
const root=new URL('..',import.meta.url).pathname;
const python=join(root,'scripts/hybrid-media-feasibility/decode.py');

// The real native render needs Chrome. Skip with a clear reason when it is not installed here.
const chrome=process.env.HYPERFRAMES_BROWSER_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const hasChrome=(await import('node:fs')).existsSync(chrome);
if(hasChrome&&!process.env.HYPERFRAMES_BROWSER_PATH)process.env.HYPERFRAMES_BROWSER_PATH=chrome;
test('an activated shot exports its clip frame for frame, with its dialogue kept',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-shot-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  // A 24 fps clip whose frames carry their own index, and a voice track with a beep at 0.5 s.
  const clip=join(dir,'clip.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','testsrc2=s=640x360:r=24:d=3','-f','lavfi','-i','aevalsrc=0','-filter_complex',
    "[0:v]geq=r='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,r(X\\,Y))':g='if(lt(Y\\,48)*lt(X\\,384)\\,255*mod(floor(N/pow(2\\,floor(X/48))/1)\\,2)\\,g(X\\,Y))':b='if(lt(Y\\,48)*lt(X\\,384)\\,0\\,b(X\\,Y))'[v]",
    '-map','[v]','-map','1:a','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-t','3',clip]);
  const voice=join(dir,'voice.wav');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','aevalsrc=if(between(t\\,0.5\\,0.7)\\,sin(2*PI*1000*t)*0.5\\,0):s=48000:d=3','-c:a','pcm_s16le',voice]);
  await copyFile(clip,join(media,'clip-asset'));
  await copyFile(voice,join(media,'voice-asset'));
  const shot={id:'shot-1',sceneId:'scene-1',seconds:3,layers:[{kind:'character'}],effects:[{kind:'fog'}],
    audio:[{id:'voice-1',src:'voice',start:0,duration:3,gain:1,offset:0,captions:[]}],cues:[]};
  const scene=sourceVideoScene(shot,{candidateId:'clip-asset',sha256:'x',mime:'video/mp4',fingerprint:'f',coverage:'shot',startSeconds:0,endSeconds:3,requiredSeconds:3},
    id=>({id:id==='voice'?'voice-asset':'clip-asset',mime:id==='voice'?'audio/wav':'video/mp4'}));
  const snapshot={format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[scene]};
  const result=await renderNative(snapshot,{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  assert.equal(result.frames,72);
  const codes=JSON.parse(execFileSync('python3',[python,result.destination,'1280','720']).toString());
  assert.equal(codes.length,72);
  const mismatches=codes.map((c,k)=>c===k?0:1).reduce((a,b)=>a+b,0);
  assert.equal(mismatches,0,'every output frame shows the clip frame at the same time');
  const raw=execFileSync('ffmpeg',['-v','error','-i',result.destination,'-vn','-ac','1','-ar','48000','-f','s16le','-']);
  const samples=new Int16Array(raw.buffer,raw.byteOffset,raw.length/2);
  const onset=samples.findIndex(v=>Math.abs(v)>2000);
  assert.ok(Math.abs(onset/48000-0.5)<0.01,'the dialogue starts at 0.5 s as authored');
  void writeFile;
});

test('captions for an activated shot are drawn over its clip while the cue is on',{skip:hasChrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-shot-caption-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const clip=join(dir,'white.mp4');
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','color=c=white:s=640x360:r=24:d=3','-c:v','libx264','-pix_fmt','yuv420p','-an',clip]);
  await copyFile(clip,join(media,'white-asset'));
  const shot={id:'shot-2',sceneId:'scene-2',seconds:3,layers:[],effects:[],audio:[],cues:[{start:0.5,end:1.5,text:'Hello there'}]};
  const scene=sourceVideoScene(shot,{candidateId:'white-asset',sha256:'x',mime:'video/mp4',fingerprint:'f',coverage:'shot',startSeconds:0,endSeconds:3,requiredSeconds:3},()=>({}));
  const snapshot={format:'16:9',options:{resolution:'720p',fps:24,quality:'draft',captions:'embedded',transition:'Cut',sceneId:null},scenes:[scene]};
  const result=await renderNative(snapshot,{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  // Gray luminance of the centre band, frame by frame: a caption box is dark, the plain clip is white.
  const gray=execFileSync('ffmpeg',['-v','error','-i',result.destination,'-f','rawvideo','-pix_fmt','gray','-'],{maxBuffer:256*1024*1024});
  const w=1280,h=720,frame=w*h;
  const darkest=k=>{let min=255;for(let y=560;y<700;y+=2)for(let x=480;x<800;x+=2)min=Math.min(min,gray[k*frame+y*w+x]);return min;};
  const inside=darkest(Math.floor(1.0*24)), outside=darkest(Math.floor(2.5*24));
  assert.ok(inside<120,`the caption box is drawn while the cue is on (darkest ${inside})`);
  assert.ok(outside>200,`no caption outside the cue (darkest ${outside})`);
  assert.match(result.srt,/00:00:00,500 --> 00:00:01,500\r?\nHello there/,'a captioned render also brings its subtitle file');
});

