// Storytime Stickman and Cinematic Cartoon people, a designed cast, place, worded prop and card insert go through the real native HyperFrames export in 2D and 3D, and the MP4 frames match the preview.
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
const W=1280,H=720,SECONDS=6;
const r=(color,...points)=>({type:'rect',color,points,width:0,glow:false}),words=(text,...points)=>({type:'text',color:'#222222',points,width:0,glow:false,text});
const models=[{id:'place-k',name:'Kitchen',shapes:[r('#eed9b0',-20,0,20,18),r('#c9a06a',-20,-12,20,0),r('#885522',-3,1.2,3,1.45),r('#664411',-2.8,0,-2.6,1.2),r('#664411',2.6,0,2.8,1.2)]},{id:'slip',name:'Slip',shapes:[r('#fff5e0',-1,0,1,3),words('₱18,000',-.9,1.4,.9,2)]}];
const inserts=[{preset:'card',presentation:'fullFrame',purpose:'reveals the amount',start:3.5,duration:2,title:'Receipt',model:'slip'}];
const frame=(file,n)=>execFileSync('ffmpeg',['-v','error','-i',file,'-vf',`select=eq(n\\,${n})`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<28});
const sequence=(style,world3d)=>({id:'shot',seconds:SECONDS,start:0,end:SECONDS,layers:[],effects:[],audio:[],cues:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:SECONDS},
  stick:{style,designs:{people:{a:{fem:true,cut:'long',hair:'#231e2a',skin:'#e6b88f',build:1,top:'dress',lower:'dress',topColor:'#8347a8',lowerColor:'#8347a8',shoe:'#6f4a30',old:true}},characters:[],models,movements:[],effects:[]},speech:[],world3d,
    stage:{environment:'room',place:'place-k',effect:'none',camera:'static',props:[{model:'slip',x:0,y:0,scale:1,front:false,motion:'none'}],actors:[{id:'a',x:-3,depth:4,face:1,scale:1,color:'#d5a64e'},{id:'b',x:2,face:-1,scale:1,color:'#c56a66'}],
      actions:[{subject:'a',kind:'walk',start:0,duration:6,targetX:0,targetDepth:1},{subject:'b',kind:'wave',start:0,duration:6}],inserts}}});

for(const style of ['Storytime Stickman','Cinematic Cartoon'])for(const world of [null,'Sculpted Line 3D'])test(`${style} (${world??'2D'}): the exported MP4 matches the preview`,{skip:chromePath?false:'Chrome is not installed',timeout:900000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wanderer-storytime-export-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const shot=sequence(style,world??undefined);
  const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[{sceneId:'scene',seconds:SECONDS,sequence:shot}]},
    {dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  const frames=await openFrames();t.after(()=>frames.close());
  for(const n of [0,60,150]){
    const exported=frame(result.destination,n),preview=await sharp((await frames.render([{shot,w:W,h:H,time:n/30}]))[0]).removeAlpha().raw().toBuffer();
    let different=0;for(let i=0;i<exported.length;i+=3)if(Math.abs(exported[i]-preview[i])>40||Math.abs(exported[i+1]-preview[i+1])>40||Math.abs(exported[i+2]-preview[i+2])>40)different++;
    t.diagnostic(`${world??'2D'} frame ${n}: ${(different/(W*H)*100).toFixed(2)}% differ`);
    assert.ok(different/(W*H)<.04,`${world??'2D'} frame ${n}: ${(different/(W*H)*100).toFixed(2)}% of pixels differ`);
  }
});
