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
const seconds=4,W=1280,H=720;
const stage={environment:'room',effect:'none',camera:'static',shot:'medium',time:'day',life:'gentle',transition:'Cut',
  actors:[{id:'lia',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],
  props:[{model:'phone',instance:'lia-phone',holder:'lia',reader:'lia',side:'back',x:0,y:1,scale:1,front:true}],
  inserts:[{preset:'phone',presentation:'fullFrame',purpose:'read the message',device:'lia-phone',start:.4,duration:3.5,
    title:'Noel',text:'I will be home soon.',layout:'message',messages:[{from:'them',text:'I will be home soon.'}]}]};
const designs={characters:[],models:[{id:'phone',name:'Phone',category:'object',parts:[],seats:[],shapes:[
  {type:'rect',color:'#345678',points:[-.5,0,.5,2],width:.02,glow:false},
  {type:'rect',color:'#bfe3f2',points:[-.42,.16,.42,1.86],width:.02,glow:true}]}],movements:[],effects:[]};
const camera={pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:seconds};
const previous={stage:{...stage,inserts:[],props:[]},style:'Storytime Stickman',designs,speech:[],seconds};
const sequence={id:'shot',seconds,start:0,end:seconds,layers:[],effects:[],audio:[],cues:[],camera,
  stick:{stage:{...stage,memory:'school pickup'},style:'Storytime Stickman',designs,speech:[],previous}};

test('a linked phone insert in a memory matches native export and preview',{skip:chromePath?false:'Chrome is not installed',timeout:600000},async t=>{
  const dir=await mkdtemp(join(tmpdir(),'wander-cinematic-phone-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const media=join(dir,'media');await mkdir(media,{recursive:true});
  const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null},
    scenes:[{sceneId:'scene',seconds,sequence}]},{dir:join(dir,'run'),media,signal:new AbortController().signal,progress:()=>{}});
  const frames=await openFrames();t.after(()=>frames.close());
  for(const n of [5,60]){
    const exported=execFileSync('ffmpeg',['-v','error','-i',result.destination,'-vf',`select=eq(n\\,${n})`,'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'],{maxBuffer:1<<28});
    const preview=await sharp((await frames.render([{shot:sequence,w:W,h:H,time:n/30}]))[0]).removeAlpha().raw().toBuffer();
    let different=0;for(let i=0;i<exported.length;i+=3)if([0,1,2].some(j=>Math.abs(exported[i+j]-preview[i+j])>40))different++;
    const share=different/(W*H);t.diagnostic(`frame ${n}: ${(share*100).toFixed(2)}% differ`);assert.ok(share<.04);
  }
  assert.equal(result.frames,120);
});
