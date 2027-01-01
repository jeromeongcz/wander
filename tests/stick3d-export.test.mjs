// Task 1 gate: the 3D world with cut-out characters goes through the real native HyperFrames export, and an exported frame matches the preview frame.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {renderNative} from '../app/server/export/native.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';

if(chromePath)process.env.HYPERFRAMES_BROWSER_PATH=chromePath;
const W=1280,H=720,SECONDS=2;
const frame=(file,n)=>execFileSync('ffmpeg',['-v','error','-i',file,'-vf',`select=eq(n\\,${n})`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<28});
const sequence={id:'shot',seconds:SECONDS,start:0,end:SECONDS,layers:[],effects:[],audio:[],cues:[],
  camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:SECONDS},
  stick:{style:'Storytime Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],world3d:'Sculpted Line 3D',
    stage:{environment:'village',effect:'none',camera:'static',memory:'school pickup',props:[],
      actors:[{id:'a',x:-3,face:1,scale:1,color:'#d5a64e'},{id:'b',x:2,face:-1,scale:1,color:'#c56a66'}],
      actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:0},{subject:'b',kind:'wave',start:0,duration:2}]}}};

test('the 3D world with cut-out characters exports to MP4 and the exported frames match the preview',{skip:chromePath?false:'Chrome is not installed',timeout:600000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-stick3d-export-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const options={resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const result=await renderNative({format:'16:9',options,scenes:[{sceneId:'scene',seconds:SECONDS,sequence}]},
    {dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  assert.equal(result.frames,SECONDS*30);
  const frames=await openFrames();t.after(()=>frames.close());
  for(const n of [0,30,59]){
    const exported=frame(result.destination,n);
    const preview=await sharp((await frames.render([{shot:sequence,w:W,h:H,time:n/30}]))[0]).removeAlpha().raw().toBuffer();
    assert.equal(exported.length,preview.length,'same size');
    let different=0;
    for(let i=0;i<exported.length;i+=3)if(Math.abs(exported[i]-preview[i])>40||Math.abs(exported[i+1]-preview[i+1])>40||Math.abs(exported[i+2]-preview[i+2])>40)different++;
    const share=different/(W*H);
    t.diagnostic(`frame ${n}: ${(share*100).toFixed(2)}% of pixels differ`);
    assert.ok(share<.04,`frame ${n}: ${(share*100).toFixed(2)}% of pixels differ from the preview frame (allowed 4%, which covers video compression)`);
  }
  // The world and the characters are really in the video: the first frame is more than one colour and the walk moved.
  const first=frame(result.destination,0),last=frame(result.destination,59);
  let moved=0;for(let i=0;i<first.length;i+=3)if(Math.abs(first[i]-last[i])>40||Math.abs(first[i+1]-last[i+1])>40||Math.abs(first[i+2]-last[i+2])>40)moved++;
  assert.ok(moved>5000,'the characters moved between the first and last frame');
});
