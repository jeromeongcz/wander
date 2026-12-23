// Task 12: every look goes through the real native HyperFrames export and its MP4 frames match the preview frames.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import sharp from 'sharp';
import {renderNative} from '../app/server/export/native.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';
import {looks} from '../app/shared/stick3d/looks.mjs';

if(chromePath)process.env.HYPERFRAMES_BROWSER_PATH=chromePath;
const W=1280,H=720,SECONDS=2;
const frame=(file,n)=>execFileSync('ffmpeg',['-v','error','-i',file,'-vf',`select=eq(n\\,${n})`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<28});
const sequence=world3d=>({id:'shot',seconds:SECONDS,start:0,end:SECONDS,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:SECONDS},
  stick:{style:'Bold Line Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],world3d,
    stage:{environment:'village',effect:'none',camera:'static',props:[],actors:[{id:'a',x:-3,depth:4,face:1,scale:1,color:'#d5a64e'},{id:'b',x:2,face:-1,scale:1,color:'#c56a66'}],
      actions:[{subject:'a',kind:'walk',start:0,duration:2,targetX:0,targetDepth:1},{subject:'b',kind:'wave',start:0,duration:2}]}}});

for(const look of looks)test(`${look.name}: the exported MP4 matches the preview`,{skip:chromePath?false:'Chrome is not installed',timeout:900000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-looks-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const shot=sequence(look.name);
  const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[{sceneId:'scene',seconds:SECONDS,sequence:shot}]},
    {dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  const frames=await openFrames();t.after(()=>frames.close());
  for(const n of [0,45]){
    const exported=frame(result.destination,n),preview=await sharp((await frames.render([{shot,w:W,h:H,time:n/30}]))[0]).removeAlpha().raw().toBuffer();
    let different=0;for(let i=0;i<exported.length;i+=3)if(Math.abs(exported[i]-preview[i])>40||Math.abs(exported[i+1]-preview[i+1])>40||Math.abs(exported[i+2]-preview[i+2])>40)different++;
    t.diagnostic(`${look.name} frame ${n}: ${(different/(W*H)*100).toFixed(2)}% differ`);
    assert.ok(different/(W*H)<.04,`${look.name} frame ${n}: ${(different/(W*H)*100).toFixed(2)}% of pixels differ`);
  }
});
