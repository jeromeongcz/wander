// The camera goes over to two people who touch in one calm move, keeps both faces, and never starts a move that a cut throws away.
import assert from 'node:assert/strict';
import test from 'node:test';
import {cameraPose,framing,touching} from '../app/shared/stick/camera.mjs';
import {actorPose} from '../app/shared/stick/motion.mjs';
import {stageCamera} from '../app/shared/stick3d/stage-camera.mjs';
import {styles} from '../app/shared/stick/build.mjs';
import {timeFrame} from '../app/shared/stick/art/storytime.mjs';

const person=(id,x,scale=1)=>({id,x,scale,face:x<0?1:-1,color:'#d5a64e',seed:1,frame:timeFrame});
const walk=(subject,targetX,start,duration)=>({subject,kind:'walk',targetX,start,duration});
const scene=(over={})=>({duration:8,auto:true,drift:true,camera:'static',shot:'close',focus:'a',cues:[],lines:[],actors:[person('a',-1.4,.75),person('b',1.4)],
  actions:[{subject:'a',kind:'hug',with:'b',start:2.5,duration:3},walk('a',-.7,2.5,.8),walk('b',.7,2.5,.8)],...over});
const sizes=[[1080,1920],[1920,1080]];
/** The most the picture may grow, shrink or slide in a second; the old half-second move reached 2.4 to 3.3. */
const CALM=1.2;
/** The strongest zoom and pan a second, in parts of the picture, leaving out frames where the picture cuts. */
function fastest(s,w,h){
  let zoom=0,pan=0,before=null;
  for(let f=0;f<s.duration*30;f++){const t=f/30,v=cameraPose(s,t,w,h),from=framing(s,t).from;
    if(before?.from===from){zoom=Math.max(zoom,Math.abs(Math.log(v.zoom/before.v.zoom))*30);pan=Math.max(pan,Math.abs(v.x-before.v.x)*v.zoom/w*30);}before={v,from};}
  return {zoom,pan};
}
test('the camera goes over to a hug calmly, in close and medium shots',()=>{
  for(const shot of ['close','medium'])for(const [w,h] of sizes){const got=fastest(scene({shot}),w,h);assert.ok(got.zoom<CALM&&got.pan<CALM,`${shot} ${w}x${h}: zoom ${got.zoom.toFixed(2)}, pan ${got.pan.toFixed(2)}`);}
});
test('both faces are in the picture from the start of the hug to its end',()=>{
  for(const [w,h] of sizes){const s=scene();for(let t=2.5;t<=5.5;t+=.1){const v=cameraPose(s,t,w,h);
    for(const a of s.actors)assert.ok(Math.abs(actorPose(a,s,t).x-v.x)+.95*a.scale<v.visibleWidth/2,`${a.id} at ${t.toFixed(1)} in ${w}x${h}`);}}
});
test('a shot that opens on a hug is already on both',()=>{
  const s=scene({actions:[{subject:'a',kind:'hug',with:'b',start:.3,duration:3}]});
  assert.equal(touching(framing(s,0),'a',0)[0].k,1);
});
test('a close picture of the speaker that ends as the hug begins stays on the speaker',()=>{
  const s=scene({shot:'medium',lines:[{id:'b',start:0,duration:1.3},{id:'a',start:1.4,duration:3}],actions:[{subject:'a',kind:'hug',with:'b',start:5,duration:3}]}),end=framing(s,3);
  assert.equal(end.shot,'tight');const last=end.from+end.span;assert.ok(last<5);
  const at=t=>cameraPose(s,t,1080,1920).zoom;assert.ok(at(last-.02)>=at(last-1)*.99);
  const late={...s,lines:[s.lines[0],{id:'a',start:1.4,duration:3.65}]},stop=framing(late,3),cut=stop.from+stop.span;assert.ok(cut>5&&cut<5.2);
  assert.ok(cameraPose(late,cut-.02,1080,1920).zoom>=cameraPose(late,cut-1.4,1080,1920).zoom*.99);
});
test('something given to one person and then to another does not make the picture jump',()=>{
  const s=scene({actors:[person('a',0),person('b',-2.6),person('c',2.6)],actions:[{subject:'a',kind:'give',with:'b',start:2,duration:1},{subject:'a',kind:'give',with:'c',start:4.5,duration:1}]});
  for(const [w,h] of sizes){const got=fastest(s,w,h);assert.ok(got.zoom<CALM&&got.pan<CALM,`${w}x${h}: zoom ${got.zoom.toFixed(2)}, pan ${got.pan.toFixed(2)}`);}
});
test('the 3D camera moves as calmly',()=>{
  const actors=[person('a',-.7),person('b',.7)],stick={stage:{environment:'room',effect:'none',camera:'static',shot:'close',focus:'a',actors,props:[],actions:[{subject:'a',kind:'hug',with:'b',start:2.5,duration:3}]},designs:{characters:[],models:[],movements:[],effects:[]},style:styles[0]};
  const stood=actors.map(a=>({id:a.id,x:a.x,z:2})),away=t=>{const v=stageCamera(stick,stood,8,t,9/16);return Math.hypot(...v.position.map((p,i)=>p-v.target[i]));};
  let fast=0;for(let t=1/30;t<8;t+=1/30)fast=Math.max(fast,Math.abs(Math.log(away(t)/away(t-1/30)))*30);assert.ok(fast<CALM,`${fast.toFixed(2)}`);
});
