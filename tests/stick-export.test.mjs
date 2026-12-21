// Phase A gate: Three.js must survive the native HyperFrames export, which renders without a GPU.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdtemp,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {renderNative} from '../app/server/export/native.mjs';

const chrome=process.env.HYPERFRAMES_BROWSER_PATH||[
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
].find(existsSync);
if(chrome)process.env.HYPERFRAMES_BROWSER_PATH=chrome;

const frame=(file,n)=>execFileSync('ffmpeg',['-v','error','-i',file,'-vf',`select=eq(n\\,${n})`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<26});
// Pixels that clearly differ: H.264 noise stays well under this.
const changed=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=3)if(Math.abs(a[i]-b[i])>40||Math.abs(a[i+1]-b[i+1])>40||Math.abs(a[i+2]-b[i+2])>40)n++;return n;};

test('a Three.js drawing moves in the exported MP4',{skip:chrome?false:'Chrome is not installed for native HyperFrames'},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-stick-export-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const sequence={id:'shot',seconds:1,start:0,end:1,layers:[],effects:[],audio:[],cues:[],
    camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:1},
    stick:{style:'Bold Line Stickman',designs:{characters:[],models:[],movements:[],effects:[]},speech:[],
      stage:{environment:'village',effect:'none',camera:'static',props:[],
        actors:[{id:'a',x:-4,face:1,scale:1,color:'#d5a64e'},{id:'b',x:3,face:-1,scale:1,color:'#c56a66'}],
        actions:[{subject:'a',kind:'walk',start:0,duration:1,targetX:0},{subject:'b',kind:'wave',start:0,duration:1}]}}};
  const options={resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null};
  const result=await renderNative({format:'16:9',options,scenes:[{sceneId:'scene',seconds:1,sequence}]},
    {dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  assert.equal(result.frames,30);
  const first=frame(result.destination,0),last=frame(result.destination,29);
  const flat=Buffer.alloc(first.length);for(let i=0;i<flat.length;i+=3)first.copy(flat,i,0,3);
  assert.ok(changed(first,flat)>5000,'the first frame is more than one colour');
  assert.ok(changed(first,last)>5000,'the drawing moved between the first and last frame');
});
