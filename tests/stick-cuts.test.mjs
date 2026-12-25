// A cut to the same person changes their size clearly, so it never looks like a twitch, and a ride comes to a gentle stop.
import assert from 'node:assert/strict';
import test from 'node:test';
import {buildStage} from '../app/shared/stick/build.mjs';
import {framedView} from '../app/shared/stick/view.mjs';
import {objectPose} from '../app/shared/stick/objects.mjs';

const none={characters:[],models:[],movements:[],effects:[]},painted=['Storytime Stickman','Cinematic Cartoon'];
const zoomAt=(shot,camera,t,{style=painted[0],seconds=8,push=0,w=1080,h=1920}={})=>{
  const stage={environment:'room',effect:'none',camera,shot,focus:'a',actors:[{id:'a',x:0,face:1,scale:1,color:'#d5a64e'}],actions:[],props:[]};
  return framedView(buildStage(stage,none,style,t,seconds,[],w,h,false,'faces').view,{pan:0,tilt:0,zoom:push,shake:0,start:0,end:seconds},t,w,h).zoom;
};
test('in a portrait picture wide, medium and close are clearly different sizes, however far the medium shot has zoomed',()=>{
  for(const style of painted)for(const [camera,push] of [['static',0],['static',.065],['zoom',.12],['track',0]])for(const seconds of [2,4,8]){
    const at=(shot,cam,t,more)=>zoomAt(shot,cam,t,{style,seconds,...more}),name=`${style} ${camera} ${seconds}s`;
    const start=at('medium',camera,0,{push}),end=at('medium',camera,seconds,{push}),close=at('close','static',0),wide=at('wide','static',seconds);
    assert.ok(close/end>=1.2,`${name}: medium to close is only x${(close/end).toFixed(2)}`);
    assert.ok(start/wide>=1.2,`${name}: wide to medium is only x${(start/wide).toFixed(2)}`);
    assert.ok(end>=start,name+' still moves in');
  }
});
test('in a portrait talk the cut to the speaker is clearly closer, in every style that cuts to them',()=>{
  const actors=[{id:'a',x:-3,face:1,scale:1,color:'#d5a64e'},{id:'b',x:3,face:-1,scale:1,color:'#12998f'}],cues=[{id:'b',start:0,duration:2},{id:'a',start:3,duration:4}].map(c=>({...c,at:c.start}));
  for(const style of painted){
    const at=(shot,t)=>buildStage({environment:'room',effect:'none',camera:'static',shot,focus:'a',actors,actions:[],props:[]},none,style,t,8,cues,1080,1920,false,'faces').view.zoom;
    assert.ok(at('tight',0)/at('medium',8)>=1.4,`${style}: only x${(at('tight',0)/at('medium',8)).toFixed(2)}`);
  }
});
test('landscape pictures and the other styles keep their medium size',()=>{
  assert.ok(Math.abs(zoomAt('medium','static',0,{w:1920,h:1080})-1080/5.6)<1e-6);
  assert.ok(Math.abs(zoomAt('medium','static',0,{style:'Bold Line Stickman'})-1920/5.6)<1e-6);
});
test('a ride slows down before it ends',()=>{
  const object={id:'o',model:'m',x:0,y:0,scale:1,face:1},model={id:'m',category:'object',shapes:[{type:'rect',color:'#000000',points:[-1,0,1,1]}]},actions=[{subject:'o',kind:'path',start:0,duration:2.4,points:[[2,0],[4,0]]}];
  const x=t=>objectPose(object,model,actions,t).x,step=t=>x(t)-x(t-1/30);
  assert.ok(step(2.4)<.3*step(1.2),`the last step is ${step(2.4)}, a middle one ${step(1.2)}`);assert.equal(x(2.4),4);assert.equal(x(3),4);assert.ok(Math.abs(x(1.2)-2)<1e-9);
  for(let t=1/30;t<2.4;t+=1/30)assert.ok(step(t)>=0);
});
