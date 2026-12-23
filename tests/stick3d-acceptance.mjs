// Task 9 acceptance (run by hand, not part of the suite): plan a walking, talking, toward-the-camera shot through Wander's own planning path with the 3D village, render it in preview and as an MP4, fix it in the shot editor's save path, and render again.
import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {stickProject} from './helpers/stick-project.mjs';
import {compileShots} from '../app/server/sequence/assemble.mjs';
import {renderNative} from '../app/server/export/native.mjs';
import {chromePath,openFrames} from './helpers/stick-frames.mjs';

if(chromePath)process.env.HYPERFRAMES_BROWSER_PATH=chromePath;
const OUT=process.env.ACCEPT_OUT;
const FOREST=process.env.ACCEPT_ENV??'village';
const style=process.env.ACCEPT_STYLE??'Bold Line Stickman';
const world=process.env.ACCEPT_WORLD??'Sculpted Line 3D';
const times=[.3,2,4,6,7.7];
const frameAt=(file,t)=>execFileSync('ffmpeg',['-v','error','-ss',String(t),'-i',file,'-frames:v','1','-f','image2pipe','-vcodec','png','-'],{maxBuffer:1<<28});

test('acceptance',{timeout:1500000},async t=>{
  const planned=s=>({...s,environment:FOREST,time:'day',actors:s.actors.map(a=>({...a,x:-2,depth:7})),
    actions:[{...s.actions[0],kind:'walk',start:.5,duration:5,targetX:1.5,targetDepth:-1},{subject:s.actors[0].id,kind:'talk',start:0,duration:7.5}],
    props:[],objects:[],comic:[]});
  const f=await stickProject(t,{world3d:world,stageOf:planned});
  const draft=(await f.doc()).draft,shots=compileShots(draft,{sequences:[]},[],{style,world3d:world}),shot={layers:[],effects:[],cues:[],audio:[],camera:{pan:0,tilt:0,zoom:0,shake:0,focus:0,start:0,end:8},...shots[0],seconds:8,end:8,audio:[]};
  const dir=await mkdtemp(join(tmpdir(),'accept-'));t.after(()=>rm(dir,{recursive:true,force:true}));
  const frames=await openFrames();t.after(()=>frames.close());
  const render=async(label,sh)=>{
    for(const [name,w,h] of [['hd',1280,720],['phone',390,219]])for(const time of times)
      await writeFile(join(OUT,`${label}-${name}-${time}.png`),(await frames.render([{shot:sh,w,h,time}]))[0]);
    const media=join(dir,'media'+label);await mkdir(media,{recursive:true});
    const result=await renderNative({format:'16:9',options:{resolution:'720p',fps:30,quality:'draft',captions:'off',transition:'Cut',sceneId:null},scenes:[{sceneId:'s',seconds:8,sequence:sh}]},{dir:join(dir,'run'+label),media,signal:new AbortController().signal,progress:()=>{}});
    let worst=0;
    for(const time of times){
      const exported=await sharp(frameAt(result.destination,time)).removeAlpha().raw().toBuffer(),preview=await sharp((await frames.render([{shot:sh,w:1280,h:720,time}]))[0]).removeAlpha().raw().toBuffer();
      let diff=0;for(let i=0;i<exported.length;i+=3)if(Math.abs(exported[i]-preview[i])>40||Math.abs(exported[i+1]-preview[i+1])>40||Math.abs(exported[i+2]-preview[i+2])>40)diff++;
      worst=Math.max(worst,diff/(1280*720));
      await writeFile(join(OUT,`${label}-mp4-${time}.png`),frameAt(result.destination,time));
    }
    console.log(label,'worst MP4 vs preview difference',(worst*100).toFixed(2)+'%');
    return worst;
  };
  const before=await render('planned',shot);
  // The correction a person makes in the shot editor: move the character in depth, and end the walk further back.
  const id=shot.stick.stage.actors[0].id,fixed=structuredClone(shot.stick.stage);
  fixed.actors[0].depth=5;fixed.actions[0].targetDepth=.5;
  const saved=await f.call(`/projects/${f.id}/sequences/stick-stage`,{shotId:draft.scenes[0].production.shots[0].id,stage:fixed});
  console.log('editor save status',saved.status);
  assert.equal(saved.status,200,JSON.stringify(saved.body).slice(0,300));
  const corrected={...shot,stick:{...shot.stick,stage:fixed}};
  const after=await render('corrected',corrected);
  assert.ok(before<.05&&after<.05);
});
